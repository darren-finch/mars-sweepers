// The body of every factory building, in metres from the middle of its footprint. +Z is
// the output, -Z the inputs and +X the control box. Moving pieces are in
// machine-parts.js and power-art.js, and must keep clear of what stands still here.
import * as T from 'three';
import { BUILDINGS } from '../data/factory.js';
import { kit } from './kit.js';
import { BLUE, box, cyl, DARK, GLOW, mk, RUST, sph, STEEL, tor, WHITE, YEL } from './models.js';

const { PI, cos, sin } = Math;
const DECK = 0x565b6b;
const GLASS = 0x18303f;
const BRICK = 0xb5603f;
const TEAL = 0x57c9d3;
const FIRE = { emissive: 0xff7a2c, emissiveIntensity: 2 };
const MOLTEN = { emissive: 0xffb03c, emissiveIntensity: 1.8 };
const AMBER = { emissive: 0xffa02e, emissiveIntensity: 1.6 };
const GREEN = { emissive: 0x5effac, emissiveIntensity: 1.1 };
const ICE = { emissive: 0x8fe3ff, emissiveIntensity: 1.1 };

/* ---------- Shared details ---------- */

const flat = mesh => ((mesh.rotation.x = PI / 2), mesh);
const across = mesh => ((mesh.rotation.z = PI / 2), mesh);
const pair = make => [-1, 1].forEach(make);
const corners = make => pair(x => pair(z => make(x, z)));

// Every machine stands on a chamfered plate with bolts and four yellow corner marks.
export function deck(g, size) {
  const r = size / 2 - 0.06;
  mk(g, cyl(r - 0.06, r, 0.2, 8), DECK, 0, 0.05).rotation.y = PI / 8;
  mk(g, cyl(r - 0.18, r - 0.18, 0.05, 8), DARK, 0, 0.155).rotation.y = PI / 8;
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4 + PI / 8;
    mk(g, cyl(0.05, 0.05, 0.05, 6), STEEL, sin(a) * (r - 0.13), 0.165, cos(a) * (r - 0.13));
  }
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2 + PI / 4;
    mk(g, box(r * 0.36, 0.025, 0.09), YEL, sin(a) * (r * 0.86), 0.185, cos(a) * (r * 0.86)).rotation.y = a;
  }
}

function band(g, r, y, color, x = 0, z = 0, h = 0.1) {
  mk(g, cyl(r + 0.035, r + 0.035, h), color, x, y, z);
}
function rivets(g, n, r, y, x = 0, z = 0) {
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) * 2 * PI) / n;
    mk(g, box(0.05, 0.05, 0.05), STEEL, x + sin(a) * r, y, z + cos(a) * r).rotation.y = a;
  }
}
// A pipe through a list of points, with a collar at every bend.
export function pipe(g, points, r, color = STEEL, collar = RUST) {
  const up = new T.Vector3(0, 1, 0);
  points = points.map(p => new T.Vector3(...p));
  for (let i = 0; i + 1 < points.length; i++) {
    const way = points[i + 1].clone().sub(points[i]);
    const tube = mk(g, cyl(r, r, way.length() + r * 0.6), color);
    tube.position.copy(points[i]).addScaledVector(way, 0.5);
    tube.quaternion.setFromUnitVectors(up, way.normalize());
    if (i) mk(g, sph(r * 1.24), collar).position.copy(points[i]);
  }
}
function gauge(g, x, y, z, light = GREEN, turn = 0) {
  const d = new T.Group();
  d.position.set(x, y, z);
  d.rotation.y = turn;
  g.add(d);
  flat(mk(d, cyl(0.13, 0.13, 0.07), STEEL));
  flat(mk(d, cyl(0.1, 0.1, 0.02), WHITE, 0, 0, 0.036));
  mk(d, box(0.02, 0.08, 0.02), 0xffffff, 0.02, 0.02, 0.05, light).rotation.z = -0.6;
}
function ladder(g, x, z, y0, y1, turn = 0) {
  const l = new T.Group();
  l.position.set(x, 0, z);
  l.rotation.y = turn;
  g.add(l);
  pair(s => mk(l, box(0.05, y1 - y0, 0.05), STEEL, s * 0.2, (y0 + y1) / 2));
  for (let y = y0 + 0.16; y < y1; y += 0.3) mk(l, box(0.38, 0.04, 0.05), YEL, 0, y);
}
const slats = (g, n, w, x, y, z, turn = 0) => {
  for (let i = 0; i < n; i++) mk(g, box(w, 0.045, 0.04), DARK, x, y + i * 0.1, z).rotation.y = turn;
};
const hazard = (g, w, x, y, z, turn = 0) => {
  const h = new T.Group();
  h.position.set(x, y, z);
  h.rotation.y = turn;
  g.add(h);
  const n = Math.max(3, Math.round(w / 0.24));
  mk(h, box(w, 0.15, 0.05), YEL);
  for (let i = 0; i < n; i++)
    mk(h, box(0.08, 0.17, 0.055), DARK, (i + 0.5 - n / 2) * (w / n)).rotation.z = -0.5;
};

// A pressure vessel: domed top, bands, sight glass and feet.
function vessel(g, x, z, r, h, color, { shell = WHITE, light = GLOW } = {}) {
  mk(g, cyl(r, r, h), shell, x, h / 2 + 0.3, z);
  mk(g, cyl(r * 0.62, r * 0.98, r * 0.34), STEEL, x, h + 0.3 + r * 0.17, z);
  mk(g, cyl(r * 0.2, r * 0.26, 0.16), color, x, h + 0.36 + r * 0.34, z);
  for (const t of [0.12, 0.52, 0.94]) band(g, r, 0.3 + h * t, color, x, z, 0.09);
  mk(g, box(0.2, h * 0.46, 0.08), GLASS, x, 0.3 + h * 0.73, z + r);
  mk(g, box(0.07, h * 0.3, 0.09), 0xffffff, x, 0.3 + h * 0.67, z + r + 0.01, light);
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2 + PI / 4;
    mk(g, box(0.12, 0.34, 0.12), DARK, x + sin(a) * r * 0.82, 0.22, z + cos(a) * r * 0.82);
  }
}

/* ---------- Belts joints ---------- */

const JOINT = { splitter: BLUE, merger: RUST, priority: YEL, filter: TEAL, unloader: STEEL };
function junction(g, kind) {
  const color = JOINT[kind];
  mk(g, cyl(0.66, 0.86, 0.4, 8), DECK, 0, 0.18);
  mk(g, cyl(0.94, 1.02, 0.3, 8), DARK, 0, 0.5);
  mk(g, cyl(1.02, 1.12, 0.6, 8), WHITE, 0, 0.98);
  mk(g, cyl(1.12, 1.12, 0.12, 8), color, 0, 1.33);
  mk(g, cyl(0.72, 0.96, 0.24, 8), STEEL, 0, 1.5);
  mk(g, cyl(0.6, 0.6, 0.05, 8), GLASS, 0, 1.63);
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4 + PI / 8;
    mk(g, box(0.09, 0.44, 0.06), DARK, sin(a) * 1.06, 0.98, cos(a) * 1.06).rotation.y = a;
    mk(g, box(0.16, 0.035, 0.05), 0xffffff, sin(a) * 0.8, 1.6, cos(a) * 0.8, GLOW).rotation.y = a;
  }
  if (kind === 'filter') {
    for (let i = 0; i < 5; i++) mk(g, box(0.92, 0.12, 0.05), TEAL, 0, 1.7, i * 0.17 - 0.34);
    for (const s of [-1, 1]) mk(g, box(0.06, 0.2, 0.84), STEEL, s * 0.46, 1.72);
  } else if (kind === 'priority') {
    mk(g, cyl(0.02, 0.3, 0.42, 4), YEL, 0, 1.86, 0.06).rotation.set(PI / 2 - 0.5, 0, 0);
    mk(g, box(0.16, 0.16, 0.34), YEL, 0, 1.76, -0.24);
    mk(g, sph(0.1), 0xffffff, 0, 2.06, 0, AMBER);
  } else if (kind === 'unloader') {
    pair(s => mk(g, box(0.12, 1.6, 0.24), RUST, s * 0.52, 1.3));
    mk(g, box(1.26, 0.2, 0.42), YEL, 0, 2.08);
    mk(g, box(0.34, 0.3, 0.34), DARK, 0, 1.86);
    pair(s => mk(g, box(0.09, 0.3, 0.12), STEEL, s * 0.14, 1.66));
  } else {
    const way = kind === 'splitter' ? 1 : -1;
    for (let i = 0; i < 3; i++) {
      const a = (i * 2 * PI) / 3;
      const vane = mk(g, box(0.1, 0.07, 0.4), color, sin(a) * 0.22, 1.69, cos(a) * 0.22);
      vane.rotation.y = a + way * 0.5;
    }
    mk(g, cyl(0.13, 0.13, 0.12), STEEL, 0, 1.7);
  }
}

/* ---------- Buildings ---------- */

export const MACHINES = {
  splitter: g => junction(g, 'splitter'),
  merger: g => junction(g, 'merger'),
  priority: g => junction(g, 'priority'),
  filter: g => junction(g, 'filter'),
  unloader: g => junction(g, 'unloader'),

  hub(g) {
    mk(g, cyl(1.3, 1.5, 1.1), WHITE, 0, 0.75);
    mk(g, cyl(1.75, 1, 0.9), BLUE, 0, 1.75);
    band(g, 1.72, 2.2, WHITE);
    mk(g, cyl(1.65, 1.65, 0.03), DARK, 0, 2.26);
  },

  // Posts sit on the outer hex corners, clear of the six belt lanes.
  bridge(g) {
    for (const [x, z] of [
      [-1.35, -0.78],
      [-1.35, 0.78],
      [1.35, -0.78],
      [1.35, 0.78],
      [0, -1.56],
      [0, 1.56],
    ]) {
      mk(g, box(0.15, 2.9, 0.15), BLUE, x, 1.45, z);
      mk(g, box(0.22, 0.12, 0.22), DECK, x, 0.06, z);
      for (const y of [0.52, 2.3]) mk(g, box(0.19, 0.12, 0.19), WHITE, x, y, z);
    }
    pair(s => {
      mk(g, box(2.76, 0.14, 0.13), STEEL, 0, 2.84, s * 1.56);
      mk(g, box(0.13, 0.14, 3.1), STEEL, s * 1.35, 2.84);
      mk(g, box(2.76, 0.05, 0.09), YEL, 0, 2.94, s * 1.56);
      for (const x of [-1.1, 1.1])
        mk(g, box(0.07, 0.5, 0.07), STEEL, x * 1.08, 2.58, s * 1.2).rotation.x = s * 0.8;
      mk(g, box(0.09, 0.07, 0.03), 0xffffff, 0, 2.84, s * 1.64, AMBER);
    });
  },
  // Four hex corners beside the climb. A 60° belt passes between them.
  ramp(g) {
    corners((x, z) => {
      mk(g, box(0.11, 2.5, 0.11), BLUE, x * 0.48, 1.25, z * 0.42);
      mk(g, box(0.16, 0.1, 0.16), DECK, x * 0.48, 0.05, z * 0.42);
      for (const y of [0.55, 2.42]) mk(g, box(0.14, 0.09, 0.14), WHITE, x * 0.48, y, z * 0.42);
    });
    pair(s => {
      mk(g, box(0.07, 0.08, 1.12), YEL, s * 0.48, 1.42).rotation.x = -PI / 4;
      mk(g, box(0.05, 0.05, 0.84), STEEL, s * 0.48, 2.2);
    });
    mk(g, box(1.07, 0.1, 0.11), RUST, 0, 2.48, 0.42);
    mk(g, box(0.1, 0.05, 0.03), 0xffffff, 0, 2.48, 0.485, AMBER);
  },

  hopper(g, tier) {
    corners((x, z) => {
      const leg = mk(g, box(0.17, 1.72, 0.17), WHITE, x * 0.92, 0.94, z * 0.92);
      leg.rotation.set(-z * 0.1, 0, x * 0.1);
      mk(g, box(0.3, 0.1, 0.3), DARK, x * 1.02, 0.18, z * 1.02);
    });
    kit(g, 'funnelSquare', 0, 1.0, 0, [2.1, 1.12, 2.1]);
    pair(s => {
      mk(g, box(1.9, 0.09, 0.09), STEEL, 0, 1.02, s * 0.97);
      mk(g, box(0.09, 0.09, 1.9), STEEL, s * 0.97, 1.02);
    });
    // A grille to keep boots out, and a lamp that can be found in a storm.
    for (let i = -2; i <= 2; i++) mk(g, box(0.05, 0.05, 1.9), STEEL, i * 0.36, 2.1);
    mk(g, cyl(0.035, 0.045, 1.5, 6), STEEL, 1.05, 2.7, 1.05);
    mk(g, cyl(0.12, 0.14, 0.07), DARK, 1.05, 3.4, 1.05);
    mk(g, sph(0.12), 0xffffff, 1.05, 3.52, 1.05, GLOW);
    kit(g, 'pipeBend', -1.15, 0.18, -0.85, 0.34, PI);
    if (tier < 3) return;
    // From Mk.3 it catches capsules: a wide collar and a dish to guide them in.
    kit(g, 'dish', -1.05, 1.75, 0.85, 1, -0.7);
    pair(s => {
      mk(g, box(2.6, 0.46, 0.08), YEL, 0, 2.36, s * 1.3).rotation.x = s * 0.5;
      mk(g, box(0.08, 0.46, 2.6), YEL, s * 1.3, 2.36, 0).rotation.z = -s * 0.5;
      for (const x of [-0.8, 0, 0.8]) mk(g, box(0.16, 0.06, 0.05), 0xffffff, x, 2.56, s * 1.44, GLOW);
    });
  },

  crate(g) {
    mk(g, box(2.6, 1.86, 2), YEL, 0, 1.16);
    for (let i = -4; i <= 4; i++)
      pair(s => mk(g, box(0.16, 1.5, 0.08), i % 2 ? 0xd18d2c : YEL, i * 0.27, 1.16, s * 1.01));
    pair(s => {
      for (const y of [0.32, 2.02]) {
        mk(g, box(2.84, 0.2, 0.18), DARK, 0, y, s * 1.0);
        mk(g, box(0.18, 0.2, 2.16), DARK, s * 1.32, y);
      }
      pair(z => mk(g, box(0.22, 1.9, 0.22), STEEL, s * 1.31, 1.17, z * 0.99));
      mk(g, box(0.06, 0.9, 1.1), RUST, s * 1.32, 1.16);
      mk(g, box(0.07, 0.12, 0.5), STEEL, s * 1.36, 1.16);
    });
    // Lid with a hatch, and the overflow nobody filed.
    mk(g, box(2.5, 0.12, 1.92), 0xd18d2c, 0, 2.14);
    mk(g, box(0.9, 0.08, 0.7), STEEL, 0.62, 2.23, 0.3);
    mk(g, box(0.4, 0.06, 0.06), DARK, 0.62, 2.29, 0.5);
    kit(g, 'boxSmall', -0.75, 2.2, 0.35, 0.82, 0.3);
    kit(g, 'boxWide', -0.6, 2.2, -0.45, 0.8, PI / 2 + 0.12);
    mk(g, box(0.9, 0.42, 0.05), WHITE, -0.72, 1.36, 1.09);
    mk(g, box(0.6, 0.06, 0.06), RUST, -0.72, 1.42, 1.1);
  },

  silo(g) {
    mk(g, cyl(1.46, 1.46, 4.7), WHITE, 0, 2.66);
    mk(g, cyl(0.62, 1.5, 0.72), STEEL, 0, 5.36);
    mk(g, cyl(0.42, 0.5, 0.24), RUST, 0, 5.82);
    for (const [y, c] of [
      [0.5, RUST],
      [1.75, STEEL],
      [3.1, RUST],
      [4.3, STEEL],
      [4.96, RUST],
    ])
      band(g, 1.46, y, c, 0, 0, 0.13);
    for (let i = 0; i < 12; i++) {
      const a = (i * PI) / 6;
      mk(g, box(0.1, 4.6, 0.07), WHITE, sin(a) * 1.44, 2.66, cos(a) * 1.44).rotation.y = a;
    }
    mk(g, box(0.36, 3.5, 0.12), GLASS, -0.62, 2.9, 1.32).rotation.y = -0.42;
    for (let i = 0; i < 7; i++)
      mk(
        g,
        box(0.24, 0.3, 0.14),
        0xffffff,
        -0.62,
        1.5 + i * 0.42,
        1.33,
        i < 4 ? GLOW : { emissive: 0x1a3a52, emissiveIntensity: 1 },
      ).rotation.y = -0.42;
    ladder(g, 0.86, 1.36, 0.2, 5.3, 0.56);
    // A gantry around the crown.
    pair(s => {
      for (let i = 0; i < 12; i++)
        if (i % 2 === (s > 0 ? 0 : 1)) {
          const a = (i * PI) / 6;
          mk(g, box(0.05, 0.46, 0.05), YEL, sin(a) * 1.5, 5.25, cos(a) * 1.5);
        }
    });
    mk(g, tor(1.5, 0.03), YEL, 0, 5.48).rotation.x = PI / 2;
    pipe(
      g,
      [
        [-1.35, 0.3, -1],
        [-1.72, 0.3, -1],
        [-1.72, 4.9, -0.5],
        [-0.5, 5.78, -0.1],
      ],
      0.09,
    );
    kit(g, 'beacon', 0, 5.92, 0, 0.6);
    kit(g, 'tankSmall', -1.5, 0.16, 0.9, 1.05, 1.1);
  },

  // A robots' house. Their door is on the left and the dust leaves at the front.
  dock(g) {
    kit(g, 'shed', -0.05, 0.14, -0.35, [1.6, 2.2, 1.35]);
    pair(s => mk(g, box(0.16, 2.3, 0.16), RUST, s * 1.55, 1.25, 0.96));
    mk(g, box(3.3, 0.18, 0.7), YEL, 0, 2.32, 1.14).rotation.x = 0.18;
    for (let i = -4; i <= 4; i++)
      mk(g, box(0.16, 0.19, 0.7), i % 2 ? DARK : YEL, i * 0.36, 2.325, 1.14).rotation.x = 0.18;
    mk(g, box(1.5, 0.95, 0.72), WHITE, 0, 0.62, 1.12);
    mk(g, box(1.6, 0.12, 0.84), RUST, 0, 1.12, 1.12);
    for (const z of [-1, -0.35, 0.3]) mk(g, box(0.7, 0.03, 0.12), 0xffffff, -1.62, 0.2, z, AMBER);
    kit(g, 'dish', 0.65, 2.28, -0.6, 1.05, 0.8);
    kit(g, 'beacon', -0.95, 2.26, 0.1, 0.55);
    kit(g, 'generator', 0.1, 2.26, -0.75, 0.9, 0.1);
  },

  beacon(g) {
    mk(g, cyl(0.3, 0.4, 0.18), DECK, 0, 0.09);
    mk(g, cyl(0.09, 0.13, 2, 8), WHITE, 0, 1.12);
    for (const y of [0.55, 1.05, 1.55]) mk(g, cyl(0.13, 0.13, 0.2, 8), RUST, 0, y);
    pair(s => mk(g, box(0.05, 0.5, 0.05), STEEL, s * 0.2, 0.34).rotation.set(0, 0, s * 0.42));
    mk(g, box(0.3, 0.18, 0.12), YEL, 0, 1.86, 0.1);
    mk(g, box(0.2, 0.06, 0.02), 0xffffff, 0, 1.86, 0.17, AMBER);
    kit(g, 'beacon', 0, 2.05, 0, 0.62);
  },

  fence(g) {
    mk(g, cyl(0.9, 1.02, 0.22, 8), DECK, 0, 0.09);
    mk(g, cyl(0.3, 0.52, 0.95), WHITE, 0, 0.64);
    band(g, 0.42, 0.45, BLUE);
    mk(g, cyl(0.09, 0.11, 2.7, 8), STEEL, 0, 2.3);
    for (const [y, r] of [
      [1.45, 0.66],
      [1.95, 0.55],
      [2.45, 0.44],
      [2.95, 0.33],
    ]) {
      mk(g, tor(r, 0.06), BLUE, 0, y).rotation.x = PI / 2;
      mk(g, tor(r - 0.05, 0.022), 0xffffff, 0, y + 0.045, 0, GLOW).rotation.x = PI / 2;
      for (const a of [0, PI / 2]) mk(g, box(r * 2, 0.05, 0.05), WHITE, 0, y).rotation.y = a + y;
    }
    mk(g, cyl(0.16, 0.2, 0.12), DARK, 0, 3.54);
    mk(g, new T.IcosahedronGeometry(0.24, 0), 0xffffff, 0, 3.78, 0, GLOW);
    for (let i = 0; i < 4; i++) {
      const a = (i * PI) / 2;
      mk(g, box(0.05, 0.42, 0.05), STEEL, sin(a) * 0.26, 3.74, cos(a) * 0.26);
    }
  },

  // A beehive of brick courses around a fire, with a tall flue.
  kiln(g) {
    const rows = [
      [0.32, 1.5],
      [0.66, 1.5],
      [1.0, 1.47],
      [1.34, 1.4],
      [1.68, 1.28],
      [2.02, 1.1],
      [2.34, 0.86],
      [2.62, 0.6],
    ];
    rows.forEach(([y, r], i) => {
      const course = mk(g, cyl(r - 0.05, r, 0.33, 12), i % 2 ? BRICK : RUST, 0, y + 0.02);
      course.rotation.y = i % 2 ? PI / 12 : 0;
    });
    for (const y of [0.5, 1.52]) band(g, y < 1 ? 1.5 : 1.38, y, DARK, 0, 0, 0.08);
    mk(g, cyl(0.32, 0.42, 1.16, 8), DARK, 0, 3.3);
    for (const y of [2.95, 3.55]) band(g, 0.36, y, STEEL);
    mk(g, cyl(0.42, 0.42, 0.1, 8), RUST, 0, 3.9);
    // The mouth: an arch of blocks, bars and the fire behind them.
    const door = z => {
      for (let i = 0; i <= 6; i++) {
        const a = (i * PI) / 6;
        mk(g, box(0.24, 0.2, 0.3), WHITE, cos(a) * 0.56, 1.24 + sin(a) * 0.4, z).rotation.z = a - PI / 2;
      }
      mk(g, box(0.92, 0.7, 0.1), 0xffffff, 0, 1.24, z - 0.04, FIRE);
      for (let i = -2; i <= 2; i++) mk(g, box(0.055, 0.64, 0.06), DARK, i * 0.17, 1.26, z + 0.1);
    };
    door(1.36);
    // Fire shows through slots on the left, and a stoking hatch sits beside it.
    for (const y of [0.85, 1.2]) mk(g, box(0.1, 0.12, 0.5), 0xffffff, -1.45, y, 0, FIRE);
    pipe(
      g,
      [
        [-0.9, 0.4, -1.15],
        [-1.4, 0.4, -1.3],
        [-1.4, 2.4, -0.9],
        [-0.7, 2.6, -0.45],
      ],
      0.1,
    );
    kit(g, 'tankSmall', -1.42, 0.17, 0.95, 1.1, 2.2);
    kit(g, 'barrel', -0.95, 0.17, 1.62, 1.5);
  },

  // A crucible of light under a blue crane frame.
  smelter(g) {
    mk(g, cyl(1.2, 0.92, 1.35), DARK, 0, 1.44);
    mk(g, cyl(1.3, 1.24, 0.2), STEEL, 0, 2.16);
    for (const y of [1.02, 1.5]) band(g, y < 1.2 ? 1.02 : 1.12, y, STEEL, 0, 0, 0.09);
    mk(g, cyl(1.08, 1.08, 0.07), 0xffffff, 0, 2.24, 0, MOLTEN);
    rivets(g, 12, 1.27, 2.16);
    mk(g, cyl(0.72, 1.02, 0.6), RUST, 0, 0.45);
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4 + PI / 8;
      mk(g, box(0.18, 0.09, 0.05), 0xffffff, sin(a) * 0.9, 0.5, cos(a) * 0.9, FIRE).rotation.y = a;
    }
    pair(s => {
      mk(g, box(0.34, 3.2, 0.46), BLUE, s * 1.52, 1.75);
      mk(g, box(0.46, 0.3, 0.7), WHITE, s * 1.52, 0.33);
      mk(g, box(0.4, 0.12, 0.52), WHITE, s * 1.52, 2.5);
      mk(g, box(0.16, 1.05, 0.2), STEEL, s * 1.2, 2.9).rotation.z = s * 0.8;
      hazard(g, 0.44, s * 1.52, 0.9, 0.25);
    });
    mk(g, box(3.5, 0.4, 0.56), BLUE, 0, 3.48);
    mk(g, box(3.3, 0.1, 0.62), STEEL, 0, 3.26);
    mk(g, box(0.72, 0.3, 0.74), YEL, 0, 3.5);
    mk(g, box(0.2, 0.07, 0.03), 0xffffff, 0, 3.52, 0.38, AMBER);
    kit(g, 'funnelHigh', -1.12, 0.17, -1.28, 0.82);
    kit(g, 'barrels', -1.32, 0.17, 1.28, 1.25, 0.6);
    pipe(
      g,
      [
        [1.0, 0.35, -1.3],
        [1.45, 0.35, -1.3],
        [1.45, 1.6, -0.9],
        [1.05, 1.6, -0.55],
      ],
      0.09,
    );
  },

  press(g) {
    mk(g, box(2.7, 0.8, 2.2), WHITE, 0, 0.62);
    mk(g, box(2.9, 0.16, 2.36), DARK, 0, 1.06);
    mk(g, box(1.72, 0.14, 1.62), STEEL, 0, 1.2);
    corners((x, z) => {
      mk(g, cyl(0.13, 0.13, 2.1, 8), STEEL, x * 1.16, 2.1, z * 0.84);
      mk(g, cyl(0.2, 0.2, 0.26, 8), YEL, x * 1.16, 1.24, z * 0.84);
      mk(g, cyl(0.2, 0.2, 0.14, 6), DARK, x * 1.16, 3.42, z * 0.84);
    });
    mk(g, box(2.94, 0.44, 2.3), RUST, 0, 3.12);
    mk(g, box(2.6, 0.12, 2), DARK, 0, 2.88);
    hazard(g, 2.3, 0, 3.12, 1.16);
    kit(g, 'pistonBody', 0, 3.32, 0, [1.05, 0.95, 1.05]);
    pair(s => {
      pipe(
        g,
        [
          [s * 0.5, 3.6, 0],
          [s * 0.95, 3.6, 0],
          [s * 0.95, 3.3, 0],
        ],
        0.07,
        STEEL,
        YEL,
      );
      slats(g, 4, 0.04, s * 1.36, 0.5, 0.0, PI / 2);
    });
    kit(g, 'boxLong', -1.5, 0.17, 1.05, 0.6, 1.1);
    kit(g, 'tankSmall', -1.62, 0.17, -0.5, 1, 1.6);
    gauge(g, 0.95, 0.72, 1.13, AMBER);
  },

  // Two big gears chew whatever comes down the chute.
  recycler(g) {
    mk(g, box(2.7, 1.5, 2.3), RUST, 0, 0.96);
    mk(g, box(2.86, 0.16, 2.46), WHITE, 0, 1.76);
    mk(g, box(2.86, 0.16, 2.46), DARK, 0, 0.28);
    across(mk(g, cyl(0.74, 0.74, 2.1), STEEL, 0, 2.42));
    for (const x of [-0.66, -0.22, 0.22, 0.66])
      across(mk(g, cyl(0.8, 0.8, 0.12), x * x > 0.1 ? DARK : WHITE, x, 2.42));
    pair(s => {
      mk(g, box(0.18, 0.9, 1.0), RUST, s * 0.94, 2.1);
      mk(g, box(0.4, 0.42, 0.1), DARK, s * 0.96, 1.2, 1.17);
      slats(g, 3, 0.34, s * 0.96, 1.1, 1.23);
      kit(g, 'boxSmall', s * -1.38, 0.17, s * 1.25, 0.62, 0.4 * s);
    });
    mk(g, box(1.3, 0.34, 0.08), 0xffffff, 0, 1.32, 1.16, FIRE);
    for (let i = -3; i <= 3; i++) mk(g, box(0.05, 0.36, 0.06), DARK, i * 0.19, 1.32, 1.22);
    kit(g, 'funnelSquare', 0, 3, 0, [1.55, 0.72, 1.35]);
    mk(g, cyl(0.17, 0.22, 1.3, 8), DARK, -0.92, 2.6, -0.92);
    mk(g, cyl(0.25, 0.25, 0.09, 8), YEL, -0.92, 3.28, -0.92);
  },

  trap: g => fan(g, true),
  reclaimer: g => fan(g, false),

  spinner(g) {
    mk(g, box(2.6, 0.5, 1.4), WHITE, 0, 0.42);
    mk(g, box(2.72, 0.12, 1.5), DARK, 0, 0.7);
    for (const x of [-0.81, 0, 0.81]) {
      mk(g, cyl(0.13, 0.13, 2.9, 8), STEEL, x, 2.1);
      mk(g, cyl(0.42, 0.46, 0.14), YEL, x, 0.8);
      mk(g, cyl(0.42, 0.42, 0.12), YEL, x, 2.62);
      kit(g, 'cogE', x, 3.34, 0, 0.78, x);
    }
    pair(s => {
      mk(g, box(0.16, 2.9, 0.34), BLUE, s * 1.34, 1.9);
      mk(g, box(0.22, 0.2, 0.5), WHITE, s * 1.34, 0.6);
      // Thread guides, with a thread on each.
      mk(g, box(2.6, 0.05, 0.05), STEEL, 0, 1.25 + (s + 1) * 0.42, 0.62);
    });
    mk(g, box(2.84, 0.24, 0.52), BLUE, 0, 3.2);
    mk(g, box(1.1, 0.07, 0.04), 0xffffff, 0, 3.2, 0.28, GLOW);
    for (const x of [-0.81, 0, 0.81])
      mk(g, box(0.02, 1.2, 0.02), WHITE, x + 0.2, 1.8, 0.52).rotation.x = -0.24;
    kit(g, 'boxLong', -1.62, 0.17, 0.7, 0.62, PI / 2);
    kit(g, 'boxSmall', -1.62, 0.52, 0.7, 0.5, 0.3);
  },

  melter(g) {
    mk(g, cyl(1.34, 0.96, 1.7), WHITE, 0, 1.3);
    for (let i = 0; i < 4; i++) band(g, 1.03 + i * 0.09, 0.72 + i * 0.35, RUST, 0, 0, 0.12);
    for (let i = 0; i < 4; i++)
      mk(g, tor(1.09 + i * 0.09, 0.03), 0xffffff, 0, 0.88 + i * 0.35, 0, FIRE).rotation.x = PI / 2;
    mk(g, cyl(1.46, 1.4, 0.16), STEEL, 0, 2.14);
    mk(g, cyl(1.26, 1.26, 0.05), 0x9fdcf0, 0, 2.21, 0, ICE);
    // Blocks of frost bobbing in the melt.
    for (const [x, z, s, t] of [
      [-0.5, 0.3, 0.42, 0.3],
      [0.42, 0.5, 0.34, 1.1],
      [0.3, -0.5, 0.48, 0.7],
      [-0.45, -0.55, 0.3, 2],
    ]) {
      const ice = mk(g, box(s, s * 0.7, s * 0.8), 0xdaf4ff, x, 2.28, z);
      ice.rotation.set(0.2, t, 0.14);
    }
    corners((x, z) =>
      mk(g, box(0.18, 1.0, 0.18), DARK, x * 0.95, 0.6, z * 0.95).rotation.set(z * 0.14, 0, -x * 0.14),
    );
    kit(g, 'tankLarge', -1.42, 0.17, 0.98, 0.95, 0.5);
    pipe(
      g,
      [
        [-1.05, 0.4, -0.95],
        [-1.5, 0.4, -1.1],
        [-1.5, 1.95, -0.7],
        [-1.2, 1.95, -0.5],
      ],
      0.09,
      STEEL,
      BLUE,
    );
    gauge(g, 0.98, 1.4, 0.98, AMBER, PI / 4);
  },

  mixer(g) {
    mk(g, cyl(1.34, 1.02, 1.7), BLUE, 0, 1.24);
    band(g, 1.28, 1.92, STEEL, 0, 0, 0.12);
    band(g, 1.1, 0.8, WHITE, 0, 0, 0.14);
    mk(g, cyl(1.42, 1.38, 0.14), WHITE, 0, 2.06);
    mk(g, cyl(1.16, 1.16, 0.05), 0xa79a8c, 0, 1.98);
    for (let i = 0; i < 6; i++) {
      const a = (i * PI) / 3;
      mk(g, box(0.14, 1.5, 0.12), DARK, sin(a) * 1.18, 1.2, cos(a) * 1.18).rotation.set(0.2, a, 0, 'YXZ');
    }
    // The motor head on a bent arm.
    mk(g, box(0.34, 3.3, 0.34), RUST, 0, 1.8, -1.42);
    mk(g, box(0.4, 0.3, 1.7), WHITE, 0, 3.5, -0.74);
    mk(g, box(0.2, 0.9, 0.2), STEEL, 0, 3.05, -1.05).rotation.x = -0.75;
    mk(g, cyl(0.4, 0.44, 0.56), RUST, 0, 3.52);
    mk(g, cyl(0.3, 0.3, 0.14), DARK, 0, 3.86);
    slats(g, 4, 0.36, 0, 3.36, 0.42);
    mk(g, box(0.16, 0.07, 0.03), 0xffffff, 0, 3.55, -1.6, AMBER);
    kit(g, 'boxLarge', -1.42, 0.17, 0.98, 0.62, 0.9);
    kit(g, 'boxSmall', -1.4, 0.52, 0.98, 0.56, 0.3);
  },

  /* The large works. Tanks at the back corners, stores at the front. */

  assembler(g) {
    mk(g, box(2.5, 0.96, 3.7), WHITE, 0.1, 0.66);
    mk(g, box(2.66, 0.16, 3.86), BLUE, 0.1, 1.18);
    mk(g, box(1.7, 0.06, 3.2), DARK, 0.1, 1.3);
    for (let i = -5; i <= 5; i++) mk(g, box(1.62, 0.04, 0.16), STEEL, 0.1, 1.34, i * 0.29);
    pair(s => {
      mk(g, box(0.1, 0.12, 3.4), YEL, 0.1 + s * 0.98, 1.32);
      mk(g, box(0.5, 0.4, 0.06), DARK, 0.1 + s * 0.6, 0.72, 1.89);
      mk(g, box(0.34, 0.06, 0.03), 0xffffff, 0.1 + s * 0.6, 0.8, 1.93, GREEN);
    });
    // A light bridge over the bench.
    pair(s => mk(g, box(0.18, 2.5, 0.18), BLUE, -1.1, 2.2, s * 1.55));
    mk(g, box(0.22, 0.2, 3.4), BLUE, -1.1, 3.44);
    mk(g, box(1.6, 0.14, 0.14), BLUE, -0.4, 3.44, 0);
    mk(g, box(0.5, 0.05, 2.4), 0xffffff, -0.2, 3.34, 0, { emissive: 0xfff3df, emissiveIntensity: 1.5 });
    kit(g, 'boxSmall', 0.1, 1.36, 0.6, 0.8, 0.2);
    kit(g, 'cogC', 0.1, 1.36, -0.7, 0.8, 0.4);
    kit(g, 'hoodWindow', -2.35, 0.17, 0, [1.25, 1.3, 1.5], PI / 2);
    kit(g, 'boxLarge', 1.5, 0.17, 2.55, 0.85, 0.5);
    kit(g, 'boxSmall', 2.3, 0.17, -2.25, 0.95, 0.2);
    kit(g, 'barrels', -1.7, 0.17, 2.7, 1.5, 0.8);
    vessel(g, -2.0, -2.2, 0.56, 2.1, RUST);
  },

  // Two columns, a reboiler and a flare.
  refinery(g) {
    vessel(g, -1.0, 0.0, 0.78, 3.4, BLUE);
    vessel(g, 0.99, 0.0, 0.88, 5.0, BLUE);
    for (const y of [1.9, 3.5, 4.8]) {
      mk(g, tor(1.12, 0.045), YEL, 0.99, y + 0.42, 0).rotation.x = PI / 2;
      mk(g, cyl(1.2, 1.2, 0.06), DECK, 0.99, y);
      for (let i = 0; i < 6; i++)
        mk(
          g,
          box(0.04, 0.42, 0.04),
          YEL,
          0.99 + sin((i * PI) / 3) * 1.12,
          y + 0.22,
          cos((i * PI) / 3) * 1.12,
        );
    }
    ladder(g, 1.9, -0.72, 0.2, 5.2, 2.2);
    pipe(
      g,
      [
        [-1, 4.2, 0],
        [-1, 4.6, 0],
        [0.1, 4.6, 0],
        [0.1, 4.2, 0],
      ],
      0.13,
    );
    pipe(
      g,
      [
        [-0.25, 1.2, 0.2],
        [0.2, 1.2, 0.2],
      ],
      0.15,
    );
    pipe(
      g,
      [
        [-0.4, 2.4, -0.4],
        [0.25, 2.4, -0.4],
      ],
      0.12,
      STEEL,
      YEL,
    );
    across(mk(g, cyl(0.46, 0.46, 1.9), RUST, -0.4, 0.8, -1.55));
    pair(s => {
      across(mk(g, cyl(0.52, 0.52, 0.12), STEEL, -0.4 + s * 0.82, 0.8, -1.55));
      mk(g, box(0.2, 0.5, 0.7), DARK, -0.4 + s * 0.5, 0.36, -1.55);
    });
    // The flare stack.
    mk(g, cyl(0.1, 0.14, 5.6, 8), STEEL, -2.4, 2.9, -1.2);
    mk(g, cyl(0.18, 0.12, 0.3, 8), DARK, -2.4, 5.8, -1.2);
    mk(g, new T.ConeGeometry(0.17, 0.6, 6), 0xffffff, -2.4, 6.22, -1.2, FIRE);
    pipe(
      g,
      [
        [-1.3, 0.5, -1.55],
        [-2.4, 0.5, -1.2],
      ],
      0.1,
    );
    kit(g, 'pipeValve', 0, 0.17, 1.35, 0.6, PI / 2);
    kit(g, 'barrels', 1.75, 0.17, 2.45, 1.5, 0.4);
    kit(g, 'tankLarge', 2.35, 0.17, -2.1, 1.5);
    kit(g, 'generatorLarge', -2.3, 0.17, 1.5, 1.1, 0.4);
  },

  // Two cells joined by a bright column of water.
  electrolyzer(g) {
    vessel(g, -0.95, 0, 0.82, 2.7, BLUE);
    vessel(g, 0.95, 0, 0.82, 2.7, TEAL);
    mk(g, box(0.5, 2.3, 0.5), GLASS, 0, 1.6, 0.1);
    mk(g, box(0.34, 2.0, 0.54), 0x8fe3ff, 0, 1.6, 0.1, { emissive: 0x3fa8ff, emissiveIntensity: 1.5 });
    for (const y of [0.75, 1.6, 2.45]) mk(g, box(0.72, 0.13, 0.7), STEEL, 0, y, 0.1);
    pair(s => {
      mk(g, cyl(0.1, 0.1, 0.7, 8), RUST, s * 0.95, 4.0);
      mk(g, sph(0.15), 0xffffff, s * 0.95, 4.42, 0, s > 0 ? GLOW : AMBER);
      pipe(
        g,
        [
          [s * 0.95, 3.6, 0],
          [s * 1.9, 3.6, -0.5],
          [s * 1.9, 0.6, -1.4],
        ],
        0.1,
        STEEL,
        s > 0 ? TEAL : BLUE,
      );
    });
    mk(g, box(2.3, 0.1, 0.1), RUST, 0, 4.1);
    kit(g, 'glassPipeLong', 0, 3.1, 0.1, [0.5, 0.36, 0.36]);
    kit(g, 'generatorLarge', -2.45, 0.17, 0.4, [1.25, 1.35, 1.1], PI / 2);
    vessel(g, 2.0, -2.1, 0.55, 1.9, TEAL);
    kit(g, 'tankLarge', 1.75, 0.17, 2.4, 1.4);
    kit(g, 'tankSmall', -1.9, 0.17, 2.35, 1.5, 0.4);
    kit(g, 'wireless', -2.0, 0.17, -2.2, 1.8, 0.4);
  },

  fabricator(g) {
    mk(g, box(3.4, 0.7, 2.7), WHITE, 0, 0.54);
    mk(g, box(3.56, 0.14, 2.86), DARK, 0, 0.94);
    mk(g, box(2.7, 0.05, 1.7), GLASS, 0, 1.02);
    for (let i = -4; i <= 4; i++) mk(g, box(0.03, 0.02, 1.7), 0xffffff, i * 0.32, 1.05, 0, GLOW);
    corners((x, z) => {
      mk(g, box(0.18, 2.9, 0.18), STEEL, x * 1.6, 2.4, z * 1.2);
      mk(g, box(0.26, 0.2, 0.26), YEL, x * 1.6, 1.1, z * 1.2);
    });
    // A stepped roof with lamps under its edge.
    mk(g, box(3.7, 0.3, 2.9), BLUE, 0, 3.86);
    mk(g, box(2.7, 0.26, 2), WHITE, 0, 4.12);
    mk(g, box(1.4, 0.22, 1), BLUE, 0, 4.34);
    pair(s => {
      mk(g, box(3.2, 0.05, 0.08), 0xffffff, 0, 3.7, s * 1.3, { emissive: 0xfff3df, emissiveIntensity: 1.5 });
      slats(g, 2, 0.6, s * 1.1, 4.08, 1.02);
    });
    // The half-built module on the bed.
    mk(g, box(0.9, 0.6, 0.8), WHITE, 0.2, 1.34);
    mk(g, box(0.5, 0.3, 0.82), GLASS, 0.2, 1.38);
    kit(g, 'hoodStrong', -2.55, 0.17, 0, [1.05, 1.25, 1.35], PI / 2);
    kit(g, 'boxLarge', 1.6, 0.17, 2.5, 0.85, 0.7);
    kit(g, 'boxSmall', 1.55, 0.65, 2.5, 0.7, 0.2);
    kit(g, 'barrels', 2.3, 0.17, -2.2, 1.5, 0.4);
    vessel(g, -1.9, -2.3, 0.5, 1.7, RUST);
  },

  rocket(g) {
    // The launch table, a flame trench and the service tower.
    corners((x, z) => {
      mk(g, box(0.46, 2.5, 0.46), STEEL, x * 2, 1.4, z * 2);
      mk(g, box(0.7, 0.24, 0.7), DARK, x * 2, 0.26, z * 2);
      mk(g, box(0.2, 2.2, 0.2), RUST, x * 1.25, 1.5, z * 2).rotation.z = x * 0.72;
    });
    mk(g, box(5.2, 0.42, 5.2), WHITE, 0, 2.7);
    mk(g, box(5.36, 0.14, 5.36), DARK, 0, 2.5);
    mk(g, cyl(1.42, 1.6, 0.4), DARK, 0, 2.78);
    mk(g, cyl(0.9, 1.5, 1.2), DECK, 0, 0.7);
    for (let k = 0; k < 4; k++)
      hazard(g, 4.4, sin((k * PI) / 2) * 2.64, 2.72, cos((k * PI) / 2) * 2.64, (k * PI) / 2);
    corners((x, z) => mk(g, box(0.24, 0.08, 0.24), 0xffffff, x * 2.35, 2.95, z * 2.35, AMBER));
    const tower = -2.5;
    corners((x, z) => mk(g, box(0.18, 9.4, 0.18), BLUE, tower + x * 0.5, 7.4, z * 0.5));
    for (let i = 0; i < 8; i++) {
      const y = 3.4 + i * 1.15;
      pair(s => {
        mk(g, box(0.1, 1.5, 0.08), BLUE, tower, y + 0.5, s * 0.5).rotation.z = i % 2 ? 0.72 : -0.72;
        mk(g, box(0.08, 1.5, 0.1), BLUE, tower + s * 0.5, y + 0.5, 0).rotation.x = i % 2 ? 0.72 : -0.72;
      });
      mk(g, box(1.1, 0.08, 1.1), STEEL, tower, y);
    }
    for (const h of [5.2, 7.7, 10.2]) {
      mk(g, box(1.6, 0.2, 0.42), WHITE, -1.4, h);
      mk(g, box(0.3, 0.34, 0.6), RUST, -0.95, h);
      mk(g, box(1.4, 0.04, 0.04), YEL, -1.4, h + 0.42, 0.2);
    }
    kit(g, 'beacon', tower, 12.1, 0, 1);
    for (const [x, z, h, c] of [
      [-4.2, -2.4, 3.3, RUST],
      [4.2, -2.4, 3.3, BLUE],
      [3.1, -3.9, 2.4, TEAL],
    ])
      vessel(g, x, z, 0.86, h, c);
    pipe(
      g,
      [
        [4.2, 1, -1.5],
        [4.2, 1, -0.4],
        [2.4, 1, -0.4],
        [2.4, 2.4, -0.4],
      ],
      0.16,
    );
    pipe(
      g,
      [
        [-4.2, 1, -1.5],
        [-4.2, 1, -0.9],
        [-2.7, 1, -0.9],
        [-2.7, 2.4, -0.9],
      ],
      0.16,
    );
    kit(g, 'crane/crane', -3.3, 0.18, 1.9, 1.5, 0.7);
    kit(g, 'generatorLarge', 4.1, 0.18, 1.5, [1.7, 1.8, 1.7], -0.5);
    kit(g, 'walkwayStairs', 3.6, 0.18, 0, [1.1, 1.8, 1.1], PI);
    kit(g, 'barrels', 1.9, 0.18, 4.3, 1.8, 0.5);
    kit(g, 'boxLarge', -1.9, 0.18, 4.5, 1, 0.4);
    for (const s of [-1, 1]) kit(g, 'cone', s * 1.2, 0.18, 5.1, 1.5);
  },
};

// The dust trap and the reclaimer share one casing. The blades are a moving piece.
function fan(g, wind) {
  const trim = wind ? BLUE : RUST;
  mk(g, cyl(0.62, 1.12, 1.2), WHITE, 0, 0.8);
  band(g, 0.92, 0.6, trim, 0, 0, 0.12);
  mk(g, cyl(0.42, 0.56, 0.5), STEEL, 0, 1.52);
  // A ring of twelve plates around the blades.
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6;
    const plate = mk(g, box(0.72, 0.13, 0.92), i % 3 ? DARK : trim, sin(a) * 1.3, 2.63 + cos(a) * 1.3, 0.12);
    plate.rotation.z = -a;
  }
  mk(g, tor(1.34, 0.09), trim, 0, 2.63, 0.6);
  mk(g, tor(1.2, 0.035), 0xffffff, 0, 2.63, 0.64, wind ? GLOW : AMBER);
  flat(mk(g, cyl(0.34, 0.5, 0.7), STEEL, 0, 2.63, -0.2));
  for (const a of [0.4, 0.4 + PI / 2]) mk(g, box(2.6, 0.08, 0.08), STEEL, 0, 2.63, -0.3).rotation.z = a;
  if (wind) {
    // A tail to turn it into the wind, and the bag it fills.
    mk(g, box(0.09, 0.9, 1.0), YEL, 0, 3.0, -1.2);
    mk(g, box(0.1, 0.1, 0.9), STEEL, 0, 2.72, -0.8);
    mk(g, cyl(0.5, 0.42, 0.9), 0xc9a468, -1.12, 0.7, 0.7);
    mk(g, tor(0.48, 0.05), DARK, -1.12, 1.12, 0.7).rotation.x = PI / 2;
    pipe(
      g,
      [
        [-0.4, 1.3, 0.3],
        [-1.12, 1.5, 0.7],
        [-1.12, 1.15, 0.7],
      ],
      0.12,
    );
  } else {
    kit(g, 'funnelHigh', 0, 3.75, 0.05, [1.7, 0.75, 1.7]);
    kit(g, 'barrels', -1.3, 0.17, 0.98, 1.25, 1.2);
    kit(g, 'boxSmall', -1.35, 0.17, -0.8, 0.7, 0.8);
  }
  gauge(g, 0.72, 0.95, 0.72, wind ? GREEN : AMBER, PI / 4);
}

/* ---------- Ports and controls ---------- */

const MK_PAINT = [DARK, RUST, BLUE, YEL, TEAL, 0xb4daff];

// The belt meets the lip at the origin; +Z points away from the machine.
export function mouth(output) {
  const g = new T.Group();
  const color = output ? BLUE : RUST;
  const light = { emissive: output ? 0x7cc8ff : 0xffad78, emissiveIntensity: 1.25 };
  const way = output ? 1 : -1;
  pair(s => {
    mk(g, box(0.17, 0.82, 0.54), color, s * 0.53, 0.24, -0.19);
    mk(g, box(0.05, 0.5, 0.025), WHITE, s * 0.53, 0.25, 0.087, light);
    mk(g, box(0.2, 0.09, 0.2), DARK, s * 0.53, -0.14, -0.02);
  });
  mk(g, box(1.24, 0.17, 0.56), color, 0, 0.72, -0.19);
  mk(g, box(1.02, 0.05, 0.44), DARK, 0, 0.82, -0.2);
  mk(g, box(1.22, 0.08, 0.52), STEEL, 0, -0.18, -0.18);
  mk(g, box(0.9, 0.78, 0.4), DARK, 0, 0.25, -0.24);
  // A rubber curtain the goods push through.
  for (let i = -3; i <= 3; i++) mk(g, box(0.105, 0.3, 0.02), 0x4a4448, i * 0.122, 0.48, -0.03);
  const arrow = new T.Shape();
  [
    [0, 0.2],
    [-0.3, -0.03],
    [-0.1, -0.03],
    [-0.1, -0.2],
    [0.1, -0.2],
    [0.1, -0.03],
    [0.3, -0.03],
  ].forEach(([x, y], i) => (i ? arrow.lineTo(x, y) : arrow.moveTo(x, y)));
  arrow.closePath();
  const mark = mk(g, new T.ShapeGeometry(arrow), WHITE, 0, 0.36, 0.05, light);
  mark.rotation.x = -0.25;
  if (output) mark.rotation.z = PI;
  pair(
    s => (mk(g, box(0.1, 0.018, 0.38), WHITE, s * 0.15, 0.852, -0.19, light).rotation.y = -s * way * 0.98),
  );
  return g;
}

// One half of a paired exterior deposit. It stays within one cell and below 2.4 m.
export function deposit(output) {
  const g = new T.Group();
  const trim = output ? BLUE : RUST;
  const light = { emissive: output ? 0x7cc8ff : 0xffad78, emissiveIntensity: 1.25 };
  mk(g, box(0.98, 0.2, 0.97), DECK, 0, 0.08);
  mk(g, box(0.86, 1.46, 0.76), WHITE, 0, 0.92, -0.065);
  mk(g, box(0.93, 0.15, 0.86), trim, 0, 0.27, -0.02);
  pair(s => {
    mk(g, box(0.11, 1.5, 0.12), STEEL, s * 0.42, 0.92, -0.36);
    mk(g, box(0.11, 0.62, 0.12), trim, s * 0.42, 0.55, 0.34);
    mk(g, box(0.03, 0.9, 0.05), 0xffffff, s * 0.44, 1.1, 0.0, light);
  });
  for (const y of [0.48, 0.57, 0.66]) mk(g, box(0.54, 0.045, 0.05), DARK, 0, y, 0.32);
  mk(g, box(0.86, 0.2, 0.74), STEEL, 0, 1.72);
  mk(g, cyl(0.67, 0.4, 0.44, 4), trim, 0, 2.02).rotation.y = PI / 4;
  mk(g, box(0.98, 0.09, 0.98), WHITE, 0, 2.27);
  mk(g, box(0.8, 0.02, 0.8), DARK, 0, 2.325);
  for (const x of [-0.27, 0, 0.27]) mk(g, box(0.04, 0.04, 0.82), STEEL, x, 2.34);
  return g;
}

// A feed column at the back and a support for the output at the front.
export function portSupports(g, lip, inputs, hasOutput) {
  if (inputs) {
    const back = new T.Group();
    back.rotation.y = PI;
    g.add(back);
    const top = inputs + 0.86;
    pair(s => {
      mk(back, box(0.14, top, 0.32), WHITE, s * 0.6, top / 2, lip - 0.5);
      mk(back, box(0.24, 0.13, 0.44), DARK, s * 0.6, 0.2, lip - 0.5);
      for (let i = 0; i < inputs; i++) mk(back, box(0.15, 0.06, 0.33), RUST, s * 0.6, i + 1.0, lip - 0.5);
    });
    mk(back, box(1.4, 0.18, 0.46), RUST, 0, top + 0.04, lip - 0.5);
    mk(back, box(0.95, inputs, lip * 0.45), STEEL, 0, inputs / 2 + 0.22, lip * 0.72 - 0.4);
  }
  if (hasOutput) {
    mk(g, box(0.95, 0.66, lip * 0.45), STEEL, 0, 0.6, lip * 0.72 - 0.4);
    mk(g, box(1.02, 0.1, lip * 0.3), DARK, 0, 0.96, lip * 0.78 - 0.4);
  }
}

// The control box on the left side, with one bright bar for each Mk.
export function controls(g, tier, distance) {
  const side = new T.Group();
  side.rotation.y = PI / 2;
  g.add(side);
  mk(side, box(0.96, 0.56, 0.42), WHITE, 0, 0.42, distance - 0.17);
  const face = mk(side, box(0.9, 0.36, 0.09), GLASS, 0, 0.66, distance - 0.0);
  face.rotation.x = -0.5;
  for (let i = 0; i < 5; i++) {
    const bar = mk(
      side,
      box(0.1, 0.2, 0.03),
      i < tier ? WHITE : DARK,
      (i - 2) * 0.155,
      0.69,
      distance + 0.043,
      i < tier ? GLOW : undefined,
    );
    bar.rotation.x = -0.5;
  }
  mk(side, box(1.02, 0.09, 0.36), MK_PAINT[tier], 0, 0.86, distance - 0.22);
  mk(side, box(1.02, 0.1, 0.48), DARK, 0, 0.18, distance - 0.16);
  for (const x of [-0.3, -0.15])
    mk(side, cyl(0.045, 0.045, 0.06, 6), x < -0.2 ? RUST : YEL, x, 0.42, distance + 0.06).rotation.x = PI / 2;
}

/* ---------- Belts ---------- */

export const treadTop = 0.034;

// One metre of belt runs along +Z. Far away it is only a bed and two rails.
export function conveyor(tier, far, slots) {
  const g = new T.Group();
  const long = (w, h) => new T.BoxGeometry(w, h, 1, 1, 1, far ? 2 : 6);
  mk(g, long(0.78, 0.15), far ? 0x4a4450 : DARK, 0, far ? -0.045 : -0.075);
  pair(s => {
    mk(g, long(0.08, 0.2), STEEL, s * 0.42, 0);
    mk(g, long(0.1, 0.055), MK_PAINT[tier], s * 0.42, 0.125);
  });
  if (far) return g;
  // Rollers under the edge, a side light, and rivets on the rail.
  pair(s => {
    for (const z of [-0.3, 0, 0.3]) mk(g, box(0.05, 0.06, 0.06), DARK, s * 0.465, -0.02, z);
    mk(g, box(0.02, 0.03, 0.16), 0xffffff, s * 0.474, 0.055, 0.15, tier > 2 ? GLOW : AMBER);
  });
  // One spare repeat slides off the end while its twin enters at the start.
  for (let i = -1; i < slots; i++) {
    const z = (i + 0.5) / slots - 0.5;
    for (let j = -4; j <= 4; j++)
      mk(
        g,
        new T.BoxGeometry(0.74, 0.035, 0.085),
        j % 2 ? 0x4c4650 : 0x5b5560,
        0,
        treadTop - 0.018,
        z + j * 0.111,
      ).name = 'tread';
    for (const s of [-1, 1]) {
      const arm = new T.BoxGeometry(0.26, 0.012, 0.075);
      arm.applyMatrix4(new T.Matrix4().makeShear(0, -s * 0.55, 0, 0, 0, 0));
      mk(g, arm, YEL, s * 0.13, treadTop + 0.006, z).name = 'tread';
    }
  }
  return g;
}

// One metre of gantry: a pair of legs and the beam that carries a belt.
export function gantry() {
  const g = new T.Group();
  pair(s => {
    mk(g, box(0.1, 1.02, 0.13), STEEL, s * 0.5, 0.5);
    mk(g, box(0.14, 0.08, 0.17), RUST, s * 0.5, 0.79);
    mk(g, box(0.18, 0.06, 0.22), DECK, s * 0.5, 0.03);
  });
  mk(g, box(1.04, 0.09, 0.14), STEEL, 0, 0.8);
  pair(s => (mk(g, box(0.045, 1.05, 0.045), BLUE, 0, 0.38, s * 0.03).rotation.z = s * 0.86));
  return g;
}

export const sizeOf = kind => BUILDINGS[kind].size;
