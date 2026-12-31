// Landfall: the hall, its stations, the lab, the parking pads and the yard.
// Metres in the depot's own axes: z is north, x is west, y is up.
import * as T from 'three';
import { BIOMES } from '../data/planet.js';
import { HALL, padAt, PADS, STATIONS, STN, WALL } from '../data/scenery.js';
import { regionAt } from '../world/grid.js';
import { toolModel } from './hand-tools.js';
import { kit } from './kit.js';
import { BLUE, box, cyl, DARK, GLOW, mk, RUST, sph, STEEL, tor, WHITE, YEL } from './models.js';
import { M_ } from './renderer.js';
import { DEPOT_PAINT } from './suits.js';
import { cut } from './vehicles.js';

const { PI, cos, round, sin } = Math;
const DECK = 0x565b6b;
const GLASS = 0x18303f;
const WARM = { emissive: 0xffd9a0, emissiveIntensity: 1.7 };
const PANEL = { emissive: 0xfff0d8, emissiveIntensity: 1.35 };
const AMBER = { emissive: 0xffa02e, emissiveIntensity: 1.6 };
const GREEN = { emissive: 0x5effac, emissiveIntensity: 1.1 };
const pair = make => [-1, 1].forEach(make);
const flat = mesh => ((mesh.rotation.x = PI / 2), mesh);
const still = mesh => ((mesh.castShadow = false), mesh);

export const clear = (color, opacity, side = T.DoubleSide) =>
  new T.MeshStandardMaterial({
    color,
    transparent: true,
    opacity,
    roughness: 0.05,
    metalness: 0.2,
    side,
    depthWrite: false,
    flatShading: true,
  });

/* ---------- Signs and screens ---------- */

const FACE = '"Barlow Condensed","Arial Narrow",sans-serif';
function canvasPlane(g, w, h, pixels, draw, { x = 0, y = 0, z = 0, lit = 0 } = {}) {
  const c = new OffscreenCanvas(pixels, round((pixels * h) / w));
  draw(c.getContext('2d'), c.width, c.height);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const material = new T.MeshStandardMaterial({ map, roughness: 0.7 });
  if (lit)
    Object.assign(material, { emissive: new T.Color(0xffffff), emissiveMap: map, emissiveIntensity: lit });
  return still(mk(g, new T.PlaneGeometry(w, h), material, x, y, z));
}

export function sign(g, w, h, title, line, x, y, z) {
  mk(g, box(w + 0.2, h + 0.2, 0.12), WHITE, x, y, z);
  mk(g, box(w + 0.06, h + 0.06, 0.15), RUST, x, y, z);
  pair(s => mk(g, box(0.05, 0.05, 0.05), STEEL, x + s * (w / 2 + 0.05), y, z + 0.07));
  canvasPlane(
    g,
    w,
    h,
    1024,
    (q, W, H) => {
      q.fillStyle = '#9c4530';
      q.fillRect(0, 0, W, H);
      q.fillStyle = '#f4efe9';
      q.textAlign = 'center';
      q.textBaseline = 'middle';
      q.font = `700 ${H * (line ? 0.52 : 0.68)}px ${FACE}`;
      q.fillText(title, W / 2, H * (line ? 0.37 : 0.54), W - 60);
      if (!line) return;
      q.font = `600 ${H * 0.22}px ${FACE}`;
      q.fillText(line, W / 2, H * 0.78, W - 60);
    },
    { x, y, z: z + 0.079, lit: 0.22 },
  );
}

// One backlit face for the three door lintels and the three sides of the intake.
function depositSigns() {
  const canvas = new OffscreenCanvas(1024, 208);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#275f90';
  ctx.fillRect(0, 0, 1024, 208);
  ctx.fillStyle = '#efe6da';
  ctx.fillRect(0, 0, 200, 208);
  ctx.strokeStyle = '#275f90';
  ctx.lineWidth = 18;
  ctx.beginPath();
  for (const [x, y, move] of [
    [100, 30, 1],
    [100, 121],
    [56, 77, 1],
    [100, 121],
    [144, 77],
    [34, 123, 1],
    [34, 163],
    [166, 163],
    [166, 123],
  ])
    move ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  ctx.stroke();
  ctx.font = `700 132px ${FACE}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#efe6da';
  ctx.fillText('Deposit station', 612, 109, 770);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return new T.InstancedMesh(new T.PlaneGeometry(3, 0.61), new T.MeshBasicMaterial({ map }), 6);
}

/* ---------- The hall ---------- */

const DOORS = [23, 0, 5, 6, 17, 18];
const SOLID = [11, 12];

function hall(g) {
  const pane = clear(0x9fd4ff, 0.16);
  const w = 2.42;
  const step = PI / 12;
  for (let k = 0; k < 24; k++) {
    const a = (k + 0.5) * step;
    const p = new T.Group();
    p.position.set(sin(a) * HALL, 0, cos(a) * HALL);
    p.rotation.y = a;
    g.add(p);
    // Eaves run all the way round: a rust band with the company's trim under it.
    mk(p, box(w + 0.06, 0.32, 0.62), DEPOT_PAINT.base, 0, WALL - 0.08, 0);
    mk(p, box(w, 0.1, 0.52), DEPOT_PAINT.trim, 0, WALL - 0.3, 0);
    if (DOORS.includes(k)) {
      mk(p, box(w, 0.72, 0.36), WHITE, 0, WALL - 0.6, 0);
      const side = [0, 6, 18].includes(k) ? 1 : -1;
      mk(p, box(0.42, WALL - 0.4, 0.62), WHITE, side * 1.02, (WALL - 0.4) / 2, 0);
      mk(p, box(0.46, 0.42, 0.68), DEPOT_PAINT.base, side * 1.02, 0.25, 0);
      mk(p, box(0.06, 1.9, 0.05), 0xffffff, side * 0.79, 1.75, 0.2, WARM);
      still(mk(p, box(1.2, 0.05, 0.12), 0xffffff, side * 0.2, WALL - 0.98, 0, WARM));
      continue;
    }
    mk(p, box(w, 0.42, 0.5), DEPOT_PAINT.base, 0, 0.27, 0);
    if (SOLID.includes(k)) {
      mk(p, box(w, WALL - 0.5, 0.34), WHITE, 0, (WALL + 0.2) / 2, 0);
      continue;
    }
    mk(p, box(w, 0.9, 0.36), WHITE, 0, 0.9, 0);
    mk(p, box(w, 0.7, 0.36), WHITE, 0, WALL - 0.64, 0);
    pair(s => mk(p, box(0.3, 1.7, 0.36), WHITE, s * 1.06, 2.2, 0));
    mk(p, box(1.86, 0.09, 0.46), STEEL, 0, 1.38, 0);
    mk(p, box(1.86, 0.09, 0.42), STEEL, 0, 3.02, 0);
    mk(p, box(0.05, 1.6, 0.08), STEEL, 0, 2.2, 0);
    still(mk(p, box(1.82, 1.6, 0.04), pane, 0, 2.2, 0));
  }
  // Steel posts where the panels meet, with a lamp on every other one.
  for (let k = 0; k < 24; k++) {
    if ([0, 6, 18].includes(k)) continue;
    const a = k * step;
    const p = new T.Group();
    p.position.set(sin(a) * (HALL + 0.08), 0, cos(a) * (HALL + 0.08));
    p.rotation.y = a;
    g.add(p);
    mk(p, box(0.26, WALL, 0.5), STEEL, 0, WALL / 2, 0);
    mk(p, box(0.34, 0.24, 0.6), DECK, 0, 0.12, 0);
    if (k % 2) continue;
    mk(p, box(0.16, 0.12, 0.16), DARK, 0, 3.1, 0.3);
    mk(p, box(0.12, 0.05, 0.12), 0xffffff, 0, 3.02, 0.32, WARM);
  }
  roof(g);
  // Lamp posts beside each door.
  for (const yaw of [0, PI / 2, -PI / 2]) {
    const d = new T.Group();
    d.rotation.y = yaw;
    g.add(d);
    pair(s => {
      mk(d, box(0.24, 0.12, 0.24), DECK, s * 2.35, 0.08, HALL + 1);
      mk(d, box(0.17, 0.82, 0.17), DARK, s * 2.35, 0.5, HALL + 1);
      mk(d, box(0.19, 0.14, 0.19), 0xffffff, s * 2.35, 0.98, HALL + 1, WARM);
      mk(d, box(0.21, 0.05, 0.21), DARK, s * 2.35, 1.07, HALL + 1);
    });
  }
}

// A shallow dome of flat plates over a ring of ribs, with a round skylight.
function roof(g) {
  const rings = [
    [HALL + 0.42, WALL + 0.02],
    [HALL * 0.95, WALL + 0.92],
    [HALL * 0.78, WALL + 1.9],
    [HALL * 0.56, WALL + 2.7],
    [3.3, WALL + 3.16],
  ];
  const n = 24;
  const position = [];
  const at = ([r, y], i) => [sin((i * PI) / 12) * r, y, cos((i * PI) / 12) * r];
  for (let k = 0; k + 1 < rings.length; k++)
    for (let i = 0; i < n; i++) {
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
  for (let i = 0; i < 12; i++)
    for (let k = 0; k + 1 < rings.length; k++) {
      const [a, b] = [new T.Vector3(...at(rings[k], i * 2)), new T.Vector3(...at(rings[k + 1], i * 2))];
      const rib = mk(g, box(0.16, 0.13, a.distanceTo(b) + 0.05), i % 3 ? WHITE : DEPOT_PAINT.base);
      rib.position.lerpVectors(a, b, 0.5);
      rib.lookAt(b);
    }
  mk(g, tor(3.3, 0.17), DEPOT_PAINT.base, 0, WALL + 3.2, 0).rotation.x = PI / 2;
  mk(g, tor(HALL * 0.78, 0.07), DEPOT_PAINT.trim, 0, WALL + 1.96, 0).rotation.x = PI / 2;
  const eye = still(mk(g, cyl(0.6, 3.2, 0.46, 24), clear(0x9fd4ff, 0.2), 0, WALL + 3.4, 0));
  eye.receiveShadow = false;
  // Roof kit: a dish, an air unit and a mast.
  kit(g, 'dishLarge', 4.4, WALL + 2.42, 3.0, 2.3, 0.5);
  kit(g, 'generatorLarge', -4.2, WALL + 2.55, 3.0, 1.5, -0.6);
  kit(g, 'wireless', -3.6, WALL + 2.62, -3.8, 3, 0.4);
  kit(g, 'beacon', 3.2, WALL + 2.85, -3.4, 1);
}

function lights(g) {
  for (let k = 0; k < 6; k++) {
    const a = (k * PI) / 3 + PI / 6;
    const p = new T.Group();
    p.position.set(sin(a) * 6.3, WALL + 1.7, cos(a) * 6.3);
    p.rotation.y = a;
    g.add(p);
    mk(p, box(1.9, 0.12, 0.42), STEEL, 0, 0.06, 0);
    still(mk(p, box(1.7, 0.05, 0.3), 0xffffff, 0, -0.02, 0, PANEL));
  }
  const bulb = new T.PointLight(0xffdcb4, 23, 17, 1.05);
  bulb.position.set(0, 4.6, 4.4);
  g.add(bulb);
}

/* ---------- The deposit station ---------- */

function depositStation(g) {
  // Keep the intake and its three feed ports inside the existing solid footprint.
  mk(g, cyl(1.32, 1.5, 1.06), WHITE, 0, 0.58);
  mk(g, cyl(1.52, 1.6, 0.18), DARK, 0, 0.13);
  mk(g, cyl(1.4, 1.42, 0.12), RUST, 0, 1.06);
  mk(g, new T.CylinderGeometry(1.75, 1.02, 0.9, 12, 1, true), BLUE, 0, 1.55);
  mk(g, new T.CylinderGeometry(1.73, 0.68, 0.76, 12, 1, true), M_(STEEL, { side: T.BackSide }), 0, 1.61);
  mk(g, cyl(0.7, 0.7, 0.12), DARK, 0, 1.17);
  mk(g, cyl(0.5, 0.5, 0.04), 0xffffff, 0, 1.22, 0, AMBER);
  mk(g, tor(1.76, 0.1), WHITE, 0, 2).rotation.x = PI / 2;
  mk(g, tor(1.64, 0.035), 0xffffff, 0, 1.95, 0, GLOW).rotation.x = PI / 2;
  for (let i = -3; i <= 3; i++) mk(g, box(0.05, 0.05, 1.38), STEEL, i * 0.17, 1.3);
  // The lift pipe runs up through the skylight, with collars and a sight glass.
  mk(g, cyl(0.35, 0.35, 9.4, 8), WHITE, 0, 4.8, -1.6);
  for (const y of [2.35, 3.25, 5.2, 9.4]) mk(g, cyl(0.44, 0.44, 0.22, 8), RUST, 0, y, -1.6);
  mk(g, box(0.2, 1.3, 0.1), GLASS, 0, 4.25, -1.24);
  mk(g, box(0.08, 1.1, 0.12), 0xffffff, 0, 4.25, -1.23, AMBER);
  mk(g, box(3.22, 0.26, 0.2), STEEL, 0, 2.8, -1.55);
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) * PI) / 6;
    mk(g, box(0.13, 1.14, 0.12), STEEL, 1.4 * sin(a), 1.55, 1.4 * cos(a)).rotation.set(0.69, a, 0, 'YXZ');
    mk(g, box(0.1, 0.09, 0.1), DARK, 1.76 * sin(a), 2.09, 1.76 * cos(a)).rotation.y = a;
  }
  const signs = depositSigns();
  g.add(signs);
  let index = 0;
  for (const yaw of [0, PI / 2, -PI / 2]) {
    const lane = new T.Group();
    lane.rotation.y = yaw;
    g.add(lane);
    for (const [y, z] of [
      [2.8, 1.55],
      [WALL - 0.45, HALL + 0.35],
    ]) {
      mk(lane, box(3.22, 0.8, 0.16), WHITE, 0, y, z);
      mk(lane, box(3.1, 0.7, 0.168), DARK, 0, y, z);
      const face = new T.Matrix4().makeRotationY(yaw);
      face.setPosition((z + 0.086) * sin(yaw), y, (z + 0.086) * cos(yaw));
      signs.setMatrixAt(index++, face);
    }
    mk(lane, box(1.4, 1.08, 0.5), RUST, 0, 0.82, 1.28);
    mk(lane, box(1.16, 0.66, 0.1), DARK, 0, 0.89, 1.54);
    mk(lane, box(1.28, 0.12, 0.42), STEEL, 0, 0.55, 1.52);
    for (let i = -2; i <= 2; i++) mk(lane, box(0.2, 0.34, 0.03), 0x4a4448, i * 0.22, 1.04, 1.585);
    mk(lane, box(0.9, 0.045, 0.07), 0xffffff, 0, 1.24, 1.6, GLOW);
    for (let j = -3; j <= 3; j++)
      mk(lane, box(0.095, 0.22, 0.04), YEL, j * 0.164, 0.39, 1.53).rotation.z = -0.48;
    pair(s => {
      mk(lane, box(0.09, 0.68, 0.14), WHITE, s * 0.57, 0.89, 1.58);
      mk(lane, box(0.3, 0.06, 0.03), 0xffffff, s * 0.12, 0.8, 1.615, GLOW).rotation.z = s * 0.55;
      // Inlaid approach lanes stay flat and leave the doorways clear.
      still(mk(lane, box(0.09, 0.012, 6.3), BLUE, s * 0.99, 0.068, 7.3));
      for (const z of [2.9, 4.9, 6.5, 8.1, 9.7])
        still(mk(lane, box(0.7, 0.014, 0.13), WHITE, s * 0.28, 0.069, z)).rotation.y = -s * 0.52;
    });
  }
}

/* ---------- Stations inside ---------- */

// A tabletop globe with Landfall facing the aisle, coloured from the real biomes.
function planetMap(p, world) {
  mk(p, cyl(0.52, 0.74, 0.86), WHITE, 0, 0.45);
  mk(p, cyl(0.72, 0.8, 0.16), RUST, 0, 0.1);
  mk(p, cyl(0.6, 0.56, 0.12), DARK, 0, 0.92);
  mk(p, tor(0.48, 0.03), 0xffffff, 0, 0.99, 0, GLOW).rotation.x = PI / 2;
  const geometry = new T.IcosahedronGeometry(0.72, 9);
  const { position } = geometry.attributes;
  const colors = new Float32Array(3 * position.count);
  const [tint, middle, v] = [new T.Color(), new T.Vector3(), new T.Vector3()];
  for (let i = 0; i < position.count; i += 3) {
    middle.set(0, 0, 0);
    for (let k = 0; k < 3; k++) middle.add(v.fromBufferAttribute(position, i + k));
    middle.normalize();
    tint.setHex(BIOMES[world.biome[regionAt(world, middle.x, middle.y, middle.z)]].color);
    for (let k = 0; k < 3; k++) colors.set([tint.r, tint.g, tint.b], 3 * (i + k));
  }
  geometry.setAttribute('color', new T.BufferAttribute(colors, 3));
  mk(
    p,
    geometry,
    new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.8, emissive: 0x1c0d06 }),
    0,
    1.8,
  );
  mk(p, tor(0.86, 0.035), STEEL, 0, 1.8).rotation.y = 0.58;
  mk(p, tor(0.8, 0.02), YEL, 0, 1.8).rotation.x = PI / 2;
  mk(p, box(0.1, 0.36, 0.1), STEEL, 0, 1.12, 0);
  mk(p, tor(0.079, 0.016), WHITE, 0, 1.8, 0.73);
  mk(p, sph(0.045), 0xffffff, 0, 1.8, 0.74, GLOW);
  sign(p, 2, 0.5, 'Planet map', '', 0, 2.95, -0.45);
}

function shop(p) {
  cut(
    p,
    RUST,
    [
      [0.72, 0],
      [0.78, 0.96],
      [-0.05, 0.96],
      [-0.05, 0],
    ],
    3,
    0,
    0.04,
  );
  mk(p, box(3.16, 0.1, 1.02), WHITE, 0, 1.02, 0.36);
  for (const x of [-1, 0, 1]) mk(p, box(0.86, 0.6, 0.05), DARK, x, 0.5, 0.77);
  for (const x of [-1, 0, 1]) mk(p, box(0.78, 0.52, 0.07), RUST, x, 0.5, 0.77);
  mk(p, box(3, 0.12, 0.8), DARK, 0, 0.06, 0.4);
  // Till, scales and a bell nobody answers.
  mk(p, box(0.62, 0.1, 0.4), DARK, -0.95, 1.12, 0.3);
  mk(p, box(0.6, 0.42, 0.06), WHITE, -0.95, 1.4, 0.24).rotation.x = -0.2;
  mk(p, box(0.52, 0.34, 0.07), 0xffffff, -0.95, 1.4, 0.245, {
    emissive: 0x7cc8ff,
    emissiveIntensity: 0.7,
  }).rotation.x = -0.2;
  mk(p, cyl(0.07, 0.09, 0.06), YEL, -0.35, 1.1, 0.55);
  mk(p, box(0.4, 0.08, 0.3), STEEL, 1.25, 1.11, 0.4);
  kit(p, 'boxSmall', 0.7, 1.075, 0.35, 0.6, 0.3);
  // Racking with stock on it.
  pair(s => mk(p, box(0.1, 2.3, 0.5), STEEL, s * 1.5, 1.2, -0.65));
  mk(p, box(3, 1.9, 0.06), 0x4a4448, 0, 1.35, -0.9);
  for (const y of [1.28, 2]) {
    mk(p, box(3, 0.07, 0.5), STEEL, 0, y, -0.65);
    mk(p, box(3, 0.05, 0.03), 0xffffff, 0, y - 0.05, -0.41, WARM);
  }
  ['boxSmall', 'barrel', 'boxWide', 'boxSmall', 'barrel', 'boxLong'].forEach((part, k) =>
    kit(p, part, -1.2 + k * 0.48, k % 2 ? 1.32 : 2.04, -0.65, part === 'barrel' ? 1.7 : 0.6, k * 0.4),
  );
  kit(p, 'boxLarge', -1.92, 0, 0.1, 0.8, 0.25);
  kit(p, 'boxSmall', -1.86, 0.44, 0.1, 0.75, -0.2);
  const b = toolModel(2, false);
  b.scale.setScalar(0.7);
  b.rotation.x = -PI / 2 + 0.12;
  b.position.set(1.72, 2.2, -0.2);
  p.add(b);
  sign(p, 2.4, 0.5, 'Shop', '', 0, 2.95, -0.7);
}

function coffee(p) {
  mk(p, box(2.4, 0.9, 0.7), WHITE, 0, 0.48, 0);
  mk(p, box(2.44, 0.14, 0.74), DARK, 0, 0.09, 0);
  mk(p, box(2.56, 0.1, 0.84), BLUE, 0, 0.98, 0);
  for (const x of [-0.8, 0, 0.8]) mk(p, box(0.7, 0.56, 0.04), 0xe8dccb, x, 0.56, 0.36);
  // The machine. Older than the contract.
  cut(
    p,
    RUST,
    [
      [-0.24, 1.03],
      [-0.24, 1.96],
      [0.22, 1.96],
      [0.3, 1.8],
      [0.14, 1.66],
      [0.14, 1.2],
      [0.3, 1.14],
      [0.3, 1.03],
    ],
    0.78,
    -0.5,
    0.03,
  );
  mk(p, box(0.66, 0.12, 0.1), STEEL, -0.5, 1.84, 0.26);
  pair(s => {
    mk(p, cyl(0.04, 0.03, 0.12, 6), DARK, -0.5 + s * 0.17, 1.6, 0.2);
    mk(p, cyl(0.075, 0.06, 0.13), WHITE, -0.5 + s * 0.17, 1.24, 0.18);
  });
  mk(p, box(0.05, 0.05, 0.03), 0xffffff, -0.76, 1.84, 0.315, AMBER);
  mk(p, box(0.05, 0.05, 0.03), 0xffffff, -0.68, 1.84, 0.315, GREEN);
  mk(p, cyl(0.16, 0.16, 0.24), STEEL, -0.5, 2.08, -0.05);
  for (let k = 0; k < 4; k++) {
    mk(p, cyl(0.08, 0.065, 0.16), k % 2 ? YEL : BLUE, 0.3 + k * 0.22, 1.11, 0.1);
    mk(p, tor(0.045, 0.014), WHITE, 0.3 + k * 0.22 + 0.09, 1.11, 0.1);
  }
  for (const y of [1.6, 2.0]) mk(p, box(1.1, 0.05, 0.26), STEEL, 0.62, y, -0.24);
  for (let k = 0; k < 4; k++)
    mk(p, box(0.16, 0.24, 0.16), [RUST, YEL, BLUE, WHITE][k], 0.25 + k * 0.25, 1.75, -0.24);
  kit(p, 'stool', 0.95, 0, 0.85, 3.6);
  kit(p, 'stool', 0.2, 0, 1.05, 3.6);
  kit(p, 'boxSmall', -1.55, 0, 0.1, 0.8, 0.2);
  sign(p, 1.7, 0.5, 'Coffee', '', 0, 2.75, -0.35);
}

function bunk(p) {
  pair(x => pair(z => mk(p, box(0.09, 2.1, 0.09), STEEL, x * 1.24, 1.05, z * 0.54)));
  for (const y of [0.42, 1.44]) {
    mk(p, box(2.5, 0.12, 1.14), STEEL, 0, y, 0);
    mk(p, box(2.36, 0.18, 1.02), 0xe8dccb, 0, y + 0.14, 0);
    cut(
      p,
      BLUE,
      [
        [-0.55, y + 0.16],
        [-0.53, y + 0.3],
        [0.53, y + 0.3],
        [0.55, y + 0.16],
      ],
      1.56,
      0.4,
      0.03,
    );
    mk(p, box(1.5, 0.04, 0.2), WHITE, 0.4, y + 0.31, 0.3);
    mk(p, box(0.5, 0.15, 0.72), WHITE, -0.86, y + 0.28, 0).rotation.z = 0.08;
  }
  for (let y = 0.7; y < 1.5; y += 0.26) mk(p, box(0.05, 0.05, 0.4), YEL, 1.3, y, 0.2);
  mk(p, box(0.26, 0.08, 0.1), DARK, -1.1, 1.24, 0.5);
  mk(p, box(0.2, 0.03, 0.07), 0xffffff, -1.1, 1.19, 0.5, WARM);
  kit(p, 'boxWide', -1.72, 0, -0.1, 0.72);
  kit(p, 'beacon', -1.72, 0.4, -0.2, 0.42);
  sign(p, 1.7, 0.5, 'Bunk', '', 0, 2.75, -0.45);
}

function chart(ctx, x, y, w, h, color, values) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 7;
  ctx.beginPath();
  values.forEach((v, i) => ctx.lineTo(x + (w * i) / (values.length - 1), y + h * (1 - v)));
  ctx.stroke();
}

// Hub stock on a wall screen beside the shop.
function monitorStand(g) {
  const { x, z } = STATIONS.find(s => s.id === 'monitor');
  const p = new T.Group();
  p.position.set(x, 0.06, z);
  p.rotation.y = Math.atan2(x, z) + PI;
  g.add(p);
  mk(p, cyl(0.42, 0.56, 0.14, 8), DECK, 0, 0.07);
  mk(p, box(0.17, 1.2, 0.14), STEEL, 0, 0.72);
  mk(p, box(1.64, 1.14, 0.14), WHITE, 0, 1.76, 0);
  mk(p, box(1.7, 0.12, 0.2), RUST, 0, 2.34, 0);
  pair(s => mk(p, box(0.09, 1.1, 0.18), DARK, s * 0.82, 1.76));
  mk(p, box(1.1, 0.08, 0.42), STEEL, 0, 1.06, 0.2).rotation.x = 0.3;
  for (let i = 0; i < 12; i++)
    mk(
      p,
      box(0.07, 0.03, 0.07),
      DARK,
      -0.35 + (i % 6) * 0.14,
      1.12 - Math.floor(i / 6) * 0.035,
      0.12 + Math.floor(i / 6) * 0.11,
    ).rotation.x = 0.3;
  canvasPlane(
    p,
    1.42,
    0.9,
    512,
    (ctx, W, H) => {
      ctx.fillStyle = '#14283a';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#f4efe9';
      ctx.font = `700 44px ${FACE}`;
      ctx.fillText('Hub stock', 26, 56);
      ['#c96a45', '#b85d3c', '#9fb0bd', '#7cc8ff'].forEach((color, i) => {
        ctx.fillStyle = '#ffffff22';
        ctx.fillRect(26, 84 + i * 30, 210, 16);
        ctx.fillStyle = color;
        ctx.fillRect(26, 84 + i * 30, [180, 120, 74, 150][i], 16);
      });
      chart(ctx, 266, 90, 220, 110, '#7cc8ff', [0.1, 0.3, 0.26, 0.55, 0.5, 0.82, 0.9]);
      chart(ctx, 266, 90, 220, 110, '#e08a5e', [0.05, 0.12, 0.3, 0.28, 0.46, 0.44, 0.6]);
      ctx.fillStyle = '#ffffff33';
      for (let i = 0; i < 4; i++) ctx.fillRect(266, 224 + i * 20, 220 - i * 34, 9);
    },
    { y: 1.77, z: 0.076, lit: 0.75 },
  );
}

function lostProperty(g) {
  const p = new T.Group();
  p.position.set(0, 0.06, -8.3);
  g.add(p);
  for (const y of [0.75, 1.75]) {
    mk(p, box(3.9, 0.09, 0.62), STEEL, 0, y, 0);
    mk(p, box(3.8, 0.04, 0.03), 0xffffff, 0, y - 0.065, 0.3, WARM);
  }
  mk(p, box(3.9, 2.2, 0.06), 0x4a4448, 0, 1.15, -0.32);
  pair(s => mk(p, box(0.12, 2.3, 0.64), WHITE, s * 1.98, 1.15, 0));
  mk(p, box(4.1, 0.16, 0.68), RUST, 0, 0.08, 0);
  kit(p, 'boxLarge', -2.6, 0, 0, 0.75, 0.2);
  kit(p, 'boxLong', 2.6, 0, 0, 0.75, PI / 2 - 0.2);
  sign(p, 2.6, 0.5, 'Lost property', '', 0, 2.95, -0.1);
}

/* ---------- Outside ---------- */

// Ground away from the middle of the depot falls away with the planet.
function onGround(g, world, x, z) {
  const p = new T.Group();
  const up = new T.Vector3(x / world.radius, 1, z / world.radius).normalize();
  p.position.set(x, -(x * x + z * z) / (2 * world.radius), z);
  p.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), up);
  g.add(p);
  return p;
}

// The lab stands by the north door: a glass chamber, a console and its tanks.
function researchLab(g, world) {
  const { x, z } = STATIONS.find(s => s.id === 'lab');
  const p = onGround(g, world, x, z);
  mk(p, cyl(2.9, 3.05, 0.6, 8), DECK, 0, 0, 0).rotation.y = PI / 8;
  mk(p, cyl(2.7, 2.8, 0.1, 8), WHITE, 0, 0.32, 0).rotation.y = PI / 8;
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4;
    mk(p, box(0.6, 0.03, 0.09), YEL, sin(a) * 2.5, 0.38, cos(a) * 2.5).rotation.y = a;
  }
  mk(p, box(4.2, 0.95, 1.5), WHITE, 0, 0.82, -0.75);
  mk(p, box(4.36, 0.16, 1.66), RUST, 0, 1.34, -0.75);
  mk(p, box(4.3, 0.14, 1.6), DARK, 0, 0.42, -0.75);
  still(mk(p, cyl(1.02, 1.02, 1.75), clear(0x9fd4ff, 0.24), 0, 2.26, -0.75));
  mk(p, cyl(1.2, 1.2, 0.18), DARK, 0, 1.45, -0.75);
  mk(p, cyl(1.12, 1.26, 0.46), WHITE, 0, 3.3, -0.75);
  mk(p, cyl(0.6, 1.1, 0.3), STEEL, 0, 3.66, -0.75);
  for (const y of [1.56, 3.06]) mk(p, tor(1.06, 0.045), 0xffffff, 0, y, -0.75, GLOW).rotation.x = PI / 2;
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2 + PI / 4;
    mk(p, box(0.12, 1.7, 0.12), STEEL, sin(a) * 1.06, 2.26, -0.75 + cos(a) * 1.06);
  }
  // Something small and blue is always being looked at.
  mk(p, cyl(0.3, 0.4, 0.16), STEEL, 0, 1.6, -0.75);
  mk(p, new T.IcosahedronGeometry(0.28, 0), 0xffffff, 0, 2.12, -0.75, {
    emissive: 0x3fa4ff,
    emissiveIntensity: 1.9,
  });
  mk(p, tor(0.42, 0.025), YEL, 0, 2.12, -0.75).rotation.x = 1.2;
  pair(s => {
    mk(p, cyl(0.42, 0.42, 1.5), s < 0 ? BLUE : WHITE, s * 1.72, 2.13, -0.95);
    mk(p, cyl(0.2, 0.4, 0.22), STEEL, s * 1.72, 2.98, -0.95);
    for (const y of [1.66, 2.5]) mk(p, cyl(0.45, 0.45, 0.1), RUST, s * 1.72, y, -0.95);
    mk(p, box(0.1, 0.8, 0.06), 0xffffff, s * 1.72, 2.08, -0.52, s < 0 ? GLOW : GREEN);
    mk(p, box(0.7, 0.13, 0.13), STEEL, s * 1.24, 3.1, -0.85);
    mk(p, box(0.56, 0.5, 0.08), DARK, s * 1.4, 0.86, 0.02);
    for (let i = 0; i < 3; i++)
      mk(p, box(0.09, 0.05, 0.04), 0xffffff, s * 1.4 - 0.14 + i * 0.14, 0.98, 0.07, [GREEN, AMBER, GLOW][i]);
    mk(p, box(0.09, 0.8, 0.09), STEEL, s * 1.1, 3.95, -0.82);
  });
  cut(
    p,
    WHITE,
    [
      [0.34, 0.36],
      [0.4, 1.0],
      [0.34, 1.26],
      [1.02, 0.96],
      [0.94, 0.36],
    ],
    1.6,
    0,
    0.05,
  );
  const screen = mk(p, box(1.3, 0.03, 0.5), 0xffffff, 0, 1.16, 0.68, {
    emissive: 0x5fb0e8,
    emissiveIntensity: 0.7,
  });
  screen.rotation.x = 0.42;
  mk(p, box(1.42, 0.02, 0.6), DARK, 0, 1.145, 0.68).rotation.x = 0.42;
  kit(p, 'deskScreen', -1.95, 0.37, 0.75, 2.3, 0.5);
  kit(p, 'chair', -1.6, 0.37, 1.5, 2.9, PI + 0.7);
  kit(p, 'tankLarge', 2.05, 0.37, 0.85, 1.15, 0.4);
  kit(p, 'scanner', 0, 0.37, -2, [0.8, 1, 0.9], PI / 2);
  sign(p, 2.6, 0.54, 'Research lab', '', 0, 4.5, -0.75);
}

// Painted bays in a row outside the west door.
function pads(g, world) {
  for (let n = 0; n < 4; n++) {
    const p = onGround(g, world, PADS.x, padAt(n));
    still(mk(p, cyl(PADS.radius - 0.15, PADS.radius, 0.14, 16), DECK, 0, 0, 0));
    still(mk(p, cyl(PADS.radius - 0.55, PADS.radius - 0.55, 0.03, 16), DARK, 0, 0.075, 0));
    for (let i = 0; i < 12; i++) {
      const a = (i * PI) / 6;
      still(
        mk(
          p,
          box(0.9, 0.03, 0.14),
          i % 2 ? WHITE : YEL,
          sin(a) * (PADS.radius - 0.42),
          0.085,
          cos(a) * (PADS.radius - 0.42),
        ),
      ).rotation.y = a;
      if (i % 3 === 0)
        mk(
          p,
          box(0.14, 0.07, 0.14),
          0xffffff,
          sin(a) * (PADS.radius - 0.2),
          0.1,
          cos(a) * (PADS.radius - 0.2),
          GLOW,
        );
    }
    pair(s => {
      still(mk(p, box(4.6, 0.03, 0.16), YEL, 0, 0.1, s * 2.15));
      for (let i = 0; i < 3; i++)
        still(mk(p, box(0.85, 0.03, 0.17), WHITE, 1.7 + i * 0.45, 0.1, s * 0.29)).rotation.y = s * 0.62;
      kit(p, 'cone', 2.6, 0.07, s * 2.75, 1.9);
    });
    mk(p, box(0.2, 0.9, 0.2), RUST, -PADS.radius + 0.35, 0.45, 0);
    mk(p, box(0.44, 0.44, 0.1), WHITE, -PADS.radius + 0.35, 1.05, 0).rotation.y = PI / 2;
    mk(p, box(0.12, 0.26, 0.12), 0xffffff, -PADS.radius + 0.35, 1.05, 0, GLOW);
    if (n % 2) kit(p, 'barrels', -2.7, 0.07, 2.5, 1.7, 0.7);
    else kit(p, 'boxLarge', -2.7, 0.07, 2.5, 0.85, 0.5);
  }
}

function yard(g) {
  // Comms, on its own round plinth.
  mk(g, cyl(1.95, 2.25, 1.05, 8), DECK, 9, 0, -10);
  mk(g, cyl(1.7, 1.7, 0.06, 8), DARK, 9, 0.53, -10);
  kit(g, 'dishLarge', 9, 0.52, -10, 5, 0.6);
  kit(g, 'generatorLarge', 7.6, -0.08, -11.4, 1.5, 0.5);
  kit(g, 'tankLarge', 10.9, -0.12, -11.2, 1.7, 0.3);
  kit(g, 'tankLarge', -12.1, -0.16, 11, 1.9, 0.4);
  kit(g, 'generator', -13.4, -0.18, 11, 2.6, PI / 2);
  // Two solar tables with their inverters.
  for (const z of [9, 13]) {
    const p = new T.Group();
    p.position.set(-13, 1.5, z);
    p.rotation.x = 0.5;
    g.add(p);
    mk(p, box(4.7, 0.1, 2.3), STEEL, 0, -0.05, 0);
    for (let i = 0; i < 5; i++)
      pair(s => {
        const cell = mk(
          p,
          box(0.86, 0.06, 1.02),
          i % 2 ? 0x1f3f78 : 0x24508c,
          -1.84 + i * 0.92,
          0.03,
          s * 0.54,
          { roughness: 0.2, metalness: 0.5 },
        );
        cell.receiveShadow = true;
      });
    for (let i = 0; i <= 5; i++) mk(p, box(0.05, 0.08, 2.24), WHITE, -2.3 + i * 0.92, 0.05, 0);
    pair(s => {
      mk(g, box(0.14, 1.5, 0.14), STEEL, -13 + s * 1.5, 0.6, z);
      mk(g, box(0.4, 0.14, 0.4), DECK, -13 + s * 1.5, -0.12, z);
      mk(g, box(0.09, 1.1, 0.09), STEEL, -13 + s * 1.5, 0.9, z + 0.42).rotation.x = -0.6;
    });
  }
}

export function baseCamp(world) {
  const g = new T.Group();
  g.name = 'Landfall';
  still(mk(g, cyl(10.45, 10.75, 0.2, 24), DECK, 0, -0.04, 0));
  still(mk(g, cyl(8.7, 8.7, 0.03, 24), DARK, 0, 0.05, 0));
  still(mk(g, cyl(3.8, 3.8, 0.03, 24), DECK, 0, 0.066, 0));
  const ring = still(mk(g, tor(3.85, 0.045), 0xffffff, 0, 0.075, 0, GLOW));
  ring.rotation.x = PI / 2;
  hall(g);
  lights(g);
  depositStation(g);
  sign(g, 5.4, 1.2, 'Landfall', 'A BCI worksite. Please wipe your feet.', 0, WALL + 0.62, HALL + 0.62);
  const build = { shop, map: p => planetMap(p, world), brew: coffee, bed: bunk };
  for (const { id, a } of STN) {
    const p = new T.Group();
    p.position.set(sin(a) * 7.5, 0.06, cos(a) * 7.5);
    p.rotation.y = a + PI;
    g.add(p);
    build[id](p);
  }
  monitorStand(g);
  lostProperty(g);
  researchLab(g, world);
  pads(g, world);
  yard(g);
  return g;
}
