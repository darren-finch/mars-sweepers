import * as T from 'three';
import { BLUE, DARK, GLOW, RUST, STEEL, WHITE, YEL, box, cyl, machModel, mk, sph, tor } from './models.js';
import { cargoModel } from './belt-goods.js';
import { slots } from './belt-stream.js';
import { BUILDINGS, SLOTS } from '../data/factory.js';

const { PI, sin, cos } = Math;
const original = { hopper: 0, kiln: 1, smelter: 2, electrolyzer: 3, assembler: 4, recycler: 5, rocket: 6 };
const paint = [DARK, RUST, BLUE, YEL, 0x57c9d3, 0xb4daff];
const windowBlue = 0x183949;

function band(g, radius, y, color, x = 0, z = 0) {
  mk(g, tor(radius, 0.065), color, x, y, z).rotation.x = PI / 2;
}

function vessel(g, x, z, r, height, color) {
  mk(g, cyl(r, r, height), WHITE, x, height / 2 + 0.23, z);
  mk(g, sph(r, 0, PI * 2, 0, PI / 2), STEEL, x, height + 0.23, z).scale.y = 0.5;
  for (const y of [0.45, height * 0.7, height + 0.18]) band(g, r, y, color, x, z);
  mk(g, box(0.18, height * 0.65, 0.09), windowBlue, x, height * 0.55, z + r);
  mk(g, box(0.08, height * 0.39, 0.1), BLUE, x, height * 0.42, z + r, GLOW);
}

// Nominal headings for blueprint pictures. On the ground each mouth is placed
// from the actual dock, even where the lattice stretches at a face boundary.
const lanes = {
  splitter: [[3], [0, 1, 5]],
  merger: [[3, 2, 4], [0]],
  filter: [[3], [0, 1]],
  priority: [[3], [0, 1, 5]],
  unloader: [[3], [0]],
};

function junction(g, kind) {
  const color = { splitter: BLUE, merger: RUST, priority: YEL, filter: 0x469999, unloader: STEEL }[kind];
  mk(g, cyl(0.95, 1.1, 0.42, 8), DARK, 0, 0.55);
  mk(g, cyl(1.08, 1.16, 0.62, 8), WHITE, 0, 1.02);
  mk(g, cyl(1.13, 1.13, 0.15, 8), color, 0, 1.4);
  mk(g, cyl(0.62, 0.8, 0.3, 8), windowBlue, 0, 1.6);
  mk(g, cyl(0.36, 0.36, 0.07, 8), color, 0, 1.78);
  if (kind === 'filter') {
    for (let i = 0; i < 5; i++) mk(g, box(0.84, 0.08, 0.07), STEEL, 0, 1.84, i * 0.15 - 0.3);
  } else if (kind === 'priority') {
    mk(g, cyl(0.11, 0.2, 0.42), YEL, 0, 1.96);
    mk(g, sph(0.09), WHITE, 0, 2.2, 0, GLOW);
  } else if (kind === 'unloader') {
    for (const x of [-0.5, 0.5]) mk(g, box(0.1, 1.5, 0.2), RUST, x, 1.3, 0);
    mk(g, box(1.24, 0.18, 0.4), YEL, 0, 2.08);
  }
}

// The belt meets the lip at the origin; +Z points away from the machine.
// Incline the arrow into the throat so it also reads from above the belt.
function mouth(output) {
  const g = new T.Group();
  const color = output ? BLUE : RUST;
  const light = { emissive: output ? 0x7cc8ff : 0xffad78, emissiveIntensity: 1.2 };
  const way = output ? 1 : -1;
  for (const x of [-0.535, 0.535]) {
    mk(g, box(0.15, 0.78, 0.52), color, x, 0.25, -0.18);
    mk(g, box(0.055, 0.52, 0.025), WHITE, x, 0.25, 0.085, light);
  }
  mk(g, box(1.22, 0.13, 0.52), color, 0, 0.705, -0.18);
  mk(g, box(1.22, 0.08, 0.52), WHITE, 0, -0.18, -0.18);
  mk(g, box(0.92, 0.78, 0.4), DARK, 0, 0.25, -0.22);
  const arrow = new T.Shape();
  arrow.moveTo(0, 0.23);
  arrow.lineTo(-0.32, -0.025);
  arrow.lineTo(-0.105, -0.025);
  arrow.lineTo(-0.105, -0.2);
  arrow.lineTo(0.105, -0.2);
  arrow.lineTo(0.105, -0.025);
  arrow.lineTo(0.32, -0.025);
  arrow.closePath();
  const mark = mk(g, new T.ShapeGeometry(arrow), WHITE, 0, 0.35, 0.044, light);
  mark.rotation.x = -0.25;
  if (output) mark.rotation.z = PI;
  for (const s of [-1, 1])
    mk(g, box(0.1, 0.018, 0.41), WHITE, s * 0.16, 0.78, -0.18, light).rotation.y = -s * way * 0.98;
  return g;
}

export function mouthGeometry(output) {
  return bake(mouth(output));
}

// One half of a paired exterior deposit. Its centre is half a cell behind
// the belt edge and its flared collar stays within one cell and below 2.4 m.
export function depositGeometry(output = false) {
  const g = new T.Group();
  const trim = output ? BLUE : RUST;
  mk(g, box(0.98, 0.22, 0.97), DARK, 0, 0.08);
  mk(g, box(0.86, 1.5, 0.78), WHITE, 0, 0.92, -0.065);
  mk(g, box(0.94, 0.16, 0.9), trim, 0, 0.32);
  for (const x of [-0.425, 0.425]) {
    mk(g, box(0.105, 1.47, 0.12), STEEL, x, 0.92, -0.37);
    mk(g, box(0.105, 0.52, 0.12), trim, x, 0.49, 0.37);
  }
  for (const y of [0.5, 0.59, 0.68]) mk(g, box(0.56, 0.045, 0.05), DARK, 0, y, 0.335);
  mk(g, box(0.86, 0.22, 0.75), STEEL, 0, 1.75);
  mk(g, cyl(0.67, 0.4, 0.44, 4), trim, 0, 2.03).rotation.y = PI / 4;
  mk(g, box(0.98, 0.09, 0.98), WHITE, 0, 2.28);
  mk(g, box(0.8, 0.02, 0.8), DARK, 0, 2.33);
  for (const x of [-0.27, 0, 0.27]) mk(g, box(0.04, 0.04, 0.82), STEEL, x, 2.34);
  return bake(g);
}

function pictureMouths(g, kind) {
  const lip = Math.ceil(BUILDINGS[kind].size / 2) - 0.5;
  const [inputs, outputs] = lanes[kind] ?? [kind === 'trap' ? [] : [3], [0]];
  function add(side, deck, output) {
    const port = mouth(output);
    port.rotation.y = (side * PI) / 3;
    port.position.y = deck;
    port.translateZ(lip);
    g.add(port);
  }
  for (const side of inputs) for (let deck = 1; deck <= (SLOTS[kind] ?? 1); deck++) add(side, deck, false);
  for (const side of outputs) add(side, 1, true);
}

// A feed column at the back and a support for the output at the front.
function portSupports(g, kind) {
  const lip = Math.ceil(BUILDINGS[kind].size / 2) - 0.5;
  const inputs = kind === 'trap' ? 0 : (SLOTS[kind] ?? 1);
  if (inputs) {
    const back = new T.Group();
    back.rotation.y = PI;
    g.add(back);
    for (const x of [-0.6, 0.6]) {
      mk(back, box(0.13, inputs + 0.86, 0.32), WHITE, x, (inputs + 0.86) / 2, lip - 0.5);
      mk(back, box(0.2, 0.12, 0.42), DARK, x, 0.06, lip - 0.5);
    }
    mk(back, box(1.36, 0.16, 0.42), RUST, 0, inputs + 0.9, lip - 0.5);
    mk(back, box(0.95, inputs, lip * 0.45), STEEL, 0, inputs / 2 + 0.2, lip * 0.72 - 0.4);
  }
  mk(g, box(0.95, 0.72, lip * 0.45), STEEL, 0, 0.6, lip * 0.72 - 0.4);
}

function workshop(g, kind) {
  const press = kind === 'press';
  mk(g, box(2.85, 0.78, 2.3), WHITE, 0, 0.63);
  mk(g, box(3, 0.18, 2.4), DARK, 0, 1.07);
  for (const x of [-1.18, 1.18]) {
    for (const z of [-0.87, 0.87]) {
      mk(g, cyl(0.11, 0.11, 2.1, 10), STEEL, x, 2.12, z);
      mk(g, cyl(0.16, 0.16, 0.4, 10), YEL, x, 1.31, z);
    }
  }
  mk(g, box(3.04, 0.42, 2.4), press ? RUST : BLUE, 0, 3.15);
  for (let i = -3; i <= 3; i++) mk(g, box(0.12, 0.22, 0.05), DARK, i * 0.34, 3.15, 1.21);
  if (press) {
    mk(g, cyl(0.5, 0.4, 1.65), STEEL, 0, 2.94);
    mk(g, box(1.86, 0.31, 1.83), YEL, 0, 2.04);
    for (let i = -2; i <= 2; i++) mk(g, box(0.14, 0.32, 0.03), DARK, i * 0.34, 2.04, 0.92).rotation.z = -0.48;
  } else {
    mk(g, box(0.81, 0.56, 1.61), STEEL, 0.35, 2.67);
    mk(g, cyl(0.28, 0.04, 0.52), RUST, 0.35, 2.17);
    mk(g, cyl(0.023, 0.023, 0.47), WHITE, 0.35, 1.68, 0, GLOW);
    for (let i = 0; i < 4; i++) mk(g, cyl(0.63, 0.64, 0.08, 6), BLUE, 0, 1.2 + i * 0.09);
  }
}

function extraModel(kind) {
  const g = new T.Group();
  if (BUILDINGS[kind].size > 3 || kind === 'hub') mk(g, cyl(1.95, 2.1, 0.28, 28), 0x565b6b, 0, 0.09);
  switch (kind) {
    case 'hub':
      mk(g, cyl(1.3, 1.5, 1.1), WHITE, 0, 0.75);
      mk(g, cyl(1.75, 1, 0.9), BLUE, 0, 1.75);
      band(g, 1.75, 2.2, WHITE);
      mk(g, cyl(1.65, 1.65, 0.03), DARK, 0, 2.2);
      break;
    case 'bridge':
      // Four corner posts and a top frame. Both belts run between them.
      for (const x of [-0.92, 0.92]) {
        for (const z of [-0.92, 0.92]) {
          mk(g, box(0.16, 2.9, 0.16), BLUE, x, 1.4, z);
          for (const y of [0.5, 2.3]) mk(g, box(0.19, 0.14, 0.19), WHITE, x, y, z);
        }
        mk(g, box(0.14, 0.16, 2), STEEL, x, 2.84);
        mk(g, box(0.16, 0.07, 2.02), YEL, x, 2.95);
      }
      for (const z of [-0.92, 0.92]) mk(g, box(2, 0.16, 0.14), STEEL, 0, 2.84, z);
      break;
    case 'ramp':
      for (const x of [-0.56, 0.56]) {
        for (const z of [-0.36, 0.36]) mk(g, box(0.11, 2.5, 0.11), BLUE, x, 1.25, z);
        for (const y of [0.5, 2.46]) mk(g, box(0.14, 0.12, 0.86), WHITE, x, y);
        mk(g, box(0.06, 0.07, 1.28), YEL, x, 1.42).rotation.x = -PI / 4;
      }
      mk(g, box(1.22, 0.1, 0.12), RUST, 0, 2.48, 0.36);
      break;
    case 'crate':
      mk(g, box(2.75, 1.95, 2.1), YEL, 0, 1.22);
      for (const x of [-1.16, 1.16]) mk(g, box(0.18, 2.03, 2.2), DARK, x, 1.24);
      for (const y of [0.39, 2.08]) mk(g, box(2.89, 0.21, 2.22), STEEL, 0, y);
      for (let i = -3; i <= 3; i++) mk(g, box(0.12, 1.49, 2.16), 0xd18d2c, i * 0.27, 1.24);
      mk(g, box(1.1, 0.56, 0.09), WHITE, 0, 1.4, 1.1);
      break;
    case 'silo':
      vessel(g, 0, 0, 1.57, 5.4, RUST);
      for (const x of [0.51, 0.97]) mk(g, box(0.06, 6, 0.06), STEEL, x, 3, 1.56);
      for (let i = 0; i < 16; i++) mk(g, box(0.46, 0.05, 0.06), STEEL, 0.74, 0.35 + i * 0.35, 1.56);
      break;
    case 'press':
    case 'fabricator':
      workshop(g, kind);
      break;
    case 'spinner':
      for (const x of [-0.88, 0, 0.88]) {
        mk(g, cyl(0.17, 0.17, 3.6), DARK, x, 1.96);
        for (const y of [0.59, 2.83]) mk(g, cyl(0.48, 0.48, 0.2), YEL, x, y);
        for (let i = 0; i < 11; i++)
          mk(g, cyl(0.41, 0.43, 0.2, 14), i % 2 ? WHITE : STEEL, x, 0.77 + i * 0.19);
      }
      mk(g, box(2.85, 0.18, 0.48), BLUE, 0, 3.55);
      break;
    case 'refinery':
      for (const x of [-0.76, 0.76]) vessel(g, x, 0, 0.69, 4 + x, BLUE);
      mk(g, tor(0.76, 0.14), RUST, 0, 3.1, -0.3);
      for (const y of [1, 1.5, 2]) mk(g, box(2.5, 0.1, 0.12), STEEL, 0, y, -0.7);
      break;
    case 'melter':
    case 'mixer': {
      const ice = kind === 'melter';
      mk(g, cyl(1.42, 1, 1.92), ice ? WHITE : BLUE, 0, 1.25);
      band(g, 1.4, 2.19, STEEL);
      mk(g, cyl(1.35, 1.35, 0.05), ice ? BLUE : YEL, 0, 2.2, 0, ice ? GLOW : undefined);
      if (ice) {
        for (let i = 0; i < 5; i++) band(g, 1.08 + i * 0.07, 0.64 + i * 0.31, RUST);
      } else {
        mk(g, box(0.3, 3.45, 0.3), RUST, 0, 1.8, -1.4);
        mk(g, box(0.42, 0.26, 1.95), WHITE, 0, 3.54, -0.65);
        mk(g, cyl(0.12, 0.12, 1.45), STEEL, 0, 2.91);
        mk(g, cyl(0.42, 0.42, 0.53), RUST, 0, 3.63);
      }
      break;
    }
    case 'trap':
    case 'reclaimer': {
      const wind = kind === 'trap';
      mk(g, cyl(0.72, 1.23, 1.52), WHITE, 0, 0.98);
      mk(g, cyl(0.36, 0.55, 1.4), BLUE, 0, 2.1);
      mk(g, cyl(1.44, 1.33, 0.95), DARK, 0, 2.86).rotation.x = PI / 2;
      mk(g, tor(1.41, 0.11), wind ? BLUE : RUST, 0, 2.86, 0.48);
      for (let i = 0; i < 8; i++) {
        const a = (i * PI) / 4;
        const vane = mk(
          g,
          box(0.33, 1.09, 0.14),
          wind ? STEEL : YEL,
          sin(a) * 0.75,
          2.86 + cos(a) * 0.75,
          0.52,
        );
        vane.rotation.set(0, 0.58, -a, 'ZXY');
      }
      mk(g, sph(0.31), wind ? RUST : WHITE, 0, 2.86, 0.59);
      if (!wind) mk(g, cyl(1.12, 0.52, 0.87, 6), RUST, 0, 4.37);
      break;
    }
    default:
      junction(g, kind);
  }
  return g;
}

export const treadTop = 0.034;

// One metre of belt runs along +Z. Far away it is only a bed and two rails.
function conveyor(tier, far) {
  const g = new T.Group();
  const long = (w, h) => new T.BoxGeometry(w, h, 1, 1, 1, far ? 2 : 6);
  mk(g, long(0.8, 0.15), far ? 0x4a4450 : DARK, 0, far ? -0.045 : -0.075);
  for (const x of [-0.42, 0.42]) {
    mk(g, long(0.075, 0.24), STEEL, x, 0);
    mk(g, long(0.085, 0.06), paint[tier], x, 0.13);
  }
  if (far) return g;
  // One spare repeat slides off the end while its twin enters at the start.
  // All installations of this Mk share these same moving vertices.
  for (let i = -1; i < slots; i++) {
    const z = (i + 0.5) / slots - 0.5;
    for (let j = -4; j <= 4; j++)
      mk(g, box(0.74, 0.035, 0.07), j % 2 ? 0x504c59 : 0x605968, 0, treadTop - 0.018, z + j * 0.111).name =
        'tread';
    for (const s of [-1, 1]) {
      const arm = box(0.28, 0.012, 0.07);
      arm.applyMatrix4(new T.Matrix4().makeShear(0, -s * 0.55, 0, 0, 0, 0));
      mk(g, arm, YEL, s * 0.14, treadTop + 0.006, z).name = 'tread';
    }
  }
  return g;
}

// A corner is the same metre of belt bent through 60 degrees. It meets the middle
// of both cell edges squarely, so there is no gap outside and no overlap inside.
// Turns to the left (toward +X) are 1, turns to the right are -1.
export const BEND = Math.PI / 3;
const RADIUS = 0.5 / Math.tan(BEND / 2);
export function bendPoint(turn, x, z) {
  if (!turn) return [x, z];
  const angle = (z + 0.5) * BEND;
  const r = RADIUS - turn * x;
  return [turn * (RADIUS - r * cos(angle)), -0.5 + r * sin(angle)];
}

function bend(geometry, turn) {
  const { position, normal } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const z = position.getZ(i);
    const angle = turn * (z + 0.5) * BEND;
    const [x2, z2] = bendPoint(turn, position.getX(i), z);
    position.setXYZ(i, x2, position.getY(i), z2);
    const nx = normal.getX(i),
      nz = normal.getZ(i);
    normal.setXYZ(i, nx * cos(angle) + nz * sin(angle), normal.getY(i), nz * cos(angle) - nx * sin(angle));
  }
  return geometry;
}

export function moveTreads(geometry, phase) {
  const { start, rest, across, turn } = geometry.userData.treads;
  const position = geometry.attributes.position;
  for (let i = 0; i < rest.length; i++) {
    const along = Math.max(-0.5, Math.min(0.5, rest[i] + phase / slots));
    const [x, z] = bendPoint(turn, across[i], along);
    position.setX(start + i, x);
    position.setZ(start + i, z);
  }
  position.needsUpdate = true;
}

export function beltGeometry(tier, turn = 0, far = false) {
  const geometry = bake(conveyor(tier, far));
  const { treads } = geometry.userData;
  if (treads) {
    const { position } = geometry.attributes;
    position.setUsage(T.DynamicDrawUsage);
    treads.turn = turn;
    treads.rest = new Float32Array(position.count - treads.start);
    treads.across = new Float32Array(treads.rest.length);
    for (let i = 0; i < treads.rest.length; i++) {
      treads.rest[i] = position.getZ(treads.start + i);
      treads.across[i] = position.getX(treads.start + i);
    }
  }
  if (turn) bend(geometry, turn);
  if (treads) moveTreads(geometry, 0);
  return geometry;
}

// One metre of gantry: a pair of legs and the beam that carries a belt.
export function gantryGeometry() {
  const g = new T.Group();
  for (const x of [-0.5, 0.5]) {
    mk(g, box(0.09, 1.02, 0.12), 0x989fab, x, 0.5);
    mk(g, box(0.13, 0.07, 0.16), RUST, x, 0.79);
  }
  mk(g, box(1.02, 0.08, 0.13), 0x989fab, 0, 0.8);
  const brace = mk(g, box(0.05, 1.05, 0.04), STEEL, 0, 0.38);
  brace.rotation.z = 0.86;
  return bake(g);
}

// A narrow outline just proud of the lip, clear of the lights and belt rails.
export function slotGeometry() {
  const g = new T.Group();
  for (const x of [-0.59, 0.59]) mk(g, box(0.055, 0.89, 0.05), WHITE, x, 0.27, 0.12);
  for (const y of [-0.2, 0.74]) mk(g, box(1.235, 0.055, 0.05), WHITE, 0, y, 0.12);
  return bake(g);
}

// Recessed control box and a row of illuminated Mk indicators on the left side,
// clear of the belts at the front and back.
function controls(g, tier, distance) {
  const side = new T.Group();
  side.rotation.y = PI / 2;
  g.add(side);
  mk(side, box(1.02, 0.63, 0.46), STEEL, 0, 0.44, distance - 0.17);
  mk(side, box(0.89, 0.42, 0.08), windowBlue, 0, 0.49, distance + 0.07);
  for (let i = 0; i < 5; i++)
    mk(
      side,
      box(0.095, 0.19, 0.04),
      i < tier ? WHITE : DARK,
      (i - 2) * 0.155,
      0.5,
      distance + 0.12,
      i < tier ? GLOW : undefined,
    );
  mk(side, box(1.05, 0.09, 0.52), paint[tier], 0, 0.79, distance - 0.13);
}

// The large works: the machine itself on a wide slab, with its tanks and stores.
function works(g, core, kind) {
  const half = BUILDINGS[kind].size / 2;
  const grow = kind === 'rocket' ? 1.75 : 1.3;
  mk(g, cyl(half - 0.12, half, 0.34, 36), 0x565b6b, 0, 0.02);
  band(g, half - 0.2, 0.2, YEL);
  core.scale.setScalar(grow);
  core.position.y = 0.12;
  g.add(core);
  for (const s of [-1, 1]) {
    const x = s * (half - 1.15);
    vessel(g, x, -half * 0.34, 0.62, half * 0.62, s < 0 ? RUST : BLUE);
    mk(g, box(1.2, 1.05, 1.3), YEL, x * 0.94, 0.7, half * 0.36);
    mk(g, box(1.28, 0.14, 1.38), STEEL, x * 0.94, 1.25, half * 0.36);
    const pipe = mk(g, cyl(0.13, 0.13, half * 0.55, 10), STEEL, x * 0.62, half * 0.5, -half * 0.34);
    pipe.rotation.z = PI / 2;
  }
}

function model(kind, tier) {
  const g = new T.Group();
  const core = Object.hasOwn(original, kind) ? machModel(original[kind]) : extraModel(kind);
  if (kind === 'bridge' || kind === 'ramp') return core;
  if (lanes[kind]) {
    g.add(core);
    return g;
  }
  const { size } = BUILDINGS[kind];
  if (size > 4) works(g, core, kind);
  else {
    core.scale.setScalar(0.92);
    g.add(core);
  }
  if (kind === 'kiln') {
    for (const y of [3.45, 4.04]) band(core, 0.38, y, STEEL);
    for (const x of [-0.56, 0.56]) mk(core, box(0.13, 1, 0.31), DARK, x, 0.85, 1.44);
  }
  if (kind === 'hopper') for (const x of [-0.52, 0.52]) mk(core, box(0.23, 0.14, 1.77), YEL, x, 1.96);
  if (kind !== 'hub') {
    portSupports(g, kind);
    controls(g, tier, size / 2 - 0.3);
  }
  return g;
}

// Bake the painted parts once. A whole row of identical machines is one draw,
// including the hot windows and indicator lights.
export function factoryGeometry(kind, tier = 1, picture = false) {
  if (kind === 'belt') return beltGeometry(tier);
  const g = model(kind, tier);
  if (picture && !['hub', 'ramp', 'bridge'].includes(kind)) pictureMouths(g, kind);
  return bake(g);
}

export function cargoGeometry(item) {
  return bake(cargoModel(item));
}

function bake(group) {
  group.updateMatrixWorld(true);
  const geometry = new T.BufferGeometry();
  const position = [],
    normal = [],
    color = [],
    glow = [],
    indices = [];
  group.traverse(part => {
    if (!part.isMesh) return;
    const geo = part.geometry.applyMatrix4(part.matrixWorld);
    const offset = position.length / 3;
    if (part.name === 'tread') geometry.userData.treads ??= { start: offset };
    const mat = part.material;
    const light = mat.emissive.clone().multiplyScalar(mat.emissiveIntensity);
    position.push(...geo.attributes.position.array);
    normal.push(...geo.attributes.normal.array);
    for (let i = 0; i < geo.attributes.position.count; i++) {
      color.push(mat.color.r, mat.color.g, mat.color.b);
      glow.push(light.r, light.g, light.b);
    }
    if (geo.index) for (const i of geo.index.array) indices.push(i + offset);
    else for (let i = 0; i < geo.attributes.position.count; i++) indices.push(i + offset);
    geo.dispose();
  });
  for (const [name, array] of Object.entries({ position, normal, color, glow }))
    geometry.setAttribute(name, new T.Float32BufferAttribute(array, 3));
  geometry.setIndex(indices);
  return geometry;
}

export function factoryPaint() {
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
  material.onBeforeCompile = shader => {
    shader.vertexShader =
      'attribute vec3 glow; varying vec3 lamps;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nlamps = glow;');
    shader.fragmentShader =
      'varying vec3 lamps;\n' +
      shader.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += lamps;');
  };
  return material;
}
