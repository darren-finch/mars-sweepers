// Robot bodies and brushes, baked once for each kind and Mk. +Z is forward, and one
// unit is the robot's `size` in src/data/robots.js.
import * as T from 'three';
import { bake } from './factory-art.js';
import { hasKit, kit } from './kit.js';
import { BLUE, DARK, GLOW, RUST, STEEL, WHITE, YEL, box, cyl, mk, sph } from './models.js';

const { PI } = Math;
const MK_PAINT = [DARK, RUST, BLUE, YEL, 0x57c9d3, 0xb4daff];

// The round body from the first build of the game, facing +Z.
function round(g, tier, big) {
  mk(g, cyl(0.52, 0.56, 0.24, 28), WHITE, 0, 0.22, 0);
  mk(g, cyl(0.57, 0.57, 0.07, 28), big ? RUST : BLUE, 0, 0.17, 0);
  mk(g, cyl(0.24, 0.3, 0.1, 20), DARK, 0, 0.38, -0.1);
  mk(g, cyl(0.12, 0.12, 0.05, 16), MK_PAINT[tier], 0, 0.45, -0.1);
  for (const x of [-0.15, 0.15]) {
    mk(g, sph(0.085), 0xffffff, x, 0.42, 0.32, GLOW);
    mk(g, sph(0.045), DARK, x, 0.43, 0.39);
  }
  // One stripe on the back for each Mk.
  for (let i = 0; i < tier; i++)
    mk(g, box(0.05, 0.13, 0.03), MK_PAINT[tier], (i - (tier - 1) / 2) * 0.09, 0.27, -0.525);
}

const bodies = {
  crumb(g, tier) {
    round(g, tier, false);
    mk(g, cyl(0.012, 0.012, 0.36, 6), STEEL, -0.2, 0.52, -0.25);
    mk(g, sph(0.04), RUST, -0.2, 0.71, -0.25, { emissive: 0xff5522, emissiveIntensity: 1 });
  },
  mop(g, tier) {
    round(g, tier, true);
    for (const s of [-1, 1]) {
      mk(g, box(0.13, 0.19, 0.95), DARK, s * 0.55, 0.12, 0);
      mk(g, box(0.15, 0.05, 0.98), YEL, s * 0.55, 0.23, 0);
    }
    // The barrel that throws the capsules, leaning back.
    const barrel = new T.Group();
    barrel.position.set(0, 0.42, -0.16);
    barrel.rotation.x = -0.6;
    g.add(barrel);
    mk(barrel, cyl(0.15, 0.2, 0.62, 20), RUST, 0, 0.26, 0);
    for (const y of [0.12, 0.3, 0.48]) mk(barrel, cyl(0.2, 0.2, 0.05, 20), STEEL, 0, y, 0);
    mk(barrel, cyl(0.12, 0.12, 0.02, 20), DARK, 0, 0.58, 0);
    if (hasKit()) {
      kit(g, 'dish', -0.33, 0.33, -0.24, 0.34, 0.5);
      kit(g, 'beacon', 0.34, 0.33, -0.22, 0.4);
    }
  },
  orbital(g, tier) {
    if (hasKit()) kit(g, 'craftCargo', 0, 0.02, 0, 0.62);
    else {
      mk(g, box(0.75, 0.3, 1.3), WHITE, 0, 0.25);
      mk(g, box(0.55, 0.25, 0.4), BLUE, 0, 0.45, 0.35);
    }
    // Sweeping booms on both sides, and a receiver for the beam from orbit.
    for (const s of [-1, 1]) {
      mk(g, box(0.42, 0.06, 0.1), STEEL, s * 0.55, 0.12, 0.4);
      mk(g, cyl(0.05, 0.05, 0.3, 10), RUST, s * 0.72, 0.05, 0.4);
    }
    mk(g, cyl(0.24, 0.1, 0.1, 24), BLUE, 0, 0.66, -0.3);
    mk(g, cyl(0.2, 0.2, 0.02, 24), 0xffffff, 0, 0.72, -0.3, GLOW);
    for (let i = 0; i < tier; i++)
      mk(g, box(0.04, 0.03, 0.12), MK_PAINT[tier], (i - (tier - 1) / 2) * 0.07, 0.6, -0.02);
  },
};

export function robotGeometry(kind, tier) {
  const g = new T.Group();
  bodies[kind](g, tier);
  return bake(g);
}

function brush(radius, arms, color) {
  const g = new T.Group();
  mk(g, cyl(radius * 0.8, radius, 0.05, 14), color);
  for (let i = 0; i < arms; i++) {
    const bar = mk(g, box(radius * 2.1, 0.03, 0.05), DARK);
    bar.rotation.y = (i * PI) / arms;
  }
  return () => bake(g);
}

// Where each brush sits, and which way it turns.
const brushes = {
  crumb: {
    make: () => brush(0.24, 2, YEL)(),
    at: [
      [-0.42, 0.05, 0.38, 1],
      [0.42, 0.05, 0.38, -1],
    ],
  },
  mop: {
    make: () => brush(0.27, 3, YEL)(),
    at: [
      [-0.45, 0.05, 0.5, 1],
      [0, 0.05, 0.62, -1],
      [0.45, 0.05, 0.5, -1],
    ],
  },
  orbital: {
    make: () => brush(0.3, 4, BLUE)(),
    at: [
      [-0.72, -0.12, 0.4, 1],
      [0.72, -0.12, 0.4, -1],
    ],
  },
};
export const robotBrush = kind => brushes[kind];
