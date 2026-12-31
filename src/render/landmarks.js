// Things that were on Mars before you: survey markers, the weather station, the crashed
// supply drop and the buried domes of the outer bases.
import * as T from 'three';
import { kit } from './kit.js';
import { batchModel, BLUE, box, cyl, DARK, GLOW, mk, RUST, sph, STEEL, tor, WHITE, YEL } from './models.js';
import { cut } from './vehicles.js';

const { PI, cos, sin } = Math;
const DECK = 0x565b6b;
const GLASS = 0x18303f;
const WARM = { emissive: 0xffd9a0, emissiveIntensity: 1.7 };
const AMBER = { emissive: 0xffa02e, emissiveIntensity: 1.6 };
const pair = make => [-1, 1].forEach(make);

export function surveyMarker() {
  const g = new T.Group();
  mk(g, cyl(1.1, 1.45, 0.72, 5), DECK, 0, 0);
  mk(g, cyl(0.86, 0.98, 0.2, 5), STEEL, 0, 0.44);
  mk(g, cyl(0.34, 0.7, 2.1, 5), WHITE, 0, 1.55);
  for (const [y, r, c] of [
    [0.86, 0.68, RUST],
    [1.7, 0.53, STEEL],
    [2.42, 0.42, BLUE],
  ])
    mk(g, cyl(r - 0.03, r, 0.18, 5), c, 0, y);
  for (let i = 0; i < 5; i++) {
    const a = ((i + 0.5) * 2 * PI) / 5;
    mk(g, box(0.16, 0.05, 0.36), YEL, sin(a) * 1.02, 0.4, cos(a) * 1.02).rotation.y = a;
    mk(g, box(0.05, 0.7, 0.04), 0xffffff, sin(a) * 0.45, 1.25, cos(a) * 0.45, GLOW).rotation.set(
      -0.16,
      a,
      0,
      'YXZ',
    );
  }
  mk(g, tor(0.62, 0.08), BLUE, 0, 3.24);
  mk(g, tor(0.62, 0.08), STEEL, 0, 3.24).rotation.y = PI / 2;
  mk(g, new T.IcosahedronGeometry(0.24, 0), 0xffffff, 0, 3.24, 0, GLOW);
  mk(g, cyl(0.05, 0.06, 0.9, 6), STEEL, 0, 2.85);
  return batchModel(g);
}

export function weatherStation() {
  const g = new T.Group();
  mk(g, cyl(2.6, 3, 1.2, 9), 0xb3dcef, 0, 0);
  mk(g, cyl(2.2, 2.3, 0.12, 9), 0xdaf4ff, 0, 0.62);
  mk(g, cyl(0.16, 0.34, 8, 7), WHITE, 0, 4);
  for (const h of [1.6, 3.2, 4.8, 6.4]) mk(g, cyl(0.32, 0.34, 0.3, 7), RUST, 0, h);
  for (let i = 0; i < 3; i++) {
    const a = (i * 2 * PI) / 3;
    const stay = mk(g, box(0.04, 5.6, 0.04), STEEL, sin(a) * 1.1, 3.2, cos(a) * 1.1);
    stay.rotation.set(-cos(a) * 0.37, 0, sin(a) * 0.37);
    mk(g, box(0.08, 0.08, 1.4), STEEL, 0.7 * sin(a), 8, 0.7 * cos(a)).rotation.y = a;
    const cup = mk(g, sph(0.37, 0, 2 * PI, 0, PI / 2), YEL, 1.4 * sin(a), 8, 1.4 * cos(a));
    cup.rotation.set(0, a, PI / 2, 'YXZ');
  }
  // The hut, with snow on its roof.
  mk(g, box(2.7, 1.55, 2), WHITE, 0, 1.44, 1.2);
  mk(g, box(2.8, 0.26, 2.1), RUST, 0, 0.8, 1.2);
  cut(
    g,
    BLUE,
    [
      [0.0, 2.2],
      [0.1, 2.42],
      [2.3, 2.42],
      [2.42, 2.2],
    ],
    3,
    0,
    0.04,
  );
  cut(
    g,
    0xdaf4ff,
    [
      [0.12, 2.42],
      [0.3, 2.62],
      [2.0, 2.6],
      [2.3, 2.42],
    ],
    2.8,
    0,
    0.06,
  );
  mk(g, box(1.2, 0.7, 0.1), DARK, 0, 1.52, 2.2);
  mk(g, box(1.1, 0.6, 0.12), GLASS, 0, 1.52, 2.21);
  pair(s => {
    mk(g, box(0.36, 0.08, 0.05), 0xffffff, s * 0.28, 1.62, 2.28, WARM);
    mk(g, cyl(0.03, 0.03, 1.1, 5), STEEL, s * 1.1, 3.1, 0.6);
  });
  kit(g, 'dish', -0.8, 2.6, 1.3, 1.6, 0.4);
  kit(g, 'beacon', 0, 8.2, 0, 0.6);
  return batchModel(g);
}

export function supplyDrop() {
  const g = new T.Group();
  const capsule = new T.Group();
  capsule.rotation.z = -0.9;
  capsule.position.y = 1.1;
  g.add(capsule);
  mk(capsule, cyl(1.55, 1.65, 4), WHITE);
  mk(capsule, cyl(0.7, 1.55, 1.1), RUST, 0, 2.5);
  mk(capsule, cyl(0.3, 0.7, 0.4), DARK, 0, 3.2);
  for (const y of [-1.8, -0.6, 1.8]) mk(capsule, cyl(1.7, 1.72, 0.22), y > 1 ? RUST : DARK, 0, y);
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4;
    mk(capsule, box(0.14, 3.8, 0.12), STEEL, sin(a) * 1.62, 0, cos(a) * 1.62).rotation.y = a;
  }
  // The hatch blew open on landing.
  mk(capsule, box(1.7, 1.94, 0.2), STEEL, 0, 0.5, 1.5);
  mk(capsule, box(1.4, 1.64, 0.24), DARK, 0, 0.5, 1.53);
  mk(capsule, box(1.1, 0.07, 0.26), 0xffffff, 0, 1.2, 1.54, AMBER);
  const door = mk(capsule, box(1.4, 1.6, 0.12), WHITE, 1.35, 0.5, 2.05);
  door.rotation.y = -1.1;
  mk(capsule, cyl(0.9, 1.3, 0.5), DARK, 0, -2.2);
  // Its parachute, its cargo and its torn-off stages, scattered where they rolled.
  for (let i = 0; i < 5; i++) {
    const a = 2.2 + i * 0.3;
    const cloth = mk(g, new T.IcosahedronGeometry(1, 0), i % 2 ? RUST : WHITE, sin(a) * 4, 0.1, cos(a) * 4.1);
    cloth.scale.set(0.9, 0.16 + (i % 3) * 0.07, 0.75);
    cloth.rotation.y = i;
  }
  for (const [part, x, y, z, scale, turn, tilt] of [
    ['boxLarge', -3, 0, 3.1, 1.35, 0.4, 0.08],
    ['boxLarge', 0.4, 0, 3.6, 1.35, -0.5, -0.1],
    ['boxSmall', -2.8, 0.7, 3, 1.1, 1, 0],
    ['boxLong', 2.6, 0, 3.3, 1.3, 0.9, 0.14],
    ['barrels', 3.7, 0, 1.4, 2.2, 0.8, 0],
    ['barrel', 2.1, 0.12, 2.3, 2.4, 0, 1.5],
    ['rocketFins', -3.6, -0.35, -1.4, 1.7, 0.6, 0.5],
    ['rocketFuel', 3.2, -0.3, -2.4, 1.9, 0.3, 0.9],
    ['cone', -1.2, 0, 4.4, 1.8, 0, 0],
  ])
    kit(g, part, x, y, z, scale, turn).rotation.z = tilt;
  return batchModel(g);
}

// The colony's pressure domes are hexagons, like the survey regions they stand on.
export function ruin(trim, control) {
  const g = new T.Group();
  const turn = PI / 6;
  const six = (top, bottom, h, color, y) => (mk(g, cyl(top, bottom, h, 6), color, 0, y).rotation.y = turn);
  const high = control ? 3.3 : 2.5;
  six(4.05, 4.25, 0.5, DECK, -0.1);
  six(3.86, 3.95, high, WHITE, high / 2 + 0.1);
  six(4.02, 4.06, 0.34, trim, 0.4);
  six(3.96, 3.98, 0.3, trim, high + 0.12);
  // The roof steps in twice and ends in a skylight.
  six(2.9, 3.9, 0.9, WHITE, high + 0.7);
  six(1.8, 2.9, 0.55, STEEL, high + 1.4);
  six(1.5, 1.7, 0.2, trim, high + 1.72);
  six(1.36, 1.36, 0.08, GLASS, high + 1.84);
  for (let k = 0; k < 6; k++) {
    const side = new T.Group();
    side.rotation.y = (k * PI) / 3;
    g.add(side);
    mk(side, box(0.36, high + 0.3, 0.36), STEEL, 2.0, high / 2 + 0.1, 3.44).rotation.y = turn;
    mk(side, box(0.5, 0.4, 0.5), DECK, 2.0, 0.2, 3.44).rotation.y = turn;
    mk(side, box(0.2, 0.16, 1.5), WHITE, 1.72, high + 0.72, 2.98).rotation.set(0.72, turn, 0, 'YXZ');
    if (!k) continue;
    pair(s => {
      mk(side, box(1.36, 0.86, 0.2), STEEL, s * 0.88, high - 0.8, 3.36);
      mk(side, box(1.14, 0.62, 0.24), GLASS, s * 0.88, high - 0.8, 3.37);
      mk(side, box(0.05, 0.64, 0.27), STEEL, s * 0.88, high - 0.8, 3.37);
    });
    if (k % 2) {
      mk(side, box(0.9, 0.5, 0.3), DECK, 0, 0.92, 3.4);
      for (let i = 0; i < 3; i++) mk(side, box(0.76, 0.06, 0.05), DARK, 0, 0.8 + i * 0.12, 3.57);
    }
  }
  // An airlock on the front.
  mk(g, box(2.3, 2.1, 1.0), WHITE, 0, 1.05, 3.72);
  cut(
    g,
    trim,
    [
      [3.2, 2.08],
      [3.3, 2.3],
      [4.2, 2.3],
      [4.34, 2.08],
    ],
    2.5,
    0,
    0.04,
  );
  mk(g, box(1.7, 1.86, 0.16), DARK, 0, 0.98, 4.2);
  pair(s => {
    mk(g, box(0.74, 1.72, 0.14), STEEL, s * 0.39, 0.96, 4.26);
    mk(g, box(0.4, 0.34, 0.16), GLASS, s * 0.39, 1.4, 4.27);
    mk(
      g,
      box(0.16, 0.05, 0.05),
      0xffffff,
      s * 1.02,
      1.9,
      4.24,
      control ? WARM : { emissive: 0x3a2a20, emissiveIntensity: 1 },
    );
  });
  const top = high + 1.8;
  if (control) {
    kit(g, 'dishLarge', 0.7, top, -0.3, 2.4, 0.7);
    kit(g, 'wireless', -0.8, top, 0.5, 1.9, 0.4);
  } else {
    mk(g, cyl(0.42, 0.52, 0.4, 7), STEEL, 0.5, top + 0.1, 0.4);
    mk(g, cyl(0.52, 0.52, 0.08, 7), DARK, 0.5, top + 0.34, 0.4);
  }
  return batchModel(g);
}
