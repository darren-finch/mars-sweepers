// Robot bodies and brushes, baked once for each kind and Mk. +Z is forward, and one
// unit is the robot's `size` in src/data/robots.js.
import * as T from 'three';
import { bake } from './factory-art.js';
import { kit } from './kit.js';
import { BLUE, box, cyl, DARK, GLOW, mk, RUST, sph, STEEL, WHITE, YEL } from './models.js';

const { PI, cos, sin } = Math;
const MK_PAINT = [DARK, RUST, BLUE, YEL, 0x57c9d3, 0xb4daff];
const STRAW = 0xc9a468;
const GLASS = 0x18303f;
const EYE = { emissive: 0x4db0ff, emissiveIntensity: 1.8 };
const TAIL = { emissive: 0xff3a1c, emissiveIntensity: 1.6 };
const AMBER = { emissive: 0xffa02e, emissiveIntensity: 1.7 };
const pair = make => [-1, 1].forEach(make);

// The round body both sweepers share: a bumper in eight plates, a visor and two eyes.
function round(g, tier, trim) {
  mk(g, cyl(0.46, 0.54, 0.2, 12), WHITE, 0, 0.24, 0);
  mk(g, cyl(0.36, 0.47, 0.07, 12), WHITE, 0, 0.37, 0);
  mk(g, cyl(0.5, 0.48, 0.08, 12), DARK, 0, 0.11, 0);
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4 + PI / 8;
    const plate = mk(g, box(0.37, 0.11, 0.07), i % 4 === 1 ? DARK : trim, sin(a) * 0.53, 0.18, cos(a) * 0.53);
    plate.rotation.y = a;
  }
  mk(g, box(0.52, 0.15, 0.2), DARK, 0, 0.36, 0.33).rotation.x = -0.35;
  mk(g, box(0.46, 0.11, 0.2), GLASS, 0, 0.365, 0.345).rotation.x = -0.35;
  pair(s => (mk(g, box(0.085, 0.07, 0.03), 0xffffff, s * 0.11, 0.38, 0.446, EYE).rotation.x = -0.35));
  pair(s => {
    mk(g, cyl(0.12, 0.12, 0.07), DARK, s * 0.47, 0.1, -0.05).rotation.z = PI / 2;
    mk(g, cyl(0.055, 0.055, 0.09), STEEL, s * 0.48, 0.1, -0.05).rotation.z = PI / 2;
    mk(g, box(0.09, 0.035, 0.03), 0xffffff, s * 0.26, 0.25, -0.5, TAIL).rotation.y = s * 0.5;
  });
  // One bright bar on the back for each Mk.
  for (let i = 0; i < 5; i++)
    mk(
      g,
      box(0.05, 0.03, 0.12),
      i < tier ? MK_PAINT[tier] : DARK,
      (i - 2) * 0.075,
      0.415,
      -0.19,
      i < tier ? GLOW : undefined,
    );
}

const bodies = {
  crumb(g, tier) {
    round(g, tier, BLUE);
    // A carrying handle, a dust bin with a lid, and an aerial with a flag of its own.
    mk(g, cyl(0.17, 0.2, 0.09), DARK, 0, 0.43, 0.02);
    mk(g, cyl(0.12, 0.14, 0.05), MK_PAINT[tier], 0, 0.49, 0.02);
    pair(s => mk(g, box(0.03, 0.12, 0.05), STEEL, s * 0.2, 0.44, -0.3));
    mk(g, box(0.43, 0.03, 0.05), STEEL, 0, 0.5, -0.3);
    mk(g, cyl(0.011, 0.014, 0.38, 5), STEEL, -0.3, 0.56, -0.2);
    mk(g, box(0.014, 0.07, 0.11), YEL, -0.3, 0.7, -0.26);
    mk(g, sph(0.036), 0xffffff, -0.3, 0.77, -0.2, AMBER);
  },
  mop(g, tier) {
    round(g, tier, RUST);
    pair(s => {
      // Tracks along both sides, under a yellow guard.
      mk(g, box(0.15, 0.2, 0.96), DARK, s * 0.57, 0.12, 0);
      for (let i = 0; i < 6; i++) mk(g, box(0.165, 0.03, 0.08), STEEL, s * 0.57, 0.23, -0.4 + i * 0.16);
      mk(g, box(0.18, 0.05, 1.02), YEL, s * 0.57, 0.27, 0);
      for (let i = 0; i < 3; i++)
        mk(g, cyl(0.07, 0.07, 0.17), STEEL, s * 0.57, 0.11, -0.3 + i * 0.3).rotation.z = PI / 2;
      mk(g, box(0.1, 0.05, 0.05), 0xffffff, s * 0.57, 0.27, 0.52, AMBER);
      // Two dust bottles on her back.
      mk(g, cyl(0.1, 0.1, 0.36), WHITE, s * 0.3, 0.5, -0.28);
      mk(g, cyl(0.05, 0.1, 0.07), RUST, s * 0.3, 0.71, -0.28);
      mk(g, cyl(0.108, 0.108, 0.05), BLUE, s * 0.3, 0.48, -0.28);
    });
    // The barrel that throws the capsules, leaning back on a cradle.
    pair(s => mk(g, box(0.06, 0.3, 0.2), STEEL, s * 0.2, 0.5, -0.06));
    const barrel = new T.Group();
    barrel.position.set(0, 0.46, -0.1);
    barrel.rotation.x = -0.6;
    g.add(barrel);
    mk(barrel, cyl(0.14, 0.18, 0.66), RUST, 0, 0.28, 0);
    for (const y of [0.06, 0.26, 0.46])
      mk(barrel, cyl(0.195, 0.195, 0.055), y === 0.26 ? WHITE : STEEL, 0, y, 0);
    mk(barrel, cyl(0.185, 0.17, 0.09), DARK, 0, 0.62, 0);
    mk(barrel, cyl(0.115, 0.115, 0.02), 0xffffff, 0, 0.665, 0, AMBER);
    kit(g, 'dish', -0.27, 0.4, 0.05, 0.36, 0.5);
  },
  orbital(g, tier) {
    kit(g, 'craftCargo', 0, 0.02, 0, 0.62);
    // Sweeping booms on both sides, and a receiver for the beam from orbit.
    pair(s => {
      mk(g, box(0.44, 0.07, 0.12), STEEL, s * 0.55, 0.14, 0.4);
      mk(g, box(0.2, 0.09, 0.15), RUST, s * 0.42, 0.15, 0.4);
      mk(g, cyl(0.055, 0.065, 0.32), RUST, s * 0.72, 0.05, 0.4);
      mk(g, box(0.05, 0.04, 0.04), 0xffffff, s * 0.72, 0.2, 0.46, AMBER);
    });
    mk(g, cyl(0.07, 0.1, 0.16), STEEL, 0, 0.5, -0.3);
    mk(g, cyl(0.27, 0.1, 0.12), WHITE, 0, 0.62, -0.3);
    mk(g, cyl(0.285, 0.285, 0.03), BLUE, 0, 0.68, -0.3);
    mk(g, cyl(0.22, 0.22, 0.02), 0xffffff, 0, 0.7, -0.3, GLOW);
    for (let i = 0; i < 5; i++)
      mk(
        g,
        box(0.045, 0.03, 0.12),
        i < tier ? MK_PAINT[tier] : DARK,
        (i - 2) * 0.065,
        0.425,
        0.02,
        i < tier ? GLOW : undefined,
      );
  },
};

export function robotGeometry(kind, tier) {
  const g = new T.Group();
  bodies[kind](g, tier);
  return bake(g);
}

function brush(radius, tufts, color) {
  return () => {
    const g = new T.Group();
    mk(g, cyl(radius * 0.72, radius * 0.86, 0.055), color, 0, 0.02);
    mk(g, cyl(radius * 0.28, radius * 0.34, 0.06), DARK, 0, 0.06);
    for (let i = 0; i < tufts; i++) {
      const a = (i * 2 * PI) / tufts;
      const tuft = mk(
        g,
        new T.BoxGeometry(radius * 0.34, 0.055, 0.05),
        i % 2 ? STRAW : DARK,
        cos(a) * radius * 0.92,
        0,
        sin(a) * radius * 0.92,
      );
      tuft.rotation.set(0, -a, -0.2, 'YXZ');
    }
    for (const a of [0, PI / 2])
      mk(g, new T.BoxGeometry(radius * 1.3, 0.014, 0.035), WHITE, 0, 0.052).rotation.y = a;
    return bake(g);
  };
}

// Where each brush sits, and which way it turns.
const brushes = {
  crumb: {
    make: brush(0.24, 9, YEL),
    at: [
      [-0.42, 0.05, 0.38, 1],
      [0.42, 0.05, 0.38, -1],
    ],
  },
  mop: {
    make: brush(0.27, 10, YEL),
    at: [
      [-0.45, 0.05, 0.5, 1],
      [0, 0.05, 0.62, -1],
      [0.45, 0.05, 0.5, -1],
    ],
  },
  orbital: {
    make: brush(0.3, 12, BLUE),
    at: [
      [-0.72, -0.12, 0.4, 1],
      [0.72, -0.12, 0.4, -1],
    ],
  },
};
export const robotBrush = kind => brushes[kind];
