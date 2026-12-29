// Panels, batteries, masts, launchers and receivers. +Z is the front, as with every
// other building. The panels follow the ones that stand behind Landfall.
import * as T from 'three';
import { hasKit, kit } from './kit.js';
import { BLUE, DARK, GLOW, RUST, STEEL, WHITE, YEL, box, cyl, mk, sph, tor } from './models.js';

const { PI, sin, cos } = Math;
const CELL = 0x1f3f78,
  DEEP = 0x152a55,
  SLAB = 0x565b6b;

// One tilted table of cells: a dark glass sheet, white ribs and a frame.
function table(g, w, d, { x = 0, y, z = 0, tilt = 0.5, color = CELL, ribs = 4, rows = 2, trim = WHITE }) {
  const t = new T.Group();
  t.position.set(x, y, z);
  t.rotation.x = tilt;
  g.add(t);
  mk(t, box(w, 0.07, d), color);
  for (let i = 0; i <= ribs; i++) mk(t, box(0.04, 0.095, d), trim, (i / ribs - 0.5) * w);
  for (let i = 0; i <= rows; i++) mk(t, box(w + 0.04, 0.09, 0.04), trim, 0, 0, (i / rows - 0.5) * d);
  mk(t, box(w * 0.9, 0.07, 0.12), STEEL, 0, -0.07);
  return t;
}

export const POWER_CORES = {
  solar(g) {
    mk(g, cyl(0.42, 0.5, 0.12, 18), SLAB, 0, 0.05);
    mk(g, cyl(0.07, 0.09, 1.05, 10), STEEL, 0, 0.58);
    table(g, 1.75, 1.15, { y: 1.12 });
    mk(g, box(0.26, 0.34, 0.2), WHITE, 0, 0.45, -0.16);
    mk(g, box(0.1, 0.05, 0.02), BLUE, 0, 0.52, -0.27, GLOW);
  },

  array(g, tier) {
    mk(g, cyl(1.72, 1.86, 0.14, 32), SLAB, 0, 0.05);
    if (tier < 5) {
      // Mk.4: two long glass tables on one frame.
      for (const z of [-0.72, 0.78]) {
        for (const x of [-1, 1]) {
          mk(g, box(0.09, 1.1 - z * 0.05, 0.09), STEEL, x, 0.6, z - 0.2);
          mk(g, box(0.14, 0.09, 0.3), DARK, x, 0.14, z - 0.2);
        }
        table(g, 2.9, 1.25, { y: 1.2, z, ribs: 6, color: CELL, trim: STEEL });
      }
      mk(g, box(0.5, 0.6, 0.34), WHITE, 1.32, 0.42, 0.05);
      mk(g, box(0.28, 0.07, 0.03), BLUE, 1.32, 0.55, 0.23, GLOW);
      kit(g, 'generator', -1.3, 0.12, 0.05, 1, PI / 2);
      return;
    }
    // Mk.5: a flower of six petals around a collector.
    mk(g, cyl(0.2, 0.3, 1.5, 16), WHITE, 0, 0.8);
    mk(g, cyl(0.34, 0.3, 0.16, 16), YEL, 0, 1.5);
    for (let i = 0; i < 6; i++) {
      const petal = new T.Group();
      petal.rotation.y = (i * PI) / 3;
      g.add(petal);
      const leaf = table(petal, 0.98, 1.3, {
        y: 1.72,
        z: 1.05,
        tilt: -0.24,
        ribs: 2,
        rows: 3,
        color: DEEP,
        trim: YEL,
      });
      mk(leaf, box(0.07, 0.08, 1.2), STEEL, 0, -0.1, -0.12);
    }
    mk(g, cyl(0.3, 0.36, 0.1, 18), DARK, 0, 1.62);
    mk(g, sph(0.2), 0xffffff, 0, 1.78, 0, GLOW);
    for (let i = 0; i < 3; i++) {
      const a = (i * 2 * PI) / 3 + 0.5;
      kit(g, 'tankSmall', sin(a) * 0.95, 0.12, cos(a) * 0.95, 0.75, a);
    }
  },

  battery(g) {
    mk(g, box(2.9, 0.2, 2.5), DARK, 0, 0.32);
    for (const [i, x] of [-0.95, 0, 0.95].entries()) {
      for (const z of [-0.6, 0.6]) {
        mk(g, cyl(0.41, 0.41, 1.7, 20), WHITE, x, 1.26, z);
        mk(g, cyl(0.43, 0.43, 0.14, 20), BLUE, x, 0.58, z);
        mk(g, cyl(0.43, 0.43, 0.14, 20), BLUE, x, 1.98, z);
        mk(g, cyl(0.2, 0.26, 0.16, 14), YEL, x, 2.2, z);
      }
      mk(g, box(0.12, 1.05, 0.05), 0x183949, x, 1.28, 1.0);
      mk(g, box(0.07, 0.3 + 0.2 * i, 0.06), BLUE, x, 0.86 + 0.1 * i, 1.01, GLOW);
    }
    for (const z of [-0.6, 0.6]) mk(g, box(2.1, 0.08, 0.1), RUST, 0, 2.3, z);
    kit(g, 'generator', -1.2, 0.2, -1.45, 1.1, 0.2);
    kit(g, 'tankLarge', 1.25, 0.16, -1.42, 0.95);
  },

  // A slim mast that fits one metre of ground. Cables meet at 5.4 m.
  pylon(g) {
    mk(g, cyl(0.42, 0.48, 0.14, 8), SLAB, 0, 0.05);
    for (const [x, z] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      const leg = mk(g, box(0.06, 4.6, 0.06), STEEL, x * 0.16, 2.35, z * 0.16);
      leg.rotation.set(-z * 0.035, 0, x * 0.035);
    }
    for (let i = 0; i < 7; i++) {
      const r = 0.42 - i * 0.045;
      for (const turn of [0, PI / 2]) {
        const brace = mk(g, box(r * 1.35, 0.035, 0.035), WHITE, 0, 0.55 + i * 0.58, 0);
        brace.rotation.set(0, turn, 0.6, 'YXZ');
      }
    }
    mk(g, cyl(0.07, 0.1, 1.2, 10), STEEL, 0, 5);
    mk(g, box(1.05, 0.1, 0.1), YEL, 0, 5.2);
    for (const x of [-0.46, 0.46]) {
      mk(g, cyl(0.055, 0.055, 0.22, 10), WHITE, x, 5.36);
      mk(g, cyl(0.08, 0.08, 0.04, 10), RUST, x, 5.42);
    }
    if (hasKit()) kit(g, 'wireless', 0, 5.5, 0, 0.72);
    else mk(g, sph(0.12), 0xffffff, 0, 5.7, 0, GLOW);
  },

  tower(g) {
    for (const [x, z] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      mk(g, cyl(0.62, 0.72, 0.34, 10), SLAB, x * 1.75, 0.1, z * 1.75);
      const leg = mk(g, box(0.26, 5.1, 0.26), WHITE, x * 1.35, 2.6, z * 1.35);
      leg.rotation.set(-z * 0.16, 0, x * 0.16);
    }
    for (const turn of [0, PI / 2, PI, -PI / 2]) {
      const side = new T.Group();
      side.rotation.y = turn;
      g.add(side);
      for (const s of [-1, 1]) {
        const brace = mk(side, box(0.1, 3.6, 0.08), RUST, 0, 2.7, 1.32);
        brace.rotation.z = s * 0.72;
      }
      mk(side, box(2.1, 0.16, 0.14), STEEL, 0, 4.9, 0.95);
    }
    if (hasKit()) {
      kit(g, 'supports', 0, 5, 0, [2.3, 2.7, 2.3]);
      kit(g, 'frame', 0, 7.6, 0, [1.6, 2.6, 1.6]);
      kit(g, 'frame', 0, 10.1, 0, [1.1, 2.2, 1.1]);
      kit(g, 'wireless', 0, 12.9, 0, 1.6);
    } else mk(g, box(1.2, 8, 1.2), STEEL, 0, 8.8);
    for (const [y, reach] of [
      [9.4, 3.1],
      [11.7, 2.3],
    ]) {
      mk(g, box(2 * reach, 0.2, 0.24), YEL, 0, y);
      for (const s of [-1, 1]) {
        const stay = mk(g, box(reach * 0.95, 0.09, 0.09), STEEL, s * reach * 0.52, y + 0.45);
        stay.rotation.z = -s * 0.42;
        for (const x of [0.55, 0.95]) {
          mk(g, cyl(0.09, 0.09, 0.6, 10), WHITE, s * reach * x, y - 0.38);
          mk(g, cyl(0.15, 0.15, 0.07, 12), RUST, s * reach * x, y - 0.66);
        }
      }
    }
    mk(g, cyl(0.07, 0.1, 1.1, 8), STEEL, 0, 12.6);
  },

  launcher(g) {
    mk(g, cyl(1.42, 1.6, 0.5, 28), WHITE, 0, 0.42);
    mk(g, tor(1.44, 0.07), BLUE, 0, 0.66).rotation.x = PI / 2;
    mk(g, cyl(1.1, 1.18, 0.24, 28), DARK, 0, 0.78);
    kit(g, 'generator', -1.42, 0.16, 1.05, 1.25, 0.9);
    kit(g, 'tankSmall', 1.34, 0.16, 1.15, 1.1, 0.5);
    kit(g, 'boxSmall', -1.5, 0.16, -0.95, 0.75, 0.3);
  },

  receiver(g) {
    if (hasKit()) {
      kit(g, 'funnelHigh', 0, 0.2, 0.1, [2, 1.5, 2]);
      kit(g, 'dishLarge', -1.05, 0.16, -1.15, 1.75, -0.6);
    } else mk(g, cyl(1.3, 0.6, 2, 24), STEEL, 0, 1.4);
    // A soft net around the mouth, with lights to aim by.
    mk(g, tor(1.42, 0.09), YEL, 0, 2.72, 0.1).rotation.x = PI / 2;
    mk(g, tor(1.22, 0.06), RUST, 0, 2.46, 0.1).rotation.x = PI / 2;
    for (let i = 0; i < 12; i++) {
      const a = (i * PI) / 6;
      const slat = mk(
        g,
        box(0.07, 0.5, 0.05),
        i % 3 ? WHITE : BLUE,
        sin(a) * 1.31,
        2.56,
        0.1 + cos(a) * 1.31,
      );
      slat.rotation.set(0.4, a, 0, 'YXZ');
      if (i % 3 === 0) mk(g, sph(0.075), 0xffffff, sin(a) * 1.44, 2.84, 0.1 + cos(a) * 1.44, GLOW);
    }
    for (const s of [-1, 1]) mk(g, box(0.16, 2.3, 0.16), STEEL, s * 1.2, 1.3, 0.1);
    kit(g, 'boxLong', 1.3, 0.16, -1.2, 0.7, 0.5);
  },
};

const TILT = 0.86; // How far the barrel leans up from flat.
const coil = {
  at: [0, 1.35, 0],
  make(g) {
    mk(g, cyl(0.62, 0.7, 0.36, 24), STEEL, 0, -0.38);
    for (const s of [-1, 1]) mk(g, box(0.2, 0.95, 0.75), WHITE, s * 0.68, 0.05);
    mk(g, cyl(0.16, 0.16, 1.62, 14), YEL, 0, 0.12).rotation.z = PI / 2;
    const barrel = new T.Group();
    barrel.position.y = 0.12;
    barrel.rotation.x = -TILT;
    g.add(barrel);
    mk(barrel, cyl(0.36, 0.36, 3.2, 22), DARK, 0, 0, 0.75).rotation.x = PI / 2;
    mk(barrel, cyl(0.42, 0.3, 0.45, 22), STEEL, 0, 0, -0.98).rotation.x = PI / 2;
    for (let i = 0; i < 5; i++) {
      const z = -0.35 + i * 0.55;
      if (hasKit()) kit(barrel, 'coilStand', 0, -0.72, z, [1.15, 1.1, 1.1]);
      mk(barrel, tor(0.46, 0.085), i % 2 ? WHITE : BLUE, 0, 0, z);
      mk(barrel, tor(0.4, 0.03), 0xffffff, 0, 0, z + 0.13, GLOW);
    }
    mk(barrel, tor(0.42, 0.11), RUST, 0, 0, 2.34);
    mk(barrel, cyl(0.31, 0.31, 0.02, 20), 0x000000, 0, 0, 2.36).rotation.x = PI / 2;
  },
  // Turn to face the target, and jump back a little with each shot.
  move(pose, turn, { yaw = 0, kick = 0 } = {}) {
    pose.rotation.y = yaw;
    const back = 0.32 * kick;
    pose.position.x -= back * sin(yaw) * cos(TILT);
    pose.position.z -= back * cos(yaw) * cos(TILT);
    pose.position.y -= back * sin(TILT) * 0.6;
  },
};
export const POWER_MOVING = { launcher: { rate: 0, parts: [coil] } };

/* Cables and arcs */

// Where a cable is tied to each building, in metres above the ground.
const TIE = { pylon: 5.4, tower: 5, solar: 0.75, array: 0.8, battery: 2.3, launcher: 1, hub: 5.6 };
const HIGH = 11;
export const tieHeight = (kind, high) => (high ? HIGH : (TIE[kind] ?? 2.2));

// A thin three-sided tube through a list of points, added to one shared mesh.
export function cable(out, points, radius = 0.028) {
  const ahead = new T.Vector3(),
    side = new T.Vector3(),
    up = new T.Vector3(),
    p = new T.Vector3();
  const first = out.position.length / 3;
  points.forEach((point, i) => {
    ahead.subVectors(points[Math.min(i + 1, points.length - 1)], points[Math.max(i - 1, 0)]).normalize();
    up.copy(point).normalize();
    side.crossVectors(ahead, up).normalize();
    up.crossVectors(side, ahead);
    for (let k = 0; k < 3; k++) {
      const a = (k * 2 * PI) / 3;
      p.copy(side).multiplyScalar(cos(a)).addScaledVector(up, sin(a));
      out.normal.push(p.x, p.y, p.z);
      p.multiplyScalar(radius).add(point);
      out.position.push(p.x, p.y, p.z);
    }
    if (!i) return;
    const now = first + 3 * i,
      last = now - 3;
    for (let k = 0; k < 3; k++) {
      const n = (k + 1) % 3;
      out.index.push(last + k, now + k, last + n, last + n, now + k, now + n);
    }
  });
}
