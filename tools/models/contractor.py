# Builds the contractor and renders review pictures. Run it with Blender:
#   blender --background --factory-startup --python tools/models/contractor.py
# Output goes to tools/models/out/, which Git ignores.
#
# Sizes are metres. The model faces -Y in Blender, which glTF turns into +Z.
# Every limb is its own object with the origin at its joint, so the game can
# pose it in code without a skeleton.
import math
import os
import sys

import bpy
from mathutils import Euler, Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(HERE, 'out')
sys.path.append(HERE)

# The palette in src/render/models.js.
COLORS = {
    'white': 0xF4EFE9,
    'blue': 0x2F8FE0,
    'rust': 0xC9532A,
    'dark': 0x33272E,
    'steel': 0x9AA0AB,
    'yellow': 0xF2B632,
    'visor': 0x183949,
    'glow': 0x7CC8FF,
    'wood': 0xD9B07C,
    'ground': 0xB8623A,
}
TAU = math.tau


def linear(value):
    channels = [(value >> shift & 255) / 255 for shift in (16, 8, 0)]
    return [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in channels] + [1]


def paint(name):
    material = bpy.data.materials.get(name)
    if material:
        return material
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    shader = material.node_tree.nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value = linear(COLORS[name])
    shader.inputs['Roughness'].default_value = 0.16 if name == 'visor' else 0.75
    if name == 'glow':
        shader.inputs['Emission Color'].default_value = linear(COLORS[name])
        shader.inputs['Emission Strength'].default_value = 1.6
    return material


class Part:
    """One rigid piece. Shapes are given in standing-pose world coordinates."""

    def __init__(self, name, joint, parent=None):
        self.name, self.joint, self.parent = name, Vector(joint), parent
        self.pieces = []

    def keep(self, color, bevel=0, segments=1):
        piece = bpy.context.object
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        piece.data.materials.clear()
        piece.data.materials.append(paint(color))
        if bevel:
            modifier = piece.modifiers.new('Bevel', 'BEVEL')
            modifier.width, modifier.segments = bevel, segments
            bpy.ops.object.modifier_apply(modifier=modifier.name)
        self.pieces.append(piece)
        return self

    def box(self, color, center, size, top=(1, 1), bevel=0.02, segments=1, turn=(0, 0, 0)):
        bpy.ops.mesh.primitive_cube_add(size=1)
        cube = bpy.context.object
        for vertex in cube.data.vertices:
            if vertex.co.z > 0:
                vertex.co.x *= top[0]
                vertex.co.y *= top[1]
        cube.scale, cube.location, cube.rotation_euler = size, center, turn
        return self.keep(color, bevel, segments)

    def tube(self, color, center, bottom, top, height, sides=10, axis='z', bevel=0):
        bpy.ops.mesh.primitive_cone_add(vertices=sides, radius1=bottom, radius2=top, depth=height)
        turn = {'z': (0, 0, TAU / sides / 2), 'x': (0, TAU / 4, 0), 'y': (TAU / 4, 0, 0)}[axis]
        bpy.context.object.location, bpy.context.object.rotation_euler = center, turn
        return self.keep(color, bevel)

    def ball(self, color, center, radius, sides=10, rings=6):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=sides, ring_count=rings)
        bpy.context.object.location = center
        bpy.context.object.scale = radius if isinstance(radius, tuple) else (radius,) * 3
        return self.keep(color)

    def ring(self, color, center, radius, thickness, turn=(0, 0, 0), scale=(1, 1, 1), sides=16):
        bpy.ops.mesh.primitive_torus_add(
            major_radius=radius, minor_radius=thickness, major_segments=sides, minor_segments=5
        )
        ring = bpy.context.object
        ring.location, ring.rotation_euler, ring.scale = center, turn, scale
        return self.keep(color)

    def visor(self, center, helmet, spread=66, rise=33):
        """A faceplate that follows the helmet's curve, with a clean raised rim."""
        def on_helmet(angle, reach, lift):
            across = math.copysign(abs(math.cos(angle)) ** 0.75, math.cos(angle)) * reach
            up = math.copysign(abs(math.sin(angle)) ** 0.75, math.sin(angle)) * reach
            turn, tilt = math.radians(spread) * across, math.radians(rise) * up
            way = (math.sin(turn) * math.cos(tilt), -math.cos(turn) * math.cos(tilt), math.sin(tilt))
            return tuple(center[i] + way[i] * helmet[i] * lift for i in range(3))

        sides, rings = 20, (0.38, 0.72, 1)
        points, faces = [on_helmet(0, 0, 1.07)], []
        for ring, reach in enumerate(rings):
            points += [on_helmet(i * TAU / sides, reach, 1.07 - 0.05 * reach**2) for i in range(sides)]
            for i in range(sides):
                a, b = ring * sides + 1 + i, ring * sides + 1 + (i + 1) % sides
                faces.append((0, a, b) if ring == 0 else (a - sides, a, b, b - sides))
        mesh = bpy.data.meshes.new('visor')
        mesh.from_pydata(points, [], faces)
        self.link(mesh, 'visor')

        rim = bpy.data.curves.new('rim', 'CURVE')
        rim.dimensions, rim.bevel_depth, rim.bevel_resolution = '3D', 0.019, 0
        line = rim.splines.new('POLY')
        line.points.add(sides - 1)
        line.use_cyclic_u = True
        for i in range(sides):
            line.points[i].co = (*on_helmet(i * TAU / sides, 1, 1.015), 1)
        curve = bpy.data.objects.new('rim', rim)
        bpy.context.collection.objects.link(curve)
        mesh = bpy.data.meshes.new_from_object(curve.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        bpy.data.objects.remove(curve)
        self.link(mesh, 'blue')
        return self

    def link(self, mesh, color):
        thing = bpy.data.objects.new(mesh.name, mesh)
        bpy.context.collection.objects.link(thing)
        bpy.ops.object.select_all(action='DESELECT')
        thing.select_set(True)
        bpy.context.view_layer.objects.active = thing
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.normals_make_consistent(inside=False)
        bpy.ops.object.mode_set(mode='OBJECT')
        self.keep(color)

    def build(self, parts):
        bpy.ops.object.select_all(action='DESELECT')
        for piece in self.pieces:
            piece.select_set(True)
        bpy.context.view_layer.objects.active = self.pieces[0]
        bpy.ops.object.join()
        part = bpy.context.object
        part.name = part.data.name = self.name
        part.data.transform(Matrix.Translation(-self.joint))
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(38))
        base = Vector()
        if self.parent:
            part.parent = parts[self.parent.name]
            base = self.parent.joint
        part.location = self.joint - base
        parts[self.name] = part


def contractor():
    hips = Part('hips', (0, 0, 0.86))
    hips.box('white', (0, 0, 0.85), (0.38, 0.27, 0.2), bevel=0.045)
    hips.box('dark', (0, 0, 0.945), (0.42, 0.31, 0.065), bevel=0.018)
    hips.box('yellow', (0, -0.16, 0.945), (0.1, 0.03, 0.075), bevel=0.01)
    for side in (-1, 1):
        hips.box('steel', (side * 0.2, -0.05, 0.9), (0.08, 0.14, 0.13), bevel=0.018)

    torso = Part('torso', (0, 0, 0.95), hips)
    torso.box('white', (0, 0, 1.155), (0.42, 0.29, 0.4), top=(1.2, 1.08), bevel=0.065, segments=2)
    torso.box('blue', (0, -0.165, 1.2), (0.27, 0.07, 0.17), bevel=0.02)
    torso.box('glow', (-0.05, -0.205, 1.225), (0.11, 0.012, 0.035), bevel=0)
    torso.tube('rust', (0.075, -0.205, 1.225), 0.022, 0.022, 0.02, 8, 'y')
    torso.box('white', (0, -0.205, 1.165), (0.2, 0.012, 0.02), bevel=0)
    torso.tube('rust', (0, 0, 1.375), 0.2, 0.185, 0.07, 14, bevel=0.012)
    # Life support: a hard case, two dust-yellow tanks and an aerial.
    torso.box('white', (0, 0.235, 1.175), (0.4, 0.17, 0.44), top=(0.92, 0.9), bevel=0.03)
    torso.box('rust', (0, 0.235, 1.03), (0.42, 0.185, 0.06), bevel=0.012)
    for side in (-1, 1):
        torso.tube('yellow', (side * 0.1, 0.335, 1.18), 0.07, 0.07, 0.3, 10, bevel=0.022)
        torso.tube('dark', (side * 0.1, 0.335, 1.18), 0.074, 0.074, 0.035, 10)
    torso.tube('steel', (0.15, 0.25, 1.51), 0.009, 0.009, 0.26, 6)
    torso.ball('rust', (0.15, 0.25, 1.65), 0.022, 6, 4)

    head = Part('head', (0, 0, 1.39), torso)
    head.ball('white', (0, 0, 1.56), (0.27, 0.265, 0.25), 16, 10)
    head.visor((0, 0, 1.555), (0.27, 0.265, 0.25))
    for side in (-1, 1):
        head.tube('blue', (side * 0.265, 0.02, 1.55), 0.085, 0.085, 0.05, 12, 'x', bevel=0.012)
        head.tube('white', (side * 0.292, 0.02, 1.55), 0.042, 0.042, 0.016, 10, 'x')
    head.box('yellow', (0, -0.1, 1.795), (0.12, 0.1, 0.055), bevel=0.014)
    head.box('glow', (0, -0.152, 1.795), (0.085, 0.012, 0.032), bevel=0)

    parts = [hips, torso, head]
    for side, tag in ((1, 'L'), (-1, 'R')):
        x = side * 0.325
        upper = Part('upperArm' + tag, (x, 0, 1.27), torso)
        upper.ball('white', (x, 0, 1.265), 0.118, 10, 5)
        upper.tube('white', (x, 0, 1.13), 0.085, 0.098, 0.24)
        upper.tube('rust', (x, 0, 1.15), 0.097, 0.1, 0.045)
        fore = Part('foreArm' + tag, (x, 0, 0.99), upper)
        fore.ball('dark', (x, 0, 0.99), 0.083, 8, 5)
        fore.tube('white', (x, 0, 0.88), 0.1, 0.085, 0.18)
        fore.tube('blue', (x, 0, 0.795), 0.108, 0.108, 0.045)
        fore.tube('rust', (x, 0, 0.762), 0.099, 0.099, 0.024)
        fore.box('white', (x, -0.005, 0.69), (0.125, 0.15, 0.14), bevel=0.035)
        fore.box('white', (x - side * 0.055, -0.07, 0.71), (0.055, 0.075, 0.075), bevel=0.02)

        x = side * 0.115
        thigh = Part('thigh' + tag, (x, 0, 0.82), hips)
        thigh.ball('white', (x, 0, 0.81), 0.12, 8, 5)
        thigh.tube('white', (x, 0, 0.65), 0.105, 0.122, 0.3)
        shin = Part('shin' + tag, (x, 0, 0.48), thigh)
        shin.ball('dark', (x, 0, 0.48), 0.103, 8, 5)
        shin.box('blue', (x, -0.09, 0.485), (0.125, 0.06, 0.13), bevel=0.022)
        shin.tube('white', (x, 0, 0.32), 0.125, 0.103, 0.26)
        shin.tube('rust', (x, 0, 0.2), 0.13, 0.13, 0.04)
        shin.box('dark', (x, -0.035, 0.115), (0.2, 0.31, 0.14), top=(0.92, 0.8), bevel=0.035)
        shin.box('steel', (x, -0.035, 0.028), (0.215, 0.335, 0.056), bevel=0.014)
        parts += [upper, fore, thigh, shin]

    built = {}
    for part in parts:
        part.build(built)
    return built


# Joint turns in degrees. Negative X swings a limb forward.
POSES = {
    'idle': {
        'upperArmL': (4, -7, 0), 'upperArmR': (4, 7, 0), 'foreArmL': (-16, 0, 0), 'foreArmR': (-16, 0, 0),
        'thighL': (0, -3, 0), 'thighR': (0, 3, 0), 'shinL': (0, 3, 0), 'shinR': (0, -3, 0),
    },
    'walk': {
        'torso': (5, 0, 5), 'head': (-4, 0, -5),
        'upperArmL': (34, -7, 0), 'foreArmL': (-24, 0, 0), 'upperArmR': (-30, 7, 0), 'foreArmR': (-42, 0, 0),
        'thighL': (-30, 0, 0), 'shinL': (12, 0, 0), 'thighR': (20, 0, 0), 'shinR': (38, 0, 0),
    },
    'sweep': {
        'torso': (14, 0, -10), 'head': (8, 0, 8),
        'upperArmL': (-40, 24, 0), 'foreArmL': (-6, 8, 0), 'upperArmR': (24, -8, 0), 'foreArmR': (-112, 0, 34),
        'thighL': (-24, -5, 0), 'shinL': (22, 0, 0), 'thighR': (14, 6, 0), 'shinR': (12, 0, 0),
    },
}


def pose(parts, name):
    for part in parts.values():
        part.rotation_euler = (0, 0, 0)
    for joint, turn in POSES[name].items():
        parts[joint].rotation_euler = Euler([math.radians(a) for a in turn])
    bpy.context.view_layer.update()
    # Keep the lower boot on the ground.
    low = min(
        (part.matrix_world @ v.co).z for key, part in parts.items() if key.startswith('shin') for v in part.data.vertices
    )
    parts['hips'].location.z -= low
    bpy.context.view_layer.update()


def copy_figure(parts, place, turn=0):
    """A posed copy, merged for the picture only."""
    copies = []
    for part in parts.values():
        copy = part.copy()
        copy.data = part.data.copy()
        copy.parent = None
        copy.matrix_world = Matrix.Translation(place) @ Matrix.Rotation(math.radians(turn), 4, 'Z') @ part.matrix_world
        bpy.context.collection.objects.link(copy)
        copies.append(copy)
    return copies


def push_broom(parts, place, turn):
    """The game's push broom, on the line through both gloves."""
    grips = [parts['foreArm' + tag].matrix_world @ Vector((0, -0.01, -0.3)) for tag in 'RL']
    along = (grips[1] - grips[0]).normalized()
    end = grips[0] - along * 0.22
    foot = grips[1] + along * ((grips[1].z - 0.12) / -along.z)
    broom = Part('broom', (0, 0, 0))
    middle, length = (end + foot) / 2, (foot - end).length
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.022, depth=length)
    bpy.context.object.matrix_world = Matrix.Translation(middle) @ along.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    broom.keep('wood')
    broom.box('rust', (foot.x, foot.y, 0.14), (0.85, 0.15, 0.08), bevel=0.018)
    for i in range(12):
        broom.box('yellow' if i % 2 else 'white', (foot.x - 0.385 + i * 0.07, foot.y, 0.06), (0.056, 0.12, 0.11), bevel=0)
    built = {}
    broom.build(built)
    built['broom'].matrix_world = Matrix.Translation(place) @ Matrix.Rotation(math.radians(turn), 4, 'Z')


def kenney(path, place, height, turn=0):
    """A kit model as shipped, resized to a height, for comparison."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, 'assets', path))
    added = [o for o in bpy.data.objects if o not in before]
    bpy.context.view_layer.update()
    corners = [o.matrix_world @ Vector(c) for o in added if o.type == 'MESH' for c in o.bound_box]
    low = Vector([min(c[i] for c in corners) for i in range(3)])
    high = Vector([max(c[i] for c in corners) for i in range(3)])
    base = Vector(((low.x + high.x) / 2, (low.y + high.y) / 2, low.z))
    fit = Matrix.Translation(place) @ Matrix.Rotation(math.radians(turn), 4, 'Z')
    fit = fit @ Matrix.Scale(height / (high.z - low.z), 4) @ Matrix.Translation(-base)
    for thing in added:
        if thing.parent is None:
            thing.matrix_world = fit @ thing.matrix_world
        for slot in thing.material_slots:
            shader = slot.material.node_tree.nodes.get('Principled BSDF')
            # The kit marks its paint as metal, which would draw almost black.
            if shader:
                shader.inputs['Metallic'].default_value = 0


def stage():
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_EEVEE'
    scene.view_settings.view_transform = 'Standard'
    scene.render.image_settings.file_format = 'PNG'
    world = bpy.data.worlds.new('sky')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = linear(0xE0A47C)
    world.node_tree.nodes['Background'].inputs[1].default_value = 0.65
    scene.world = world
    bpy.ops.mesh.primitive_plane_add(size=400)
    bpy.context.object.data.materials.append(paint('ground'))
    bpy.ops.object.light_add(type='SUN', rotation=(math.radians(48), math.radians(8), math.radians(-38)))
    bpy.context.object.data.energy = 2.6
    bpy.context.object.data.angle = 0.03
    bpy.context.object.data.color = (1, 0.94, 0.86)


def shoot(name, target, distance, height, size, lens=60):
    scene = bpy.context.scene
    bpy.ops.object.camera_add(location=(target[0], -distance, height))
    camera = bpy.context.object
    camera.rotation_euler = (Vector(target) - camera.location).to_track_quat('-Z', 'Y').to_euler()
    camera.data.lens = lens
    scene.camera = camera
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.render.filepath = os.path.join(OUT, name + '.png')
    bpy.ops.render.render(write_still=True)


def main():
    os.makedirs(OUT, exist_ok=True)
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete()
    parts = contractor()
    triangles = sum(len(p.vertices) - 2 for part in parts.values() for p in part.data.polygons)
    top = max((part.matrix_world @ v.co).z for part in parts.values() for v in part.data.vertices)
    print(f'CONTRACTOR {triangles} triangles, {len(parts)} parts, {top:.2f} m tall')

    bpy.ops.object.select_all(action='DESELECT')
    for part in parts.values():
        part.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'contractor.glb'), use_selection=True)

    stage()
    pose(parts, 'idle')
    for i, turn in enumerate((0, 38, 90, 180)):
        copy_figure(parts, Vector((i * 1.15, 0, 0)), turn)
    row = Vector((0, 40, 0))
    kenney('kenney_spaceKit/Models/GLTF format/astronautB.glb', row + Vector((-1.35, 0, 0)), 1.7, 160)
    copy_figure(parts, row + Vector((-0.2, 0, 0)), 18)
    pose(parts, 'walk')
    copy_figure(parts, row + Vector((1.05, 0, 0)), 62)
    pose(parts, 'sweep')
    copy_figure(parts, row + Vector((2.6, 0.1, 0)), 40)
    push_broom(parts, row + Vector((2.6, 0.1, 0)), 40)
    kenney('kenney_factory-kit_3.0/Models/GLB format/machine-window.glb', row + Vector((4.7, 1.2, 0)), 2.4, -25)
    for part in parts.values():
        part.hide_render = True

    far = [o for o in bpy.data.objects if o.type == 'MESH' and o.matrix_world.translation.y > 20]
    for thing in far:
        thing.hide_render = True
    shoot('turnaround', (1.72, 0, 0.93), 8.2, 1.7, (1600, 760))
    for thing in bpy.data.objects:
        if thing.type != 'LIGHT' and thing.name != 'Plane' and thing.matrix_world.translation.y < 20:
            thing.hide_render = True
    for thing in far:
        thing.hide_render = False
    scene_target = row + Vector((1.7, 0, 0.95))
    bpy.ops.object.camera_add(location=scene_target + Vector((0, -10.2, 2.6)))
    camera = bpy.context.object
    camera.rotation_euler = (scene_target - camera.location).to_track_quat('-Z', 'Y').to_euler()
    camera.data.lens = 50
    scene = bpy.context.scene
    scene.camera = camera
    scene.render.resolution_x, scene.render.resolution_y = 1600, 760
    scene.render.filepath = os.path.join(OUT, 'in-use.png')
    bpy.ops.render.render(write_still=True)


main()
