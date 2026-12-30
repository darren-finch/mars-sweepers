# The people and machines in the story: your hands, the boss, Ledger, the
# contractor other players see, and both rockets.
import math

from mathutils import Euler, Matrix, Vector

from kit import TAU, Group, axes

# glove, cuff, sleeve, stripe
WEAR = {
    'earth': ('yellow', 'yellow', 'work', 'rust'),
    'suit': ('white', 'blue', 'cream', 'orange'),
    'boss': ('skin', None, None, None),
}
GRIP, REST, OPEN, FLAT = (62, 78, 55), (24, 30, 20), (9, 12, 8), (2, 4, 3)
# One pose per finger, starting at the index finger.
POINT = ((2, 3, 2), (72, 85, 55), (76, 85, 55), (80, 85, 55))


def hand(matrix, wear='suit', side='right', curl=REST, thumb=None, scale=1, elbow=None, parent=None):
    """Fingers point along +Y and the back of the hand faces +Z. The wrist is the origin.
    The forearm runs from the wrist to the elbow, which is a place in the world."""
    glove, cuff, sleeve, stripe = WEAR[wear]
    bulk = {'earth': 1.06, 'suit': 1.22, 'boss': 1}[wear] * scale
    g = Group(matrix=matrix @ Matrix.Scale(bulk, 4), parent=parent)
    out = -1 if side == 'right' else 1
    poses = curl if isinstance(curl[0], tuple) else (curl,) * 4
    g.box(glove, (0, 0.05, 0), (0.088, 0.105, 0.036), 0.011, top=(0.86, 0.92))
    for i in range(4):
        x = (i - 1.5) * 0.0215
        at, angle = Vector((x, 0.098 - abs(i - 1.4) * 0.004, -0.002)), 0
        finger = i if out < 0 else 3 - i
        reach, pose = (0.96, 1.05, 1, 0.8)[finger], poses[finger]
        for size, turn in zip((0.044, 0.031, 0.024), pose):
            angle += math.radians(turn)
            way = Vector((x * 0.6 if pose[0] < 20 and poses[3][0] < 20 else 0, math.cos(angle), -math.sin(angle)))
            tip = at + way * size * reach
            g.box(glove, (at + tip) / 2, (0.0195, size * reach + 0.007, 0.021), 0.005, (-angle, 0, 0))
            at = tip
    thumb = thumb or ((0.034, 0.045, -0.045) if poses[3][0] > 45 else (0.052, 0.05, -0.012))
    base, knuckle = Vector((out * 0.036, 0.022, -0.006)), Vector((out * 0.058, 0.055, -0.016))
    g.tube(glove, base, knuckle, 0.0155, 0.0135, 6)
    g.tube(glove, knuckle, Vector((out * thumb[0], 0.055 + thumb[1], thumb[2])), 0.0135, 0.0105, 6)
    if elbow is None:
        return g
    back = (matrix @ Matrix.Scale(bulk, 4)).inverted() @ Vector(elbow)
    arm, back = back.length, back.normalized()
    if wear == 'earth':
        g.tube(cuff, back * -0.012, back * 0.1, 0.034, 0.052, 9)
        g.tube(cuff, back * 0.095, back * 0.115, 0.056, 0.056, 9, 0.004)
        g.tube(sleeve, back * 0.11, back * arm, 0.047, 0.068, 9)
        g.tube(stripe, back * 0.15, back * 0.175, 0.0525, 0.054, 9)
    else:
        g.tube(sleeve, back * -0.01, back * 0.07, 0.036, 0.047, 10)
        g.tube(cuff, back * 0.055, back * 0.105, 0.057, 0.06, 10, 0.006)
        g.tube(sleeve, back * 0.1, back * arm, 0.054, 0.078, 10)
        g.tube(stripe, back * 0.17, back * 0.205, 0.066, 0.068, 10, 0.004)
    return g


def grip(point, along, elbow, back, wear='suit', side='right', **more):
    """A fist around a handle that passes through a point. The knuckles face `back`."""
    along = Vector(along).normalized()
    fingers = Vector(point) - Vector(elbow)
    fingers = (fingers - along * fingers.dot(along)).normalized()
    if along.cross(fingers).dot(Vector(back)) < 0:
        along = -along
    matrix = axes((0, 0, 0), along, fingers, along.cross(fingers))
    bulk = {'earth': 1.06, 'suit': 1.22, 'boss': 1}[wear]
    matrix.translation = Vector(point) - matrix.to_3x3() @ (Vector((0, 0.108, -0.034)) * bulk)
    return hand(matrix, wear, side, GRIP, elbow=elbow, **more)


def limb(g, color, start, end, lengths, hint, radii, split=None):
    """Two bones from a shoulder or hip to a target. Returns the joint in the middle."""
    start, end = Vector(start), Vector(end)
    gap = end - start
    reach = min(gap.length, sum(lengths) * 0.999)
    end = start + gap.normalized() * reach
    along = (lengths[0] ** 2 - lengths[1] ** 2 + reach ** 2) / (2 * reach)
    out = Vector(hint) - gap.normalized() * Vector(hint).dot(gap.normalized())
    joint = start + gap.normalized() * along + out.normalized() * math.sqrt(max(lengths[0] ** 2 - along ** 2, 0))
    g.tube(color, start, joint, radii[0], radii[1], 8)
    g.tube(split or color, joint, end, radii[1] * 0.96, radii[2], 8)
    g.blob(split or color, joint, radii[1] * 1.0, detail=1, rough=0)
    return joint, end


def boss(at, turn=0, left=(0.3, -0.05, 0.86), right=(-0.3, -0.05, 0.86), mood='flat', head=(0, 0, 0),
         mug=False, board=False, left_pose=REST, right_pose=REST, left_palm=None, right_palm=None):
    """A tired middle manager. Hands are targets in his own space, where his front is -Y."""
    g = Group(at, turn)
    for s in (-1, 1):
        g.box('dark', (s * 0.11, -0.05, 0.045), (0.105, 0.28, 0.09), 0.02, top=(0.85, 0.7))
        g.tube('trousers', (s * 0.105, 0, 0.88), (s * 0.115, 0, 0.07), 0.108, 0.075, 8)
    g.loft('trousers', [(0, 0, 0.78, 0.19, 0.145), (0, -0.01, 0.9, 0.215, 0.17)], 12, 2.5)
    g.loft('dark', [(0, -0.012, 0.885, 0.222, 0.18), (0, -0.015, 0.925, 0.226, 0.186)], 12, 2.5)
    g.box('steel', (0, -0.2, 0.905), (0.05, 0.02, 0.036), 0.005)
    g.loft('white', [
        (0, -0.015, 0.915, 0.222, 0.182), (0, -0.04, 1.03, 0.245, 0.215), (0, -0.032, 1.15, 0.243, 0.2),
        (0, -0.005, 1.31, 0.232, 0.152), (0, 0.005, 1.425, 0.185, 0.115), (0, 0.005, 1.475, 0.085, 0.075),
    ], 12, 2.5)
    # The tie follows his stomach.
    for a, b, wide in (((0, -0.098, 1.452), (0, -0.142, 1.36), 0.03), ((0, -0.142, 1.36), (0, -0.236, 1.15), 0.042),
                       ((0, -0.236, 1.15), (0, -0.258, 1.0), 0.05)):
        a, b = Vector(a), Vector(b)
        tilt = math.atan2(a.y - b.y, a.z - b.z)
        g.box('rust', (a + b) / 2, (wide * 1.7, 0.016, (a - b).length + 0.012), 0.004, (-tilt, 0, 0))
    g.box('orange', (0, -0.108, 1.45), (0.05, 0.034, 0.042), 0.008, top=(1.2, 1))
    for s in (-1, 1):
        g.box('white', (s * 0.052, -0.088, 1.462), (0.075, 0.026, 0.045), 0.006, (0.35, s * 0.55, s * 0.25))
    g.box('paper', (0.118, -0.193, 1.235), (0.08, 0.012, 0.055), 0.003, (-0.16, 0, 0.26))
    g.box('blue', (0.118, -0.2, 1.252), (0.08, 0.008, 0.02), 0.002, (-0.16, 0, 0.26))

    ends = {}
    for s, target, pose, palm in ((1, left, left_pose, left_palm), (-1, right, right_pose, right_palm)):
        shoulder = Vector((s * 0.225, 0.0, 1.375))
        g.blob('white', shoulder, (0.082, 0.08, 0.082), detail=2, rough=0)
        elbow, wrist = limb(g, 'white', shoulder, target, (0.29, 0.26), (s * 0.9, 0.55, -0.6), (0.074, 0.055, 0.033), 'skin')
        way = (elbow - shoulder).normalized()
        g.tube('white', shoulder, shoulder + way * 0.23, 0.08, 0.083, 8)
        ahead = (wrist - elbow).normalized()
        up = Vector(palm or (0, 0, 1))
        up = (up - ahead * up.dot(ahead)).normalized()
        matrix = axes(wrist, ahead.cross(up), ahead, up)
        ends[s] = matrix
        hand(matrix, 'boss', 'right' if s < 0 else 'left', pose, scale=1.02, parent=g)
        if s < 0:
            g.box('dark', wrist - ahead * 0.035, (0.072, 0.03, 0.05), 0.006, ahead.to_track_quat('Y', 'Z').to_euler())
    if mug:
        spot = ends[-1] @ Vector((0, 0.12, -0.035))
        g.tube('blue', spot - Vector((0, 0, 0.05)), spot + Vector((0, 0, 0.055)), 0.041, 0.043, 10, 0.004)
        g.tube('ink', spot + Vector((0, 0, 0.05)), spot + Vector((0, 0, 0.0565)), 0.035, 0.035, 10)
        g.text('white', 'BCI', spot + Vector((0, -0.043, 0.0)), 0.036)
    if board:
        spot = ends[1] @ Vector((0, 0.1, 0.0))
        c = Group(matrix=Matrix.Translation(spot + Vector((-0.06, -0.02, 0.07))) @ Euler((-0.5, 0.05, 0.25)).to_matrix().to_4x4(), parent=g)
        c.box('wood', (0, 0, 0), (0.24, 0.012, 0.33), 0.006)
        c.box('paper', (0, -0.009, -0.012), (0.205, 0.006, 0.28), 0.002)
        c.box('steel', (0, -0.012, 0.15), (0.09, 0.02, 0.035), 0.005)

    h = Group(matrix=Matrix.Translation((0, 0, 1.465)) @ Euler(head).to_matrix().to_4x4(), parent=g)
    h.tube('skin', (0, 0.01, -0.03), (0, 0.005, 0.07), 0.062, 0.058, 9)
    h.loft('skin', [
        (0, -0.022, 0.035, 0.052, 0.052), (0, -0.012, 0.055, 0.082, 0.082), (0, -0.004, 0.11, 0.1, 0.102),
        (0, 0, 0.17, 0.102, 0.11), (0, 0.004, 0.225, 0.096, 0.108), (0, 0.008, 0.268, 0.07, 0.082), (0, 0.01, 0.286, 0.03, 0.04),
    ], 12, 2.4)
    # Hair only where it still grows.
    for s in (-1, 1):
        h.box('hair', (s * 0.098, 0.03, 0.168), (0.026, 0.115, 0.085), 0.01, (0, s * -0.06, 0))
        h.box('hair', (s * 0.1, -0.032, 0.135), (0.018, 0.026, 0.07), 0.006)
        h.box('skin', (s * 0.108, 0.0, 0.125), (0.022, 0.036, 0.056), 0.009)
    h.loft('hair', [(0, 0.034, 0.075, 0.078, 0.08), (0, 0.034, 0.15, 0.1, 0.096), (0, 0.036, 0.215, 0.088, 0.09)], 10, 2.4)
    h.mesh('skin', [(-0.013, -0.1, 0.165), (0.013, -0.1, 0.165), (0.024, -0.1, 0.1), (-0.024, -0.1, 0.1),
                    (0, -0.142, 0.107), (0, -0.112, 0.168)],
           [(0, 5, 4, 3), (5, 1, 2, 4), (3, 4, 2), (0, 1, 5), (0, 3, 2, 1)], 0.003)

    brow, lid, smile = {
        'flat': (-0.04, 0.5, 0), 'proud': (0.16, 0.2, 1), 'sorry': (0.36, 0.45, -1),
        'think': (0.1, 0.45, 0), 'sly': (-0.14, 0.42, 1), 'blank': (0.02, 0.05, 0),
    }[mood]
    aside = {'think': (0.009, 0.006), 'sorry': (0.007, -0.003)}.get(mood, (0, 0))
    for s in (-1, 1):
        x = s * 0.041
        h.box('white', (x, -0.1, 0.152), (0.036, 0.014, 0.026), 0.004)
        h.box('ink', (x + aside[0], -0.108, 0.15 + aside[1]), (0.013, 0.004, 0.016), 0.002)
        h.box('skin', (x, -0.105, 0.17 - lid * 0.012), (0.041, 0.014, 0.012), 0.003)
        lift = 0.01 if mood == 'think' and s > 0 else 0
        h.box('hair', (x, -0.109, 0.187 + lift + (0.006 if smile > 0 else 0)), (0.05, 0.015, 0.012), 0.003, (0, s * brow, 0))
        # Square glasses, low on the nose.
        for dx, dz, w, t in ((0, 0.021, 0.056, 0.0045), (0, -0.021, 0.056, 0.0045), (0.028, 0, 0.0045, 0.045), (-0.028, 0, 0.0045, 0.045)):
            h.box('ink', (x + dx, -0.119, 0.147 + dz), (w, 0.006, t), 0.001)
        h.box('ink', (s * 0.089, -0.066, 0.15), (0.005, 0.105, 0.006), 0.001, (0, 0, s * 0.25))
        h.box('hair', (s * 0.021, -0.113, 0.082), (0.046, 0.026, 0.022), 0.006, (0, s * 0.24, s * -0.18))
    h.box('ink', (0, -0.121, 0.15), (0.02, 0.005, 0.0045), 0.001)
    h.box('ink', (0, -0.096, 0.059), (0.036, 0.012, 0.008 if smile <= 0 else 0.012), 0.002)
    for s in (-1, 1):
        if smile:
            h.box('ink', (s * 0.023, -0.093, 0.059 + smile * 0.004), (0.016, 0.012, 0.007), 0.002, (0, -s * smile * 0.55, 0))
    return g


def ledger(at, turn=0, eyes='open', left=None, right=None, dock=False, tilt=0, holds=None):
    """1.35 m of helpfulness, copied from models/ledger-side.jpg."""
    base = Group(at, turn)
    lift = 0
    if dock:
        lift = 0.2
        base.loft('cream', [(0, 0, 0, 0.62, 0.62), (0, 0, 0.07, 0.62, 0.62), (0, 0, 0.2, 0.47, 0.47)], 8, 2)
        base.loft('orange', [(0, 0, 0.0, 0.64, 0.64), (0, 0, 0.05, 0.64, 0.64)], 8, 2)
        for i in range(4):
            a = TAU * i / 4
            base.box('orange', (math.sin(a) * 0.53, -math.cos(a) * 0.53, 0.118), (0.2, 0.2, 0.05), 0.01, (0.66, 0, a))
    for x in (-1, 1):
        for y in (-1, 1):
            hub = Vector((x * 0.25, y * 0.17, 0.135 + lift))
            base.tube('dark', hub - Vector((x * 0.045, 0, 0)), hub + Vector((x * 0.05, 0, 0)), 0.135, 0.135, 10, 0.012)
            base.tube('cream', hub, hub + Vector((x * 0.062, 0, 0)), 0.075, 0.068, 8, 0.006)
            base.tube('dark', hub, (x * 0.13, y * 0.09, 0.36 + lift), 0.03, 0.045, 6)
            base.box('cream', hub + Vector((0, 0, 0.15)), (0.12, 0.2, 0.03), 0.01)
    base.box('gray', (0, 0, 0.33 + lift), (0.34, 0.36, 0.13), 0.02)
    g = Group(matrix=Matrix.Translation((0, 0, 0.39 + lift)) @ Euler((0, tilt, 0)).to_matrix().to_4x4(), parent=base)
    half, tall = 0.33, 0.64
    g.box('white', (0, 0, tall / 2), (half * 2, half * 2, tall), 0.035)
    # Rust paint along every edge, standing a little proud.
    for a in (-1, 1):
        for b in (-1, 1):
            g.box('orange', (a * (half - 0.018), b * (half - 0.018), tall / 2), (0.052, 0.052, tall + 0.012), 0.018)
        for z in (0.02, tall - 0.02):
            g.box('orange', (0, a * (half - 0.018), z), (half * 2 + 0.008, 0.052, 0.052), 0.018)
            g.box('orange', (a * (half - 0.018), 0, z), (0.052, half * 2 + 0.008, 0.052), 0.018)
    g.box('gray', (0, -half - 0.006, 0.37), (0.5, 0.05, 0.36), 0.03)
    g.box('glass', (0, -half - 0.026, 0.37), (0.43, 0.026, 0.29), 0.012)
    g.box('blue', (-0.2, -half - 0.004, 0.115), (0.1, 0.014, 0.05), 0.004)
    g.text('white', 'BCI', (-0.2, -half - 0.013, 0.115), 0.045)
    g.text('gray', 'LEDGER', (0.12, -half - 0.004, 0.115), 0.062)
    front = -half - 0.043
    for s in (-1, 1):
        x = s * 0.1
        if eyes in ('open', 'left', 'right', 'up'):
            shift = {'left': -0.045, 'right': 0.045}.get(eyes, 0)
            z = 0.37 + (0.035 if eyes == 'up' else 0)
            points = [(-0.036, -0.045), (0.036, -0.045), (0.036, 0.022), (0.02, 0.046), (-0.02, 0.046), (-0.036, 0.022)]
        elif eyes == 'flat':
            shift, z = 0, 0.365
            points = [(-0.044, -0.014), (0.044, -0.014), (0.044, 0.012), (-0.044, 0.012)]
        else:
            shift, z = 0, 0.355
            points = [(-0.05, -0.02), (-0.03, -0.02), (0, 0.016), (0.03, -0.02), (0.05, -0.02), (0.014, 0.044), (-0.014, 0.044)]
        g.mesh('eye', [(x + shift + px, front, z + pz) for px, pz in points], [tuple(range(len(points)))])
    g.tube('dark', (0, 0, tall), (0, 0, tall + 0.035), 0.11, 0.1, 8, 0.008)
    g.tube('ink', (0, 0, tall + 0.03), (0, 0, tall + 0.08), 0.078, 0.078, 8)
    g.loft('lamp', [(0, 0, tall + 0.075, 0.072, 0.072), (0, 0, tall + 0.16, 0.072, 0.072), (0, 0, tall + 0.2, 0.045, 0.045)], 8)
    for s, target in ((1, left), (-1, right)):
        root = Vector((s * (half + 0.02), -0.04, 0.33))
        g.tube('gray', root - Vector((s * 0.03, 0, 0)), root + Vector((s * 0.03, 0, 0)), 0.055, 0.05, 8)
        target = Vector(target or (s * 0.5, -0.16, 0.12))
        way = (target - root).normalized()
        g.tube('white', root + Vector((s * 0.02, 0, 0)), target, 0.034, 0.042, 6)
        g.box('orange', target + way * 0.035, (0.095, 0.095, 0.095), 0.016, way.to_track_quat('Z', 'Y').to_euler())
        if holds and s < 0:
            holds(g, target + way * 0.08)
    return base


def toothbrush(g, at, way, up, size=1):
    """The starter kit. A slim, real toothbrush, held by the back half of the handle."""
    way = Vector(way).normalized()
    up = Vector(up)
    up = (up - way * up.dot(way)).normalized()
    b = Group(matrix=axes(at, way.cross(up), way, up) @ Matrix.Scale(size, 4), parent=g)
    b.box('blue', (0, -0.02, 0), (0.02, 0.2, 0.016), 0.005)
    b.box('blue', (0, 0.13, 0), (0.013, 0.12, 0.012), 0.004)
    b.box('blue', (0, 0.225, 0), (0.026, 0.085, 0.013), 0.005)
    b.box('white', (0, -0.05, 0.0085), (0.012, 0.09, 0.003), 0.001)
    for row in range(5):
        color = 'lamp' if row == 2 else 'white'
        b.box('white' if color != 'lamp' else 'blue', (0, 0.193 + row * 0.016, -0.021), (0.022, 0.012, 0.032), 0.002)
    return b


def broom(a, b):
    """A cheap push broom from the top of its handle to its head on the floor."""
    a, b = Vector(a), Vector(b)
    g = Group()
    g.tube('wood', a, b, 0.0145, 0.0145, 7)
    g.tube('rust', a, a + (b - a).normalized() * 0.09, 0.017, 0.017, 7)
    way = b - a
    head = Group(matrix=Matrix.Translation(b) @ Matrix.Rotation(math.atan2(way.y, way.x) - TAU / 4, 4, 'Z'))
    head.tube('steel', (0, -0.03, 0.05), (0, 0, 0.0), 0.022, 0.026, 7)
    head.box('rust', (0, 0, 0), (0.46, 0.085, 0.045), 0.01)
    for i in range(15):
        lean = (i * 37 % 7 - 3) * 0.02
        head.box('straw', ((i - 7) * 0.0295, 0.008, -0.062), (0.027, 0.075, 0.09), 0.004, (0.16 + lean, lean, 0), (0.85, 0.8))
    return g


def contractor(at, turn=0, left=(0.32, -0.05, 0.86), right=(-0.32, -0.05, 0.86), lean=0, kneel=False, hold=None):
    """What everyone else sees when they look at you on Mars. From models/contractor-side.jpg."""
    g = Group(at, turn)
    drop = 0.42 if kneel else 0
    if kneel:
        limb(g, 'cream', (0.11, 0, 0.9 - drop), (0.13, -0.28, 0.1), (0.42, 0.4), (0, -1, 0.6), (0.12, 0.1, 0.09))
        limb(g, 'cream', (-0.11, 0, 0.9 - drop), (-0.13, 0.42, 0.1), (0.42, 0.4), (0, -1, -0.6), (0.12, 0.1, 0.09))
        g.box('gray', (0.13, -0.33, 0.06), (0.14, 0.3, 0.12), 0.025)
        g.box('gray', (-0.13, 0.5, 0.09), (0.14, 0.14, 0.24), 0.025)
    else:
        for s in (-1, 1):
            g.tube('cream', (s * 0.115, 0, 0.92), (s * 0.13, 0, 0.12), 0.13, 0.1, 9)
            g.tube('rust', (s * 0.123, 0, 0.5), (s * 0.124, 0, 0.45), 0.122, 0.12, 9)
            g.box('cream', (s * 0.13, -0.05, 0.1), (0.16, 0.32, 0.17), 0.03, top=(0.85, 0.65))
            g.box('gray', (s * 0.13, -0.05, 0.03), (0.17, 0.33, 0.06), 0.012)
    b = Group(matrix=Matrix.Translation((0, 0, 0.88 - drop)) @ Euler((lean, 0, 0)).to_matrix().to_4x4(), parent=g)
    b.loft('cream', [(0, 0, -0.06, 0.2, 0.16), (0, 0, 0.1, 0.215, 0.17), (0, 0, 0.4, 0.25, 0.185), (0, 0, 0.55, 0.19, 0.15)], 12, 2.6)
    b.loft('gray', [(0, 0, 0.03, 0.222, 0.178), (0, 0, 0.09, 0.224, 0.18)], 12, 2.6)
    b.box('blue', (0, -0.185, 0.33), (0.17, 0.05, 0.13), 0.014)
    b.box('headlamp', (-0.03, -0.212, 0.34), (0.055, 0.01, 0.05), 0.004)
    b.box('cream', (0, 0.22, 0.3), (0.34, 0.16, 0.44), 0.04)
    b.loft('rust', [(0, 0, 0.545, 0.17, 0.16), (0, 0, 0.6, 0.175, 0.165)], 12)
    b.loft('cream', [(0, 0, 0.58, 0.15, 0.15), (0, 0, 0.66, 0.2, 0.2), (0, 0, 0.77, 0.218, 0.222), (0, 0, 0.88, 0.19, 0.2),
                     (0, 0, 0.96, 0.11, 0.12), (0, 0, 0.98, 0.04, 0.05)], 12)
    b.loft('visor', [(0, -0.06, 0.66, 0.135, 0.13), (0, -0.075, 0.74, 0.165, 0.166), (0, -0.07, 0.83, 0.155, 0.155), (0, -0.055, 0.88, 0.11, 0.11)], 12)
    for s in (-1, 1):
        b.tube('blue', (s * 0.2, 0.01, 0.76), (s * 0.24, 0.01, 0.76), 0.06, 0.052, 8, 0.006)
    for s, target in ((1, left), (-1, right)):
        shoulder = Vector((s * 0.27, 0, 0.45))
        target = Vector(target) - Vector((0, 0, 0.88))
        b.blob('cream', shoulder, 0.105, detail=2, rough=0)
        elbow, wrist = limb(b, 'cream', shoulder, target, (0.31, 0.29), (s, 0.4, -0.7), (0.095, 0.08, 0.066))
        way = (elbow - shoulder).normalized()
        b.tube('rust', shoulder + way * 0.14, shoulder + way * 0.18, 0.095, 0.094, 8)
        b.box('white', wrist + (wrist - elbow).normalized() * 0.05, (0.1, 0.1, 0.12), 0.025, (wrist - elbow).to_track_quat('Z', 'Y').to_euler())
        if hold and s < 0:
            hold(b, wrist + (wrist - elbow).normalized() * 0.09)
    return g


def rocket(at, turn=0, kind='drop', door=False, burn=0, matrix=None):
    """Both ships from models/rockets-side.jpg. The front and the hatch face -Y."""
    g = Group(at, turn, matrix=matrix)
    tall, wide = (9.4, 1.45) if kind == 'drop' else (15.5, 1.55)
    foot, neck = 2.1, tall * 0.7
    g.loft('cream', [(0, 0, foot, wide * 0.84, wide * 0.84), (0, 0, foot + 0.7, wide * 0.97, wide * 0.97),
                     (0, 0, tall * 0.45, wide, wide), (0, 0, neck, wide * 0.86, wide * 0.86)], 12)
    g.loft('rust', [(0, 0, neck, wide * 0.9, wide * 0.9), (0, 0, neck + 0.1, wide * 0.9, wide * 0.9),
                    (0, 0, tall * 0.86, wide * 0.52, wide * 0.52), (0, 0, tall, 0.1, 0.1)], 12)
    if kind == 'earth':
        g.loft('rust', [(0, 0, tall * 0.5, wide * 1.005, wide * 1.005), (0, 0, tall * 0.62, wide * 0.95, wide * 0.95)], 12)
    for z in (tall * 0.36, tall * 0.45):
        g.loft('steel', [(0, 0, z, wide * 1.006, wide * 1.006), (0, 0, z + 0.035, wide * 1.006, wide * 1.006)], 12)
    g.loft('gray', [(0, 0, 1.15, 0.86, 0.86), (0, 0, 1.55, 0.72, 0.72), (0, 0, 1.6, 0.98, 0.98), (0, 0, foot + 0.02, wide * 0.84, wide * 0.84)], 10)
    window = tall * 0.6
    g.ring('steel', (0, -wide * 0.93, window), 0.36, 0.15, 0.24)
    g.tube('glass', (0, -wide * 0.9, window), (0, -wide * 0.97, window), 0.38, 0.38, 12)
    for i in range(4):
        fin = Group(turn=TAU * (i + 0.5) / 4, parent=g)
        outline = [(wide * 0.82, tall * 0.44), (wide * 1.72, tall * 0.25), (wide * 1.72, 0), (wide * 1.4, 0), (wide * 0.8, foot + 0.2)]
        points = [(x, side * 0.1, z) for side in (-1, 1) for x, z in outline]
        n = len(outline)
        fin.mesh('rust', points, [tuple(range(n)), tuple(range(n, 2 * n))] + [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)], 0.03)
    if door:
        y = -wide * 0.98
        g.box('dark', (0, y + 0.22, foot + 1.35), (1.25, 0.6, 2.2), 0.02)
        for s in (-1, 1):
            g.box('cream', (s * 0.72, y - 0.02, foot + 1.3), (0.2, 0.4, 2.45), 0.03)
        g.box('cream', (0, y - 0.02, foot + 2.55), (1.64, 0.4, 0.22), 0.03)
        g.box('warm', (0, y - 0.12, foot + 2.38), (0.6, 0.06, 0.05), 0.01)
        ramp(g, (0, y, foot + 0.18), foot + 0.1, 4.6, 1.2)
    if burn:
        g.loft('flame', [(0, 0, 1.2, 0.6, 0.6), (0, 0, 0.3, 0.85, 0.85), (0.05, 0, -burn * 0.5, 0.6, 0.6), (0, 0.05, -burn, 0.05, 0.05)], 8)
        g.loft('flamecore', [(0, 0, 1.25, 0.64, 0.64), (0, 0, 0.9, 0.7, 0.7), (0, 0, 0.55, 0.3, 0.3)], 8)
    return g


def ramp(g, top, drop, run, wide):
    """A fold-down ramp from a hatch sill, going down and towards -Y."""
    x, y, z = top
    tilt = math.atan2(drop, run)
    long = math.hypot(run, drop)
    r = Group(matrix=Matrix.Translation((x, y, z)) @ Euler((tilt, 0, 0)).to_matrix().to_4x4(), parent=g)
    r.box('gray', (0, -long / 2, -0.05), (wide, long, 0.09), 0.01)
    # Grip plates, not rungs: a ladder of thin bars reads as railway track.
    count = int(long / 0.62)
    for i in range(count):
        r.box('steel', (0, -(i + 0.5) * long / count, 0.0), (wide * 0.8, long / count - 0.09, 0.02), 0.006)
    for s in (-1, 1):
        r.box('cream', (s * (wide / 2 + 0.05), -long / 2, 0.0), (0.1, long + 0.1, 0.14), 0.025)
        r.box('yellow', (s * wide * 0.45, -long / 2, 0.004), (0.045, long * 0.98, 0.012), 0)
    return r
