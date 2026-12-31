// The control room of a restored base, its pods and the recorders left outside. Built
// in the base's own axes: +Z is out of the door. See data/colonies.js.
import * as T from 'three';
import { BASE, BASE_STATIONS } from '../data/colonies.js';
import { DOMES } from '../data/domes.js';
import { clear, sign } from './base-camp.js';
import { kit } from './kit.js';
import { BLUE, DARK, GLOW, RUST, STEEL, WHITE, YEL, batchModel, box, cyl, mk, sph, tor } from './models.js';
import { M_ } from './renderer.js';
import { cut } from './vehicles.js';

const { PI, cos, sin, tan } = Math;
const PANELS = 12;
const TRIM = [RUST, RUST, YEL, BLUE];
const DECK = 0x565b6b;
const WARM = { emissive: 0xffd9a0, emissiveIntensity: 1.7 };
const PANEL = { emissive: 0xfff0d8, emissiveIntensity: 1.3 };
const AMBER = { emissive: 0xffa02e, emissiveIntensity: 1.6 };
const GREEN = { emissive: 0x5effac, emissiveIntensity: 1.1 };
const WORDS = [
  '',
  'Survey and stores. Please knock.',
  'Weather and power. Mind the cables.',
  'Survey archive. Please file quietly.',
];
// Where the archive racks stand, in twelfths of a turn from the door.
const RACKS = [1.25, 2, 4.1, 4.9, 7.1, 7.9, 10, 10.75];
const pair = make => [-1, 1].forEach(make);
const still = mesh => ((mesh.castShadow = false), mesh);

function walls(g, trim, windows) {
  const { hall, height } = BASE;
  const width = 2 * hall * tan(PI / PANELS) + 0.1;
  const pane = clear(0x9fd4ff, 0.18);
  for (let k = 0; k < PANELS; k++) {
    const a = (2 * PI * k) / PANELS;
    const p = new T.Group();
    p.position.set(sin(a) * hall, 0, cos(a) * hall);
    p.rotation.y = a;
    g.add(p);
    mk(p, box(width, 0.32, 0.64), trim, 0, height + 0.05);
    const post = mk(p, box(0.32, height, 0.54), STEEL, width / 2, height / 2, -0.05);
    post.rotation.y = PI / PANELS;
    mk(p, box(0.4, 0.24, 0.64), DECK, width / 2, 0.12, -0.05).rotation.y = PI / PANELS;
    if (!k) {
      mk(p, box(width, height - 2.5, 0.42), WHITE, 0, (height + 2.5) / 2);
      still(mk(p, box(2.5, 0.09, 0.5), 0xffffff, 0, 2.46, 0, WARM));
      continue;
    }
    mk(p, box(width, 0.36, 0.52), trim, 0, 0.18);
    if (windows.includes(k)) {
      mk(p, box(width, 0.8, 0.38), WHITE, 0, 0.72);
      mk(p, box(width, height - 2.5, 0.38), WHITE, 0, (height + 2.5) / 2);
      pair(s => mk(p, box(0.42, 1.5, 0.38), WHITE, s * (width / 2 - 0.2), 1.8));
      for (const y of [1.12, 2.5]) mk(p, box(width - 0.62, 0.09, 0.46), STEEL, 0, y);
      still(mk(p, box(width - 0.7, 1.4, 0.05), pane, 0, 1.8));
    } else {
      mk(p, box(width, height - 0.3, 0.38), WHITE, 0, height / 2 + 0.1);
      still(mk(p, box(1.5, 0.08, 0.06), 0xffffff, 0, 2.7, -0.21, PANEL));
      mk(p, box(1.3, 0.7, 0.12), DECK, 0, 0.98, 0.22);
      for (let i = 0; i < 3; i++) mk(p, box(1.1, 0.06, 0.05), DARK, 0, 0.8 + i * 0.17, 0.3);
    }
  }
}

function roof(g, trim) {
  const { height } = BASE;
  const { rings, glass, turn } = DOMES.base;
  const position = [];
  const at = ([r, y], i) => [sin((i * PI) / 6 + turn) * r, y, cos((i * PI) / 6 + turn) * r];
  for (let k = 0; k + 1 < rings.length; k++)
    for (let i = 0; i < 12; i++) {
      const [a, b, c, d] = [
        at(rings[k], i),
        at(rings[k], i + 1),
        at(rings[k + 1], i + 1),
        at(rings[k + 1], i),
      ];
      position.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  const shell = new T.BufferGeometry();
  shell.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  shell.computeVertexNormals();
  mk(g, shell, M_(WHITE, { roughness: 0.7, side: T.DoubleSide }));
  const pane = new T.CylinderGeometry(glass[1][0], glass[0][0], glass[1][1] - glass[0][1], 12);
  still(mk(g, pane, clear(0x9fd4ff, 0.24), 0, (glass[0][1] + glass[1][1]) / 2)).rotation.y = turn;
  mk(g, tor(2.1, 0.13), trim, 0, height + 2.17).rotation.x = PI / 2;
  mk(g, tor(3.2, 0.05), 0xffffff, 0, height + 1.5, 0, PANEL).rotation.x = PI / 2;
  kit(g, 'dishLarge', 2.6, height + 1.85, -2, 1.7, 0.8);
  kit(g, 'wireless', -2.6, height + 1.85, -2, 1.7, -0.4);
  kit(g, 'beacon', 0, height + 2.0, -3.1, 0.6);
}

function floor(g, trim) {
  const { hall } = BASE;
  still(mk(g, cyl(hall + 0.3, hall + 0.5, 0.2, 24), DECK, 0, -0.05));
  still(mk(g, cyl(hall - 0.3, hall - 0.3, 0.03, 24), DARK, 0, 0.045));
  const ring = still(mk(g, tor(2.15, 0.04), 0xffffff, 0, 0.065, 0, GLOW));
  ring.rotation.x = PI / 2;
  still(mk(g, box(2.7, 0.06, 3.2), DECK, 0, 0.02, hall + 1.5));
  for (let i = 0; i < 6; i++) still(mk(g, box(2.3, 0.02, 0.34), STEEL, 0, 0.055, hall + 0.3 + i * 0.5));
  pair(s => {
    mk(g, box(0.1, 0.07, 3.1), trim, s * 1.3, 0.05, hall + 1.5);
    mk(g, box(0.2, 0.7, 0.2), DARK, s * 1.3, 0.35, hall + 3);
    mk(g, box(0.22, 0.13, 0.22), 0xffffff, s * 1.3, 0.76, hall + 3, WARM);
  });
}

function shopCounter(p) {
  cut(
    p,
    RUST,
    [
      [0.5, 0],
      [0.55, 0.92],
      [-0.1, 0.92],
      [-0.1, 0],
    ],
    1.9,
    0,
    0.03,
  );
  mk(p, box(2.04, 0.09, 0.8), WHITE, 0, 0.96, 0.21);
  mk(p, box(0.5, 0.36, 0.05), WHITE, -0.5, 1.27, 0.14).rotation.x = -0.2;
  mk(p, box(0.43, 0.29, 0.06), 0xffffff, -0.5, 1.27, 0.145, {
    emissive: 0x7cc8ff,
    emissiveIntensity: 0.7,
  }).rotation.x = -0.2;
  mk(p, box(1.9, 1.5, 0.05), 0x4a4448, 0, 1.3, -0.72);
  for (const y of [1.15, 1.75]) {
    mk(p, box(1.9, 0.06, 0.42), STEEL, 0, y, -0.5);
    mk(p, box(1.86, 0.04, 0.03), 0xffffff, 0, y - 0.045, -0.3, WARM);
  }
  ['boxSmall', 'barrel', 'boxSmall', 'boxWide'].forEach((part, k) =>
    kit(p, part, -0.68 + k * 0.46, k % 2 ? 1.19 : 1.79, -0.5, part === 'barrel' ? 1.3 : 0.52, k * 0.4),
  );
  kit(p, 'boxSmall', 0.6, 1.01, 0.2, 0.5, 0.3);
  sign(p, 1.6, 0.4, 'Shop', '', 0, 2.55, -0.5);
}

function labBench(p) {
  mk(p, box(1.9, 0.9, 0.7), WHITE, 0, 0.48, 0);
  mk(p, box(1.94, 0.12, 0.74), DARK, 0, 0.08, 0);
  mk(p, box(2.04, 0.1, 0.82), BLUE, 0, 0.97, 0);
  mk(p, box(1.1, 0.7, 0.07), WHITE, 0.35, 1.45, -0.12).rotation.x = -0.14;
  mk(p, box(1, 0.6, 0.08), 0xffffff, 0.35, 1.45, -0.115, {
    emissive: 0x5fb0e8,
    emissiveIntensity: 0.7,
  }).rotation.x = -0.14;
  still(mk(p, cyl(0.24, 0.24, 0.8), clear(0x9fd4ff, 0.28), -0.58, 1.44, 0));
  for (const y of [1.05, 1.86]) mk(p, cyl(0.29, 0.29, 0.1), STEEL, -0.58, y);
  mk(p, new T.IcosahedronGeometry(0.13, 0), 0xffffff, -0.58, 1.44, 0, {
    emissive: 0x3fa4ff,
    emissiveIntensity: 1.9,
  });
  for (let i = 0; i < 3; i++)
    mk(p, box(0.06, 0.04, 0.04), 0xffffff, 0.6 + i * 0.1, 0.7, 0.36, [GREEN, AMBER, GLOW][i]);
  kit(p, 'stool', 0.2, 0, 0.75, 3.4);
  sign(p, 1.9, 0.4, 'Research lab', '', 0, 2.55, -0.35);
}

// A pod with its nose in the tunnel mouth. The open side faces +Z.
export function podModel(g) {
  mk(g, cyl(1.12, 1.22, 0.16, 12), DECK, 0, 0.06);
  const ring = mk(g, new T.TorusGeometry(1.02, 0.13, 5, 14), STEEL, 0, 1.15, -0.62);
  ring.scale.y = 1.12;
  const lit = mk(g, new T.TorusGeometry(0.88, 0.035, 5, 14), 0xffffff, 0, 1.15, -0.5, GLOW);
  lit.scale.y = 1.12;
  mk(g, cyl(0.95, 0.95, 0.08), DARK, 0, 1.15, -0.72).rotation.x = PI / 2;
  kit(g, 'pod', 0, 0.18, 0.05, [2.3, 2.3, 1.5]);
  pair(s => {
    mk(g, box(0.15, 0.9, 0.15), DARK, s * 1.02, 0.5, 0.72);
    mk(g, box(0.17, 0.1, 0.17), 0xffffff, s * 1.02, 1.0, 0.72, WARM);
    mk(g, box(0.05, 0.04, 1.2), YEL, s * 0.62, 0.16, 0.2);
  });
}

// The Vault keeps everything BCI has ever surveyed: lit racks of core samples behind glass.
function archive(g) {
  RACKS.forEach((at, n) => {
    const a = (at * PI) / 6;
    const p = new T.Group();
    p.position.set(sin(a) * 4.62, 0.05, cos(a) * 4.62);
    p.rotation.y = a + PI;
    g.add(p);
    mk(p, box(1.16, 0.2, 0.8), DARK, 0, 0.1);
    mk(p, box(1.16, 0.18, 0.8), WHITE, 0, 2.24);
    mk(p, box(1.0, 1.96, 0.08), DECK, 0, 1.16, -0.34);
    pair(s => mk(p, box(0.09, 1.96, 0.74), BLUE, s * 0.54, 1.16));
    for (let row = 0; row < 4; row++) {
      const y = 0.32 + row * 0.47;
      mk(p, box(1.0, 0.05, 0.6), STEEL, 0, y, -0.02);
      mk(p, box(0.96, 0.025, 0.03), 0xffffff, 0, y + 0.4, 0.27, GLOW);
      for (let i = 0; i < 5; i++) {
        const c = [0xc4785a, 0x94503f, 0x6a6063, 0xb9bfae, 0xcfdbe6][(i + row + n) % 5];
        mk(p, cyl(0.065, 0.065, 0.3, 6), c, -0.38 + i * 0.19, y + 0.18, 0);
        mk(p, cyl(0.072, 0.072, 0.03, 6), STEEL, -0.38 + i * 0.19, y + 0.34, 0);
      }
    }
    still(mk(p, box(0.98, 1.9, 0.03), clear(0xbfe6ff, 0.2), 0, 1.16, 0.36));
    mk(p, box(0.34, 0.12, 0.03), WHITE, 0, 2.24, 0.41);
  });
}

export function baseHall(site) {
  const g = new T.Group();
  const trim = TRIM[site];
  const vault = site === 3;
  floor(g, trim);
  walls(g, trim, vault ? [] : [1, 2, 5, 7, 10, 11]);
  roof(g, trim);
  const name = ['', 'Westgate', 'Eastreach', 'The Vault'][site];
  sign(g, 3.6, 0.78, name, WORDS[site], 0, BASE.height + 0.62, BASE.hall + 0.35);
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
  if (vault) archive(g);
  else {
    kit(g, 'boxLarge', -3.4, 0.06, 2.6, 0.75, 0.4);
    kit(g, 'boxSmall', -3.3, 0.48, 2.6, 0.7, 0.1);
    kit(g, 'barrels', 3.5, 0.06, 2.5, 1.3, 0.8);
    kit(g, 'chair', 2.5, 0.06, -3.3, 2.8, 2.4);
  }
  return batchModel(g);
}

// Landfall's own pod, under a small canopy outside the hall.
export function outdoorPod() {
  const g = new T.Group();
  podModel(g);
  pair(s => {
    mk(g, box(0.18, 2.9, 0.18), STEEL, s * 1.3, 1.45, -0.75);
    mk(g, box(0.1, 1.0, 0.1), STEEL, s * 1.3, 2.62, -0.35).rotation.x = -0.8;
  });
  cut(
    g,
    WHITE,
    [
      [-1.2, 2.88],
      [-1.2, 3.02],
      [1.0, 3.16],
      [1.06, 3.02],
    ],
    3,
    0,
    0.03,
  );
  cut(
    g,
    BLUE,
    [
      [-1.25, 3.02],
      [-1.25, 3.12],
      [1.04, 3.26],
      [1.08, 3.16],
    ],
    3.1,
    0,
    0.02,
  );
  still(mk(g, box(2, 0.05, 0.2), 0xffffff, 0, 2.86, -0.1, WARM));
  sign(g, 1.9, 0.42, 'Transit', '', 0, 2.62, 1.02);
  return batchModel(g);
}

// A survey recorder on a tripod, with a lamp that can be seen from the road.
export function recorder() {
  const g = new T.Group();
  for (let i = 0; i < 3; i++) {
    const a = (i * 2 * PI) / 3;
    const leg = mk(g, cyl(0.025, 0.035, 0.98, 6), STEEL, 0.17 * sin(a), 0.44, 0.17 * cos(a));
    leg.rotation.set(-0.36 * cos(a), 0, 0.36 * sin(a));
    mk(g, box(0.1, 0.04, 0.1), DARK, 0.34 * sin(a), 0.02, 0.34 * cos(a));
  }
  mk(g, box(0.5, 0.34, 0.2), YEL, 0, 1.03);
  mk(g, box(0.54, 0.06, 0.24), DARK, 0, 0.86);
  mk(g, box(0.42, 0.18, 0.03), DARK, 0, 1.07, 0.105);
  pair(s => {
    mk(g, cyl(0.062, 0.062, 0.04), WHITE, s * 0.1, 1.07, 0.125).rotation.x = PI / 2;
    mk(g, cyl(0.02, 0.02, 0.05, 6), DARK, s * 0.1, 1.07, 0.13).rotation.x = PI / 2;
  });
  mk(g, box(0.05, 0.025, 0.02), 0xffffff, 0.17, 0.93, 0.11, AMBER);
  mk(g, cyl(0.012, 0.012, 0.6, 5), STEEL, 0.17, 1.48);
  mk(g, sph(0.06), 0xffffff, 0.17, 1.8, 0, GLOW);
  return batchModel(g);
}
