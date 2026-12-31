// Small things that many models share: crates, tanks, pipes, arms and furniture. Each
// is built once, stands on the ground around its own middle and faces +Z. SIZE is the
// room it may take up, half the width, the height and half the depth, in metres.
import * as T from 'three';
import { Form } from './form.js';

const TAU = 2 * Math.PI;
const { PI, cos, sin } = Math;
const GREEN = 'screen';

export const SIZE = {
  hoist: [0.36, 2.5, 0.36],
  pistonBody: [0.5, 0.7, 0.5],
  pistonRod: [0.5, 1, 0.5],
  cogC: [0.5, 0.22, 0.5],
  cogE: [0.5, 0.22, 0.5],
  pipe: [0.5, 1, 0.5],
  pipeLong: [1, 1, 0.5],
  pipeBend: [0.95, 1, 0.95],
  pipeValve: [0.5, 1, 0.51],
  glassPipeLong: [1, 1, 0.5],
  funnelSquare: [0.56, 1, 0.56],
  funnelHigh: [0.56, 1.5, 0.56],
  hoodWindow: [0.6, 1.29, 0.75],
  hoodStrong: [0.6, 1.35, 0.8],
  scanner: [0.24, 1.27, 0.89],
  tankSmall: [0.32, 0.6, 0.26],
  tankLarge: [0.38, 0.6, 0.38],
  generator: [0.35, 0.4, 0.26],
  generatorLarge: [0.5, 0.68, 0.65],
  wireless: [0.38, 0.6, 0.25],
  walkway: [0.5, 0.6, 0.63],
  walkwayStairs: [1, 1.4, 0.63],
  beacon: [0.2, 1.29, 0.2],
  cone: [0.15, 0.31, 0.15],
  boxLarge: [0.55, 0.55, 0.5],
  boxWide: [0.3, 0.55, 0.5],
  boxLong: [0.55, 0.55, 0.25],
  boxSmall: [0.3, 0.55, 0.25],
  barrel: [0.1, 0.25, 0.1],
  barrels: [0.28, 0.35, 0.25],
  deskScreen: [0.26, 0.64, 0.11],
  chair: [0.13, 0.34, 0.13],
  stool: [0.08, 0.17, 0.08],
  dishLarge: [0.42, 0.81, 0.37],
  dish: [0.34, 0.62, 0.28],
  frame: [0.5, 1, 0.5],
  supports: [0.41, 1, 0.41],
  shed: [1, 1, 1],
  coilStand: [0.46, 1.3, 0.2],
  pod: [0.25, 0.8, 0.5],
  craftCargo: [0.75, 0.9, 1.25],
  rocketTop: [0.5, 0.8, 0.5],
  rocketSides: [0.5, 1, 0.5],
  rocketFuel: [0.5, 0.5, 0.5],
  rocketFins: [0.6, 0.7, 0.6],
  rockTall: [0.46, 0.5, 0.42],
  rockWide: [0.46, 0.5, 0.47],
  meteor: [0.43, 0.74, 0.41],
};

// A packing crate: a dark frame, plank or panel sides, straps and a stencil.
function crate(f, [w, h, d], color, trim) {
  f.box(color, [0, 0, h / 2], [w * 1.94, d * 1.94, h * 0.97], 0.02);
  const e = 0.05;
  for (const x of [-1, 1])
    for (const y of [-1, 1])
      f.box(trim, [x * (w - e / 2), y * (d - e / 2), h / 2], [e * 1.2, e * 1.2, h], 0.01);
  for (const z of [e / 2, h - e / 2])
    for (const s of [-1, 1]) {
      f.box(trim, [0, s * (d - e / 2), z], [w * 2 - 0.02, e * 1.1, e], 0.008);
      f.box(trim, [s * (w - e / 2), 0, z], [e * 1.1, d * 2 - 0.02, e], 0.008);
    }
  for (const s of [-1, 1]) {
    f.box('dark', [s * w * 0.42, 0, h - 0.004], [0.06, d * 1.96, 0.012], 0);
    f.box('dark', [s * w * 0.42, -d + 0.004, h / 2], [0.06, 0.016, h * 0.94], 0);
    f.box('steel', [s * w * 0.42, -d - 0.0, h * 0.72], [0.08, 0.02, 0.06], 0.004);
  }
  f.box('paper', [0, -d + 0.008, h * 0.42], [w * 0.36, 0.022, h * 0.2], 0.002);
  f.box('rust', [0, -d + 0.0, h * 0.45], [w * 0.24, 0.018, 0.022], 0);
}

function tank(f, r, h, color, trim, { x = 0, y = 0, sides = 10 } = {}) {
  f.loft(
    color,
    [
      [x, y, 0.05, r * 0.92, r * 0.92],
      [x, y, 0.09, r, r],
      [x, y, h * 0.8, r, r],
      [x, y, h * 0.92, r * 0.72, r * 0.72],
      [x, y, h * 0.95, r * 0.3, r * 0.3],
    ],
    sides,
  );
  f.loft(
    'gray',
    [
      [x, y, 0, r, r],
      [x, y, 0.06, r, r],
    ],
    sides,
  );
  for (const z of [h * 0.26, h * 0.64])
    f.loft(
      trim,
      [
        [x, y, z, r * 1.03, r * 1.03],
        [x, y, z + h * 0.07, r * 1.03, r * 1.03],
      ],
      sides,
    );
  f.tube('dark', [x, y, h * 0.93], [x, y, h], r * 0.2, r * 0.2, 6);
}

function dishOn(f, r, at, tilt, turn) {
  const d = f.at(at, [tilt, 0, turn]);
  d.loft(
    'white',
    [
      [0, 0, 0, r * 0.18, r * 0.18],
      [0, 0, r * 0.16, r * 0.66, r * 0.66],
      [0, 0, r * 0.4, r, r],
    ],
    12,
  );
  d.loft(
    'steel',
    [
      [0, 0, r * 0.41, r * 0.9, r * 0.9],
      [0, 0, r * 0.415, r * 0.9, r * 0.9],
    ],
    12,
  );
  d.loft(
    'rust',
    [
      [0, 0, r * 0.36, r * 1.02, r * 1.02],
      [0, 0, r * 0.43, r * 1.02, r * 1.02],
    ],
    12,
  );
  d.loft(
    'gray',
    [
      [0, 0, r * 0.4, r * 0.86, r * 0.86],
      [0, 0, r * 0.44, r * 0.86, r * 0.86],
    ],
    12,
  );
  for (let i = 0; i < 3; i++) {
    const a = (TAU * i) / 3;
    d.tube('steel', [cos(a) * r * 0.7, sin(a) * r * 0.7, r * 0.42], [0, 0, r * 0.95], r * 0.03, r * 0.03, 5);
  }
  d.tube('redlamp', [0, 0, r * 0.9], [0, 0, r * 1.04], r * 0.1, r * 0.07, 6);
}

function flangedPipe(f, a, b, r, color, trim = 'gray') {
  f.tube(color, a, b, r, r, 10);
  const way = new T.Vector3(...b).sub(new T.Vector3(...a)).normalize();
  for (const [end, s] of [
    [a, 1],
    [b, -1],
  ]) {
    const inner = end.map((v, k) => v + s * way.getComponent(k) * 0.09);
    f.tube(trim, end, inner, r * 1.24, r * 1.24, 10, 0.02);
  }
}

function cog(f, color, hub, teeth) {
  const [r, h] = [0.4, 0.22];
  f.loft(
    color,
    [
      [0, 0, 0.02, r, r],
      [0, 0, h - 0.02, r, r],
    ],
    14,
  );
  for (let i = 0; i < teeth; i++) {
    const a = (TAU * i) / teeth;
    f.box(
      color,
      [cos(a) * 0.435, sin(a) * 0.435, h / 2],
      [0.125, 0.13, h * 0.9],
      0.015,
      [0, 0, a],
      [0.9, 0.8],
    );
  }
  f.loft(
    'dark',
    [
      [0, 0, 0, r * 0.72, r * 0.72],
      [0, 0, h, r * 0.72, r * 0.72],
    ],
    14,
  );
  for (let i = 0; i < 5; i++) {
    const a = (TAU * i) / 5;
    f.box(color, [cos(a) * r * 0.42, sin(a) * r * 0.42, h / 2], [r * 0.7, 0.07, h + 0.0], 0.01, [0, 0, a]);
  }
  f.loft(
    hub,
    [
      [0, 0, 0, r * 0.32, r * 0.32],
      [0, 0, h, r * 0.32, r * 0.32],
    ],
    8,
  );
}

// Two bones of a robot arm share this: a boxed beam with a joint at the bottom.
function armBone(f, top) {
  f.tube('dark', [-0.19, 0, 0], [0.19, 0, 0], 0.19, 0.19, 10, 0.02);
  f.tube('yellow', [-0.2, 0, 0], [0.2, 0, 0], 0.1, 0.1, 8);
  f.box('white', [0, 0, 0.46], [0.27, 0.27, 0.78], 0.04, [0, 0, 0], [0.8, 0.8]);
  f.box('orange', [0, 0, 0.5], [0.285, 0.29, 0.13], 0.02);
  f.box('gray', [0, -0.13, 0.36], [0.12, 0.05, 0.34], 0.01);
  f.tube('steel', [0.13, 0.1, 0.12], [0.13, 0.06, 0.72], 0.032, 0.032, 6);
  if (top) f.box('gray', [0, 0, 0.9], [0.24, 0.24, 0.12], 0.03);
}
function armBase(f) {
  f.loft(
    'gray',
    [
      [0, 0, 0, 0.5, 0.5],
      [0, 0, 0.12, 0.5, 0.5],
      [0, 0, 0.17, 0.42, 0.42],
    ],
    10,
  );
  f.loft(
    'orange',
    [
      [0, 0, 0.16, 0.38, 0.38],
      [0, 0, 0.36, 0.32, 0.32],
    ],
    10,
  );
  f.loft(
    'dark',
    [
      [0, 0, 0.34, 0.34, 0.34],
      [0, 0, 0.41, 0.34, 0.34],
    ],
    10,
  );
  for (const s of [-1, 1]) f.box('white', [s * 0.26, 0, 0.55], [0.11, 0.3, 0.3], 0.03);
  for (let i = 0; i < 6; i++)
    f.tube(
      'steel',
      [cos((TAU * i) / 6) * 0.45, sin((TAU * i) / 6) * 0.45, 0.1],
      [cos((TAU * i) / 6) * 0.45, sin((TAU * i) / 6) * 0.45, 0.15],
      0.03,
      0.03,
      6,
    );
}

function rock(f, [w, h, d], color, seed, layers) {
  // Tilted slabs, one on another, each a little smaller.
  for (let i = 0; i < layers; i++) {
    const t = i / layers;
    const s = 1 - t * 0.42;
    const wide = [w * s * 0.96, d * s * 0.96];
    const a = seed * 1.7 + i * 2.1;
    const off = [cos(a) * w * 0.12 * t, sin(a) * d * 0.12 * t];
    f.loft(
      color,
      [
        [...off, h * t, wide[0], wide[1]],
        [off[0] + 0.02, off[1], h * (t + 0.72 / layers), wide[0] * 0.98, wide[1] * 0.94],
        [off[0], off[1] + 0.015, h * (t + 1 / layers), wide[0] * 0.8, wide[1] * 0.78],
      ],
      7,
      2.3,
      seed * 0.37 + i * 0.41,
    );
  }
}

const MAKE = {
  boxLarge: f => crate(f, SIZE.boxLarge, 'straw', 'darkwood'),
  boxWide: f => crate(f, SIZE.boxWide, 'yellow', 'gray'),
  boxLong: f => crate(f, SIZE.boxLong, 'blue', 'steel'),
  boxSmall: f => crate(f, SIZE.boxSmall, 'straw', 'wood'),
  barrel(f) {
    f.loft(
      'rust',
      [
        [0, 0, 0, 0.088, 0.088],
        [0, 0, 0.12, 0.096, 0.096],
        [0, 0, 0.235, 0.088, 0.088],
      ],
      9,
    );
    for (const z of [0.05, 0.17])
      f.loft(
        'white',
        [
          [0, 0, z, 0.098, 0.098],
          [0, 0, z + 0.022, 0.098, 0.098],
        ],
        9,
      );
    f.loft(
      'gray',
      [
        [0, 0, 0.232, 0.08, 0.08],
        [0, 0, 0.25, 0.08, 0.08],
      ],
      9,
    );
  },
  barrels(f) {
    for (const [x, y, s, c] of [
      [-0.15, 0.09, 1, 'rust'],
      [0.13, 0.11, 0.9, 'blue'],
      [0.02, -0.12, 0.98, 'yellow'],
    ]) {
      const [r, h] = [0.125 * s, 0.35 * s];
      f.loft(
        c,
        [
          [x, y, 0, r * 0.92, r * 0.92],
          [x, y, h * 0.5, r, r],
          [x, y, h * 0.96, r * 0.92, r * 0.92],
        ],
        9,
      );
      for (const z of [0.22, 0.68])
        f.loft(
          'steel',
          [
            [x, y, h * z, r * 1.02, r * 1.02],
            [x, y, h * (z + 0.07), r * 1.02, r * 1.02],
          ],
          9,
        );
      f.loft(
        'dark',
        [
          [x, y, h * 0.95, r * 0.8, r * 0.8],
          [x, y, h, r * 0.8, r * 0.8],
        ],
        9,
      );
      f.box('paper', [x, y - r * 0.98, h * 0.48], [r * 0.8, 0.01, h * 0.2], 0);
    }
  },
  tankSmall(f) {
    for (const [s, c] of [
      [-1, 'white'],
      [1, 'orange'],
    ])
      tank(f, 0.14, 0.58, c, 'gray', { x: s * 0.155, sides: 9 });
    f.box('steel', [0, 0, 0.3], [0.6, 0.06, 0.05], 0.01);
    f.box('gray', [0, 0, 0.02], [0.63, 0.5, 0.04], 0.01);
    f.tube('steel', [-0.155, 0, 0.57], [0.155, 0, 0.57], 0.022, 0.022, 6);
    f.tube('yellow', [0, -0.06, 0.57], [0, -0.02, 0.57], 0.05, 0.05, 8);
  },
  tankLarge(f) {
    tank(f, 0.35, 0.6, 'white', 'rust', { sides: 12 });
    f.box('gray', [0, -0.345, 0.3], [0.14, 0.05, 0.2], 0.012);
    f.box(GREEN, [0, -0.372, 0.3], [0.03, 0.012, 0.13], 0.002);
    for (const s of [-1, 1]) f.box('steel', [s * 0.33, 0, 0.12], [0.08, 0.2, 0.24], 0.012);
  },
  generator(f) {
    f.box('gray', [0, 0, 0.03], [0.68, 0.5, 0.06], 0.01);
    f.box('yellow', [0, 0, 0.2], [0.6, 0.42, 0.28], 0.035);
    for (let i = 0; i < 5; i++) f.box('dark', [-0.16 + i * 0.05, -0.212, 0.2], [0.02, 0.02, 0.17], 0.002);
    f.box('dark', [0.17, -0.212, 0.22], [0.16, 0.02, 0.13], 0.004);
    f.box(GREEN, [0.14, -0.224, 0.25], [0.05, 0.008, 0.025], 0);
    f.box('redlamp', [0.21, -0.224, 0.25], [0.025, 0.008, 0.025], 0);
    f.tube('dark', [-0.2, 0.1, 0.33], [-0.2, 0.1, 0.4], 0.045, 0.04, 7);
    f.box('steel', [0.08, 0, 0.36], [0.26, 0.05, 0.03], 0.008);
  },
  generatorLarge(f) {
    f.box('gray', [0, 0, 0.04], [0.98, 1.28, 0.08], 0.012);
    f.box('white', [0, 0.05, 0.32], [0.86, 1.06, 0.48], 0.05);
    f.box('blue', [0, 0.05, 0.15], [0.88, 1.08, 0.09], 0.015);
    f.ring('steel', [0, -0.5, 0.35], 0.16, 0.045, 0.06, 10);
    for (let i = 0; i < 4; i++)
      f.box('dark', [0, -0.49, 0.35], [0.31, 0.02, 0.035], 0.004, [0, (PI * i) / 4, 0]);
    for (const s of [-1, 1])
      for (let i = 0; i < 5; i++)
        f.box('dark', [s * 0.435, -0.25 + i * 0.12, 0.38], [0.02, 0.07, 0.22], 0.004);
    f.box('gray', [0, 0.05, 0.575], [0.6, 0.76, 0.05], 0.014);
    f.tube('dark', [0.22, 0.3, 0.55], [0.22, 0.3, 0.68], 0.07, 0.06, 8);
    f.box('lamp', [-0.33, -0.488, 0.46], [0.09, 0.02, 0.035], 0.004);
  },
  pipe: f => flangedPipe(f, [0, 0, 0], [0, 0, 1], 0.4, 'steel'),
  pipeLong(f) {
    flangedPipe(f, [-1, 0, 0.5], [1, 0, 0.5], 0.38, 'steel', 'orange');
    f.tube('gray', [-0.06, 0, 0.5], [0.06, 0, 0.5], 0.43, 0.43, 10);
  },
  glassPipeLong(f) {
    f.tube('glass', [-0.95, 0, 0.5], [0.95, 0, 0.5], 0.33, 0.33, 10);
    for (const x of [-0.9, -0.3, 0.3, 0.9])
      f.tube('white', [x - 0.09, 0, 0.5], [x + 0.09, 0, 0.5], 0.42, 0.42, 10, 0.03);
    for (const x of [-0.6, 0, 0.6]) f.box('lamp', [x, 0, 0.5], [0.34, 0.68, 0.09], 0);
  },
  pipeBend(f) {
    const at = [
      [-0.55, 0, 0],
      [-0.55, 0, 0.34],
      [-0.42, 0, 0.5],
      [-0.24, 0, 0.6],
      [0.7, 0, 0.6],
    ];
    for (let i = 0; i + 1 < at.length; i++) f.tube('steel', at[i], at[i + 1], 0.33, 0.33, 9);
    for (const p of at.slice(1, -1)) f.blob('steel', p, 0.335, 0, 0, 2);
    f.tube('orange', [-0.55, 0, 0], [-0.55, 0, 0.1], 0.4, 0.4, 9, 0.02);
    f.tube('orange', [0.7, 0, 0.6], [0.8, 0, 0.6], 0.4, 0.4, 9, 0.02);
  },
  pipeValve(f) {
    flangedPipe(f, [0, -0.5, 0.45], [0, 0.5, 0.45], 0.33, 'steel');
    f.tube('gray', [0, 0, 0.45], [0, 0, 0.88], 0.14, 0.12, 8);
    f.ring('redlamp', [0, 0, 0.9], 0.0, 0.0001, 0.0001, 6, 'z');
    f.ring('rust', [0, 0, 0.92], 0.21, 0.07, 0.07, 10, 'z');
    for (const a of [0, PI / 2]) f.box('rust', [0, 0, 0.92], [0.46, 0.06, 0.05], 0.008, [0, 0, a]);
    f.box('gray', [0, 0, 0.08], [0.5, 0.3, 0.16], 0.02);
  },
  funnelSquare(f) {
    f.box('blue', [0, 0, 0.72], [0.62, 0.62, 0.54], 0.02, [0, 0, 0], [1.76, 1.76]);
    f.box('white', [0, 0, 0.965], [1.12, 1.12, 0.07], 0.015);
    f.box('dark', [0, 0, 0.998], [0.96, 0.96, 0.004], 0);
    f.box('steel', [0, 0, 0.25], [0.5, 0.5, 0.5], 0.03);
    f.box('orange', [0, 0, 0.44], [0.58, 0.58, 0.07], 0.012);
    for (const a of [0, 1, 2, 3]) {
      const s = f.at([0, 0, 0], (a * PI) / 2);
      for (const x of [-0.2, 0.2]) s.box('steel', [x, -0.43, 0.72], [0.04, 0.05, 0.5], 0.006, [0.42, 0, 0]);
    }
  },
  funnelHigh(f) {
    f.loft(
      'steel',
      [
        [0, 0, 0, 0.3, 0.3],
        [0, 0, 0.62, 0.3, 0.3],
      ],
      10,
    );
    f.loft(
      'orange',
      [
        [0, 0, 0.5, 0.34, 0.34],
        [0, 0, 0.6, 0.34, 0.34],
      ],
      10,
    );
    f.loft(
      'blue',
      [
        [0, 0, 0.6, 0.3, 0.3],
        [0, 0, 1.4, 0.54, 0.54],
      ],
      10,
    );
    f.loft(
      'white',
      [
        [0, 0, 1.4, 0.56, 0.56],
        [0, 0, 1.49, 0.56, 0.56],
      ],
      10,
    );
    f.loft(
      'dark',
      [
        [0, 0, 1.49, 0.47, 0.47],
        [0, 0, 1.5, 0.47, 0.47],
      ],
      10,
    );
    f.loft(
      'gray',
      [
        [0, 0, 0, 0.4, 0.4],
        [0, 0, 0.09, 0.4, 0.4],
      ],
      10,
    );
  },
  hoodWindow: f => hood(f, SIZE.hoodWindow, 'white', 'blue'),
  hoodStrong: f => hood(f, SIZE.hoodStrong, 'yellow', 'dark'),
  scanner(f) {
    for (const s of [-1, 1]) {
      f.box('white', [0, s * 0.78, 0.55], [0.4, 0.18, 1.1], 0.04, [0, 0, 0], [0.75, 1]);
      f.box('orange', [0, s * 0.78, 0.06], [0.46, 0.21, 0.12], 0.02);
      f.box('lamp', [0, s * 0.684, 0.6], [0.06, 0.012, 0.6], 0.002);
    }
    f.box('white', [0, 0, 1.13], [0.42, 1.74, 0.24], 0.05);
    f.box('gray', [0, 0, 1.0], [0.3, 1.3, 0.05], 0.01);
    f.tube('redlamp', [0, 0, 1.24], [0, 0, 1.27], 0.05, 0.04, 7);
  },
  wireless(f) {
    f.box('gray', [0, 0, 0.04], [0.34, 0.34, 0.08], 0.015);
    f.tube('steel', [0, 0, 0.06], [0, 0, 0.5], 0.03, 0.022, 6);
    for (const [z, w] of [
      [0.24, 0.74],
      [0.36, 0.52],
      [0.47, 0.32],
    ])
      f.box('white', [0, 0, z], [w, 0.035, 0.035], 0.006);
    for (const s of [-1, 1]) f.box('orange', [s * 0.35, 0, 0.24], [0.05, 0.08, 0.08], 0.01);
    f.blob('redlamp', [0, 0, 0.55], 0.05, 0, 0, 1);
  },
  walkway(f) {
    f.box('gray', [0, 0, 0.12], [0.98, 1.24, 0.06], 0.01);
    for (let i = 0; i < 5; i++) f.box('steel', [0, -0.5 + i * 0.25, 0.155], [0.9, 0.17, 0.016], 0.003);
    for (const x of [-0.44, 0.44])
      for (const y of [-0.55, 0.55]) f.box('steel', [x, y, 0.055], [0.08, 0.08, 0.11], 0.008);
    for (const s of [-1, 1]) {
      for (const y of [-0.58, 0, 0.58]) f.box('yellow', [s * 0.46, y, 0.36], [0.04, 0.04, 0.44], 0.006);
      for (const z of [0.38, 0.58]) f.box('yellow', [s * 0.46, 0, z], [0.04, 1.2, 0.035], 0.006);
    }
  },
  walkwayStairs(f) {
    f.box('gray', [0.5, 0, 0.72], [0.98, 1.2, 0.07], 0.01);
    for (const x of [0.08, 0.92])
      for (const y of [-0.54, 0.54]) f.box('steel', [x, y, 0.35], [0.08, 0.08, 0.7], 0.008);
    for (let i = 0; i < 5; i++)
      f.box('steel', [-0.9 + i * 0.19, 0, 0.12 + i * 0.135], [0.2, 1.1, 0.04], 0.006);
    for (const s of [-1, 1]) {
      f.box('orange', [-0.48, s * 0.58, 0.42], [1.2, 0.05, 0.12], 0.01, [0, -0.62, 0]);
      f.box('yellow', [-0.48, s * 0.6, 0.98], [1.2, 0.04, 0.04], 0.006, [0, -0.62, 0]);
      f.box('yellow', [0.5, s * 0.6, 1.37], [0.98, 0.04, 0.04], 0.006);
      for (const [x, z] of [
        [-0.92, 0.38],
        [0.02, 1.06],
        [0.5, 1.06],
        [0.97, 1.06],
      ])
        f.box('yellow', [x, s * 0.6, z], [0.04, 0.04, 0.62], 0.006);
    }
  },
  beacon(f) {
    f.loft(
      'gray',
      [
        [0, 0, 0, 0.19, 0.19],
        [0, 0, 0.1, 0.17, 0.17],
      ],
      8,
    );
    f.tube('steel', [0, 0, 0.1], [0, 0, 0.86], 0.05, 0.045, 7);
    f.loft(
      'dark',
      [
        [0, 0, 0.84, 0.15, 0.15],
        [0, 0, 0.92, 0.17, 0.17],
      ],
      8,
    );
    f.loft(
      'warm',
      [
        [0, 0, 0.92, 0.13, 0.13],
        [0, 0, 1.14, 0.11, 0.11],
      ],
      8,
    );
    f.loft(
      'orange',
      [
        [0, 0, 1.13, 0.17, 0.17],
        [0, 0, 1.2, 0.12, 0.12],
        [0, 0, 1.29, 0.03, 0.03],
      ],
      8,
    );
  },
  cone(f) {
    f.box('dark', [0, 0, 0.015], [0.29, 0.29, 0.03], 0.008);
    f.loft(
      'orange',
      [
        [0, 0, 0.03, 0.11, 0.11],
        [0, 0, 0.31, 0.022, 0.022],
      ],
      8,
    );
    f.loft(
      'white',
      [
        [0, 0, 0.115, 0.089, 0.089],
        [0, 0, 0.18, 0.068, 0.068],
      ],
      8,
    );
  },
  deskScreen(f) {
    f.box('dark', [0, 0.01, 0.012], [0.2, 0.18, 0.024], 0.006);
    f.box('steel', [0, 0.03, 0.14], [0.04, 0.03, 0.26], 0.006);
    f.box('white', [0, 0.02, 0.43], [0.52, 0.07, 0.4], 0.02);
    f.box('glass', [0, -0.018, 0.44], [0.46, 0.012, 0.32], 0.006);
    for (let i = 0; i < 4; i++)
      f.box(
        i === 1 ? 'lamp' : 'screen',
        [-0.09 + (i % 2) * 0.03, -0.026, 0.54 - i * 0.055],
        [0.18 + (i % 3) * 0.05, 0.004, 0.02],
        0,
      );
  },
  chair(f) {
    for (let i = 0; i < 5; i++)
      f.tube(
        'dark',
        [0, 0, 0.03],
        [cos((TAU * i) / 5) * 0.075, sin((TAU * i) / 5) * 0.075, 0.012],
        0.009,
        0.007,
        5,
      );
    f.tube('steel', [0, 0, 0.02], [0, 0, 0.14], 0.01, 0.01, 6);
    f.box('blue', [0, 0, 0.155], [0.17, 0.16, 0.035], 0.01);
    f.box('blue', [0, 0.078, 0.26], [0.16, 0.028, 0.155], 0.01, [-0.12, 0, 0]);
  },
  stool(f) {
    f.loft(
      'gray',
      [
        [0, 0, 0, 0.065, 0.065],
        [0, 0, 0.012, 0.06, 0.06],
      ],
      9,
    );
    f.tube('steel', [0, 0, 0.01], [0, 0, 0.14], 0.012, 0.012, 6);
    f.loft(
      'orange',
      [
        [0, 0, 0.138, 0.07, 0.07],
        [0, 0, 0.17, 0.074, 0.074],
      ],
      9,
    );
  },
  dish(f) {
    f.loft(
      'gray',
      [
        [0, 0, 0, 0.17, 0.17],
        [0, 0, 0.09, 0.14, 0.14],
      ],
      8,
    );
    f.tube('steel', [0, 0, 0.08], [0, 0, 0.3], 0.05, 0.05, 7);
    dishOn(f, 0.24, [0, 0.02, 0.29], 0.62, 0);
  },
  dishLarge(f) {
    f.loft(
      'gray',
      [
        [0, 0, 0, 0.22, 0.22],
        [0, 0, 0.1, 0.18, 0.18],
      ],
      8,
    );
    f.box('white', [0, 0.06, 0.22], [0.2, 0.18, 0.26], 0.03);
    f.tube('orange', [-0.13, 0.06, 0.33], [0.13, 0.06, 0.33], 0.07, 0.07, 8);
    dishOn(f, 0.35, [0, 0.06, 0.33], 0.66, 0);
  },
  frame(f) {
    for (const x of [-1, 1])
      for (const y of [-1, 1]) f.box('steel', [x * 0.45, y * 0.45, 0.5], [0.09, 0.09, 1], 0.012);
    for (const z of [0.045, 0.955])
      for (const s of [-1, 1]) {
        f.box('steel', [0, s * 0.45, z], [0.9, 0.08, 0.08], 0.01);
        f.box('steel', [s * 0.45, 0, z], [0.08, 0.9, 0.08], 0.01);
      }
    for (let k = 0; k < 4; k++)
      f.at([0, 0, 0], (k * PI) / 2).box('orange', [0, -0.45, 0.5], [1.22, 0.05, 0.06], 0.008, [
        0,
        0.79 * (k % 2 ? 1 : -1),
        0,
      ]);
  },
  supports(f) {
    for (const x of [-1, 1])
      for (const y of [-1, 1])
        f.tube('white', [x * 0.36, y * 0.36, 0], [x * 0.33, y * 0.33, 1], 0.05, 0.05, 6);
    for (const z of [0.2, 0.55, 0.9])
      for (const s of [-1, 1]) {
        f.box('steel', [0, s * 0.35, z], [0.7, 0.04, 0.05], 0.006);
        f.box('steel', [s * 0.35, 0, z], [0.04, 0.7, 0.05], 0.006);
      }
    for (let k = 0; k < 4; k++)
      f.at([0, 0, 0], (k * PI) / 2).box('orange', [0, -0.35, 0.38], [0.76, 0.035, 0.04], 0.005, [
        0,
        0.47 * (k % 2 ? 1 : -1),
        0,
      ]);
  },
  shed(f) {
    f.box('gray', [0, 0, 0.03], [2, 2, 0.06], 0.01);
    f.box('white', [0, 0, 0.42], [1.86, 1.86, 0.78], 0.05);
    f.loft(
      'gray',
      [
        [0, 0, 0.8, 1.38, 1.38],
        [0, 0, 0.98, 1.0, 1.0],
      ],
      4,
      2,
      0.5,
    );
    f.box('blue', [0, 0, 0.18], [1.9, 1.9, 0.1], 0.015);
    f.box('orange', [0, 0, 0.8], [1.96, 1.96, 0.07], 0.015);
    // The robots' door, on the +X side, with a lit frame.
    for (const s of [-1, 1]) {
      f.box('dark', [s * 0.935, 0, 0.33], [0.04, 1.1, 0.56], 0.01);
      for (const y of [-0.6, 0.6]) f.box('orange', [s * 0.94, y, 0.34], [0.07, 0.09, 0.62], 0.012);
      f.box('warm', [s * 0.955, 0, 0.64], [0.03, 0.9, 0.035], 0.004);
    }
    for (const x of [-0.45, 0.45]) f.box('glass', [x, 0.93, 0.5], [0.5, 0.03, 0.22], 0.008);
    for (let i = 0; i < 4; i++) f.box('gray', [0, -0.6 + i * 0.4, 0.985], [1.3, 0.12, 0.02], 0.004);
  },
  coilStand(f) {
    f.box('gray', [0, 0, 0.05], [0.92, 0.38, 0.1], 0.02);
    for (const s of [-1, 1]) {
      f.box('white', [s * 0.4, 0, 0.45], [0.1, 0.3, 0.8], 0.02);
      f.box('orange', [s * 0.41, 0, 0.82], [0.09, 0.34, 0.14], 0.015);
    }
    f.ring('steel', [0, 0, 0.84], 0.33, 0.1, 0.24, 12);
  },
  pod(f) {
    f.loft(
      'blue',
      [
        [0, 0, 0.02, 0.2, 0.44],
        [0, 0, 0.14, 0.25, 0.5],
        [0, 0, 0.6, 0.24, 0.48],
        [0, 0, 0.78, 0.15, 0.32],
        [0, 0, 0.8, 0.1, 0.24],
      ],
      12,
      3,
    );
    f.loft(
      'white',
      [
        [0, 0, 0.27, 0.252, 0.502],
        [0, 0, 0.33, 0.252, 0.502],
      ],
      12,
      3,
    );
    f.box('glass', [0, -0.47, 0.55], [0.28, 0.05, 0.2], 0.02, [0.18, 0, 0]);
    for (const s of [-1, 1]) f.box('glass', [s * 0.236, 0, 0.55], [0.03, 0.5, 0.2], 0.012);
    f.box('headlamp', [0, -0.5, 0.2], [0.24, 0.01, 0.035], 0.003);
    f.box('dark', [0, 0, 0.02], [0.34, 0.8, 0.04], 0.01);
  },
  craftCargo(f) {
    f.loft(
      'white',
      [
        [0, 0.1, 0.2, 0.42, 0.95],
        [0, 0.05, 0.34, 0.56, 1.14],
        [0, 0.1, 0.56, 0.48, 1.0],
        [0, 0.16, 0.66, 0.3, 0.72],
      ],
      12,
      2.8,
    );
    f.loft(
      'gray',
      [
        [0, 0.1, 0.1, 0.3, 0.8],
        [0, 0.1, 0.22, 0.43, 0.96],
      ],
      12,
      2.8,
    );
    f.loft(
      'visor',
      [
        [0, -0.55, 0.52, 0.3, 0.36],
        [0, -0.48, 0.68, 0.24, 0.3],
        [0, -0.42, 0.74, 0.12, 0.16],
      ],
      10,
      2.4,
    );
    f.loft(
      'blue',
      [
        [0, 0.06, 0.32, 0.565, 1.15],
        [0, 0.06, 0.38, 0.565, 1.15],
      ],
      12,
      2.8,
    );
    for (const s of [-1, 1]) {
      f.box('orange', [s * 0.62, 0.35, 0.36], [0.24, 0.8, 0.07], 0.02);
      f.tube('dark', [s * 0.62, 0.35, 0.05], [s * 0.62, 0.35, 0.42], 0.13, 0.11, 9);
      f.tube('lamp', [s * 0.62, 0.35, 0.02], [s * 0.62, 0.35, 0.06], 0.1, 0.1, 9);
      f.tube('steel', [s * 0.25, 1.0, 0.42], [s * 0.25, 1.24, 0.42], 0.12, 0.1, 8);
      f.tube('flame', [s * 0.25, 1.22, 0.42], [s * 0.25, 1.25, 0.42], 0.075, 0.075, 8);
      f.box('headlamp', [s * 0.3, -1.06, 0.36], [0.12, 0.04, 0.05], 0.006);
    }
    f.box('orange', [0, 0.85, 0.78], [0.05, 0.4, 0.24], 0.012, [0.3, 0, 0]);
  },
  hoist(f) {
    f.tube('dark', [0, 0, 0.9], [0, 0, 2.5], 0.028, 0.028, 5);
    f.box('yellow', [0, 0, 0.86], [0.42, 0.26, 0.3], 0.04);
    f.box('dark', [0, 0, 0.7], [0.3, 0.3, 0.06], 0.01);
    f.tube('steel', [0, 0, 0.36], [0, 0, 0.7], 0.05, 0.05, 6);
    f.loft(
      'gray',
      [
        [0, 0, 0.06, 0.2, 0.2],
        [0, 0, 0.2, 0.34, 0.34],
        [0, 0, 0.36, 0.34, 0.34],
        [0, 0, 0.42, 0.16, 0.16],
      ],
      9,
    );
    f.loft(
      'flame',
      [
        [0, 0, 0.2, 0.345, 0.345],
        [0, 0, 0.25, 0.345, 0.345],
      ],
      9,
    );
  },
  pistonBody(f) {
    f.loft(
      'white',
      [
        [0, 0, 0, 0.44, 0.44],
        [0, 0, 0.5, 0.44, 0.44],
        [0, 0, 0.66, 0.3, 0.3],
      ],
      10,
    );
    f.loft(
      'blue',
      [
        [0, 0, 0.12, 0.47, 0.47],
        [0, 0, 0.24, 0.47, 0.47],
      ],
      10,
    );
    f.loft(
      'steel',
      [
        [0, 0, 0.64, 0.2, 0.2],
        [0, 0, 0.7, 0.2, 0.2],
      ],
      8,
    );
    for (const s of [-1, 1]) f.tube('orange', [s * 0.44, 0, 0.06], [s * 0.44, 0, 0.56], 0.055, 0.055, 6);
  },
  pistonRod(f) {
    f.tube('steel', [0, 0, 0], [0, 0, 1], 0.2, 0.2, 10);
    f.loft(
      'dark',
      [
        [0, 0, 0, 0.46, 0.46],
        [0, 0, 0.12, 0.46, 0.46],
      ],
      10,
    );
    for (const z of [0.3, 0.46]) f.tube('gray', [0, 0, z], [0, 0, z + 0.05], 0.225, 0.225, 10);
  },
  cogC: f => cog(f, 'yellow', 'steel', 10),
  cogE: f => cog(f, 'steel', 'orange', 12),
  rocketTop: f => {
    f.loft(
      'rust',
      [
        [0, 0, 0, 0.5, 0.5],
        [0, 0, 0.3, 0.42, 0.42],
        [0, 0, 0.62, 0.2, 0.2],
        [0, 0, 0.8, 0.03, 0.03],
      ],
      12,
    );
    f.loft(
      'steel',
      [
        [0, 0, 0, 0.505, 0.505],
        [0, 0, 0.045, 0.505, 0.505],
      ],
      12,
    );
  },
  rocketSides: f => {
    f.loft(
      'cream',
      [
        [0, 0, 0, 0.5, 0.5],
        [0, 0, 1, 0.5, 0.5],
      ],
      12,
    );
    f.loft(
      'rust',
      [
        [0, 0, 0.42, 0.505, 0.505],
        [0, 0, 0.56, 0.505, 0.505],
      ],
      12,
    );
    f.ring('steel', [0, -0.47, 0.74], 0.1, 0.05, 0.08, 10);
    f.tube('glass', [0, -0.45, 0.74], [0, -0.49, 0.74], 0.11, 0.11, 10);
  },
  rocketFuel: f => {
    f.loft(
      'white',
      [
        [0, 0, 0, 0.5, 0.5],
        [0, 0, 0.5, 0.5, 0.5],
      ],
      12,
    );
    for (const z of [0.06, 0.36])
      f.loft(
        'gray',
        [
          [0, 0, z, 0.51, 0.51],
          [0, 0, z + 0.08, 0.51, 0.51],
        ],
        12,
      );
  },
  rocketFins: f => {
    f.loft(
      'gray',
      [
        [0, 0, 0, 0.3, 0.3],
        [0, 0, 0.2, 0.24, 0.24],
        [0, 0, 0.22, 0.42, 0.42],
        [0, 0, 0.42, 0.5, 0.5],
        [0, 0, 0.7, 0.5, 0.5],
      ],
      12,
    );
    for (let i = 0; i < 4; i++)
      f.at([0, 0, 0], (PI * i) / 2 + PI / 4).box(
        'rust',
        [0.5, 0, 0.31],
        [0.2, 0.06, 0.6],
        0.015,
        [0, 0, 0],
        [0.4, 1],
      );
  },
  rockTall: f => rock(f, SIZE.rockTall, 'mesa', 3, 4),
  rockWide: f => rock(f, SIZE.rockWide, 'mesa', 7, 3),
  meteor: f => rock(f, SIZE.meteor, 'mesa', 11, 5),
  'armGrip/base': armBase,
  'armTool/base': armBase,
  'armGrip/lower': f => armBone(f, false),
  'armTool/lower': f => armBone(f, false),
  'armGrip/upper': f => armBone(f, true),
  'armTool/upper': f => armBone(f, true),
  'armGrip/hand'(f) {
    f.box('gray', [0, 0, 0.2], [0.42, 0.3, 0.3], 0.04);
    f.box('orange', [0, 0, 0.38], [0.6, 0.24, 0.1], 0.02);
    for (const s of [-1, 1]) {
      f.box('steel', [s * 0.27, 0, 0.64], [0.1, 0.2, 0.5], 0.02, [0, s * 0.08, 0]);
      f.box('dark', [s * 0.21, 0, 0.88], [0.12, 0.24, 0.2], 0.02);
    }
  },
  'armTool/hand'(f) {
    f.box('gray', [0, 0, 0.18], [0.4, 0.32, 0.3], 0.04);
    f.tube('steel', [0, 0, 0.3], [0, 0, 0.62], 0.12, 0.08, 8);
    f.tube('lamp', [0, 0, 0.6], [0, 0, 0.8], 0.06, 0.015, 7);
    for (const s of [-1, 1]) f.tube('orange', [s * 0.17, 0, 0.26], [s * 0.09, 0, 0.56], 0.03, 0.03, 6);
  },
  'crane/crane'(f) {
    f.box('gray', [0, 0, 0.08], [1.9, 1.04, 0.16], 0.03);
    f.box('dark', [-0.6, 0, 0.36], [0.5, 0.8, 0.42], 0.03);
    for (const x of [-1, 1])
      for (const y of [-1, 1]) f.box('yellow', [x * 0.24, y * 0.24, 1.54], [0.08, 0.08, 2.8], 0.01);
    for (let i = 0; i < 6; i++)
      for (let k = 0; k < 4; k++)
        f.at([0, 0, 0.42 + i * 0.44], (k * PI) / 2).box(
          'yellow',
          [0, -0.24, 0],
          [0.62, 0.035, 0.045],
          0.005,
          [0, i % 2 ? 0.72 : -0.72, 0],
        );
    f.loft(
      'gray',
      [
        [0, 0, 2.86, 0.36, 0.36],
        [0, 0, 3, 0.36, 0.36],
      ],
      10,
    );
  },
  // The arm reaches toward -Z, which is +Y here.
  'crane/arm'(f) {
    f.box('white', [0, 0, 0.27], [0.56, 0.62, 0.52], 0.05);
    f.box('glass', [0, 0.315, 0.32], [0.42, 0.02, 0.26], 0.008);
    for (const s of [-1, 1]) {
      f.box('yellow', [s * 0.14, 1.65, 0.16], [0.07, 2.6, 0.07], 0.01);
      f.box('yellow', [s * 0.07, 1.6, 0.42], [0.05, 2.4, 0.05], 0.008, [-0.06, 0, 0]);
    }
    for (let i = 0; i < 7; i++)
      f.box('yellow', [0, 0.55 + i * 0.36, 0.28], [0.3, 0.045, 0.24], 0.006, [i % 2 ? 0.7 : -0.7, 0, 0]);
    f.box('dark', [0, -0.5, 0.26], [0.5, 0.36, 0.4], 0.03);
    f.box('redlamp', [0, 2.96, 0.26], [0.09, 0.05, 0.09], 0.01);
    f.box('steel', [0, 2.8, 0.06], [0.24, 0.3, 0.1], 0.015);
  },
};

function hood(f, [w, h, d], color, trim) {
  f.box('gray', [0, 0, 0.05], [w * 2, d * 2, 0.1], 0.02);
  f.box(color, [0, 0, h * 0.5], [w * 1.86, d * 1.88, h * 0.86], 0.06);
  f.box(trim, [0, 0, h * 0.16], [w * 1.92, d * 1.94, 0.1], 0.015);
  f.box('glass', [0, -d * 0.94, h * 0.6], [w * 1.3, 0.05, h * 0.36], 0.02);
  for (const s of [-1, 1]) {
    f.box('gray', [s * w * 0.7, -d * 0.955, h * 0.6], [0.06, 0.05, h * 0.42], 0.01);
    f.box('glass', [s * w * 0.93, 0, h * 0.6], [0.04, d * 1.1, h * 0.32], 0.012);
    f.box('dark', [s * w * 0.4, 0, h * 0.95], [w * 0.5, d * 1.3, 0.06], 0.012);
  }
  f.box('warm', [0, -d * 0.965, h * 0.33], [w * 0.8, 0.02, 0.05], 0.004);
  f.tube('steel', [0, d * 0.4, h * 0.9], [0, d * 0.4, h], 0.13, 0.13, 8);
}

export const isPart = name => name in MAKE;
export const partNames = () => Object.keys(MAKE);

const built = new Map();
// A fresh copy each time: machines merge and dispose of what they are given.
export function partGeometry(name) {
  if (!MAKE[name]) throw new Error(`Unknown part: ${name}`);
  if (!built.has(name)) {
    const form = new Form();
    MAKE[name](form);
    built.set(name, merge(form.done()));
  }
  return built.get(name).clone();
}

// Painted and glass pieces go into one geometry, turned to stand upright.
function merge(model) {
  const lists = { position: [], normal: [], color: [], glow: [] };
  model.traverse(mesh => {
    if (!mesh.isMesh) return;
    const { attributes } = mesh.geometry;
    for (const key in lists) for (const v of attributes[key].array) lists[key].push(v);
    mesh.geometry.dispose();
  });
  const geometry = new T.BufferGeometry();
  for (const [key, list] of Object.entries(lists))
    geometry.setAttribute(key, new T.Float32BufferAttribute(list, 3));
  geometry.setIndex(Array.from({ length: lists.position.length / 3 }, (_, i) => i));
  return geometry.rotateX(-PI / 2);
}

// Jointed models: each piece, what it hangs from, and where.
export const FIGURES = {
  armGrip: [
    ['base', null, 0],
    ['lower', 'base', 0.6],
    ['upper', 'lower', 0.9],
    ['hand', 'upper', 0.7],
  ],
  armTool: [
    ['base', null, 0],
    ['lower', 'base', 0.6],
    ['upper', 'lower', 0.9],
    ['hand', 'upper', 0.7],
  ],
};
