# Renders the plan 25 storyboard frames, all from the player's eyes:
#   blender --background --factory-startup --python tools/storyboards/shots.py -- --draft
#   blender ... -- --only=1a,1b
# Then `node tools/storyboards/compose.js` adds the dialogue box and lays out the sheets.
import math
import os
import sys

from mathutils import Euler, Matrix, Vector

sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from cast import FLAT, OPEN, POINT, boss, broom, contractor, grip, hand, ledger, ramp, rocket, toothbrush
from kit import TAU, Eyes, Group, axes, facing, light, shoot, sky, start
from sets import (BAR, annex, boss_office, cabin, city, landfall, litter, mars, mars_light, office, pile, planet)

SHOTS = {}


def shot(name):
    def keep(build):
        SHOTS[name] = build
        return build
    return keep


def palm(eyes, right, ahead, up, fingers, back, wear='suit', side='right', **more):
    """An open hand placed in view. Fingers and back are directions: right, ahead, up."""
    y, z = eyes.way(*fingers), eyes.way(*back)
    z = (z - y * z.dot(y)).normalized()
    return hand(axes(eyes.point(right, ahead, up), y.cross(z), y, z), wear, side, elbow=elbow(eyes, side), **more)


def elbow(eyes, side='right', right=0.36, ahead=0.12, up=-0.52):
    """Where your own elbows are: beside you, below the picture."""
    return eyes.point(right if side == 'right' else -right, ahead, up)


# ---------- 1. BCI headquarters ----------


@shot('1a')
def sweeping():
    office()
    eyes = Eyes((0.1, 0.4, 1.62), (-0.1, 2.6, 0.42), 80)
    top, foot = eyes.point(0.27, 0.36, -0.2), Vector((-0.25, 2.25, 0.12))
    broom(top, foot)
    way = (foot - top).normalized()
    grip(top + way * 0.13, way, elbow(eyes, 'right', 0.5, 0.05, -0.42), eyes.way(0.2, 0.2, 1), 'earth')
    grip(top + way * 0.5, way, elbow(eyes, 'left', 0.34, 0.1, -0.5), eyes.way(-0.6, 0.2, 0.7), 'earth', 'left')
    pile((-0.35, 2.72, 0), 0.62, 0.2, 2)
    pile((0.45, 3.0, 0), 0.3, 0.09, 5)
    litter((-0.2, 2.8, 0), 1.3, 90)
    g = Group()
    g.blob('paper', (0.05, 2.75, 0.16), 0.055, 2, 0.35, 2)
    g.blob('yellow', (-0.62, 2.95, 0.12), 0.04, 5, 0.35, 2)
    g.tube('blue', (-0.42, 2.52, 0.16), (-0.27, 2.6, 0.18), 0.006, 0.006, 6)


@shot('1b')
def boss_arrives():
    office()
    eyes = Eyes((0.1, 0.6, 1.62), (0.75, 4.0, 1.32), 74)
    at = (1.0, 3.1, 0)
    boss(at, facing(at, (0.1, 0.6)), left=(0.2, -0.3, 1.06), right=(-0.26, -0.33, 1.2), mug=True, board=True, mood='flat', head=(0.05, 0, 0.05), right_pose=(50, 60, 40))
    top, foot = eyes.point(-0.3, 0.55, 0.02), eyes.point(-0.36, 0.72, -1.3)
    broom(top, foot)
    way = (foot - top).normalized()
    grip(top + way * 0.2, way, elbow(eyes, 'left', 0.5, 0.1, -0.42), eyes.way(-0.7, 0.7, 0), 'earth', 'left')
    pile((-0.9, 3.3, 0), 0.5, 0.15, 2)
    litter((-0.6, 3.0, 0), 1.2, 60)


@shot('1c')
def another_room():
    office(True)
    annex()
    eyes = Eyes((3.35, 6.8, 1.62), (4.12, 12.0, 1.62), 82)
    at = (5.02, 9.0, 0)
    boss(at, facing(at, (3.0, 6.4)), left=(0.3, -0.12, 0.98), right=(-0.42, 0.36, 1.32), mug=False, board=True, mood='proud', head=(0, 0, 0.1), right_pose=FLAT, right_palm=(0.2, -0.7, 0.4))
    litter((3.8, 9.3, 0), 1.0, 80)
    pile((3.4, 9.9, 0), 0.8, 0.22, 8)
    pile((4.4, 10.2, 0), 0.7, 0.3, 3)


@shot('1d')
def not_in_budget():
    office()
    eyes = Eyes((0.1, 0.9, 1.62), (0.42, 2.6, 1.42), 70, focus=1.5)
    at = (0.55, 2.35, 0)
    boss(at, facing(at, (0.1, 0.9)), left=(0.1, -0.29, 1.12), right=(-0.36, -0.27, 1.5), board=True, mood='sorry', head=(0.03, 0.08, 0.1), right_pose=OPEN, right_palm=(0.15, 1, 0.1))
    top, foot = eyes.point(-0.27, 0.5, -0.02), eyes.point(-0.33, 0.68, -1.3)
    broom(top, foot)
    way = (foot - top).normalized()
    grip(top + way * 0.11, way, elbow(eyes, 'left', 0.5, 0.1, -0.42), eyes.way(-0.7, 0.7, 0), 'earth', 'left')


@shot('1e')
def pleading():
    office()
    eyes = Eyes((0.1, 0.9, 1.6), (0.36, 2.6, 1.32), 74)
    at = (0.45, 2.55, 0)
    boss(at, facing(at, (0.1, 0.9)) + 0.25, left=(0.16, -0.31, 1.13), right=(-0.2, -0.36, 1.2), mug=True, board=True, mood='blank', head=(0.05, -0.05, -0.22), right_pose=(50, 60, 40))
    palm(eyes, -0.2, 0.44, -0.235, (0.12, 0.8, 0.42), (-0.25, 0.42, -0.85), 'earth', 'left', curl=OPEN)
    palm(eyes, 0.2, 0.44, -0.235, (-0.12, 0.8, 0.42), (0.25, 0.42, -0.85), 'earth', 'right', curl=OPEN)
    broom((-1.0, 3.1, 0.06), (-0.35, 1.95, 0.1))


@shot('1f')
def go_to_mars():
    office()
    eyes = Eyes((4.3, 2.6, 1.62), (5.75, 4.15, 1.6), 72, focus=1.7)
    at = (5.35, 4.1, 0)
    boss(at, facing(at, (4.3, 2.6)), left=(0.5, 0.1, 1.33), right=(-0.26, -0.33, 1.2), mood='sly', head=(0.02, 0.05, 0.1),
         mug=True, left_pose=POINT, left_palm=(0, 0.4, 1), right_pose=(50, 60, 40))


# ---------- 2. The trip ----------


def outside(roll=0, shift=(0, 0, 0)):
    g = Group(shift)
    g.root.rotation_euler = (0, math.radians(roll), 0)
    return g


@shot('2a')
def liftoff():
    cabin()
    eyes = Eyes((0, 0, 1.4), (0, 1.2, 1.27), 92, roll=-3)
    sky(0xF3AE72, 0x6E9CC4, 1.1)
    g = outside(11)
    g.box('towerA', (0, 700, -132), (3000, 1400, 2), 0)
    city(g, 150, -130, 230, 21, 0.4)
    # Headquarters is the tallest thing down there, naturally.
    g.box('cream', (24, 185, -78), (30, 30, 110), 0)
    g.box('navy', (24, 169, -36), (24, 1, 15), 0)
    g.text('paper', 'BCI', (24, 168, -36), 14, depth=0.3)
    for i in range(18):
        a = i * 2.4
        g.blob('smoke', (-26 + math.cos(a) * (6 + i * 0.8), 95 + math.sin(a) * 14, -62 + (i % 6) * 5), 7 + i % 5 * 1.6, i, 0.16, 2)
    light('SUN', (0, 0, 9), 3, 0xFFC28C, 0.02).rotation_euler = (math.radians(48), 0, math.radians(-50))
    for s, side in ((-1, 'left'), (1, 'right')):
        grip((s * 0.27, *BAR), (1, 0, 0), elbow(eyes, side, 0.42, 0.1, -0.62), (0, -0.2, 1), 'earth', side)


@shot('2b')
def suit_up():
    cabin()
    eyes = Eyes((0, 0, 1.4), (0, 1.2, 1.24), 90)
    sky(0x05060C, 0x05060C, 1, True)
    planet((4, 60, -5.5), 17, 'earth', 3, (0.4, 0.2, 0.5))
    light('SUN', (0, 0, 9), 4, 0xFFF2DD, 0.01).rotation_euler = (math.radians(58), 0, math.radians(38))
    # The helmet you are about to need, in your lap.
    h = Group(matrix=Matrix.Translation((0.0, 0.62, 1.055)) @ Euler((-0.55, 0, 0.18)).to_matrix().to_4x4() @ Matrix.Scale(0.8, 4))
    h.loft('rust', [(0, 0, -0.2, 0.17, 0.165), (0, 0, -0.15, 0.175, 0.17)], 12)
    h.loft('cream', [(0, 0, -0.16, 0.16, 0.16), (0, 0, -0.08, 0.2, 0.2), (0, 0, 0.03, 0.218, 0.222), (0, 0, 0.13, 0.19, 0.2), (0, 0, 0.2, 0.11, 0.12), (0, 0, 0.22, 0.04, 0.05)], 12)
    h.loft('visor', [(0, -0.06, -0.09, 0.14, 0.13), (0, -0.075, 0.0, 0.166, 0.168), (0, -0.07, 0.08, 0.155, 0.155), (0, -0.055, 0.13, 0.11, 0.11)], 12)
    for s in (-1, 1):
        h.tube('blue', (s * 0.2, 0.01, 0.0), (s * 0.24, 0.01, 0.0), 0.06, 0.052, 8, 0.006)
    palm(eyes, -0.235, 0.5, -0.245, (0.12, 0.6, 0.62), (-0.95, -0.1, 0.2), 'suit', 'left', curl=(14, 26, 20))
    palm(eyes, 0.235, 0.5, -0.245, (-0.12, 0.6, 0.62), (0.95, -0.1, 0.2), 'suit', 'right', curl=(14, 26, 20))


@shot('2c')
def mars_ahead():
    cabin()
    eyes = Eyes((0, 0.1, 1.42), (0.03, 1.2, 1.36), 88)
    sky(0x05060C, 0x05060C, 1, True)
    planet((-5, 60, -9), 23, 'mars', 6, (0.2, 0.3, 0.9))
    light('SUN', (0, 0, 9), 4.4, 0xFFEBD0, 0.01).rotation_euler = (math.radians(62), 0, math.radians(-42))
    palm(eyes, 0.3, 0.72, -0.27, (-0.25, 0.32, 0.9), (0.1, -0.95, 0.3), 'suit', 'right', curl=(3, 6, 4))


def hatch(sill=2.2, run=5.0):
    """Standing inside the drop ship's open hatch, looking down the ramp along +Y."""
    g = Group((0, 0, sill))
    g.box('gray', (0, -0.3, -0.05), (2.4, 2.6, 0.1), 0.01)
    for i in range(4):
        g.box('steel', (0, 0.0 + i * 0.25, 0.006), (1.2, 0.035, 0.016), 0.004)
    outline = [(-0.66, 0), (-0.66, 1.75), (-0.38, 2.16), (0.38, 2.16), (0.66, 1.75), (0.66, 0)]
    outer = [(-2.4, 0), (-2.4, 1.9), (-1.2, 3.4), (1.2, 3.4), (2.4, 1.9), (2.4, 0)]
    for y, color, a, b in ((0.78, 'cream', outline, outer),):
        points = [(x, y, z) for x, z in a] + [(x, y, z) for x, z in b]
        g.mesh(color, points, [(i, i + 1, 7 + i, 6 + i) for i in range(5)])
    frame = [(x * 1.13, z * 1.04) for x, z in outline]
    points = [(x, y, z) for y in (0.68, 0.98) for ring in (outline, frame) for x, z in ring]
    faces = []
    for i in range(5):
        faces += [(i, i + 1, 7 + i, 6 + i), (12 + i, 13 + i, 19 + i, 18 + i), (i, i + 1, 13 + i, 12 + i), (6 + i, 7 + i, 19 + i, 18 + i)]
    g.mesh('rust', points, faces)
    g.box('warm', (0, 0.66, 2.02), (0.5, 0.04, 0.05), 0.01)
    g.box('gray', (0.92, 0.72, 1.35), (0.2, 0.1, 0.34), 0.015)
    g.tube('lamp', (0.92, 0.665, 1.42), (0.92, 0.64, 1.42), 0.035, 0.03, 8)
    g.tube('redlamp', (0.92, 0.665, 1.28), (0.92, 0.64, 1.28), 0.035, 0.03, 8)
    slope = Group((0, 0.95, sill), math.pi)
    ramp(slope, (0, 0, -0.02), sill - 0.1, run, 1.5)
    light('AREA', (0, -0.6, sill + 2.3), 16, 0xFFDDB2, 0.8, (0, 0.7, sill + 1))
    return g


@shot('2d')
def hatch_opens():
    depot = Vector((5.5, 25, 0))
    mars((0, 8), depot, keep=((0, 5, 7),))
    landfall(depot, facing((5.5, 25), (0, 2)))
    hatch()
    mars_light((-0.75, -0.2, 0.55))
    eyes = Eyes((0, -0.05, 3.85), (0.75, 8, 2.35), 80)
    palm(eyes, -0.43, 0.7, -0.09, (0.1, 0.35, 0.93), (-0.45, -0.88, 0.1), 'suit', 'left', curl=(16, 34, 26))


@shot('2e')
def first_steps():
    depot = Vector((3, 38, 0))
    mars((0, 6), depot, keep=((0, 5, 6), (0, -4, 8)), seed=8)
    landfall(depot, facing((3, 38), (0, 0)))
    mars_light((0.12, -0.9, 0.34), 5)
    eyes = Eyes((0, 0, 1.85), (0.1, 6, 0.55), 80)
    # You, and somebody else, seen only as shadows on the dust.
    for body in (contractor((0, -0.12, 0.2), math.pi), ledger((-1.02, 0.95, 0.2), math.pi, left=(0.62, -0.1, 0.85))):
        hide(body)


def hide(group):
    """Keeps the shadow, drops the picture."""
    for child in group.root.children_recursive:
        child.visible_camera = child.visible_glossy = False
        child.visible_diffuse = False


@shot('2f')
def rocket_leaves():
    mars((0, 8), None, keep=((0, 18, 14),), seed=11)
    mars_light((-0.7, -0.4, 0.55))
    eyes = Eyes((0, 0, 1.85), (2.6, 17, 7.9), 86)
    tilt = Matrix.Translation((4.2, 22, 13.5)) @ Euler((0.1, 0.26, 0.25)).to_matrix().to_4x4()
    rocket((0, 0, 0), kind='drop', burn=5.5, matrix=tilt)
    g = Group()
    # A thin rising trail over a wide, low skirt of kicked-up dust.
    for i in range(13):
        t = i / 12
        spot = Vector((1.6 + 2.0 * t * t + math.sin(i * 2.2) * 0.25, 22 + math.cos(i * 2.2) * 0.3, 0.8 + t * 7.4))
        g.blob('smoke', spot, 1.05 - t * 0.62, i, 0.17, 2)
    for i in range(26):
        a, r = i * 2.4, 1.2 + i * 0.27
        g.blob('dust' if i % 3 else 'smoke', (1.5 + math.cos(a) * r, 22 + math.sin(a) * r * 0.7, 0.4), (1.2 - i * 0.022, 1.1, 0.95 - i * 0.027), i, 0.17, 2)
    light('POINT', (3.7, 20.5, 9.5), 1500, 0xFF9A45, 0.8)
    palm(eyes, 0.23, 0.52, -0.1, (-0.1, 0.62, 0.72), (0.12, -0.72, 0.65), 'suit', 'right', curl=OPEN)


# ---------- 3. Ledger ----------


@shot('3a')
def turn_around():
    depot = Vector((-9, 24, 0))
    mars((0, 6), depot, keep=((0, 3, 5),), seed=8)
    landfall(depot, facing((-9, 24), (0, 0)))
    mars_light((-0.7, -0.5, 0.55))
    eyes = Eyes((0, 0, 1.85), (0.0, 2.0, 1.02), 80)
    at = (0.1, 1.85, 0.2)
    ledger(at, facing(at, (0, 0)), 'open', left=(0.52, -0.2, 0.22))


@shot('3b')
def introduces_himself():
    depot = Vector((-8, 24, 0))
    mars((0, 6), depot, keep=((0, 3, 5),), seed=8)
    landfall(depot, facing((-8, 24), (0, 0)))
    mars_light((-0.7, -0.5, 0.55))
    eyes = Eyes((-0.2, -0.35, 1.7), (-0.1, 1.9, 1.02), 72)
    at = (0.15, 1.75, 0.2)
    ledger(at, facing(at, (-0.2, -0.35)) - 0.12, 'happy', right=(-0.62, -0.14, 0.78), left=(0.5, -0.24, 0.16), tilt=0.05)


def blueprint(eyes):
    """A site plan that is the site, all of it."""
    x, y, z = eyes.way(1, 0, 0), eyes.way(0, 0.42, 0.9), eyes.way(0, -0.9, 0.42)
    g = Group(matrix=axes(eyes.point(0.13, 0.56, -0.035), x, y, z) @ Matrix.Scale(0.86, 4))
    points, faces, n = [], [], 9
    for i in range(n + 1):
        for j in (0, 1):
            across = i / n - 0.5
            points.append((across * 0.78, (j - 0.5) * 0.43, 0.001 * math.cos(across * 9)))
    faces = [(i * 2, i * 2 + 2, i * 2 + 3, i * 2 + 1) for i in range(n)]
    g.mesh('plan', points, faces)

    def line(a, b, wide=0.0011):
        lift = lambda p: Vector((p[0], p[1], 0.001 * math.cos(p[0] / 0.78 * 9) + 0.0007))
        a, b = lift(a), lift(b)
        side = Vector((a.y - b.y, b.x - a.x, 0)).normalized() * wide
        g.mesh('planline', [a - side, a + side, b + side, b - side], [(0, 1, 2, 3)])

    # Mars as a globe of hexagons, drawn flat. No part of it is left out.
    middle, radius, cell = Vector((-0.12, 0.0)), 0.165, 0.17
    drawn = set()
    for q in range(-11, 12):
        for r in range(-11, 12):
            cx, cy = cell * math.sqrt(3) * (q + r / 2), cell * 1.5 * r
            corners = [(cx + cell * math.cos(TAU * (k + 0.5) / 6), cy + cell * math.sin(TAU * (k + 0.5) / 6)) for k in range(6)]
            for k in range(6):
                a, b = corners[k], corners[(k + 1) % 6]
                if max(math.hypot(*a), math.hypot(*b)) > TAU / 4:
                    continue
                key = tuple(sorted(((round(a[0], 3), round(a[1], 3)), (round(b[0], 3), round(b[1], 3)))))
                if key in drawn:
                    continue
                drawn.add(key)
                flat = [middle + Vector(p) / max(math.hypot(*p), 1e-6) * math.sin(math.hypot(*p)) * radius for p in (a, b)]
                line(*flat, 0.0007)
    for k in range(40):
        a, b = TAU * k / 40, TAU * (k + 1) / 40
        line(middle + Vector((math.cos(a), math.sin(a))) * radius, middle + Vector((math.cos(b), math.sin(b))) * radius, 0.0016)
    for a, b in (((-0.37, -0.2), (0.37, -0.2)), ((-0.37, 0.2), (0.37, 0.2)), ((-0.37, -0.2), (-0.37, 0.2)), ((0.37, -0.2), (0.37, 0.2)), ((0.09, 0.2), (0.09, -0.2)), ((0.09, 0.085), (0.37, 0.085))):
        line(a, b)
    top = 0.0019
    g.text('planline', 'SITE PLAN', (0.23, 0.148, top), 0.06, (0, 0, 0), 0)
    g.text('planline', 'SHEET 1 OF 1', (0.23, 0.108, top), 0.027, (0, 0, 0), 0, bold=False)
    g.text('planline', 'AREA TO BE SWEPT', (0.23, 0.05, top), 0.031, (0, 0, 0), 0, bold=False)
    g.text('planline', 'ALL OF IT', (0.23, 0.005, top), 0.062, (0, 0, 0), 0)
    g.text('planline', 'CREW', (0.23, -0.058, top), 0.031, (0, 0, 0), 0, bold=False)
    g.text('planline', '1', (0.23, -0.108, top), 0.078, (0, 0, 0), 0)
    g.tube('orange', (-0.142, 0.012, 0.002), (-0.142, 0.012, 0.007), 0.0055, 0.0055, 10)
    line((-0.142, 0.012), (-0.262, 0.165), 0.001)
    g.text('planline', 'YOU ARE HERE', (-0.305, 0.176, top), 0.025, (0, 0, 0), 0)


@shot('3c')
def whole_planet():
    depot = Vector((-10, 25, 0))
    mars((0, 6), depot, keep=((0, 3, 5),), seed=8)
    landfall(depot, facing((-10, 25), (0, 0)))
    mars_light((-0.7, -0.5, 0.55))
    eyes = Eyes((0, 0, 1.85), (0.0, 2.0, 1.12), 84)
    at = (-0.98, 1.62, 0.2)
    ledger(at, facing(at, (0, 0)), 'happy', left=(0.6, -0.3, 0.5))
    blueprint(eyes)
    palm(eyes, -0.225, 0.47, -0.175, (0.42, 0.62, 0.5), (-0.55, -0.5, 0.65), 'suit', 'left', curl=(20, 42, 34), thumb=(-0.03, 0.05, -0.02))
    palm(eyes, 0.5, 0.47, -0.185, (-0.42, 0.62, 0.5), (0.55, -0.5, 0.65), 'suit', 'right', curl=(20, 42, 34), thumb=(-0.03, 0.05, -0.02))


@shot('3d')
def um_no():
    depot = Vector((-20, 44, 0))
    mars((0, 14), depot, rocks=150, keep=((0, 3, 7), (0, 12, 4)), seed=15)
    landfall(depot, facing((-20, 44), (0, 0)))
    mars_light((-0.85, 0.15, 0.36), 4.6)
    Eyes((0, 0, 1.85), (0.5, 20, 1.6), 86)
    at = (-1.75, 3.2, 0.2)
    ledger(at, facing(at, (6, 14)), 'open', left=(0.55, -0.1, 0.1), right=(-0.6, -0.5, 0.62))


@shot('3e')
def career_choice():
    depot = Vector((-8, 24, 0))
    mars((0, 6), depot, keep=((0, 3, 5),), seed=8)
    landfall(depot, facing((-8, 24), (0, 0)))
    mars_light((-0.7, -0.5, 0.55))
    eyes = Eyes((0, 0, 1.8), (0.0, 1.6, 0.96), 74)
    at = (0.28, 1.55, 0.2)
    turn = facing(at, (0, 0))

    def offer(g, spot):
        toothbrush(g, spot + Vector((0, -0.02, 0.05)), (0.1, -0.2, 1), (0, 1, 0), 1.25)

    ledger(at, turn, 'right', right=(-0.52, -0.46, 0.5), left=(0.5, -0.1, 0.1), holds=offer, tilt=-0.05)
    palm(eyes, -0.21, 0.5, -0.24, (0.35, 0.86, 0.2), (-0.12, 0.2, -0.95), 'suit', 'left', curl=OPEN)


def stroke(x, y):
    """One pass with a toothbrush. It is not a wide brush."""
    side = (0.44 - abs(x - 0.02 - 0.1 * math.sin(y * 1.6))) / 0.16
    ends = min(y - 1.7, 4.3 - y) / 0.2
    return max(0, min(1, side, ends))


def play(eyes):
    """The toothbrush as the player holds it in the game."""
    root = eyes.point(0.27, 0.52, -0.185)
    way = eyes.way(-0.42, 0.86, 0.02)
    toothbrush(Group(), root, way, eyes.way(0.1, 0, 1), 1.35)
    grip(root - way * 0.03, way, elbow(eyes, 'right', 0.52, 0.1, -0.44), eyes.way(0.35, 0, 1), 'suit', 'right')


@shot('3f')
def get_started():
    depot = Vector((-17, 30, 0))
    mars((0, 4), depot, swept=stroke, cell=0.13, half=11, rocks=90, keep=((0, 3, 5),), seed=8)
    landfall(depot, facing((-17, 30), (0, 0)))
    mars_light((-0.7, -0.5, 0.55))
    eyes = Eyes((0, 0, 1.85), (0.15, 4.6, 0.85), 82)
    at = (-1.9, 4.3, 0.2)
    ledger(at, facing(at, (0, 0)), 'open', right=(-0.58, -0.2, 0.62))
    play(eyes)


# ---------- 4. Joining a friend ----------


@shot('4a')
def guest_arrives():
    mars((0, 0), Vector((0, 0, 0)), seed=8, rocks=60)
    landfall()
    mars_light((-0.6, -0.5, 0.6))
    Eyes((0.3, -4.9, 1.82), (0.0, 3.0, 1.62), 82)
    at = (-1.15, -0.6, 0.12)
    ledger(at, facing(at, (0.3, -4.9)) + 0.65, 'left', dock=True)


@shot('4b')
def guest_welcome():
    mars((0, 0), Vector((0, 0, 0)), seed=8, rocks=60)
    landfall()
    mars_light((-0.6, -0.5, 0.6))
    eyes = Eyes((-0.55, -2.55, 1.75), (-0.75, 0.0, 0.62), 72)
    at = (-0.75, -0.7, 0.12)
    ledger(at, facing(at, (-0.55, -2.55)), 'happy', right=(-0.6, -0.16, 0.76))


@shot('4c')
def slow_janitor():
    def patch(x, y):
        return max(0, min(1, (1.15 - math.hypot(x - 1.15, (y + 17.2) * 0.8)) / 0.3))

    mars((0, -14), Vector((0, 0, 0)), swept=patch, seed=8, cell=0.22, half=14, rocks=110, keep=((0, -16, 7),))
    landfall()
    mars_light((-0.75, -0.1, 0.5))
    eyes = Eyes((0.25, -6.6, 1.82), (0.15, -16, 1.05), 74)
    contractor((1.25, -16.6, 0.03), 2.5, right=(-0.2, -0.62, 0.32), left=(0.25, -0.35, 0.55), lean=0.6, kneel=True,
               hold=lambda b, spot: toothbrush(b, spot, (0.1, -0.9, -0.35), (0, 0.2, 1), 1.5))
    at = (-0.85, -9.3, 0.1)
    ledger(at, facing(at, (0.25, -6.6)), 'flat', right=(-0.6, 0.1, 0.62))


# ---------- 5. The ride home ----------


def pad(at):
    g = Group(at)
    g.loft('gray', [(0, 0, -0.6, 4.6, 4.6), (0, 0, 0.25, 4.6, 4.6), (0, 0, 0.35, 4.4, 4.4)], 14)
    g.loft('steel', [(0, 0, 0.3, 3.2, 3.2), (0, 0, 0.62, 3.0, 3.0)], 14)
    for i in range(14):
        a = TAU * i / 14
        g.box('yellow' if i % 2 else 'ink', (math.cos(a) * 4.05, math.sin(a) * 4.05, 0.36), (0.45, 1.2, 0.03), 0.005, (0, 0, a))
    # Stairs and a gantry to the hatch.
    for x in (2.1, 3.3):
        for y in (-0.7, 0.7):
            g.box('steel', (x, y - 1.6, 3.6), (0.14, 0.14, 7.0), 0.02)
    for z in (1.6, 3.2, 4.8, 6.4):
        g.box('steel', (2.7, -1.6, z), (1.3, 1.5, 0.1), 0.015)
        g.box('rust', (2.7, -2.32, z + 0.55), (1.3, 0.06, 0.08), 0.01)
    g.box('cream', (2.7, -1.6, 7.0), (1.5, 1.7, 0.25), 0.04)
    g.box('warm', (2.7, -2.47, 6.9), (0.8, 0.04, 0.08), 0.01)
    return g


@shot('5a')
def mars_is_clean():
    depot = Vector((-13, 27, 0))
    mars((0, 6), depot, clean=True, keep=((0, 3, 5), (4, 17, 8)), seed=8)
    landfall(depot, facing((-13, 27), (0, 0)))
    pad((4.4, 18, 0))
    rocket((4.4, 18, 0.35), facing((4.4, 18), (0, 0)), 'earth', door=True)
    mars_light((-0.7, -0.5, 0.55))
    Eyes((0, 0, 1.85), (1.0, 14, 4.6), 92)
    at = (-1.9, 9.6, 0.05)
    ledger(at, facing(at, (0, 0)), 'happy', left=(0.62, -0.1, 0.8))


@shot('5b')
def goodbye():
    depot = Vector((-9, 24, 0))
    mars((0, 8), depot, clean=True, keep=((0, 8, 7),), seed=8)
    landfall(depot, facing((-9, 24), (0, 0)))
    hatch(2.6, 5.4)
    mars_light((-0.7, -0.3, 0.55))
    eyes = Eyes((0, 0.35, 4.25), (0.0, 7.2, 1.75), 82)
    at = (-0.55, 7.2, 0.05)
    ledger(at, facing(at, (0, 0.4)), 'happy', right=(-0.6, -0.1, 0.85))
    palm(eyes, 0.3, 0.55, -0.1, (-0.12, 0.3, 0.95), (0.05, -0.97, 0.2), 'suit', 'right', curl=OPEN)


@shot('5c')
def clean_from_above():
    cabin(True)
    eyes = Eyes((0, 0, 1.4), (0, 1.2, 1.27), 92)
    sky(0x05060C, 0x05060C, 1, True)
    planet((3, 60, -10), 24, 'clean', 6, (0.2, 0.3, 0.9))
    light('SUN', (0, 0, 9), 4.4, 0xFFEBD0, 0.01).rotation_euler = (math.radians(62), 0, math.radians(-42))
    for s, side in ((-1, 'left'), (1, 'right')):
        grip((s * 0.3, *BAR), (1, 0, 0), elbow(eyes, side, 0.42, 0.1, -0.62), (0, -0.2, 1), 'suit', side)


@shot('5d')
def earth_ahead():
    cabin(True)
    eyes = Eyes((0, 0.1, 1.42), (-0.03, 1.2, 1.4), 88)
    sky(0x05060C, 0x05060C, 1, True)
    planet((4, 60, -6), 20, 'earth', 3, (0.4, 0.2, 0.5))
    light('SUN', (0, 0, 9), 4.2, 0xFFF2DD, 0.01).rotation_euler = (math.radians(58), 0, math.radians(38))


# ---------- 6. Super Senior Janitor ----------


@shot('6a')
def congratulations():
    boss_office()
    Eyes((-0.15, 0.7, 1.62), (0.2, 4.2, 1.28), 78)
    at = (0.15, 3.35, 0)
    boss(at, facing(at, (-0.15, 0.7)), left=(0.56, -0.3, 1.28), right=(-0.56, -0.3, 1.28), mood='proud', left_pose=OPEN, right_pose=OPEN, left_palm=(0.3, 0.75, -0.5), right_palm=(-0.3, 0.75, -0.5))


@shot('6b')
def name_tag():
    boss_office()
    eyes = Eyes((0.0, 1.7, 1.6), (0.1, 3.4, 1.16), 72, focus=0.56)
    at = (0.12, 3.05, 0)
    boss(at, facing(at, (0, 1.7)), left=(0.3, -0.12, 0.95), right=(-0.12, -0.46, 1.16), mood='proud', head=(0.12, 0, 0), right_pose=OPEN, right_palm=(0, 0.2, -1))
    palm(eyes, 0.13, 0.4, -0.185, (-0.45, 0.72, 0.42), (0.3, 0.5, -0.8), 'earth', 'right', curl=(16, 26, 18))
    # The tag, turned so you can read it.
    x, y, z = eyes.way(1, 0.05, 0.05), eyes.way(0, 0.35, 0.93), eyes.way(0, -0.93, 0.35)
    t = Group(matrix=axes(eyes.point(0.015, 0.47, -0.035), x, y, z))
    t.box('white', (0, 0, 0), (0.235, 0.12, 0.008), 0.004)
    t.box('rust', (0, 0.043, 0.002), (0.235, 0.034, 0.008), 0.003)
    t.text('white', 'BCI', (-0.088, 0.043, 0.008), 0.03, (0, 0, 0), 0)
    t.text('ink', 'PLAYER', (0, 0.004, 0.006), 0.044, (0, 0, 0), 0)
    t.text('ink', 'SUPER SENIOR JANITOR', (0, -0.036, 0.006), 0.0275, (0, 0, 0), 0)


@shot('6c')
def twenty_an_hour():
    boss_office()
    Eyes((0.0, 1.75, 1.62), (0.12, 3.4, 1.4), 70)
    at = (0.12, 3.15, 0)
    boss(at, facing(at, (0, 1.75)), left=(0.27, -0.2, 1.02), right=(-0.34, -0.25, 1.56), mood='proud', head=(-0.08, 0, 0), right_pose=POINT, right_palm=(0.2, 1, 0.1), left_palm=(0.5, -1, 0))


@shot('6d')
def long_look():
    boss_office()
    Eyes((0.02, 2.2, 1.6), (0.1, 3.3, 1.57), 58, focus=0.95)
    at = (0.12, 3.15, 0)
    boss(at, facing(at, (0.02, 2.2)), mood='blank', head=(0.02, 0.03, 0))


@shot('6e')
def back_to_mars():
    boss_office()
    Eyes((1.35, 1.5, 1.62), (3.1, 3.35, 1.55), 76)
    at = (2.35, 3.35, 0)
    boss(at, facing(at, (1.35, 1.5)), left=(0.58, 0.02, 1.62), right=(-0.3, -0.12, 1.0), mood='sly', head=(0, 0, 0.12), left_pose=POINT, left_palm=(0, 0.4, 1))


# ---------- 7. Back to work ----------


@shot('7a')
def credits():
    cabin()
    Eyes((0, 0.1, 1.42), (0.42, 1.2, 1.4), 88)
    sky(0x05060C, 0x05060C, 1, True)
    planet((-1, 60, -13), 23, 'clean', 6, (0.2, 0.3, 0.9))
    light('SUN', (0, 0, 9), 4.4, 0xFFEBD0, 0.01).rotation_euler = (math.radians(62), 0, math.radians(-42))


@shot('7b')
def ledger_waiting():
    depot = Vector((5.5, 25, 0))
    mars((0, 8), depot, clean=True, keep=((0, 5, 7),))
    landfall(depot, facing((5.5, 25), (0, 2)))
    hatch()
    mars_light((-0.75, -0.2, 0.55))
    Eyes((0, 0.2, 3.85), (0.35, 7, 1.75), 80)
    at = (-0.45, 6.9, 0.05)
    ledger(at, facing(at, (0, 0.2)), 'happy', right=(-0.6, -0.16, 0.8))


@shot('7c')
def play_continues():
    depot = Vector((-17, 30, 0))
    mars((0, 4), depot, clean=True, rocks=90, keep=((0, 3, 5),), seed=8)
    landfall(depot, facing((-17, 30), (0, 0)))
    mars_light((-0.7, -0.5, 0.55))
    eyes = Eyes((0, 0, 1.85), (0.15, 6, 1.35), 80)
    at = (-1.6, 3.9, 0.05)
    ledger(at, facing(at, (0, 0)), 'flat', left=(0.56, -0.2, 0.5))
    play(eyes)


# ---------- Reference pictures ----------


@shot('ref-office')
def office_picture():
    office()
    pile((0.6, 3.6, 0), 0.75, 0.22, 2)
    litter((0.5, 3.5, 0), 1.6, 110)
    broom((1.65, 3.0, 1.3), (0.95, 3.3, 0.12))
    Eyes((3.4, -1.6, 1.7), (-0.7, 6.0, 1.0), 78)


@shot('ref-boss-office')
def boss_office_picture():
    boss_office()
    Eyes((-2.2, -0.9, 1.75), (0.7, 4.8, 1.15), 80)


@shot('ref-boss')
def boss_picture():
    g = Group()
    g.box('steel', (0, 4, 0.0), (30, 14, 0.02), 0)
    g.box('steel', (0, 5, 5), (30, 0.1, 12), 0)
    sky(0x9A9A9C, 0x9A9A9C, 0.6)
    light('AREA', (-3, -3.5, 4), 330, 0xFFF1DC, 3, (0, 0, 1))
    light('AREA', (3.5, -2, 2.4), 90, 0xDCE9FF, 2, (0, 0, 1))
    boss((-0.95, 0, 0.01), 0, left=(0.2, -0.3, 1.06), right=(-0.26, -0.33, 1.2), mug=True, board=True, right_pose=(50, 60, 40))
    boss((0.05, 0, 0.01), 0.75, left=(0.5, -0.3, 1.28), right=(-0.5, -0.3, 1.28), mood='proud', left_pose=OPEN, right_pose=OPEN, left_palm=(0.3, 0.75, -0.5), right_palm=(-0.3, 0.75, -0.5))
    boss((1.0, 0, 0.01), -TAU / 4, mood='blank')
    Eyes((0, -4.4, 1.25), (0, 0, 0.93), 42)


@shot('ref-ledger')
def ledger_picture():
    g = Group()
    g.box('steel', (0, 4, 0.0), (30, 14, 0.02), 0)
    g.box('steel', (0, 5, 5), (30, 0.1, 12), 0)
    sky(0x9A9A9C, 0x9A9A9C, 0.6)
    light('AREA', (-3, -3.5, 4), 330, 0xFFF1DC, 3, (0, 0, 1))
    ledger((-1.5, 0, 0.01), 0.5, 'open', dock=True)
    ledger((0, 0, 0.01), 0.2, 'happy', right=(-0.62, -0.14, 0.78))
    ledger((1.4, 0, 0.01), -0.4, 'flat')
    Eyes((0, -4.6, 1.3), (0, 0, 0.72), 46)


def main():
    given = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    only = next((a.split('=')[1].split(',') for a in given if a.startswith('--only=')), None)
    draft = '--draft' in given
    for name, build in SHOTS.items():
        if only and not any(name.startswith(o) for o in only):
            continue
        start(draft)
        build()
        shoot(name)
        print('SHOT', name, flush=True)


main()
