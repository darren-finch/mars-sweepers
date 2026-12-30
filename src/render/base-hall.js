// The control room of a restored base, its pods and the recorders left outside. Built
// in the base's own axes: +Z is out of the door. See data/colonies.js.
import * as T from 'three';
import { BASE, BASE_STATIONS } from '../data/colonies.js';
import { sign } from './base-camp.js';
import { colonist } from './colonists.js';
import { hasKit, kit } from './kit.js';
import { M_ } from './renderer.js';
import { BLUE, DARK, GLOW, RUST, STEEL, WHITE, YEL, batchModel, box, cyl, mk, sph, tor } from './models.js';

const { PI, cos, sin, tan } = Math;
const PANELS = 12;
const TRIM = [RUST, RUST, YEL, BLUE];
const WORDS = [
  '',
  'Survey and stores. Please knock.',
  'Weather and power. Mind the cables.',
  'Colonists sleeping. Please whisper.',
];
// Where the sleepers stand, in twelfths of a turn from the door.
const BEDS = [1.25, 2, 4.1, 4.9, 7.1, 7.9, 10, 10.75];

const glass = (color, opacity) =>
  new T.MeshStandardMaterial({ color, transparent: true, opacity, roughness: 0.05, depthWrite: false });

function walls(g, trim, windows) {
  const { hall, height } = BASE;
  const width = 2 * hall * tan(PI / PANELS) + 0.1;
  const pane = glass(0x9fd4ff, 0.22);
  pane.side = T.DoubleSide;
  for (let k = 0; k < PANELS; k++) {
    const a = (2 * PI * k) / PANELS;
    const p = new T.Group();
    p.position.set(sin(a) * hall, 0, cos(a) * hall);
    p.rotation.y = a;
    g.add(p);
    mk(p, box(width, 0.3, 0.62), trim, 0, height + 0.05);
    mk(p, box(0.3, height, 0.52), STEEL, width / 2, height / 2, -0.05).rotation.y = PI / PANELS;
    if (!k) {
      mk(p, box(width, height - 2.5, 0.42), WHITE, 0, (height + 2.5) / 2);
      mk(p, box(2.5, 0.1, 0.5), WHITE, 0, 2.46, 0, GLOW);
      continue;
    }
    mk(p, box(width, 0.34, 0.5), trim, 0, 0.17);
    if (windows.includes(k)) {
      mk(p, box(width, 1.1, 0.4), WHITE, 0, 0.6);
      mk(p, box(width, height - 2.5, 0.4), WHITE, 0, (height + 2.5) / 2);
      for (const x of [-1, 1]) mk(p, box(0.42, 1.5, 0.42), WHITE, x * (width / 2 - 0.2), 1.8);
      mk(p, box(width - 0.7, 1.45, 0.05), pane, 0, 1.8).castShadow = false;
    } else {
      mk(p, box(width, height, 0.4), WHITE, 0, height / 2);
      mk(p, box(1.5, 0.09, 0.06), WHITE, 0, 2.7, -0.22, GLOW);
      mk(p, box(1.2, 0.62, 0.12), STEEL, 0, 0.92, 0.22);
    }
  }
}

function roof(g, trim) {
  const { hall, height } = BASE;
  const r = hall + 0.25;
  const shell = M_(WHITE, { roughness: 0.6, side: T.DoubleSide });
  const dome = mk(g, sph(r, 0, 2 * PI, 0.4, 1.171), shell, 0, height + 0.15);
  dome.scale.y = 2.4 / r;
  const eye = glass(0x9fd4ff, 0.24);
  eye.side = T.DoubleSide;
  const skylight = mk(g, sph(r, 0, 2 * PI, 0, 0.4), eye, 0, height + 0.15);
  skylight.scale.y = dome.scale.y;
  skylight.castShadow = false;
  mk(g, tor(r * sin(0.4), 0.11), trim, 0, height + 0.15 + 2.4 * cos(0.4)).rotation.x = PI / 2;
  mk(g, tor(3.4, 0.06), WHITE, 0, height + 1.72, 0, GLOW).rotation.x = PI / 2;
  kit(g, 'dishLarge', 2.5, height + 2.16, -2, 1.5, 0.8);
  kit(g, 'wireless', -2.5, height + 2.16, -2, 1.3, -0.4);
}

function floor(g, trim) {
  const { hall } = BASE;
  mk(g, cyl(hall + 0.3, hall + 0.45, 0.16, 48), 0x565b6b, 0, -0.03).castShadow = false;
  const ring = mk(g, tor(2.15, 0.045), WHITE, 0, 0.06, 0, GLOW);
  ring.rotation.x = PI / 2;
  ring.castShadow = false;
  mk(g, box(2.7, 0.05, 3.2), 0x565b6b, 0, 0.02, hall + 1.5).castShadow = false;
  for (const x of [-1.3, 1.3]) {
    mk(g, box(0.09, 0.05, 3.1), trim, x, 0.05, hall + 1.5);
    mk(g, box(0.2, 0.7, 0.2), DARK, x, 0.35, hall + 3);
    mk(g, box(0.24, 0.12, 0.24), WHITE, x, 0.74, hall + 3, GLOW);
  }
}

function shopCounter(p) {
  mk(p, box(1.9, 0.95, 0.6), RUST, 0, 0.48, 0.2);
  mk(p, box(2, 0.08, 0.74), WHITE, 0, 0.98, 0.2);
  const till = mk(p, box(0.55, 0.38, 0.05), 0x18303f, -0.5, 1.28, 0.15, {
    emissive: 0x7cc8ff,
    emissiveIntensity: 0.55,
  });
  till.rotation.x = -0.2;
  for (const y of [1.15, 1.75]) mk(p, box(1.9, 0.06, 0.4), STEEL, 0, y, -0.5);
  ['boxSmall', 'barrel', 'boxSmall', 'boxWide'].forEach((part, k) =>
    kit(p, part, -0.68 + k * 0.46, k % 2 ? 1.19 : 1.79, -0.5, part === 'barrel' ? 1.3 : 0.52, k * 0.4),
  );
  kit(p, 'boxSmall', 0.6, 1.02, 0.2, 0.5, 0.3);
  sign(p, 1.6, 0.4, 'Shop', '', 0, 2.45, -0.5);
}

function labBench(p) {
  mk(p, box(1.9, 0.95, 0.7), WHITE, 0, 0.48, 0);
  mk(p, box(2, 0.09, 0.8), BLUE, 0, 0.98, 0);
  const screen = mk(p, box(1, 0.62, 0.06), 0x18303f, 0.35, 1.45, -0.1, {
    emissive: 0x7cc8ff,
    emissiveIntensity: 0.6,
  });
  screen.rotation.x = -0.14;
  mk(p, cyl(0.24, 0.24, 0.8, 18), glass(0x9fd4ff, 0.34), -0.58, 1.44, 0).castShadow = false;
  for (const y of [1.05, 1.86]) mk(p, cyl(0.28, 0.28, 0.1, 18), STEEL, -0.58, y);
  mk(p, new T.IcosahedronGeometry(0.13, 0), BLUE, -0.58, 1.44, 0, GLOW);
  kit(p, 'stool', 0.2, 0, 0.75, 2.5);
  sign(p, 1.9, 0.4, 'Research lab', '', 0, 2.45, -0.35);
}

// A pod with its nose in the tunnel mouth. The open side faces +Z.
export function podModel(g) {
  mk(g, cyl(1.12, 1.2, 0.14, 32), 0x565b6b, 0, 0.05);
  const ring = mk(g, tor(1.02, 0.1), STEEL, 0, 1.15, -0.62);
  ring.scale.y = 1.12;
  const lit = mk(g, tor(0.9, 0.04), WHITE, 0, 1.15, -0.54, GLOW);
  lit.scale.y = 1.12;
  mk(g, cyl(0.93, 0.93, 0.08, 32), DARK, 0, 1.15, -0.72).rotation.x = PI / 2;
  if (hasKit()) kit(g, 'pod', 0, 0.16, 0.05, [2.3, 2.35, 1.5]);
  else mk(g, box(1.1, 1.8, 1.4), BLUE, 0, 1.06, 0.05);
  for (const x of [-1, 1]) {
    mk(g, box(0.14, 0.9, 0.14), DARK, x * 1.02, 0.5, 0.72);
    mk(g, box(0.18, 0.09, 0.18), WHITE, x * 1.02, 0.99, 0.72, GLOW);
  }
}

function sleeper(n) {
  const g = new T.Group();
  mk(g, cyl(0.6, 0.65, 0.2, 24), DARK, 0, 0.1);
  mk(g, cyl(0.59, 0.59, 0.18, 24), WHITE, 0, 2.18);
  mk(g, tor(0.57, 0.035), BLUE, 0, 0.23, 0, GLOW).rotation.x = PI / 2;
  mk(g, tor(0.57, 0.035), BLUE, 0, 2.07, 0, GLOW).rotation.x = PI / 2;
  mk(g, box(0.62, 1.86, 0.12), STEEL, 0, 1.14, -0.46);
  mk(g, box(0.12, 1.7, 0.05), WHITE, -0.24, 1.14, -0.39, GLOW);
  const body = colonist(n);
  body.position.set(0, 0.2, 0);
  if (body.joints) {
    body.joints.head.rotation.x = -0.28;
    for (const [arm, s] of [
      ['armLeft', 1],
      ['armRight', -1],
    ])
      body.joints[arm].rotation.set(0.35, 0, -0.12 * s);
  }
  g.add(body);
  return g;
}

export function cryoPods(g) {
  const frost = glass(0xbfe6ff, 0.4);
  BEDS.forEach((at, n) => {
    const a = (at * PI) / 6;
    const p = sleeper(n);
    p.position.set(sin(a) * 4.62, 0.05, cos(a) * 4.62);
    p.rotation.y = a + PI;
    g.add(p);
    mk(p, cyl(0.56, 0.56, 1.84, 24), frost, 0, 1.15).castShadow = false;
  });
}

export function baseHall(site) {
  const g = new T.Group();
  const trim = TRIM[site];
  const vault = site === 3;
  floor(g, trim);
  walls(g, trim, vault ? [] : [1, 2, 5, 7, 10, 11]);
  roof(g, trim);
  sign(
    g,
    3.6,
    0.78,
    ['', 'Westgate', 'Eastreach', 'The Vault'][site],
    WORDS[site],
    0,
    BASE.height + 0.62,
    BASE.hall + 0.35,
  );
  for (const { id, x, z } of BASE_STATIONS) {
    const p = new T.Group();
    p.position.set(x, 0.06, z);
    // Each one faces the middle of the room.
    p.rotation.y = Math.atan2(-x, -z);
    g.add(p);
    if (id === 'shop') shopCounter(p);
    if (id === 'lab') labBench(p);
    if (id === 'transit') {
      podModel(p);
      sign(p, 1.7, 0.4, 'Transit', '', 0, 2.72, -0.3);
    }
  }
  if (vault) cryoPods(g);
  else {
    kit(g, 'boxLarge', -3.4, 0.06, 2.6, 0.75, 0.4);
    kit(g, 'boxSmall', -3.3, 0.48, 2.6, 0.7, 0.1);
    kit(g, 'barrels', 3.5, 0.06, 2.5, 1.3, 0.8);
    kit(g, 'chair', 2.5, 0.06, -3.3, 2.4, 2.4);
  }
  return batchModel(g);
}

// Landfall's own pod, under a small canopy outside the hall.
export function outdoorPod() {
  const g = new T.Group();
  podModel(g);
  for (const x of [-1.3, 1.3]) mk(g, box(0.16, 2.9, 0.16), STEEL, x, 1.45, -0.75);
  mk(g, box(3, 0.14, 2.3), WHITE, 0, 2.95, -0.1);
  mk(g, box(3.1, 0.1, 2.4), BLUE, 0, 3.05, -0.1);
  sign(g, 1.9, 0.42, 'Transit', '', 0, 2.6, 1.02);
  return batchModel(g);
}

// A colonist's voice recorder on a tripod, with a lamp that can be seen from the road.
export function recorder() {
  const g = new T.Group();
  for (let i = 0; i < 3; i++) {
    const a = (i * 2 * PI) / 3;
    const leg = mk(g, cyl(0.025, 0.03, 0.98, 6), STEEL, 0.17 * sin(a), 0.44, 0.17 * cos(a));
    leg.rotation.set(-0.36 * cos(a), 0, 0.36 * sin(a));
  }
  mk(g, box(0.46, 0.3, 0.17), YEL, 0, 1.02);
  mk(g, box(0.4, 0.16, 0.03), DARK, 0, 1.05, 0.09);
  for (const x of [-0.1, 0.1]) mk(g, cyl(0.055, 0.055, 0.03, 12), WHITE, x, 1.05, 0.11).rotation.x = PI / 2;
  mk(g, cyl(0.01, 0.01, 0.6, 5), STEEL, 0.17, 1.46);
  mk(g, sph(0.06), WHITE, 0.17, 1.78, 0, GLOW);
  return batchModel(g);
}
