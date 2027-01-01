# The places in the story: BCI headquarters, the boss's office, the cabin of a
# rocket, Landfall and the Mars around it.
import math
import random

from mathutils import Matrix, Vector, noise

from cast import ledger
from kit import TAU, Group, light, sky

LEFT, RIGHT, BACK = (TAU / 4, 0, TAU / 4), (TAU / 4, 0, -TAU / 4), (TAU / 4, 0, 0)
DOME = Vector((0, 0, 0))
DOME_R, SIDES = 9.0, 14


# ---------- Furniture ----------


def desk(at, turn=0, seed=0, buried=False):
    g = Group(at, turn)
    rng = random.Random(seed)
    g.box('cream', (0, 0, 0.73), (1.5, 0.72, 0.045), 0.012)
    for s in (-1, 1):
        g.box('steel', (s * 0.7, 0, 0.355), (0.05, 0.62, 0.71), 0.01)
    g.box('blue' if seed % 2 else 'rust', (0, 0.33, 0.95), (1.5, 0.045, 0.62), 0.012)
    g.box('cream', (0.46, 0.0, 0.42), (0.4, 0.6, 0.55), 0.012)
    for i in range(3):
        g.box('steel', (0.46, -0.31, 0.25 + i * 0.18), (0.14, 0.02, 0.02), 0.004)
    if buried:
        return g
    # A computer older than most of the staff.
    g.box('wall', (-0.2, 0.1, 0.93), (0.4, 0.36, 0.33), 0.03, top=(0.94, 0.8))
    g.box('glass', (-0.2, -0.085, 0.935), (0.31, 0.012, 0.23), 0.01)
    for i in range(4):
        g.box('screen', (-0.24 - rng.random() * 0.03, -0.093, 0.99 - i * 0.032), (0.12 + rng.random() * 0.08, 0.003, 0.009), 0.001)
    g.box('wall', (-0.2, -0.22, 0.765), (0.42, 0.15, 0.025), 0.008)
    for i in range(3 + seed % 3):
        g.box('paper', (0.42, 0.05, 0.763 + i * 0.022), (0.23, 0.3, 0.018), 0.002, (0, 0, rng.uniform(-0.2, 0.2)))
    g.tube('rust' if seed % 2 else 'blue', (0.17, -0.18, 0.752), (0.17, -0.18, 0.85), 0.037, 0.04, 9, 0.004)
    for i in range(4):
        g.box(rng.choice(['yellow', 'paper']), (-0.5 + i * 0.3, 0.302, 1.0 + rng.random() * 0.14),
              (0.09, 0.004, 0.09), 0, (0, rng.uniform(-0.15, 0.15), 0))
    chair((-0.15 + rng.uniform(-0.1, 0.2), -0.68), rng.uniform(-0.7, 0.7) + math.pi, g)
    return g


def chair(at, turn=0, parent=None, color='navy'):
    g = Group((at[0], at[1], 0), turn, parent)
    for i in range(5):
        a = TAU * i / 5
        g.tube('dark', (0, 0, 0.1), (math.cos(a) * 0.29, math.sin(a) * 0.29, 0.05), 0.024, 0.018, 6)
        g.tube('dark', (math.cos(a) * 0.29, math.sin(a) * 0.29, 0.0), (math.cos(a) * 0.29, math.sin(a) * 0.29, 0.055), 0.026, 0.026, 6)
    g.tube('steel', (0, 0, 0.08), (0, 0, 0.44), 0.028, 0.028, 7)
    g.box(color, (0, 0, 0.47), (0.48, 0.46, 0.09), 0.03)
    g.box('dark', (0, 0.24, 0.62), (0.06, 0.03, 0.3), 0.006)
    g.box(color, (0, 0.25, 0.84), (0.44, 0.07, 0.42), 0.03, (-0.12, 0, 0))
    return g


def plant(at, size=1, sad=True):
    g = Group(at)
    g.tube('rust', (0, 0, 0), (0, 0, 0.3 * size), 0.13 * size, 0.17 * size, 9, 0.01)
    g.tube('ink', (0, 0, 0.27 * size), (0, 0, 0.29 * size), 0.15 * size, 0.15 * size, 9)
    for i in range(9):
        a, tall = TAU * i / 9 + i, (0.55 + (i * 37 % 5) * 0.09) * size
        out = (0.34 if sad and i % 3 == 0 else 0.2) * size
        way = Vector((math.cos(a), math.sin(a), 0))
        side = Vector((-way.y, way.x, 0)) * 0.045 * size
        base, mid = Vector((0, 0, 0.28 * size)), way * out * 0.55 + Vector((0, 0, 0.28 * size + tall * 0.75))
        tip = way * out * 1.5 + Vector((0, 0, 0.28 * size + tall * (0.35 if sad and i % 3 == 0 else 1)))
        g.mesh('straw' if sad and i % 3 == 0 else 'leaf', [base - side * 0.3, base + side * 0.3, mid + side, mid - side, tip], [(0, 1, 2, 3), (3, 2, 4)])
    return g


def poster(g, at, size, rot, title, line, art, paint='blue'):
    """A framed company poster. The art is one of a few simple drawings."""
    p = Group(matrix=Matrix.Translation(at) @ Matrix.Rotation(rot, 4, 'Z'), parent=g)
    w, h = size
    p.box('darkwood', (0, 0, 0), (w + 0.07, 0.03, h + 0.07), 0.008)
    p.box(paint, (0, -0.012, 0), (w, 0.02, h), 0.002)
    p.text('paper', title, (0, -0.026, -h * 0.27), w * 0.17)
    p.text('paper', line, (0, -0.026, -h * 0.4), w * 0.088, bold=False)
    y, z = -0.026, h * 0.13
    if art == 'broom':
        p.box('wood', (0, y, z + w * 0.05), (w * 0.035, 0.006, w * 0.62), 0, (0, 0.5, 0))
        p.box('yellow', (-w * 0.16, y - 0.004, z - w * 0.24), (w * 0.3, 0.008, w * 0.13), 0, (0, 0.5, 0))
    elif art == 'mars':
        p.tube('orange', (0, y + 0.004, z), (0, y - 0.006, z), w * 0.31, w * 0.31, 14)
        p.tube('rust', (-w * 0.08, y - 0.004, z + w * 0.08), (-w * 0.08, y - 0.01, z + w * 0.08), w * 0.08, w * 0.08, 7)
        p.tube('rust', (w * 0.12, y - 0.004, z - w * 0.07), (w * 0.12, y - 0.01, z - w * 0.07), w * 0.06, w * 0.06, 7)
        p.box('paper', (w * 0.3, y - 0.004, z + w * 0.3), (w * 0.05, 0.006, w * 0.16), 0, (0, 0.7, 0))
    elif art == 'chart':
        for i in range(5):
            p.box('paper' if i < 4 else 'yellow', ((i - 2) * w * 0.15, y, z - w * 0.2 + w * (0.05 + i * i * 0.012)), (w * 0.1, 0.006, w * (0.1 + i * i * 0.024)), 0)
    elif art == 'mop':
        p.tube('paper', (0, y + 0.004, z), (0, y - 0.004, z), w * 0.3, w * 0.3, 12)
        p.box('wood', (0, y - 0.006, z + w * 0.05), (w * 0.03, 0.005, w * 0.34), 0)
        p.box('straw', (0, y - 0.006, z - w * 0.15), (w * 0.17, 0.006, w * 0.1), 0, top=(0.5, 1))
    return p


def clock(g, at, rot, hour=5.02):
    c = Group(matrix=Matrix.Translation(at) @ Matrix.Rotation(rot, 4, 'Z'), parent=g)
    c.tube('ink', (0, 0, 0), (0, -0.05, 0), 0.24, 0.24, 14, 0.01)
    c.tube('paper', (0, -0.045, 0), (0, -0.056, 0), 0.205, 0.205, 14)
    for i in range(12):
        a = TAU * i / 12
        c.box('ink', (math.sin(a) * 0.17, -0.06, math.cos(a) * 0.17), (0.012, 0.006, 0.034), 0, (0, a, 0))
    for turns, long, wide in ((hour / 12, 0.1, 0.02), (hour % 1, 0.15, 0.013)):
        a = TAU * turns
        c.box('rust' if long < 0.12 else 'ink', (math.sin(a) * long / 2, -0.066, math.cos(a) * long / 2), (wide, 0.006, long), 0, (0, a, 0))


def pile(at, wide, tall, seed=0, color='officedust'):
    """Office dust, with the things people drop."""
    g = Group(at)
    rng = random.Random(seed)
    points, faces, rows, sides = [], [], 7, 22
    for row in range(rows):
        r = row / (rows - 1)
        for i in range(sides):
            a = TAU * i / sides
            lump = 1 + 0.35 * noise.noise(Vector((math.cos(a) * 1.4, math.sin(a) * 1.4, seed * 3.3 + r)))
            z = tall * (0.5 + 0.5 * math.cos(math.pi * r)) * (1 + 0.5 * noise.noise(Vector((a * 2, r * 5, seed)))) if row < rows - 1 else 0
            points.append((math.cos(a) * wide * r * lump, math.sin(a) * wide * 0.75 * r * lump, z))
    for row in range(rows - 1):
        for i in range(sides):
            a, b, c, d = row * sides + i, row * sides + (i + 1) % sides, (row + 1) * sides + (i + 1) % sides, (row + 1) * sides + i
            faces += [(a, b, c), (a, c, d)]
    g.mesh(color, points, faces, colors=['officedust', 'officedust2'], pick=lambda f: rng.random() < 0.35)
    return g


def litter(at, spread, count, seed=3):
    g = Group(at)
    rng = random.Random(seed)
    for i in range(count):
        a, r = rng.random() * TAU, spread * rng.random() ** 0.6
        g.blob(rng.choice(['officedust', 'officedust2']), (math.cos(a) * r, math.sin(a) * r, 0.006), rng.uniform(0.006, 0.022), i, 0.3, 1)
    return g


def city(g, y, floor, count=70, seed=4, lit=0.35):
    """BCI's idea of a view."""
    rng = random.Random(seed)
    for i in range(count):
        x, far = rng.uniform(-170, 170), y + rng.uniform(0, 150)
        w, tall = rng.uniform(8, 18), rng.uniform(18, 75) * (1 + (far - y) / 300)
        g.box(rng.choice(['towerA', 'towerB']), (x, far, floor + tall / 2), (w, w, tall), 0)
        for k in range(int(tall / 5)):
            if rng.random() < lit:
                g.box('towerlit', (x + rng.uniform(-w * 0.2, w * 0.2), far - w / 2 - 0.1, floor + 3 + k * 4.6), (w * rng.uniform(0.2, 0.55), 0.2, 1.5), 0)


def window_wall(g, y, left, right, sill, head, top, bays, color='wall'):
    """A wall across the back of a room with a strip of windows in it."""
    wide, mid = right - left, (left + right) / 2
    g.box(color, (mid, y, sill / 2), (wide, 0.18, sill), 0)
    g.box(color, (mid, y, (head + top) / 2), (wide, 0.18, top - head), 0)
    g.box('cream', (mid, y - 0.13, sill + 0.01), (wide, 0.26, 0.05), 0.01)
    for i in range(bays + 1):
        g.box('cream', (left + wide * i / bays, y - 0.03, (sill + head) / 2), (0.1, 0.2, head - sill), 0.015)
    g.box('cream', (mid, y - 0.02, sill + (head - sill) * 0.68), (wide, 0.08, 0.05), 0.01)


# ---------- BCI headquarters ----------


def office(doors_open=False):
    """The open-plan floor at five in the afternoon. The player stands near the front, looking along +Y."""
    g = Group()
    for ix in range(-7, 7):
        for iy in range(-4, 12):
            g.box('tileA' if (ix + iy) % 2 else 'tileB', (ix + 0.5, iy + 0.5, -0.03), (0.992, 0.992, 0.06), 0.004)
    g.box('ink', (0, 4, -0.07), (14, 16, 0.02), 0)
    # Left wall: rust below the rail, cream panels above it.
    for x, side in ((-6.6, 1), (6.6, -1)):
        g.box('wall', (x, 4, 1.65), (0.16, 16, 3.3), 0)
        g.box('rust', (x + side * 0.09, 4, 0.5), (0.05, 16, 1.0), 0)
        g.box('darkwood', (x + side * 0.1, 4, 1.03), (0.08, 16, 0.07), 0.012)
        g.box('ink', (x + side * 0.1, 4, 0.07), (0.07, 16, 0.14), 0.01)
        for i in range(8):
            g.box('cream', (x + side * 0.085, -3 + i * 2, 2.1), (0.03, 0.07, 2.1), 0.008)
    window_wall(g, 10, -6.6, 2.0, 1.0, 2.75, 3.3, 5)
    g.box('rust', (-2.3, 9.89, 0.5), (8.6, 0.05, 0.96), 0)
    g.box('ink', (-2.3, 9.87, 0.07), (8.6, 0.05, 0.14), 0)
    g.box('wall', (2.28, 10, 1.65), (0.56, 0.18, 3.3), 0)
    g.box('wall', (5.9, 10, 1.65), (1.4, 0.18, 3.3), 0)
    g.box('wall', (3.9, 10, 2.95), (2.8, 0.18, 0.7), 0)
    g.box('rust', (5.9, 9.89, 0.5), (1.4, 0.05, 1.0), 0)
    # Double doors to the next room.
    for x in (2.54, 5.2):
        g.box('gray', (x, 9.95, 1.3), (0.14, 0.32, 2.6), 0.02)
    g.box('gray', (3.87, 9.95, 2.62), (2.8, 0.32, 0.14), 0.02)
    g.box('navy', (3.87, 9.8, 2.95), (1.9, 0.05, 0.36), 0.015)
    g.text('paper', 'ANNEX B', (3.87, 9.765, 2.95), 0.27)
    for s, hinge in ((1, 2.61), (-1, 5.13)):
        d = Group((hinge, 9.95, 0), s * (1.75 if doors_open else 0), g)
        d.box('blue', (s * 0.625, 0, 1.27), (1.23, 0.06, 2.52), 0.012)
        d.box('glass', (s * 0.86, -0.02, 1.7), (0.28, 0.06, 0.6), 0.01)
        d.box('steel', (s * 1.1, -0.05, 1.08), (0.05, 0.06, 0.34), 0.012)
        d.box('steel', (s * 0.625, -0.035, 0.18), (1.1, 0.02, 0.28), 0.004)
    # Ceiling tiles, with one light that has given up.
    g.box('cream', (0, 3, 3.34), (13.4, 14.4, 0.06), 0)
    for i in range(12):
        g.box('steel', (0, -3 + i * 1.2, 3.3), (13.2, 0.03, 0.03), 0)
    for i in range(11):
        g.box('steel', (-6 + i * 1.2, 3, 3.3), (0.03, 14, 0.03), 0)
    for i, (x, y) in enumerate(((-3.6, 1.8), (-3.6, 5.4), (0, 3.6), (0, 7.2), (3.6, 1.8), (3.6, 5.4))):
        dead = i == 2
        g.box('gray' if dead else 'panel', (x, y, 3.295), (1.1, 0.5, 0.03), 0)
        if not dead:
            light('AREA', (x, y, 3.24), 60, 0xFFF3E2, 1.1, (x, y, 0), 0.5)
    # Desks along the left, back to back.
    for i, (x, y) in enumerate(((-4.9, 3.0), (-2.75, 3.9), (-4.9, 5.7), (-2.75, 6.6), (-4.9, 8.3))):
        desk((x, y, 0), 0.02 * i, i)
    plant((-1.35, 9.3, 0), 1.5)
    # Wall furniture on the left.
    poster(g, (-6.46, 3.1, 2.05), (0.85, 1.15), TAU / 4, 'SWEEP HARDER', 'Promotions are out there. Somewhere.', 'broom')
    poster(g, (-6.46, 6.4, 2.05), (0.85, 1.15), TAU / 4, 'GROWTH', 'Yours not included.', 'chart', 'rust')
    # Right wall: cabinets, noticeboard, water cooler, clock.
    for i in range(4):
        y = 5.2 + i * 0.62
        g.box('steel', (6.2, y, 0.68), (0.62, 0.58, 1.36), 0.015)
        for k in range(4):
            g.box('gray', (5.885, y, 0.2 + k * 0.33), (0.02, 0.5, 0.29), 0.006)
            g.box('dark', (5.868, y, 0.24 + k * 0.33), (0.025, 0.16, 0.025), 0.004)
    for i in range(5):
        g.box('straw', (6.15, 5.3 + (i % 3) * 0.6, 1.47 + (i // 3) * 0.24), (0.42, 0.5, 0.23), 0.012, (0, 0, i * 0.3 - 0.4))
    g.box('cream', (6.2, 8.2, 0.52), (0.38, 0.38, 1.04), 0.03)
    g.tube('blue', (6.2, 8.2, 1.06), (6.2, 8.2, 1.42), 0.13, 0.155, 10, 0.02)
    poster(g, (6.46, 4.15, 2.0), (0.8, 1.1), -TAU / 4, 'BCI OFF-WORLD', 'Now hiring anyone.', 'mars', 'navy')
    clock(g, (3.0 - 0.72, 9.88, 2.5), 0)
    g.box('navy', (-2.3, 9.8, 3.02), (4.6, 0.05, 0.42), 0.015)
    g.text('paper', 'BIG CAPITALIST INCORPORATION', (-2.3, 9.765, 3.02), 0.3)
    # A sign that hangs where every desk can see it.
    sign = Group((-2.9, 4.0, 2.8), 0.4)
    for x in (-0.9, 0.9):
        sign.tube('steel', (x, 0, 0.2), (x, 0, 0.52), 0.012, 0.012, 6)
    sign.box('darkwood', (0, 0, 0), (2.24, 0.06, 0.46), 0.012)
    sign.box('paper', (0, -0.035, 0), (2.16, 0.02, 0.38), 0.004)
    sign.text('ink', 'DAYS SINCE LAST PROMOTION', (-0.36, -0.05, 0), 0.125)
    sign.box('ink', (0.76, -0.048, 0), (0.52, 0.014, 0.28), 0.006)
    sign.text('yellow', '4,015', (0.76, -0.06, 0), 0.235)
    # Copier, boxes and bins fill the edges of the room.
    g.box('wall', (0.75, 9.35, 0.5), (0.95, 0.66, 1.0), 0.03)
    g.box('gray', (0.75, 9.32, 1.04), (0.97, 0.68, 0.1), 0.02)
    g.box('screen', (0.98, 9.02, 0.9), (0.2, 0.02, 0.09), 0.004)
    g.box('paper', (0.1, 9.35, 0.68), (0.34, 0.4, 0.03), 0.004, (0, -0.2, 0))
    for x, y, z, w in ((-0.3, 9.45, 0.18, 0.5), (-0.33, 9.45, 0.52, 0.42), (5.9, 2.6, 0.2, 0.6), (5.95, 3.25, 0.18, 0.5), (5.9, 2.7, 0.58, 0.46)):
        g.box('straw', (x, y, z), (w, 0.44, 0.34), 0.012, (0, 0, (x + z) % 0.3 - 0.1))
    for x, y in ((-3.75, 2.6), (-1.7, 3.6), (-1.7, 6.3), (4.9, 7.2)):
        g.tube('navy', (x, y, 0), (x, y, 0.36), 0.12, 0.155, 9, 0.006)
        g.blob('paper', (x + 0.02, y, 0.37), 0.1, int(x * 9), 0.3, 1)
        g.blob('paper', (x + 0.3, y - 0.2, 0.04), 0.05, int(y * 9), 0.35, 1)
    # The rest of your equipment.
    bucket((4.7, 4.3, 0))
    wet_sign((2.0, 7.4, 0), -0.4)
    sky(0xF2A765, 0x7FA6C9, 1.15)
    city(g, 130, -78, 80, 8)
    light('SUN', (0, 0, 10), 2.6, 0xFFB777, 0.02, None).rotation_euler = (math.radians(-66), 0, math.radians(24))
    light('AREA', (-2.3, 9.6, 1.9), 130, 0xFFC38C, 8, (-1, 0, 0.6), 1.7)
    return g


def bucket(at):
    g = Group(at, 0.5)
    g.box('yellow', (0, 0, 0.24), (0.52, 0.36, 0.34), 0.02, top=(1.1, 1.1))
    g.box('dark', (0, 0, 0.405), (0.5, 0.33, 0.02), 0)
    g.box('gray', (0.14, 0, 0.5), (0.22, 0.38, 0.16), 0.015)
    for x in (-1, 1):
        for y in (-1, 1):
            g.tube('dark', (x * 0.2, y * 0.15 - 0.02, 0.045), (x * 0.2, y * 0.15 + 0.02, 0.045), 0.045, 0.045, 8)
    g.tube('wood', (-0.05, 0, 0.3), (0.36, 0.1, 1.55), 0.014, 0.014, 6)
    return g


def wet_sign(at, turn=0):
    g = Group(at, turn)
    for s in (-1, 1):
        g.box('yellow', (0, s * 0.12, 0.32), (0.32, 0.02, 0.66), 0.006, (s * 0.35, 0, 0), top=(0.7, 1))
    g.text('ink', 'WET', (0, -0.128, 0.42), 0.13, (TAU / 4 - 0.35, 0, 0))
    g.text('ink', 'ISH', (0, -0.168, 0.3), 0.13, (TAU / 4 - 0.35, 0, 0))
    return g


def annex():
    """The other huge room. Nobody has been in since the desks went under."""
    g = Group((3.87, 10.2, 0))
    g.box('officedust', (0, 22, -0.05), (30, 44, 0.1), 0)
    g.box('gray', (0, 44, 4), (30, 0.2, 8), 0)
    for s in (-1, 1):
        g.box('wall', (s * 13, 22, 4), (0.2, 44, 8), 0)
        for i in range(6):
            g.box('steel', (s * 6.5, 4 + i * 7.5, 4), (0.5, 0.5, 8), 0.03)
    g.box('gray', (0, 22, 8), (30, 44, 0.1), 0)
    rng = random.Random(9)
    for i in range(6):
        for x in (-3.5, 3.5):
            if (i, x) in ((1, 3.5), (4, -3.5)):
                continue
            y = 4 + i * 7
            g.box('panel', (x, y, 7.4), (2.4, 0.35, 0.08), 0)
            light('AREA', (3.87 + x, 10.2 + y, 7.3), 150, 0xFFE3BB, 2.4, (3.87 + x, 10.2 + y, 0), 0.6)
    # Dunes of it, with office furniture showing through.
    points, faces, nx, ny = [], [], 60, 90
    for iy in range(ny + 1):
        for ix in range(nx + 1):
            x, y = -13 + 26 * ix / nx + rng.uniform(-0.12, 0.12), 0.7 + 42 * iy / ny + rng.uniform(-0.12, 0.12)
            rise = min(1, iy / 14)
            hill = max(0, noise.noise(Vector((x * 0.21, y * 0.17, 5))) + 0.28) * 4.4 + noise.noise(Vector((x * 0.9, y * 0.9, 1))) * 0.25
            points.append((x, y, max(0.02, hill * rise + 0.12 * rise)))
    for iy in range(ny):
        for ix in range(nx):
            a = iy * (nx + 1) + ix
            faces += [(a, a + 1, a + nx + 2), (a, a + nx + 2, a + nx + 1)]
    g.mesh('officedust', points, faces, colors=['officedust', 'officedust2'], pick=lambda f: rng.random() < 0.3)
    for i, (x, y, z, tilt) in enumerate(((-2.0, 6.5, 0.35, 0.2), (2.6, 9, 0.7, -0.25), (-3.4, 14, 1.0, 0.3), (4.2, 17, 1.2, 0.1))):
        d = desk((x, y, z), i * 0.8, i, buried=True)
        d.root.parent = g.root
        d.root.rotation_euler = (tilt, tilt * 0.6, i * 0.8)
    c = chair((1.0, 5.2), 0.8, g, 'rust')
    c.root.location.z, c.root.rotation_euler = 0.3, (0.5, 0.4, 0.8)
    return g


def boss_office():
    """Nicer carpet, same company."""
    g = Group()
    g.box('carpet', (0, 3, -0.03), (9, 10, 0.06), 0)
    g.box('rug', (0.2, 3.6, 0.008), (4.6, 3.6, 0.02), 0.004)
    g.box('cream', (0, 3, 3.24), (9, 10, 0.06), 0)
    for x, side in ((-4.1, 1), (4.1, -1)):
        g.box('wall', (x, 3, 1.6), (0.16, 10, 3.2), 0)
        g.box('darkwood', (x + side * 0.09, 3, 0.52), (0.06, 10, 1.04), 0)
        for i in range(8):
            g.box('wood', (x + side * 0.125, -1.4 + i * 1.2, 0.53), (0.03, 0.95, 0.72), 0.012)
        g.box('wood', (x + side * 0.12, 3, 1.07), (0.1, 10, 0.07), 0.012)
    window_wall(g, 7, -4.1, 4.1, 0.95, 2.7, 3.2, 4)
    g.box('darkwood', (0, 6.89, 0.47), (8.2, 0.05, 0.92), 0)
    # The desk, big enough to say no from.
    g.box('darkwood', (0.35, 4.75, 0.77), (2.7, 1.05, 0.075), 0.02)
    g.box('wood', (0.35, 4.32, 0.39), (2.5, 0.06, 0.7), 0.012)
    for s in (-1, 1):
        g.box('darkwood', (0.35 + s * 1.12, 4.78, 0.38), (0.4, 0.9, 0.74), 0.016)
        g.box('darkwood', (0.35 + s * 0.42, 4.28, 0.39), (0.7, 0.03, 0.46), 0.012)
    g.box('navy', (0.35, 4.36, 0.86), (0.62, 0.09, 0.12), 0.015, (0.3, 0, 0))
    g.text('yellow', 'THE BOSS', (0.35, 4.302, 0.865), 0.1, (TAU / 4 + 0.3, 0, 0))
    for i in range(6):
        g.box('paper', (-0.55, 4.8, 0.82 + i * 0.024), (0.24, 0.32, 0.02), 0.002, (0, 0, (i * 37 % 5 - 2) * 0.07))
    g.box('dark', (1.3, 4.75, 0.84), (0.24, 0.26, 0.07), 0.015, (0.12, 0, -0.2))
    g.tube('dark', (1.18, 4.72, 0.91), (1.44, 4.68, 0.91), 0.028, 0.028, 7)
    # A small Mars, on a stand.
    g.tube('darkwood', (-0.05, 4.95, 0.8), (-0.05, 4.95, 0.86), 0.12, 0.08, 9)
    g.blob('orange', (-0.05, 4.95, 1.06), 0.19, 3, 0.02, 3, ['orange', 'rust'], lambda f: noise.noise(f.center * 9) > 0.12)
    g.ring('yellow', (-0.05, 4.95, 1.06), 0.205, 0.014, 0.014, 18)
    chair((0.5, 5.75), 0.1, None, 'rust')
    # Employees of the month: the same mop.
    for i in range(3):
        poster(g, (-3.98, 2.6 + i * 0.95, 1.95), (0.6, 0.8), TAU / 4, ('JANUARY', 'FEBRUARY', 'MARCH')[i], 'Employee of the month: Mop', 'mop', 'navy')
    poster(g, (3.98, 3.2, 1.95), (0.95, 1.25), -TAU / 4, 'BCI OFF-WORLD', 'Still hiring anyone.', 'mars', 'navy')
    g.box('darkwood', (3.6, 5.6, 0.95), (0.7, 1.5, 1.9), 0.02)
    for k in range(3):
        g.box('dark', (3.28, 5.6, 0.45 + k * 0.55), (0.1, 1.36, 0.46), 0)
        for i in range(8):
            tall = 0.28 + (i * 31 + k * 17) % 5 * 0.03
            g.box(('rust', 'navy', 'straw', 'leaf', 'cream')[(i * 3 + k) % 5], (3.24, 5.02 + i * 0.13, 0.24 + k * 0.55 + tall / 2), (0.16, 0.1, tall), 0.006)
    g.tube('yellow', (3.5, 5.3, 1.9), (3.5, 5.3, 2.05), 0.05, 0.08, 8)
    g.tube('yellow', (3.5, 5.3, 2.05), (3.5, 5.3, 2.24), 0.06, 0.12, 8)
    plant((-3.4, 6.2, 0), 1.7, False)
    g.box('panel', (0, 3.2, 3.2), (1.5, 0.6, 0.03), 0)
    light('AREA', (0, 2.6, 3.15), 105, 0xFFE8C6, 1.5, (0, 3.4, 0.9), 0.7)
    light('AREA', (-1.6, 0.2, 2.6), 60, 0xFFE2BE, 1.6, (0.2, 3.6, 1.3))
    sky(0xF6B271, 0x86A9C6, 1.2)
    city(g, 95, -72, seed=11)
    light('SUN', (0, 0, 10), 3, 0xFFB777, 0.02).rotation_euler = (math.radians(-62), 0, math.radians(-28))
    light('AREA', (0, 6.7, 1.9), 100, 0xFFC890, 7, (0, 0, 0.8), 1.6)
    return g


# ---------- Rocket cabin ----------


# The grab bar: metres ahead of you, metres up.
BAR = (0.8, 0.98)


def cabin(earth=False):
    """You sit at the origin with your eyes 1.35 m up. The porthole is straight ahead."""
    g = Group()
    wall, sides, hole = 1.2, 12, 0.47
    ring, outer = [], []
    for i in range(sides):
        a = TAU * (i + 0.5) / sides
        c, s = math.cos(a), math.sin(a)
        ring.append((c * hole, wall, 1.42 + s * hole))
        far = 1.75 / max(abs(c), abs(s))
        outer.append((c * far, wall, 1.42 + s * far))
    g.mesh('cream', ring + outer, [(i, (i + 1) % sides, sides + (i + 1) % sides, sides + i) for i in range(sides)])
    g.ring('steel', (0, wall - 0.03, 1.42), hole - 0.02, 0.1, 0.14)
    g.ring('rust', (0, wall - 0.005, 1.42), hole + 0.08, 0.05, 0.05)
    for i in range(sides):
        a = TAU * i / sides
        spot = Vector((math.cos(a) * (hole + 0.03), wall - 0.1, 1.42 + math.sin(a) * (hole + 0.03)))
        g.tube('gray', spot, spot + Vector((0, -0.022, 0)), 0.018, 0.015, 6)
    # Ribs and panels wrap around you.
    for s in (-1, 1):
        g.box('cream', (s * 1.22, 0.3, 1.4), (0.08, 2.2, 3.2), 0, (0, s * 0.1, 0))
        g.box('rust', (s * 1.0, wall - 0.05, 1.42), (0.13, 0.13, 3.4), 0.02)
        g.box('gray', (s * 0.84, wall - 0.06, 1.78), (0.17, 0.09, 0.4), 0.015)
        for k in range(3):
            glow = ('lamp', 'warm', 'redlamp')[(k + (s > 0)) % 3]
            g.tube(glow, (s * 0.84, wall - 0.105, 1.66 + k * 0.12), (s * 0.84, wall - 0.125, 1.66 + k * 0.12), 0.026, 0.022, 8)
        g.tube('steel', (s * 1.1, -0.4, 2.15), (s * 0.9, wall - 0.08, 2.05), 0.03, 0.03, 7)
    g.box('gray', (0, wall - 0.15, 0.71), (2.2, 0.3, 0.12), 0.02, (0.25, 0, 0))
    g.box('cream', (0, wall - 0.06, 0.48), (2.3, 0.12, 0.4), 0.02)
    g.box('navy', (0, wall - 0.075, 2.08), (0.94, 0.03, 0.13), 0.01)
    g.text('paper', 'RETURN TRIP NOT INCLUDED' if not earth else 'THANK YOU FOR FLYING BCI', (0, wall - 0.095, 2.08), 0.075)
    for s in (-1, 1):
        g.tube('steel', (s * 0.52, wall - 0.05, BAR[1]), (s * 0.52, BAR[0], BAR[1]), 0.017, 0.017, 7)
    g.tube('yellow', (-0.56, *BAR), (0.56, *BAR), 0.021, 0.021, 8)
    light('AREA', (0, -0.2, 2.5), 13, 0xFFE2BC, 1.0, (0, 0.9, 1.1))
    light('POINT', (0.75, 0.7, 1.3), 1.6, 0x7CC8FF, 0.1)
    return g


def planet(at, radius, kind, seed=1, turn=(0, 0, 0)):
    """A faceted world for the porthole. Clean Mars keeps its frost caps, so it is not a moon."""
    g = Group(at)
    g.root.rotation_euler = turn
    looks = {'earth': ['sea', 'land', 'ice'], 'mars': ['dust', 'rock', 'dust2', 'ice'], 'clean': ['bare', 'slab', 'bare2', 'ice']}[kind]

    def pick(face):
        way = face.center.normalized()
        land = noise.noise(way * 1.9 + Vector((seed, 0, 0))) + 0.4 * noise.noise(way * 5 + Vector((0, seed, 0)))
        if kind == 'earth':
            return 2 if abs(way.z) > 0.88 + land * 0.1 else int(land > 0.06)
        if abs(way.z) > 0.9 + land * 0.08:
            return 3
        return 1 if land > 0.2 else 2 if land < -0.16 else 0

    g.blob(looks[0], (0, 0, 0), radius, seed, 0.008, 5, looks, pick)
    if kind == 'earth':
        rng = random.Random(seed)
        for i in range(46):
            way = Vector((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, 0.7))).normalized()
            for k in range(3):
                off = (way + Vector((rng.gauss(0, 0.05), rng.gauss(0, 0.05), rng.gauss(0, 0.025)))).normalized()
                g.blob('ice', off * radius * 1.015, radius * rng.uniform(0.02, 0.05), i + k, 0.2, 1)
    return g


# ---------- Mars ----------


def mars(centre=(0, 0), depot=DOME, clean=False, swept=None, cell=0.42, half=26, rocks=70, seed=5, keep=()):
    """Dust from the depot's doorstep to the horizon. `swept` says how clean a spot is, 0 to 1."""
    g = Group()
    rng = random.Random(seed)
    curve = 9000

    def height(x, y):
        far = math.hypot(x - centre[0], y - centre[1])
        rise = 0.2 + 0.09 * noise.noise(Vector((x / 2.6, y / 2.6, seed))) + 0.35 * noise.noise(Vector((x / 17, y / 17, seed + 4)))
        rise = max(rise, 0.05) + min(1, max(0, far - 60) / 200) * 9 * noise.noise(Vector((x / 90, y / 90, 2)))
        if clean:
            rise *= 0.25
        if depot is not None and math.hypot(x - depot.x, y - depot.y) < DOME_R + 1.35:
            return -0.4
        clear = swept(x, y) if swept else 0
        rise = rise * (1 - clear) + clear * (0.012 + 0.012 * noise.noise(Vector((x * 3, y * 3, 0))))
        return rise - far * far / curve

    points, faces = [], []
    n = int(half * 2 / cell)
    for iy in range(n + 1):
        for ix in range(n + 1):
            x = centre[0] - half + ix * cell + rng.uniform(-0.3, 0.3) * cell
            y = centre[1] - half + iy * cell + rng.uniform(-0.3, 0.3) * cell
            points.append((x, y, height(x, y)))
    for iy in range(n):
        for ix in range(n):
            a = iy * (n + 1) + ix
            faces += [(a, a + 1, a + n + 2), (a, a + n + 2, a + n + 1)] if (ix + iy) % 2 else [(a, a + 1, a + n + 1), (a + 1, a + n + 2, a + n + 1)]
    looks = ['bare', 'bare2', 'bare', 'bare2'] if clean else ['dust', 'dust2', 'bare', 'bare2']

    def pick(face):
        low = swept and swept(face.center.x, face.center.y) > 0.72
        return (2 if low else 0) + (noise.noise(face.center * 0.55) + rng.uniform(-0.25, 0.25) > 0.12)

    g.mesh(looks[0], points, faces, colors=looks, pick=pick)
    # The same ground, coarser, all the way out.
    points, faces, rows, sides = [], [], 46, 150
    for row in range(rows):
        r = (half * 0.96) * (900 / half) ** (row / (rows - 1))
        for i in range(sides):
            a = TAU * (i + rng.uniform(-0.3, 0.3)) / sides
            x, y = centre[0] + math.cos(a) * r, centre[1] + math.sin(a) * r
            points.append((x, y, height(x, y) - (0.12 if row < 9 else 0)))
    for row in range(rows - 1):
        for i in range(sides):
            a, b = row * sides + i, row * sides + (i + 1) % sides
            faces += [(a, b, b + sides), (a, b + sides, a + sides)]
    g.mesh(looks[0], points, faces, colors=looks, pick=pick)

    for i in range(rocks):
        r, a = rng.uniform(7, 120) , rng.random() * TAU
        x, y = centre[0] + math.cos(a) * r, centre[1] + math.sin(a) * r
        if depot is not None and math.hypot(x - depot.x, y - depot.y) < DOME_R + 5:
            continue
        if any(math.hypot(x - kx, y - ky) < kr for kx, ky, kr in keep):
            continue
        size = rng.uniform(0.25, 0.75) * (1 + r / 26)
        boulder(g, (x, y, height(x, y)), size, i, clean)
    for i in range(17):
        a, r = TAU * (i + rng.uniform(-0.3, 0.3)) / 17, rng.uniform(300, 520)
        x, y, wide, tall = centre[0] + math.cos(a) * r, centre[1] + math.sin(a) * r, rng.uniform(28, 75), rng.uniform(26, 62)
        base = -r * r / curve - 6
        rings = [(x, y, base + tall * z, wide * w, wide * w * 0.7) for z, w in ((0, 1.35), (0.3, 1.0), (0.62, 0.86), (0.66, 0.74), (1, 0.66))]
        g.loft('mesa', rings, 11, 2.2, spin=rng.random())
    return g


def boulder(g, at, size, seed, clean=False):
    """A rock with dust banked against it, never underneath it."""
    x, y, z = at
    if not clean:
        g.blob('dust', (x, y, z - size * 0.2), (size * 1.7, size * 1.55, size * 0.42), seed + 50, 0.12, 2)
    g.blob('rock', (x, y, z + size * 0.32), (size, size * 0.85, size * 0.8), seed, 0.22, 1 if size < 0.6 else 2)


def mars_light(sun=(-0.6, -0.45, 0.62), power=4.2):
    sky(0xE3B088, 0xB9805A, 0.9)
    lamp = light('SUN', (0, 0, 50), power, 0xFFEBD3, 0.03)
    lamp.rotation_euler = (-Vector(sun)).to_track_quat('-Z', 'Y').to_euler()
    return lamp


def landfall(at=DOME, turn=0, inside=True, lamps=True):
    """The depot from models/landfall-ramp.jpg. The door faces -Y."""
    g = Group(at, turn)
    step = TAU / SIDES
    flat = DOME_R * math.cos(step / 2)
    wide = 2 * DOME_R * math.sin(step / 2)
    g.loft('slab', [(0, 0, -0.5, DOME_R + 1.5, DOME_R + 1.5), (0, 0, 0.05, DOME_R + 1.5, DOME_R + 1.5), (0, 0, 0.08, DOME_R + 1.4, DOME_R + 1.4)], SIDES)
    g.loft('gray', [(0, 0, 0.06, DOME_R, DOME_R), (0, 0, 0.12, DOME_R - 0.05, DOME_R - 0.05)], SIDES)
    for i in range(SIDES):
        a = -TAU / 4 + i * step
        n = Vector((math.cos(a), math.sin(a), 0))
        p = Group(n * flat, math.atan2(n.x, -n.y), g)
        door = i == 0
        if not door:
            p.box('cream', (0, 0, 0.72), (wide, 0.2, 1.3), 0)
            p.box('rust', (0, 0, 0.27), (wide, 0.32, 0.4), 0.02)
            p.box('cream', (0, 0, 3.4), (wide, 0.2, 0.9), 0)
            for s in (-1, 1):
                p.box('cream', (s * wide * 0.42, 0, 2.15), (wide * 0.17, 0.2, 1.7), 0)
            p.box('steel', (0, -0.02, 1.4), (wide * 0.7, 0.3, 0.09), 0.015)
            p.box('steel', (0, 0, 2.93), (wide * 0.7, 0.26, 0.09), 0.015)
        else:
            p.box('cream', (0, 0, 3.45), (wide, 0.2, 0.9), 0)
            for s in (-1, 1):
                p.box('cream', (s * wide * 0.41, 0, 1.6), (wide * 0.18, 0.2, 3.1), 0)
                p.box('rust', (s * wide * 0.41, 0, 0.27), (wide * 0.18, 0.32, 0.4), 0.02)
                p.box('ink', (s * 1.35, -1.0, 0.5), (0.2, 0.2, 0.9), 0.02)
                p.box('warm' if lamps else 'cream', (s * 1.35, -1.0, 1.0), (0.21, 0.21, 0.13), 0.02)
            p.box('rust', (0, -0.36, 4.28), (3.5, 0.14, 0.95), 0.03)
            p.box('cream', (0, -0.33, 4.28), (3.66, 0.12, 1.1), 0.03)
            p.box('rust', (0, -0.42, 4.28), (3.42, 0.08, 0.88), 0.02)
            p.text('white', 'LANDFALL', (0, -0.475, 4.3), 0.72)
        p.box('rust', (0, -0.02, 3.92), (wide * 1.03, 0.36, 0.3), 0.03)
        corner = -TAU / 4 + (i + 0.5) * step
        post = Vector((math.cos(corner), math.sin(corner), 0)) * (DOME_R + 0.02)
        g.box('steel', post + Vector((0, 0, 2.05)), (0.34, 0.34, 3.95), 0.03, (0, 0, corner))
    g.loft('cream', [(0, 0, 4.02, DOME_R + 0.28, DOME_R + 0.28), (0, 0, 5.0, DOME_R * 0.93, DOME_R * 0.93), (0, 0, 6.0, DOME_R * 0.74, DOME_R * 0.74),
                     (0, 0, 6.75, DOME_R * 0.47, DOME_R * 0.47), (0, 0, 6.95, DOME_R * 0.28, DOME_R * 0.28)], SIDES)
    g.loft('rust', [(0, 0, 6.92, DOME_R * 0.3, DOME_R * 0.3), (0, 0, 7.1, DOME_R * 0.27, DOME_R * 0.27), (0, 0, 7.18, 0.4, 0.4)], SIDES)
    g.tube('steel', (3.4, 1, 6.2), (3.4, 1, 7.4), 0.16, 0.16, 8)
    g.tube('cream', (3.4, 1, 7.3), (2.8, 0.2, 7.85), 0.12, 0.75, 10)
    if inside:
        hall(g)
    return g


def hall(g):
    """Shop counter, coffee, bunk, globe and noticeboard."""
    for x, y, s in ((5.6, 4.0, -0.95), (-5.6, 4.0, 0.95)):
        c = Group((x, y, 0.12), s, g)
        c.box('cream', (0, 0, 0.5), (2.6, 0.8, 1.0), 0.03)
        c.box('orange', (0, -0.02, 0.9), (2.66, 0.86, 0.14), 0.02)
        c.box('gray', (0, 0, 1.03), (2.72, 0.92, 0.07), 0.015)
        c.box('rust', (0, 0.1, 2.75), (2.5, 0.1, 0.5), 0.03)
        c.text('white', 'SHOP' if x > 0 else 'COFFEE', (0, 0.03, 2.76), 0.4)
        for sx in (-1, 1):
            c.box('steel', (sx * 1.15, 0.12, 1.75), (0.08, 0.08, 1.5), 0.01)
        if x > 0:
            for i, color in enumerate(('blue', 'yellow', 'orange')):
                c.box(color, (-0.8 + i * 0.75, 0.05, 1.22), (0.42, 0.34, 0.3), 0.03)
        else:
            c.box('steel', (-0.5, 0.05, 1.36), (0.6, 0.45, 0.6), 0.04)
            c.box('redlamp', (-0.32, -0.19, 1.52), (0.05, 0.02, 0.05), 0.005)
            for i in range(3):
                c.tube('blue' if i % 2 else 'cream', (0.25 + i * 0.22, -0.05, 1.07), (0.25 + i * 0.22, -0.05, 1.18), 0.045, 0.05, 8)
    g.tube('steel', (1.6, 6.3, 0.12), (1.6, 6.3, 0.8), 0.3, 0.09, 9)
    g.blob('dust', (1.6, 6.3, 1.45), 0.62, 2, 0.02, 3, ['dust', 'rock', 'bare'], lambda f: noise.noise(f.center * 2.4) > 0.16)
    g.ring('steel', (1.6, 6.3, 1.45), 0.67, 0.035, 0.035, 20)
    b = Group((-1.6, 7.0, 0.12), 0, g)
    for z in (0.45, 1.5):
        b.box('steel', (0, 0, z), (2.1, 0.9, 0.08), 0.015)
        b.box('blue', (0.1, 0, z + 0.13), (1.85, 0.82, 0.17), 0.05)
        b.box('white', (-0.78, 0, z + 0.19), (0.4, 0.62, 0.16), 0.05)
    for x in (-1, 1):
        for y in (-1, 1):
            b.box('steel', (x * 1.05, y * 0.45, 1.05), (0.07, 0.07, 2.1), 0.01)
    light('AREA', Vector(g.root.matrix_basis.translation) + Vector((0, 0.5, 3.75)), 640, 0xFFE2BC, 7, Vector(g.root.matrix_basis.translation))
