# Shapes, paint, light and camera shared by every storyboard set.
# Sizes are metres. Z is up. Characters face -Y before they are turned.
import math
import os
import random

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector, noise

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out')
TAU = math.tau

# name: (colour, roughness, glow strength)
PAINT = {
    'cream': (0xEDE4D6, 0.8, 0), 'wall': (0xE6DAC6, 0.9, 0), 'white': (0xF6F1E8, 0.7, 0),
    'rust': (0xB8492A, 0.75, 0), 'orange': (0xD0602F, 0.75, 0), 'ink': (0x33232A, 0.8, 0),
    'steel': (0x8C8A8C, 0.55, 0), 'gray': (0x5C5759, 0.8, 0), 'dark': (0x2A2528, 0.7, 0),
    'blue': (0x2A78BD, 0.7, 0), 'navy': (0x24425F, 0.8, 0), 'work': (0x3E6E98, 0.9, 0),
    'yellow': (0xF0B52F, 0.6, 0), 'straw': (0xD9B36A, 0.95, 0), 'wood': (0x9B6A43, 0.75, 0),
    'darkwood': (0x67412E, 0.6, 0), 'skin': (0xD29A73, 0.75, 0), 'hair': (0x6B5344, 0.95, 0),
    'trousers': (0x51444B, 0.9, 0), 'paper': (0xF8F4EA, 0.9, 0), 'leaf': (0x5D8752, 0.85, 0),
    'visor': (0x121B22, 0.12, 0), 'glass': (0x1B2B36, 0.15, 0),
    'tileA': (0xBDB1A2, 0.55, 0), 'tileB': (0xA59A8E, 0.55, 0), 'carpet': (0x7A4A3E, 1, 0), 'rug': (0x9C5640, 1, 0),
    'officedust': (0x79726A, 1, 0), 'officedust2': (0x8A8278, 1, 0),
    'dust': (0xBE7B52, 1, 0), 'dust2': (0xB26F47, 1, 0), 'rock': (0x87483A, 0.95, 0),
    'mesa': (0xA9664A, 1, 0), 'bare': (0x7E6A68, 0.95, 0), 'bare2': (0x8B7571, 0.95, 0),
    'slab': (0x6B6467, 0.9, 0), 'smoke': (0xD9BFA6, 1, 0),
    'sea': (0x2F6FA6, 0.5, 0), 'land': (0x6C9A57, 0.9, 0), 'ice': (0xF3F6F5, 0.9, 0),
    'plan': (0x1F5F9E, 0.9, 0.12), 'planline': (0xE8F4FF, 0.9, 0.5),
    'lamp': (0x3FA4FF, 0.4, 2.6), 'eye': (0x4DB0FF, 0.4, 2.2), 'warm': (0xFFD9A0, 0.5, 5),
    'panel': (0xFFF3DF, 0.5, 4), 'screen': (0x9FE0C8, 0.4, 1.4), 'redlamp': (0xFF6A3C, 0.4, 5),
    'headlamp': (0xF6FBFF, 0.4, 6), 'flame': (0xFF8A2A, 0.5, 7), 'flamecore': (0xFFE08A, 0.5, 14),
    'towerA': (0x7D6A74, 0.9, 0), 'towerB': (0x9A7C78, 0.9, 0), 'towerlit': (0xFFCF8A, 0.5, 2.2),
}


def linear(value):
    channels = [(value >> shift & 255) / 255 for shift in (16, 8, 0)]
    return [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in channels] + [1]


def muted(color, amount):
    """Warm light pushes flat paint towards neon, so the paint starts out dustier."""
    gray = color[0] * 0.21 + color[1] * 0.72 + color[2] * 0.07
    return [c + (gray - c) * amount for c in color[:3]] + [1]


def paint(name):
    material = bpy.data.materials.get(name)
    if material:
        return material
    color, rough, glow = PAINT[name]
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    shader = material.node_tree.nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value = linear(color) if glow else muted(linear(color), 0.27)
    shader.inputs['Roughness'].default_value = rough
    if glow:
        shader.inputs['Emission Color'].default_value = linear(color)
        shader.inputs['Emission Strength'].default_value = glow
    return material


def link(name, data):
    item = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(item)
    return item


class Group:
    """Shapes that move together. Everything is flat shaded with a small bevel."""

    def __init__(self, at=(0, 0, 0), turn=0, parent=None, matrix=None):
        self.root = link('group', None)
        self.root.matrix_basis = matrix or Matrix.Translation(at) @ Matrix.Rotation(turn, 4, 'Z')
        if parent:
            self.root.parent = parent.root
        self.items = []

    def mesh(self, color, points, faces, bevel=0, colors=None, pick=None):
        data = bpy.data.meshes.new('shape')
        data.from_pydata([tuple(p) for p in points], [], faces)
        for name in colors or [color]:
            data.materials.append(paint(name))
        if pick:
            for face in data.polygons:
                face.material_index = pick(face)
        shape = bmesh.new()
        shape.from_mesh(data)
        bmesh.ops.recalc_face_normals(shape, faces=shape.faces)
        shape.to_mesh(data)
        shape.free()
        item = link('shape', data)
        item.parent = self.root
        if bevel:
            edge = item.modifiers.new('bevel', 'BEVEL')
            edge.width, edge.segments, edge.limit_method, edge.angle_limit = bevel, 1, 'ANGLE', 0.6
        self.items.append(item)
        return item

    def box(self, color, center, size, bevel=0.012, rot=(0, 0, 0), top=(1, 1)):
        spin = Euler(rot).to_matrix()
        points = []
        for z in (-0.5, 0.5):
            for x, y in ((-0.5, -0.5), (0.5, -0.5), (0.5, 0.5), (-0.5, 0.5)):
                sx, sy = top if z > 0 else (1, 1)
                points.append(Vector(center) + spin @ Vector((x * size[0] * sx, y * size[1] * sy, z * size[2])))
        faces = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
        return self.mesh(color, points, faces, min(bevel, min(size) * 0.3))

    def tube(self, color, a, b, r1, r2=None, sides=8, bevel=0, spin=0.5):
        a, b, r2 = Vector(a), Vector(b), r1 if r2 is None else r2
        turn = (b - a).to_track_quat('Z', 'Y').to_matrix()
        points = [
            end + turn @ Vector((math.cos(TAU * (i + spin) / sides) * r, math.sin(TAU * (i + spin) / sides) * r, 0))
            for end, r in ((a, r1), (b, r2)) for i in range(sides)
        ]
        faces = [(i, (i + 1) % sides, sides + (i + 1) % sides, sides + i) for i in range(sides)]
        return self.mesh(color, points, faces + [tuple(range(sides)), tuple(range(sides, sides * 2))], bevel)

    def loft(self, color, rings, sides=12, power=2, bevel=0, spin=0.5):
        """Rings are (x, y, z, radius x, radius y). A higher power makes a squarer outline."""
        points = []
        for x, y, z, rx, ry in rings:
            for i in range(sides):
                c, s = math.cos(TAU * (i + spin) / sides), math.sin(TAU * (i + spin) / sides)
                points.append((
                    x + math.copysign(abs(c) ** (2 / power), c) * rx,
                    y + math.copysign(abs(s) ** (2 / power), s) * ry, z,
                ))
        faces = [
            (row * sides + i, row * sides + (i + 1) % sides, (row + 1) * sides + (i + 1) % sides, (row + 1) * sides + i)
            for row in range(len(rings) - 1) for i in range(sides)
        ]
        faces += [tuple(range(sides)), tuple(range(len(points) - sides, len(points)))]
        return self.mesh(color, points, faces, bevel)

    def ring(self, color, center, radius, thick, depth, sides=12, axis='y'):
        """A chunky frame around a round window."""
        points = []
        for r, d in ((radius, -depth / 2), (radius + thick, -depth / 2), (radius + thick, depth / 2), (radius, depth / 2)):
            for i in range(sides):
                c, s = math.cos(TAU * (i + 0.5) / sides) * r, math.sin(TAU * (i + 0.5) / sides) * r
                offset = {'y': (c, d, s), 'x': (d, c, s), 'z': (c, s, d)}[axis]
                points.append(Vector(center) + Vector(offset))
        faces = [
            (k * sides + i, k * sides + (i + 1) % sides, (k + 1) % 4 * sides + (i + 1) % sides, (k + 1) % 4 * sides + i)
            for k in range(4) for i in range(sides)
        ]
        return self.mesh(color, points, faces, thick * 0.15)

    def blob(self, color, center, radius, seed=0, rough=0.16, detail=2, colors=None, pick=None):
        """A faceted ball: rocks, smoke, planets."""
        shape = bmesh.new()
        bmesh.ops.create_icosphere(shape, subdivisions=detail, radius=1)
        size = Vector(radius if isinstance(radius, tuple) else (radius,) * 3)
        points = []
        for vertex in shape.verts:
            bump = 1 + rough * noise.noise(vertex.co * 1.7 + Vector((seed * 7.3, seed * 3.1, seed))) * 2
            points.append(Vector(center) + Vector([c * s * bump for c, s in zip(vertex.co, size)]))
        faces = [tuple(v.index for v in face.verts) for face in shape.faces]
        shape.free()
        return self.mesh(color, points, faces, 0, colors, pick)

    def text(self, color, words, at, size, rot=(TAU / 4, 0, 0), depth=0.004, align='CENTER', bold=True):
        curve = bpy.data.curves.new('text', 'FONT')
        curve.body, curve.size, curve.extrude = words, size, depth
        curve.align_x, curve.align_y = align, 'CENTER'
        font = os.path.join(OUT, 'fonts', f"BarlowCondensed-{'Bold' if bold else 'Medium'}.ttf")
        if os.path.exists(font):
            curve.font = bpy.data.fonts.load(font, check_existing=True)
        curve.materials.append(paint(color))
        item = link('text', curve)
        item.location, item.rotation_euler, item.parent = at, rot, self.root
        self.items.append(item)
        return item


def facing(at, target):
    """The turn that points a character's front, which is -Y, at a target."""
    return math.atan2(target[0] - at[0], at[1] - target[1])


def axes(origin, x, y, z):
    x, y, z = (Vector(v).normalized() for v in (x, y, z))
    return Matrix((
        (x.x, y.x, z.x, origin[0]), (x.y, y.y, z.y, origin[1]), (x.z, y.z, z.z, origin[2]), (0, 0, 0, 1),
    ))


class Eyes:
    """The player's camera. Also turns 'right, ahead, up' into world places for the hands."""

    def __init__(self, at, look, wide=78, roll=0, focus=None):
        at, look = Vector(at), Vector(look)
        ahead = (look - at).normalized()
        right = ahead.cross(Vector((0, 0, 1))).normalized()
        up = right.cross(ahead)
        spin = Matrix.Rotation(math.radians(roll), 3, ahead)
        right, up = spin @ right, spin @ up
        self.matrix = axes(at, right, ahead, up)
        data = bpy.data.cameras.new('eyes')
        data.lens_unit, data.angle, data.clip_start, data.clip_end = 'FOV', math.radians(wide), 0.02, 6000
        if focus:
            data.dof.use_dof, data.dof.focus_distance, data.dof.aperture_fstop = True, focus, 5.6
        camera = link('eyes', data)
        camera.matrix_world = axes(at, right, up, -ahead)
        bpy.context.scene.camera = camera

    def point(self, right, ahead, up):
        return self.matrix @ Vector((right, ahead, up))

    def way(self, right, ahead, up):
        return (self.matrix.to_3x3() @ Vector((right, ahead, up))).normalized()


def light(kind, at, power, color=0xFFF1DC, size=1, target=None, size_y=None):
    data = bpy.data.lights.new('light', kind)
    data.energy, data.color = power, linear(color)[:3]
    if kind == 'AREA':
        data.size = size
        if size_y:
            data.shape, data.size_y = 'RECTANGLE', size_y
    elif kind == 'SUN':
        data.angle = size
    else:
        data.shadow_soft_size = size
    lamp = link('light', data)
    lamp.location = at
    if target:
        lamp.rotation_euler = (Vector(target) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    lamp.visible_camera = False
    return lamp


def sky(low, high, strength=1, stars=False):
    """A plain vertical gradient, with sharp little stars for space."""
    world = bpy.data.worlds.new('sky')
    bpy.context.scene.world = world
    world.use_nodes = True
    nodes, links = world.node_tree.nodes, world.node_tree.links
    background = next(n for n in nodes if n.type == 'BACKGROUND')
    where = nodes.new('ShaderNodeTexCoord')
    if stars:
        cells = nodes.new('ShaderNodeTexVoronoi')
        cells.inputs['Scale'].default_value = 95
        ramp = nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[0].position = (1, 0.95, 0.88, 1), 0.035
        ramp.color_ramp.elements[1].color, ramp.color_ramp.elements[1].position = linear(low), 0.06
        links.new(where.outputs['Generated'], cells.inputs['Vector'])
        links.new(cells.outputs['Distance'], ramp.inputs['Fac'])
    else:
        split = nodes.new('ShaderNodeSeparateXYZ')
        ramp = nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[0].position = linear(low), 0.0
        ramp.color_ramp.elements[1].color, ramp.color_ramp.elements[1].position = linear(high), 0.55
        links.new(where.outputs['Generated'], split.inputs['Vector'])
        links.new(split.outputs['Z'], ramp.inputs['Fac'])
    links.new(ramp.outputs['Color'], background.inputs['Color'])
    background.inputs['Strength'].default_value = strength


def glow(scene):
    """A soft halo around lamps, like the blue light on Ledger's head."""
    tree = bpy.data.node_groups.new('glow', 'CompositorNodeTree')
    tree.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
    layers, glare, out = (tree.nodes.new(k) for k in ('CompositorNodeRLayers', 'CompositorNodeGlare', 'NodeGroupOutput'))
    glare.inputs['Type'].default_value = 'Bloom'
    glare.inputs['Threshold'].default_value = 1.6
    glare.inputs['Strength'].default_value = 0.35
    glare.inputs['Size'].default_value = 0.35
    tree.links.new(layers.outputs['Image'], glare.inputs['Image'])
    tree.links.new(glare.outputs['Image'], out.inputs['Image'])
    scene.compositing_node_group = tree


def start(draft):
    """An empty scene with the render settings every picture shares."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    random.seed(7)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    gpu = bpy.context.preferences.addons['cycles'].preferences
    gpu.compute_device_type = 'OPTIX'
    gpu.get_devices()
    for device in gpu.devices:
        device.use = device.type == 'OPTIX'
    scene.cycles.device = 'GPU'
    scene.cycles.samples = 48 if draft else 320
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 8
    scene.render.resolution_x, scene.render.resolution_y = 1920, 1080
    scene.render.resolution_percentage = 50 if draft else 100
    # AgX keeps sunlit rust and dust earthy. Other transforms turned them neon.
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.render.image_settings.file_format = 'PNG'
    glow(scene)


def shoot(name, exposure=0.45):
    scene = bpy.context.scene
    scene.view_settings.exposure = exposure
    scene.render.filepath = os.path.join(OUT, 'frames', f'{name}.png')
    bpy.ops.render.render(write_still=True)
