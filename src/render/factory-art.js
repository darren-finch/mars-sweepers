import * as T from 'three';
import { mk, YEL, cyl, tor, box, DARK, STEEL, WHITE, BLUE, GLOW } from './models.js';
import { cargoModel } from './belt-goods.js';
import { slots } from './belt-stream.js';
import { kit, kitFigure, paintedMaterial } from './kit.js';
import { MOVING } from './machine-parts.js';
import {
  controls,
  conveyor,
  deck,
  deposit,
  gantry,
  MACHINES,
  mouth,
  portSupports,
  treadTop,
} from './machines.js';
import { podModel } from './base-hall.js';
import { POWER_CORES } from './power-art.js';
import { BUILDINGS, RECIPES, SLOTS } from '../data/factory.js';
import { JUNCTIONS, mouthsOf } from '../sim/layout.js';

const { PI, sin, cos } = Math;
export { treadTop };
// Complete as they are: no plate, control box or belt mouths.
const STANDALONE = new Set([
  'bridge',
  'ramp',
  'beacon',
  'fence',
  'solar',
  'array',
  'pylon',
  'tower',
  'pad',
  'hub',
]);

export const mouthGeometry = output => bake(mouth(output));
export const depositGeometry = (output = false) => bake(deposit(output));
export const gantryGeometry = () => bake(gantry());
// Stone under a building, for ground that is not quite level. One metre in every direction.
export function footingGeometry() {
  const g = new T.Group();
  mk(g, cyl(1, 1.06, 1, 8), DARK, 0, -0.49).rotation.y = PI / 8;
  return bake(g);
}

// Where belts meet a machine: metres from its middle to the lip of a port.
const lipOf = kind => Math.ceil(BUILDINGS[kind].size / 2) - 0.5;

function pictureMouths(g, kind) {
  const lip = lipOf(kind);
  // Nominal headings. On the ground each mouth is placed from the actual dock,
  // even where the lattice stretches at a face boundary.
  const [inputs, outputs] = mouthsOf(kind);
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
  const geometry = bake(conveyor(tier, far, slots));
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

// A narrow outline just proud of the lip, clear of the lights and belt rails.
export function slotGeometry() {
  const g = new T.Group();
  for (const x of [-0.59, 0.59]) mk(g, box(0.055, 0.89, 0.05), WHITE, x, 0.27, 0.12);
  for (const y of [-0.2, 0.74]) mk(g, box(1.235, 0.055, 0.05), WHITE, 0, y, 0.12);
  return bake(g);
}

// Machines that make something carry a lamp on their control box. Green means
// working, yellow short of goods and red blocked. The panels say it in words.
export const LAMPS = new Set([
  'trap',
  'reclaimer',
  'dock',
  'launcher',
  ...Object.values(RECIPES).map(r => r.machine),
]);
export function lampSpot(kind, up = 0) {
  return [BUILDINGS[kind].size / 2 - 0.47, 1.44 + up, -0.32];
}

// A pod stop on its own round deck, with a beacon that shows from a long way off.
function pad(g) {
  deck(g, 4);
  mk(g, tor(1.72, 0.06), YEL, 0, 0.19).rotation.x = PI / 2;
  const pod = new T.Group();
  pod.position.y = 0.16;
  podModel(pod);
  g.add(pod);
  mk(g, cyl(0.05, 0.07, 3, 8), STEEL, -1.42, 1.6, -0.6);
  mk(g, box(0.76, 0.36, 0.08), BLUE, -1.1, 2.72, -0.6);
  mk(g, box(0.54, 0.07, 0.1), WHITE, -1.1, 2.72, -0.6, GLOW);
  kit(g, 'beacon', -1.42, 3.05, -0.6, 0.42);
  kit(g, 'generator', 1.42, 0.17, -0.55, 0.9, PI / 2);
}

const CORES = { ...MACHINES, ...POWER_CORES, pad };
function model(kind, tier) {
  const g = new T.Group();
  const { size } = BUILDINGS[kind];
  const whole = !STANDALONE.has(kind) && !JUNCTIONS.includes(kind);
  if (whole) deck(g, size);
  CORES[kind](g, tier);
  if (!whole) return g;
  const [ins, outs] = mouthsOf(kind);
  portSupports(g, lipOf(kind), ins.length ? (SLOTS[kind] ?? 1) : 0, outs.length > 0);
  controls(g, tier, size / 2 - 0.3);
  if (LAMPS.has(kind)) mk(g, cyl(0.035, 0.035, 0.62, 8), STEEL, ...lampSpot(kind, -0.3));
  return g;
}

// Bake the painted parts once. A whole row of identical machines is one draw,
// including the hot windows and indicator lights.
// `still` bakes the moving pieces in at rest, for pictures, previews and distance.
export function factoryGeometry(kind, tier = 1, picture = false, { still = picture, plain = false } = {}) {
  if (kind === 'belt') return beltGeometry(tier);
  const g = model(kind, tier);
  if (still)
    for (const part of MOVING[kind]?.parts ?? []) {
      const piece = part.figure ? kitFigure(part.figure) : new T.Group();
      if (part.figure) {
        for (const [joint, turn] of Object.entries(part.joints(0.12)))
          piece.joints[joint].rotation.set(...turn);
        piece.scale.setScalar(part.scale);
      } else {
        part.make(piece);
        piece.scale.setScalar(part.scale ?? 1);
      }
      piece.position.set(...part.at);
      g.add(piece);
    }
  if (picture && kind !== 'hub') pictureMouths(g, kind);
  return bake(g, plain ? FINE : 0);
}

export function cargoGeometry(item) {
  return bake(cargoModel(item));
}

// Far away, anything smaller than this many metres is left out.
const FINE = 0.34;
export function bake(group, least = 0) {
  group.updateMatrixWorld(true);
  const geometry = new T.BufferGeometry();
  const position = [],
    normal = [],
    color = [],
    glow = [],
    indices = [];
  group.traverse(part => {
    if (!part.isMesh) return;
    if (least) {
      part.geometry.computeBoundingSphere();
      const reach = part.geometry.boundingSphere.radius * part.matrixWorld.getMaxScaleOnAxis();
      if (2 * reach < least) return part.geometry.dispose();
    }
    const geo = part.geometry.applyMatrix4(part.matrixWorld);
    const offset = position.length / 3;
    if (part.name === 'tread') geometry.userData.treads ??= { start: offset };
    const mat = part.material;
    const light = mat.emissive.clone().multiplyScalar(mat.emissiveIntensity);
    for (const v of geo.attributes.position.array) position.push(v);
    for (const v of geo.attributes.normal.array) normal.push(v);
    // Kit parts arrive already painted.
    const painted = geo.hasAttribute('glow');
    if (painted) for (const v of geo.attributes.color.array) color.push(v);
    if (painted) for (const v of geo.attributes.glow.array) glow.push(v);
    for (let i = 0; !painted && i < geo.attributes.position.count; i++) {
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

export const factoryPaint = paintedMaterial;
