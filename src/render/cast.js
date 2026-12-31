// The people and machines in the story: your hands, the boss, Ledger, the contractor
// other players see, and both rockets. Measurements match tools/storyboards/cast.py.
import * as T from 'three';
import { LIFE } from '../data/cinema.js';
import { along, axes, Form, place, stand } from './form.js';
import { cloth, trim } from './suits.js';

const TAU = 2 * Math.PI;
const { PI, abs, cos, max, min, sin, sqrt } = Math;
const v3 = (...a) => new T.Vector3(...a);

// How many sides an arm has. Any fewer and it looks like a pencil beside the hands.
const ROUND = 16;
// A round limb from the origin along `way`, through [how far along, radius].
function limb(g, color, way, ...rings) {
  g.at(along(way)).loft(
    color,
    rings.map(([d, r]) => [0, 0, d, r, r]),
    ROUND,
  );
}

/* ---------- Hands ---------- */

// Glove, cuff, sleeve and stripe for each outfit. The suit can be dyed.
const WEAR = {
  earth: () => ['yellow', 'yellow', 'work', 'rust'],
  suit: () => [cloth('white'), trim('blue'), cloth('cream'), 'orange'],
  boss: () => ['skin'],
};
const BULK = { earth: 1.06, suit: 1.22, boss: 1 };
export const POSES = {
  rest: [24, 30, 20],
  open: [9, 12, 8],
  flat: [2, 4, 3],
  // One pose per finger, starting at the index finger.
  point: [
    [2, 3, 2],
    [72, 85, 55],
    [76, 85, 55],
    [80, 85, 55],
  ],
};

// Fingers point along +Y and the back of the hand faces +Z. The wrist is the origin.
// The forearm runs from the wrist to the elbow, a place in the parent's axes. With `live`,
// each finger is a part of its own that can bend at the knuckle: see `fingersOf`.
export function hand(
  parent,
  matrix,
  { wear = 'suit', side = 'right', curl = 'rest', thumb, elbow, scale = 1, wrap, live = false } = {},
) {
  const [glove, cuff, sleeve, stripe] = WEAR[wear]();
  const bulk = BULK[wear] * scale;
  const whole = matrix.clone().scale(v3(bulk, bulk, bulk));
  const g = parent.at(whole);
  const out = side === 'right' ? -1 : 1;
  const pose = POSES[curl] ?? curl;
  const poses = Array.isArray(pose[0]) ? pose : [pose, pose, pose, pose];
  // The palm is one rounded piece: narrow at the wrist, full at the heel, flat at the knuckles.
  g.at(along([0, 1, 0])).loft(
    glove,
    [
      [0, 0, -0.016, 0.03, 0.021],
      [0, -0.001, 0.012, 0.037, 0.0225],
      [0, -0.001, 0.045, 0.043, 0.021],
      [0, 0, 0.08, 0.0445, 0.0185],
      [0, -0.001, 0.1, 0.041, 0.0125],
    ],
    12,
    2.7,
  );
  // A padded back on the suit, so it reads as a glove and not as a bare hand.
  if (wear === 'suit')
    g.box(glove, [0, 0.05, 0.0185], [0.062, 0.058, 0.012], 0.0045, [0, 0, 0], [0.86, 0.86]);
  const spread = poses[3][0] < 20;
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.0215;
    const at = v3(x, 0.098 - abs(i - 1.4) * 0.004, -0.002);
    const finger = out < 0 ? i : 3 - i;
    const reach = [0.96, 1.05, 1, 0.8][finger];
    const thick = [1, 1.03, 1, 0.9][finger];
    let angle = 0;
    g.blob(glove, [x, at.y - 0.003, 0.0035], [0.0118, 0.0135, 0.0125], 0, 0, 2);
    let f = g;
    if (live) {
      const root = new T.Matrix4().setPosition(at);
      const part = g.joint(g.matrix.clone().multiply(root));
      part.object.userData.finger = { finger, holds: !!wrap, side: out };
      f = part.at(root.invert());
    }
    [0.044, 0.031, 0.024].forEach((size, k) => {
      if (wrap) angle = around(wrap, x * out, at, size * reach, angle, k);
      else angle += (poses[finger][k] * PI) / 180;
      const way = v3(spread && poses[finger][0] < 20 ? x * 0.6 : 0, cos(angle), -sin(angle));
      const tip = at.clone().addScaledVector(way, size * reach);
      const [from, to] = [0.0114 - k * 0.0006, 0.0107 - k * 0.0008].map(r => r * thick);
      f.tube(glove, at.toArray(), tip.toArray(), from, to, 8);
      // A round joint fills the bend, and a round end closes the finger.
      const end = k === 2 ? to : to * 1.03;
      f.blob(glove, tip.toArray(), end, 0, 0, k === 2 ? 2 : 1);
      at.copy(tip);
    });
  }
  const [tx, ty, tz] = thumb ?? (poses[3][0] > 45 ? [0.034, 0.045, -0.045] : [0.052, 0.05, -0.012]);
  let knuckle = [out * 0.058, 0.055, -0.016],
    nail = [out * tx, 0.055 + ty, tz];
  if (wrap) [knuckle, nail] = thumbOver(wrap, out);
  // The ball of the thumb, so it grows out of the palm instead of sticking to it.
  const ball = [out * 0.031, 0.026, -0.01];
  g.blob(glove, ball, [0.0185, 0.026, 0.0185], 0, 0, 2);
  g.tube(glove, ball, knuckle, 0.0165, 0.0132, 8);
  g.blob(glove, knuckle, 0.0142, 0, 0, 2);
  g.tube(glove, knuckle, nail, 0.0132, 0.0112, 8);
  g.blob(glove, nail, 0.0114, 0, 0, 2);
  if (!elbow) return g;
  const back = v3(...elbow).applyMatrix4(whole.clone().invert());
  const arm = back.length();
  back.normalize();
  if (wear === 'earth') {
    // A rubber gauntlet with a rolled edge, over a sleeve that creases where it bends.
    limb(g, cuff, back, [-0.012, 0.034], [0.03, 0.0365], [0.055, 0.0415], [0.098, 0.052]);
    limb(g, cuff, back, [0.094, 0.053], [0.098, 0.0565], [0.11, 0.0565], [0.115, 0.053]);
    const folds = [0.0485, 0.051, 0.0495, 0.055, 0.0535, 0.059].map((r, i) => [0.11 + i * 0.045, r]);
    limb(g, sleeve, back, ...folds.filter(([d]) => d < arm - 0.03), [arm, 0.068]);
    limb(g, stripe, back, [0.148, 0.0535], [0.153, 0.0555], [0.174, 0.0555], [0.179, 0.0535]);
  } else {
    // Padded cloth: soft rolls below a stiff cuff, smooth again by the elbow.
    limb(g, sleeve, back, [-0.01, 0.035], [0.02, 0.0405], [0.045, 0.043], [0.07, 0.048]);
    limb(g, cuff, back, [0.052, 0.054], [0.059, 0.059], [0.1, 0.0615], [0.107, 0.0565]);
    const rolls = [0.055, 0.0605, 0.0575, 0.0635, 0.0635, 0.068, 0.0655, 0.0715].map((r, i) => [
      0.1 + i * 0.027,
      r,
    ]);
    const end = max(0.12, arm);
    limb(g, sleeve, back, ...rolls.filter(([d]) => d < end - 0.02), [end, 0.078]);
    limb(g, stripe, back, [0.166, 0.0645], [0.172, 0.0685], [0.203, 0.07], [0.209, 0.066]);
  }
  return g;
}

// The fingers of hands built with `live`, each with the turn it was made in.
export function fingersOf(object) {
  const list = [];
  object.traverse(part => {
    const { finger } = part.userData;
    if (finger) list.push({ object: part, rest: part.quaternion.clone(), ...finger });
  });
  return list;
}

/* A grip. The handle crosses the palm at a slant, as it does in a real fist, and every
   finger closes until it touches. All of it is worked out in the hand's own axes. */

const FINGER = 0.0105; // Half the thickness of a finger.
const PALM = 0.018;

// The middle of the handle under one finger. `x` counts towards the thumb.
const middleOf = ({ r, lean }, x) => [0.08 + x * Math.tan(lean), -PALM - r];

// Turn the next piece of a finger so that its end rests on the handle.
const CLOSED = [0.75, 1.15, 0.75]; // How far each joint bends in a tight fist.
function around(wrap, x, at, size, before, joint) {
  const [y, z] = middleOf(wrap, x);
  const [dy, dz] = [y - at.y, at.z - z];
  const away = Math.hypot(dy, dz);
  const reach = wrap.r + FINGER;
  const cosine = (away ** 2 + size ** 2 - reach ** 2) / (2 * away * size);
  let angle = Math.atan2(dz, dy) - Math.acos(max(-1, min(1, cosine)));
  // Past straight back the angle starts again from the other side. A finger does not.
  if (angle < before - PI / 2) angle += TAU;
  // Knuckles only bend one way, and only so far.
  // Around something thin, a fist closes all the way.
  const tight = max(0, min(1, 1.25 - wrap.r / 0.032));
  return max(before + 0.12 + CLOSED[joint] * tight, min(before + 1.75, angle));
}

// Across the handle in a fist, or along it when the handle points out past the thumb.
function thumbOver(wrap, out) {
  const { r, lean } = wrap;
  const along = min(1, lean / 0.7);
  const reach = r + 0.0125;
  const mix = (a, b, k = along) => a + (b - a) * k;
  // `turn` is how far round the handle it lies. It always rests on the outside.
  const on = (x, turn) => {
    const [y, z] = middleOf(wrap, x);
    return [out * x, y - reach * cos(turn), z + reach * sin(turn)];
  };
  return [
    on(mix(0.052, 0.056), mix(0.1, 0.66, along ** 2)),
    on(mix(0.036, 0.068), mix(-1.1, 0.99, along ** 2)),
  ];
}

// A hand around a handle that passes through a point. The back of the hand faces `back`.
// `handle` points out past the thumb. Without `exact` it may be turned end for end, so
// that the fingers lead away from the elbow. `r` is the handle's radius, and `lean` is how
// far it slants across the palm.
export function grip(
  parent,
  point,
  handle,
  elbow,
  back,
  { wear = 'suit', side = 'right', r = 0.0145, lean = 0.3, exact = false, scale = 1, ...more } = {},
) {
  const line = v3(...handle).normalize();
  const top = v3(...back);
  top.addScaledVector(line, -top.dot(line)).normalize();
  const out = side === 'right' ? -1 : 1;
  const across = top.clone().cross(line).multiplyScalar(out);
  if (!exact && across.dot(v3(...point).sub(v3(...elbow))) < 0) {
    line.negate();
    across.negate();
  }
  const [c, s] = [cos(lean), sin(lean)];
  const x = line.clone().multiplyScalar(c).addScaledVector(across, -s).multiplyScalar(out);
  const y = line.clone().multiplyScalar(s).addScaledVector(across, c);
  const matrix = axes([0, 0, 0], x, y, top);
  const bulk = BULK[wear] * scale;
  const wrap = { r: r / bulk, lean };
  const [my, mz] = middleOf(wrap, 0);
  const offset = v3(0, my, mz).multiplyScalar(bulk).applyMatrix4(matrix);
  matrix.setPosition(v3(...point).sub(offset));
  return hand(parent, matrix, { wear, side, elbow, scale, wrap, ...more });
}

/* ---------- Limbs ---------- */

// Two bones from a shoulder or hip to a target. Returns the joint in the middle.
export function bend(start, end, [first, second], hint) {
  const from = v3(...start);
  const gap = v3(...end).sub(from);
  const reach = min(gap.length(), (first + second) * 0.999);
  gap.normalize();
  const tip = from.clone().addScaledVector(gap, reach);
  const near = (first ** 2 - second ** 2 + reach ** 2) / (2 * reach);
  const out = v3(...hint);
  out.addScaledVector(gap, -out.dot(gap)).normalize();
  const joint = from
    .clone()
    .addScaledVector(gap, near)
    .addScaledVector(out, sqrt(max(first ** 2 - near ** 2, 0)));
  return { joint, tip };
}

/* ---------- The contractor ---------- */

// Every piece hangs from a joint, so the walk, the brush and the jump jets can pose
// it. Joints are in the game's axes: Y up, facing +Z.
const JOINTS = [
  ['hips', null, [0, 0.86, 0]],
  ['thighL', 'hips', [0.115, -0.04, 0]],
  ['shinL', 'thighL', [0, -0.34, 0]],
  ['thighR', 'hips', [-0.115, -0.04, 0]],
  ['shinR', 'thighR', [0, -0.34, 0]],
  ['torso', 'hips', [0, 0.09, 0]],
  ['head', 'torso', [0, 0.44, 0]],
  ['upperArmL', 'torso', [0.29, 0.31, 0]],
  ['foreArmL', 'upperArmL', [0, -0.27, 0]],
  ['upperArmR', 'torso', [-0.29, 0.31, 0]],
  ['foreArmR', 'upperArmR', [0, -0.27, 0]],
];

const PIECES = {
  hips(f, { suit }) {
    f.loft(
      suit,
      [
        [0, 0, -0.1, 0.13, 0.11],
        [0, 0, -0.02, 0.19, 0.15],
        [0, 0, 0.1, 0.195, 0.15],
      ],
      10,
      2.6,
    );
    f.loft(
      'gray',
      [
        [0, 0, 0.055, 0.2, 0.158],
        [0, 0, 0.115, 0.202, 0.16],
      ],
      10,
      2.6,
    );
    f.box(suit, [0, -0.17, 0.085], [0.12, 0.05, 0.075], 0.012);
    for (const s of [-1, 1]) f.box('gray', [s * 0.19, -0.03, 0.03], [0.05, 0.12, 0.11], 0.012);
  },
  thigh(f, { suit }) {
    f.loft(
      suit,
      [
        [0, 0, -0.35, 0.082, 0.09],
        [0, 0, -0.18, 0.1, 0.108],
        [0, 0, 0.02, 0.112, 0.118],
      ],
      9,
      2.3,
    );
    f.loft(
      'rust',
      [
        [0, 0, -0.27, 0.095, 0.103],
        [0, 0, -0.225, 0.099, 0.107],
      ],
      9,
      2.3,
    );
  },
  shin(f, { suit }) {
    f.box(suit, [0, -0.085, -0.01], [0.12, 0.05, 0.13], 0.02, [0.1, 0, 0]);
    f.loft(
      suit,
      [
        [0, 0.01, -0.36, 0.085, 0.09],
        [0, 0, -0.2, 0.094, 0.1],
        [0, 0, 0.03, 0.085, 0.092],
      ],
      9,
      2.3,
    );
    f.box(suit, [0, -0.045, -0.4], [0.15, 0.29, 0.14], 0.03, [0, 0, 0], [0.85, 0.62]);
    f.box('gray', [0, -0.045, -0.455], [0.162, 0.31, 0.05], 0.012);
    for (const y of [-0.13, 0.05]) f.box('dark', [0, y, -0.472], [0.166, 0.05, 0.016], 0);
  },
  torso(f, { suit, accent, jets }) {
    f.loft(
      suit,
      [
        [0, 0, -0.02, 0.185, 0.145],
        [0, -0.005, 0.14, 0.215, 0.165],
        [0, 0, 0.3, 0.24, 0.17],
        [0, 0, 0.4, 0.17, 0.135],
      ],
      12,
      2.6,
    );
    f.box(accent, [0, -0.172, 0.2], [0.17, 0.045, 0.13], 0.014);
    f.box('headlamp', [-0.03, -0.197, 0.21], [0.05, 0.01, 0.05], 0.004);
    f.box('redlamp', [0.045, -0.197, 0.225], [0.022, 0.008, 0.016], 0.002);
    f.box('steel', [0.045, -0.197, 0.19], [0.04, 0.008, 0.012], 0.002);
    // The life-support pack. With jump jets fitted it carries two red bottles.
    f.box(suit, [0, 0.2, 0.17], [0.31, 0.13, 0.4], 0.035);
    f.box('gray', [0, 0.27, 0.2], [0.2, 0.03, 0.2], 0.01);
    if (jets)
      for (const s of [-1, 1]) {
        f.tube('rust', [s * 0.12, 0.31, -0.06], [s * 0.12, 0.31, 0.32], 0.078, 0.078, 9, 0.02);
        f.tube('cream', [s * 0.12, 0.31, 0.08], [s * 0.12, 0.31, 0.17], 0.081, 0.081, 9);
        f.tube('gray', [s * 0.12, 0.31, 0.31], [s * 0.12, 0.31, 0.4], 0.07, 0.035, 9);
        f.tube('dark', [s * 0.12, 0.31, -0.13], [s * 0.12, 0.31, -0.05], 0.07, 0.045, 9);
      }
    f.loft(
      'rust',
      [
        [0, 0, 0.385, 0.165, 0.155],
        [0, 0, 0.44, 0.17, 0.16],
      ],
      12,
    );
  },
  head(f, { suit, accent }) {
    f.loft(
      suit,
      [
        [0, 0, -0.01, 0.15, 0.15],
        [0, 0, 0.07, 0.195, 0.195],
        [0, 0, 0.18, 0.212, 0.216],
        [0, 0, 0.29, 0.185, 0.195],
        [0, 0, 0.37, 0.11, 0.12],
        [0, 0, 0.39, 0.04, 0.05],
      ],
      12,
    );
    f.loft(
      'visor',
      [
        [0, -0.085, 0.045, 0.128, 0.122],
        [0, -0.098, 0.12, 0.172, 0.158],
        [0, -0.095, 0.225, 0.17, 0.155],
        [0, -0.075, 0.3, 0.118, 0.112],
      ],
      12,
    );
    for (const s of [-1, 1]) {
      f.tube(suit, [s * 0.19, 0.01, 0.17], [s * 0.23, 0.01, 0.17], 0.062, 0.054, 8, 0.008);
      f.tube(accent, [s * 0.215, 0.01, 0.17], [s * 0.236, 0.01, 0.17], 0.034, 0.03, 8);
    }
    f.box('orange', [0, -0.03, 0.392], [0.09, 0.08, 0.03], 0.008);
    f.box('headlamp', [0, -0.075, 0.392], [0.05, 0.014, 0.02], 0.003);
  },
  upperArm(f, { suit }) {
    f.blob(suit, [0, 0, 0], [0.098, 0.1, 0.095], 0, 0, 3);
    f.tube(suit, [0, 0, 0.02], [0, 0, -0.28], 0.088, 0.074, ROUND);
    for (const z of [-0.1, -0.21])
      f.tube('rust', [0, 0, z], [0, 0, z - 0.04], 0.089 + z * 0.02, 0.086 + z * 0.02, ROUND);
  },
  foreArm(f, { suit, glove, side }) {
    f.tube(suit, [0, 0, 0.02], [0, 0, -0.19], 0.074, 0.068, ROUND);
    f.tube(suit, [0, 0, -0.15], [0, 0, -0.23], 0.083, 0.08, ROUND, 0.012);
    hand(
      f,
      axes([0, -0.005, -0.215], [0, side === 'L' ? -1 : 1, 0], [0, 0, -1], [side === 'L' ? 1 : -1, 0, 0]),
      {
        side: side === 'L' ? 'left' : 'right',
        curl: [34, 40, 26],
        scale: 0.98,
        glove,
      },
    );
  },
};

// Two flames under the bottles of a jet pack. Added to a figure's torso.
export function jetFlames() {
  const f = new Form();
  for (const s of [-1, 1]) {
    f.loft(
      'flame',
      [
        [s * 0.12, 0.31, -0.72, 0.01, 0.01],
        [s * 0.12, 0.31, -0.36, 0.05, 0.05],
        [s * 0.12, 0.31, -0.12, 0.06, 0.06],
      ],
      7,
    );
    f.loft(
      'flamecore',
      [
        [s * 0.12, 0.31, -0.42, 0.008, 0.008],
        [s * 0.12, 0.31, -0.13, 0.064, 0.064],
      ],
      7,
    );
  }
  return stand(f);
}

export function contractorFigure({ jets = false } = {}) {
  const look = { suit: cloth('cream'), accent: trim('blue'), jets };
  const figure = new T.Group();
  figure.joints = {};
  for (const [name, parent, at] of JOINTS) {
    const joint = new T.Group();
    joint.position.set(...at);
    const form = new Form();
    const kind = name.replace(/[LR]$/, '');
    PIECES[kind](form, { ...look, side: name.at(-1) });
    const piece = form.done();
    piece.rotation.x = -PI / 2;
    joint.add(piece);
    (figure.joints[parent] ?? figure).add(joint);
    figure.joints[name] = joint;
  }
  return figure;
}

/* ---------- Ledger ---------- */

const EYES = {
  open: [
    [-0.036, -0.045],
    [0.036, -0.045],
    [0.036, 0.022],
    [0.02, 0.046],
    [-0.02, 0.046],
    [-0.036, 0.022],
  ],
  flat: [
    [-0.044, -0.014],
    [0.044, -0.014],
    [0.044, 0.012],
    [-0.044, 0.012],
  ],
  happy: [
    [-0.05, -0.02],
    [-0.03, -0.02],
    [0, 0.016],
    [0.03, -0.02],
    [0.05, -0.02],
    [0.014, 0.044],
    [-0.014, 0.044],
  ],
};
export const WHEELS = [-1, 1].flatMap(x => [-1, 1].map(y => [x * 0.25, y * 0.17])); // Where they touch.
const SOCKET = 0.33; // Half the width of his body.

// 1.35 m of helpfulness. `pose({...})` moves his eyes, arms and body. Hands are targets
// in his own axes: x to his left, -y in front, z up from the bottom of his box.
export function ledgerModel({ dock = false } = {}) {
  const lift = dock ? 0.2 : 0;
  const base = new Form();
  if (dock) {
    base.loft(
      'cream',
      [
        [0, 0, 0, 0.62, 0.62],
        [0, 0, 0.07, 0.62, 0.62],
        [0, 0, 0.2, 0.47, 0.47],
      ],
      8,
    );
    base.loft(
      'orange',
      [
        [0, 0, 0, 0.64, 0.64],
        [0, 0, 0.05, 0.64, 0.64],
      ],
      8,
    );
    for (let i = 0; i < 4; i++) {
      const a = (TAU * i) / 4;
      base.box('orange', [sin(a) * 0.53, -cos(a) * 0.53, 0.118], [0.2, 0.2, 0.05], 0.01, [0.66, 0, a]);
    }
  }
  const cart = base.joint([0, 0, lift]);
  const wheels = [];
  for (const x of [-1, 1])
    for (const y of [-1, 1]) {
      const wheel = cart.joint([x * 0.25, y * 0.17, 0.135]);
      wheel.tube('dark', [-0.045 * x, 0, 0], [0.05 * x, 0, 0], 0.135, 0.135, 10, 0.012);
      wheel.tube('cream', [0, 0, 0], [0.062 * x, 0, 0], 0.075, 0.068, 6, 0.006);
      wheels.push(wheel.object);
      cart.tube('dark', [x * 0.25, y * 0.17, 0.135], [x * 0.13, y * 0.09, 0.36], 0.03, 0.045, 6);
      cart.box('cream', [x * 0.25, y * 0.17, 0.285], [0.12, 0.2, 0.03], 0.01);
    }
  cart.box('gray', [0, 0, 0.33], [0.34, 0.36, 0.13], 0.02);
  const body = cart.joint([0, 0, 0.39]);
  const tall = 0.64;
  const edge = SOCKET - 0.018;
  body.box('white', [0, 0, tall / 2], [SOCKET * 2, SOCKET * 2, tall], 0.035);
  for (const a of [-1, 1]) {
    for (const b of [-1, 1])
      body.box('orange', [a * edge, b * edge, tall / 2], [0.052, 0.052, tall + 0.012], 0.018);
    for (const z of [0.02, tall - 0.02]) {
      body.box('orange', [0, a * edge, z], [SOCKET * 2 + 0.008, 0.052, 0.052], 0.018);
      body.box('orange', [a * edge, 0, z], [0.052, SOCKET * 2 + 0.008, 0.052], 0.018);
    }
    // Vents down his sides, and a filing slot at the back.
    for (const z of [0.2, 0.26, 0.32]) body.box('gray', [a * SOCKET, 0.14, z], [0.014, 0.18, 0.022], 0.003);
  }
  body.box('gray', [0, SOCKET + 0.004, 0.42], [0.42, 0.016, 0.1], 0.006);
  body.box('ink', [0, SOCKET + 0.012, 0.42], [0.36, 0.012, 0.025], 0.002);
  body.box('gray', [0, -SOCKET - 0.006, 0.37], [0.5, 0.05, 0.36], 0.03);
  body.box('glass', [0, -SOCKET - 0.026, 0.37], [0.43, 0.026, 0.29], 0.012);
  body.box('blue', [-0.2, -SOCKET - 0.004, 0.115], [0.1, 0.014, 0.05], 0.004);
  body.text('white', 'BCI', [-0.2, -SOCKET - 0.013, 0.115], 0.042);
  body.text('gray', 'LEDGER', [0.12, -SOCKET - 0.003, 0.115], 0.058);
  body.tube('dark', [0, 0, tall], [0, 0, tall + 0.035], 0.11, 0.1, 8, 0.008);
  body.tube('ink', [0, 0, tall + 0.03], [0, 0, tall + 0.08], 0.078, 0.078, 8);
  const lamp = body.joint([0, 0, tall + 0.075]);
  lamp.loft(
    'lamp',
    [
      [0, 0, 0, 0.072, 0.072],
      [0, 0, 0.085, 0.072, 0.072],
      [0, 0, 0.125, 0.045, 0.045],
    ],
    8,
  );

  // A whip aerial at the back. It never quite stops when he does.
  const whip = body.joint([-0.21, 0.2, tall]);
  whip.tube('dark', [0, 0, -0.01], [0, 0, 0.035], 0.017, 0.012, 6);
  whip.tube('gray', [0, 0, 0.03], [0, 0, 0.27], 0.006, 0.0045, 5);
  whip.blob('orange', [0, 0, 0.28], 0.017, 0, 0, 1);

  const faces = {};
  for (const [name, points] of Object.entries(EYES)) {
    const pair = body.joint([0, -SOCKET - 0.043, 0.366]);
    for (const s of [-1, 1])
      pair.mesh(
        'eye',
        points.map(([x, z]) => [s * 0.1 + x, 0, z]),
        [points.map((_, i) => i)],
        { both: true },
      );
    faces[name] = pair.object;
  }
  const arms = {};
  for (const [name, s] of [
    ['left', 1],
    ['right', -1],
  ]) {
    body.tube('gray', [s * (SOCKET - 0.01), -0.04, 0.33], [s * (SOCKET + 0.05), -0.04, 0.33], 0.055, 0.05, 8);
    const arm = body.joint([s * (SOCKET + 0.04), -0.04, 0.33]);
    arm.tube('white', [0, 0, 0], [0, 0, 1], 0.034, 0.042, 6);
    const fist = body.joint([0, 0, 0]);
    fist.box('orange', [0, 0, 0.035], [0.095, 0.095, 0.095], 0.016);
    arms[name] = { root: v3(s * (SOCKET + 0.04), -0.04, 0.33), arm: arm.object, fist: fist.object, s };
  }
  const model = stand(base);
  model.lamp = lamp.object;
  model.wheels = wheels;
  model.fists = { left: arms.left.fist, right: arms.right.fist };
  const turn = new T.Quaternion();
  const reach = ({ root, arm, fist }, [x, y, z]) => {
    const way = v3(x, y, z).sub(root);
    const long = max(0.05, way.length());
    turn.setFromRotationMatrix(along(way));
    arm.quaternion.copy(turn);
    arm.scale.set(1, 1, long);
    fist.position.set(x, y, z);
    fist.quaternion.copy(turn);
  };
  // `look` shifts his eyes in metres. Eyes: open, flat or happy.
  model.pose = ({
    eyes = 'open',
    look = [0, 0],
    left,
    right,
    tilt = 0,
    nod = 0,
    bob = 0,
    blink = 0,
    roll = 0,
    whip: bent = [0, 0],
    lamp: glow = 1,
  } = {}) => {
    for (const [name, pair] of Object.entries(faces)) {
      pair.visible = name === eyes;
      pair.position.x = look[0];
      pair.position.z = 0.366 + look[1];
      pair.scale.z = max(0.08, 1 - blink);
    }
    reach(arms.left, left ?? [0.5, -0.16, 0.12]);
    reach(arms.right, right ?? [-0.5, -0.16, 0.12]);
    body.object.rotation.set(nod, tilt, 0);
    body.object.position.z = 0.39 + bob;
    for (const wheel of wheels) wheel.rotation.x = roll;
    whip.object.rotation.set(bent[0], bent[1], 0);
    lamp.object.scale.setScalar(glow);
  };
  model.pose();
  return model;
}

/* ---------- The boss ---------- */

const MOODS = {
  flat: [-0.04, 0.5, 0],
  proud: [0.16, 0.2, 1],
  sorry: [0.36, 0.45, -1],
  think: [0.1, 0.45, 0],
  sly: [-0.14, 0.42, 1],
  blank: [0.02, 0.05, 0],
};

const WRIST = 1.1; // Radians.
// The cup's handle: how thick it is, and how far it stands from the middle of the cup.
const HANDLE = { r: 0.0085, out: 0.083 };

function bossHead(h) {
  h.tube('skin', [0, 0.01, -0.03], [0, 0.005, 0.07], 0.062, 0.058, 9);
  h.loft(
    'skin',
    [
      [0, -0.022, 0.035, 0.052, 0.052],
      [0, -0.012, 0.055, 0.082, 0.082],
      [0, -0.004, 0.11, 0.1, 0.102],
      [0, 0, 0.17, 0.102, 0.11],
      [0, 0.004, 0.225, 0.096, 0.108],
      [0, 0.008, 0.268, 0.07, 0.082],
      [0, 0.01, 0.286, 0.03, 0.04],
    ],
    12,
    2.4,
  );
  for (const s of [-1, 1]) {
    h.box('hair', [s * 0.098, 0.03, 0.168], [0.026, 0.115, 0.085], 0.01, [0, s * -0.06, 0]);
    h.box('hair', [s * 0.1, -0.032, 0.135], [0.018, 0.026, 0.07], 0.006);
    h.box('skin', [s * 0.108, 0, 0.125], [0.022, 0.036, 0.056], 0.009);
  }
  h.loft(
    'hair',
    [
      [0, 0.034, 0.075, 0.078, 0.08],
      [0, 0.034, 0.15, 0.1, 0.096],
      [0, 0.036, 0.215, 0.088, 0.09],
    ],
    10,
    2.4,
  );
  h.mesh(
    'skin',
    [
      [-0.013, -0.1, 0.165],
      [0.013, -0.1, 0.165],
      [0.024, -0.1, 0.1],
      [-0.024, -0.1, 0.1],
      [0, -0.142, 0.107],
      [0, -0.112, 0.168],
    ],
    [
      [0, 5, 4, 3],
      [5, 1, 2, 4],
      [3, 4, 2],
      [0, 1, 5],
    ],
    { out: [0, -0.08, 0.13] },
  );
  for (const s of [-1, 1]) {
    const x = s * 0.041;
    h.box('white', [x, -0.1, 0.152], [0.036, 0.014, 0.026], 0.004);
    for (const [dx, dz, w, t] of [
      [0, 0.021, 0.056, 0.0045],
      [0, -0.021, 0.056, 0.0045],
      [0.028, 0, 0.0045, 0.045],
      [-0.028, 0, 0.0045, 0.045],
    ])
      h.box('ink', [x + dx, -0.119, 0.147 + dz], [w, 0.006, t], 0);
    h.box('ink', [s * 0.089, -0.066, 0.15], [0.005, 0.105, 0.006], 0, [0, 0, s * 0.25]);
    h.box('hair', [s * 0.021, -0.113, 0.082], [0.046, 0.026, 0.022], 0.006, [0, s * 0.24, s * -0.18]);
  }
  h.box('ink', [0, -0.121, 0.15], [0.02, 0.005, 0.0045], 0);
}

function bossFace(h, mood) {
  const [brow, lid, smile] = MOODS[mood];
  const brows = h.joint();
  const [ax, az] = { think: [0.009, 0.006], sorry: [0.007, -0.003] }[mood] ?? [0, 0];
  for (const s of [-1, 1]) {
    const x = s * 0.041;
    h.box('ink', [x + ax, -0.108, 0.15 + az], [0.013, 0.004, 0.016], 0.001);
    h.box('skin', [x, -0.105, 0.17 - lid * 0.012], [0.041, 0.014, 0.012], 0.003);
    const lift = (mood === 'think' && s > 0 ? 0.01 : 0) + (smile > 0 ? 0.006 : 0);
    brows.box('hair', [x, -0.109, 0.187 + lift], [0.05, 0.015, 0.012], 0.003, [0, s * brow, 0]);
    if (smile)
      h.box('ink', [s * 0.023, -0.093, 0.059 + smile * 0.004], [0.016, 0.012, 0.007], 0.002, [
        0,
        -s * smile * 0.55,
        0,
      ]);
  }
  // Hangs from the top lip, so it opens downwards.
  const mouth = h.joint([0, -0.096, 0.065]);
  mouth.box('ink', [0, 0, -0.006], [0.036, 0.012, smile <= 0 ? 0.008 : 0.012], 0.002);
  return { brows: brows.object, mouth: mouth.object };
}

// A tired middle manager. `pose` takes hand targets in his own axes, where his front
// is -Y, and rebuilds his arms only when they move.
const HIPS = 0.92;
const BREATH = LIFE.boss.chest;
export function bossModel({ mug = false, board = false } = {}) {
  const g = new Form();
  for (const s of [-1, 1]) {
    g.box('dark', [s * 0.11, -0.05, 0.045], [0.105, 0.28, 0.09], 0.02, [0, 0, 0], [0.85, 0.7]);
    g.tube('trousers', [s * 0.105, 0, 0.88], [s * 0.115, 0, 0.07], 0.108, 0.075, 8);
  }
  g.loft(
    'trousers',
    [
      [0, 0, 0.78, 0.19, 0.145],
      [0, -0.01, 0.9, 0.215, 0.17],
    ],
    12,
    2.5,
  );
  g.loft(
    'dark',
    [
      [0, -0.012, 0.885, 0.222, 0.18],
      [0, -0.015, 0.925, 0.226, 0.186],
    ],
    12,
    2.5,
  );
  g.box('steel', [0, -0.2, 0.905], [0.05, 0.02, 0.036], 0.005);
  // From the belt up he leans, breathes and turns in one piece.
  const chest = g.joint();
  chest.loft(
    'white',
    [
      [0, -0.015, 0.915, 0.222, 0.182],
      [0, -0.04, 1.03, 0.245, 0.215],
      [0, -0.032, 1.15, 0.243, 0.2],
      [0, -0.005, 1.31, 0.232, 0.152],
      [0, 0.005, 1.425, 0.185, 0.115],
      [0, 0.005, 1.475, 0.085, 0.075],
    ],
    12,
    2.5,
  );
  for (const [a, b, wide] of [
    [[0, -0.098, 1.452], [0, -0.142, 1.36], 0.03],
    [[0, -0.142, 1.36], [0, -0.236, 1.15], 0.042],
    [[0, -0.236, 1.15], [0, -0.258, 1.0], 0.05],
  ]) {
    const tilt = Math.atan2(a[1] - b[1], a[2] - b[2]);
    const long = Math.hypot(a[1] - b[1], a[2] - b[2]);
    chest.box(
      'rust',
      a.map((v, k) => (v + b[k]) / 2),
      [wide * 1.7, 0.016, long + 0.012],
      0.004,
      [-tilt, 0, 0],
    );
  }
  chest.box('orange', [0, -0.108, 1.45], [0.05, 0.034, 0.042], 0.008, [0, 0, 0], [1.2, 1]);
  for (const s of [-1, 1]) {
    chest.box('white', [s * 0.052, -0.088, 1.462], [0.075, 0.026, 0.045], 0.006, [0.35, s * 0.55, s * 0.25]);
    chest.blob('white', [s * 0.225, 0, 1.375], 0.082, 0, 0, 3);
  }
  chest.box('paper', [0.118, -0.193, 1.235], [0.08, 0.012, 0.055], 0.003, [-0.16, 0, 0.26]);
  chest.box('blue', [0.118, -0.2, 1.252], [0.08, 0.008, 0.02], 0.002, [-0.16, 0, 0.26]);
  const head = chest.joint([0, 0, 1.465]);
  bossHead(head);
  const moods = {};
  for (const mood of Object.keys(MOODS)) {
    const face = head.joint();
    moods[mood] = { face: face.object, ...bossFace(face, mood) };
  }
  const lids = head.joint();
  for (const s of [-1, 1]) lids.box('skin', [s * 0.041, -0.1065, 0.152], [0.041, 0.013, 0.03], 0.003);

  const parts = {};
  const hands = { left: {}, right: {} };
  for (const [name, s] of [
    ['left', 1],
    ['right', -1],
  ]) {
    // One unit long, stretched between the joints.
    const upper = chest.joint(),
      sleeve = chest.joint(),
      fore = chest.joint(),
      knob = chest.joint();
    const down = v3(0, 0, 1);
    limb(upper, 'white', down, [0, 0.07], [1, 0.055]);
    // Short sleeves with a crease and a hem.
    limb(sleeve, 'white', down, [0, 0.08], [0.35, 0.082], [0.5, 0.079], [0.72, 0.0835], [0.9, 0.083]);
    limb(sleeve, 'white', down, [0.88, 0.085], [0.9, 0.087], [0.98, 0.087], [1, 0.085]);
    // Thickest just below the elbow.
    limb(fore, 'skin', down, [0, 0.05], [0.22, 0.054], [0.5, 0.0475], [0.8, 0.037], [1, 0.033]);
    knob.blob('skin', [0, 0, 0], 0.0515, 0, 0, 3);
    for (const curl of ['rest', 'open', 'flat', 'point', 'hold']) {
      const palm = chest.joint();
      hand(palm, new T.Matrix4(), {
        wear: 'boss',
        side: name,
        curl: curl === 'hold' ? 'rest' : curl,
        wrap: curl === 'hold' ? { r: HANDLE.r, lean: 0 } : undefined,
      });
      if (s < 0) palm.box('dark', [0, -0.035, 0], [0.072, 0.03, 0.05], 0.006);
      hands[name][curl] = palm.object;
    }
    parts[name] = { s, upper: upper.object, sleeve: sleeve.object, fore: fore.object, knob: knob.object };
  }
  let clip, cup;
  if (mug) {
    // Always upright. He has not spilled a drop since the merger.
    cup = chest.joint();
    cup.tube('blue', [0, 0, -0.058], [0, 0, 0.064], 0.045, 0.048, 12, 0.004);
    cup.tube('ink', [0, 0, 0.058], [0, 0, 0.0655], 0.04, 0.04, 12);
    cup.text('white', 'BCI', [0, -0.0495, 0.002], 0.038);
    const { r, out } = HANDLE;
    const loop = [
      [-0.04, 0, 0.045],
      [-out + 0.012, 0, 0.05],
      [-out, 0, 0.038],
      [-out, 0, -0.038],
      [-out + 0.012, 0, -0.05],
      [-0.04, 0, -0.045],
    ];
    loop.forEach((at, i) => {
      if (i) cup.tube('blue', loop[i - 1], at, r, r, 7);
      cup.blob('blue', at, r, 0, 0, 1);
    });
  }
  if (board) {
    clip = chest.joint();
    clip.box('wood', [0, 0, 0], [0.24, 0.012, 0.33], 0.006);
    clip.box('paper', [0, -0.009, -0.012], [0.205, 0.006, 0.28], 0.002);
    clip.box('steel', [0, -0.012, 0.15], [0.09, 0.02, 0.035], 0.005);
    for (let i = 0; i < 6; i++)
      clip.box(
        'officedust2',
        [i % 3 ? -0.01 : -0.03, -0.0125, 0.085 - i * 0.034],
        [i % 3 ? 0.15 : 0.11, 0.001, 0.007],
        0,
      );
  }
  const model = stand(g);
  const stretch = (part, from, to) => {
    const way = to.clone().sub(from);
    part.position.copy(from);
    part.quaternion.setFromRotationMatrix(along(way));
    part.scale.set(1, 1, way.length());
  };
  // `way` is where the fingers point. A wrist only turns so far from its forearm.
  function arm({ s, upper, sleeve, fore, knob }, target, curl, palm, way) {
    const shoulder = v3(s * 0.225, 0, 1.375);
    // Elbows hang down and a little out, and never lead behind his back.
    const { joint, tip } = bend(shoulder.toArray(), target, [0.29, 0.26], [s * 0.6, 0.2, -1]);
    stretch(upper, shoulder, joint);
    stretch(sleeve, shoulder, shoulder.clone().lerp(joint, 0.8));
    stretch(fore, joint, tip);
    knob.position.copy(joint);
    const ahead = tip.clone().sub(joint).normalize();
    if (way) {
      const goal = v3(...way).normalize();
      const angle = ahead.angleTo(goal);
      if (angle > 0.001) ahead.lerp(goal, min(1, WRIST / angle)).normalize();
    }
    const up = v3(...palm);
    up.addScaledVector(ahead, -up.dot(ahead)).normalize();
    const matrix = axes(tip, ahead.clone().cross(up), ahead, up);
    for (const [name, object] of Object.entries(hands[s > 0 ? 'left' : 'right'])) {
      object.visible = name === curl;
      matrix.decompose(object.position, object.quaternion, object.scale);
    }
    return matrix;
  }
  model.pose = ({
    left = [0.3, -0.05, 0.86],
    right = [-0.3, -0.05, 0.86],
    mood = 'flat',
    head: nod = [0, 0, 0],
    leftHand = 'rest',
    rightHand = 'rest',
    leftPalm = [0, 0, 1],
    rightPalm = [0, 0, 1],
    leftWay,
    rightWay,
    sip = 0,
    lean = [0, 0, 0],
    shift = 0,
    breath = 0,
    blink = 0,
    mouth = 0,
    brow = 0,
  } = {}) => {
    for (const [name, one] of Object.entries(moods)) {
      one.face.visible = name === mood;
      one.mouth.scale.z = 1 + mouth;
      one.brows.position.z = brow;
    }
    lids.object.visible = blink > 0.45;
    // Turn about the belt, not about the floor.
    chest.object.rotation.set(...lean);
    chest.object.scale.y = 1 + BREATH * breath;
    chest.object.position
      .set(0, 0, -HIPS)
      .applyEuler(chest.object.rotation)
      .add(v3(shift, 0, HIPS));
    head.object.rotation.set(...nod, 'ZYX');
    const held = arm(parts.left, left, leftHand, leftPalm, leftWay);
    const other = arm(parts.right, right, rightHand, rightPalm, rightWay);
    if (cup) {
      cup.object.visible = rightHand === 'hold';
      // The handle sits in the fist, and the cup hangs level from it whatever the wrist does.
      const [y, z] = middleOf({ r: HANDLE.r, lean: 0 }, 0);
      const back = v3().setFromMatrixColumn(other, 2).setZ(0).normalize();
      cup.object.position.set(0, y, z).applyMatrix4(other).addScaledVector(back, -HANDLE.out);
      cup.object.rotation.set(sip, 0, Math.atan2(-back.y, -back.x));
    }
    if (!clip) return;
    const spot = v3(0, 0.1, 0)
      .applyMatrix4(held)
      .add(v3(-0.06, -0.02, 0.07));
    place(spot.toArray(), [-0.5, 0.05, 0.25]).decompose(
      clip.object.position,
      clip.object.quaternion,
      clip.object.scale,
    );
  };
  model.pose();
  return model;
}

/* ---------- Tools ---------- */

// The starter kit: a slim, real toothbrush, held by the back half of the handle.
export function toothbrush(g, at, way, up, size = 1) {
  const line = v3(...way).normalize();
  const top = v3(...up);
  top.addScaledVector(line, -top.dot(line)).normalize();
  const b = g.at(axes(at, line.clone().cross(top), line, top).scale(v3(size, size, size)));
  b.box('blue', [0, -0.02, 0], [0.02, 0.2, 0.016], 0.005);
  b.box('blue', [0, 0.13, 0], [0.013, 0.12, 0.012], 0.004);
  b.box('blue', [0, 0.225, 0], [0.026, 0.085, 0.013], 0.005);
  b.box('white', [0, -0.05, 0.0085], [0.012, 0.09, 0.003], 0.001);
  for (let row = 0; row < 5; row++)
    b.box(row === 2 ? 'blue' : 'white', [0, 0.193 + row * 0.016, -0.021], [0.022, 0.012, 0.032], 0.002);
  return b;
}

// A cheap push broom, from the top of its handle to its head on the floor.
export function broom(g, a, b) {
  const [top, foot] = [v3(...a), v3(...b)];
  const way = foot.clone().sub(top);
  g.tube('wood', a, b, 0.0145, 0.0145, 7);
  g.tube('rust', a, top.clone().addScaledVector(way.clone().normalize(), 0.09).toArray(), 0.017, 0.017, 7);
  const head = g.at(b, Math.atan2(way.y, way.x) - TAU / 4);
  head.tube('steel', [0, -0.03, 0.05], [0, 0, 0], 0.022, 0.026, 7);
  head.box('rust', [0, 0, 0], [0.46, 0.085, 0.045], 0.01);
  for (let i = 0; i < 15; i++) {
    const lean = (((i * 37) % 7) - 3) * 0.02;
    head.box(
      'straw',
      [(i - 7) * 0.0295, 0.008, -0.062],
      [0.027, 0.075, 0.09],
      0.004,
      [0.16 + lean, lean, 0],
      [0.85, 0.8],
    );
  }
}

/* ---------- Rockets ---------- */

export const SHIPS = {
  drop: { tall: 9.4, wide: 1.45, sill: 2.1 },
  earth: { tall: 15.5, wide: 1.55, sill: 2.1 },
};

// A fold-down ramp from a hatch sill, going down and towards -Y.
export function ramp(g, [x, y, z], drop, run, wide) {
  const long = Math.hypot(run, drop);
  const r = g.at([x, y, z], [Math.atan2(drop, run), 0, 0]);
  r.box('gray', [0, -long / 2, -0.05], [wide, long, 0.09], 0.01);
  const count = Math.floor(long / 0.62);
  for (let i = 0; i < count; i++)
    r.box('steel', [0, (-(i + 0.5) * long) / count, 0], [wide * 0.8, long / count - 0.09, 0.02], 0.006);
  for (const s of [-1, 1]) {
    r.box('cream', [s * (wide / 2 + 0.05), -long / 2, 0], [0.1, long + 0.1, 0.14], 0.025);
    r.box('yellow', [s * wide * 0.45, -long / 2, 0.004], [0.045, long * 0.98, 0.012], 0);
  }
}

// Both ships from the reference picture. The front and the hatch face -Y. `flame`
// is a separate part, so the engines can flicker, and is null until asked for.
export function rocketModel({ kind = 'drop', door = false, burn = 0 } = {}) {
  const { tall, wide, sill } = SHIPS[kind];
  const g = new Form();
  const neck = tall * 0.7;
  g.loft(
    'cream',
    [
      [0, 0, sill, wide * 0.84, wide * 0.84],
      [0, 0, sill + 0.7, wide * 0.97, wide * 0.97],
      [0, 0, tall * 0.45, wide, wide],
      [0, 0, neck, wide * 0.86, wide * 0.86],
    ],
    12,
  );
  g.loft(
    'rust',
    [
      [0, 0, neck, wide * 0.9, wide * 0.9],
      [0, 0, neck + 0.1, wide * 0.9, wide * 0.9],
      [0, 0, tall * 0.86, wide * 0.52, wide * 0.52],
      [0, 0, tall, 0.1, 0.1],
    ],
    12,
  );
  if (kind === 'earth')
    g.loft(
      'rust',
      [
        [0, 0, tall * 0.5, wide * 1.005, wide * 1.005],
        [0, 0, tall * 0.62, wide * 0.95, wide * 0.95],
      ],
      12,
    );
  for (const z of [tall * 0.36, tall * 0.45])
    g.loft(
      'steel',
      [
        [0, 0, z, wide * 1.006, wide * 1.006],
        [0, 0, z + 0.035, wide * 1.006, wide * 1.006],
      ],
      12,
    );
  g.loft(
    'gray',
    [
      [0, 0, 1.15, 0.86, 0.86],
      [0, 0, 1.55, 0.72, 0.72],
      [0, 0, 1.6, 0.98, 0.98],
      [0, 0, sill + 0.02, wide * 0.84, wide * 0.84],
    ],
    10,
  );
  const window = tall * 0.6;
  g.ring('steel', [0, -wide * 0.93, window], 0.36, 0.15, 0.24);
  g.tube('glass', [0, -wide * 0.9, window], [0, -wide * 0.97, window], 0.38, 0.38, 12);
  g.box('warm', [wide * 0.62, -wide * 0.72, sill + 0.55], [0.14, 0.05, 0.05], 0.01, [0, 0, 0.7]);
  for (let i = 0; i < 4; i++) {
    const fin = g.at([0, 0, 0], (TAU * (i + 0.5)) / 4);
    const outline = [
      [wide * 0.82, tall * 0.44],
      [wide * 1.72, tall * 0.25],
      [wide * 1.72, 0],
      [wide * 1.4, 0],
      [wide * 0.8, sill + 0.2],
    ];
    const points = [-1, 1].flatMap(side => outline.map(([x, z]) => [x, side * 0.1, z]));
    const n = outline.length;
    const faces = [outline.map((_, k) => k), outline.map((_, k) => n + k)];
    outline.forEach((_, k) => faces.push([k, (k + 1) % n, n + ((k + 1) % n), n + k]));
    fin.mesh('rust', points, faces, { out: [wide * 1.25, 0, tall * 0.2] });
    fin.box('cream', [wide * 1.56, 0, tall * 0.17], [0.22, 0.23, 0.5], 0.02);
  }
  if (door) {
    const y = -wide * 0.98;
    g.box('dark', [0, y + 0.22, sill + 1.35], [1.25, 0.6, 2.2], 0.02);
    for (const s of [-1, 1]) g.box('cream', [s * 0.72, y - 0.02, sill + 1.3], [0.2, 0.4, 2.45], 0.03);
    g.box('cream', [0, y - 0.02, sill + 2.55], [1.64, 0.4, 0.22], 0.03);
    g.box('warm', [0, y - 0.12, sill + 2.38], [0.6, 0.06, 0.05], 0.01);
    ramp(g, [0, y, sill + 0.18], sill + 0.1, 4.6, 1.2);
  }
  let flame = null;
  if (burn) {
    flame = g.joint([0, 0, 1.2]);
    flame.loft(
      'flame',
      [
        [0, 0.05, -burn - 1.2, 0.05, 0.05],
        [0.05, 0, -burn * 0.5 - 1.2, 0.6, 0.6],
        [0, 0, -0.9, 0.85, 0.85],
        [0, 0, 0, 0.6, 0.6],
      ],
      8,
    );
    flame.loft(
      'flamecore',
      [
        [0, 0, -burn * 0.42 - 0.65, 0.2, 0.2],
        [0, 0, -0.3, 0.9, 0.9],
        [0, 0, 0.05, 0.66, 0.66],
      ],
      8,
    );
  }
  const model = stand(g);
  model.flame = flame?.object ?? null;
  return model;
}

// The Earth rocket's own pad, with a gantry and a striped rim.
export function launchPad(g) {
  g.loft(
    'gray',
    [
      [0, 0, -0.6, 4.6, 4.6],
      [0, 0, 0.12, 4.6, 4.6],
      [0, 0, 0.2, 4.4, 4.4],
    ],
    14,
  );
  g.loft(
    'steel',
    [
      [0, 0, 0.15, 3.2, 3.2],
      [0, 0, 0.42, 3, 3],
    ],
    14,
  );
  for (let i = 0; i < 14; i++) {
    const a = (TAU * i) / 14;
    g.box(i % 2 ? 'yellow' : 'ink', [cos(a) * 4.05, sin(a) * 4.05, 0.21], [0.45, 1.2, 0.03], 0.005, [
      0,
      0,
      a,
    ]);
  }
  for (const x of [2.1, 3.3])
    for (const y of [-0.7, 0.7]) g.box('steel', [x, y + 1.7, 3.6], [0.14, 0.14, 7], 0.02);
  for (const z of [1.6, 3.2, 4.8, 6.4]) {
    g.box('steel', [2.7, 1.7, z], [1.3, 1.5, 0.1], 0.015);
    g.box('rust', [2.7, 0.98, z + 0.55], [1.3, 0.06, 0.08], 0.01);
  }
  g.box('cream', [2.7, 1.7, 7], [1.5, 1.7, 0.25], 0.04);
  g.box('warm', [2.7, 0.83, 6.9], [0.8, 0.04, 0.08], 0.01);
}
