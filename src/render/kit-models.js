// Preview models for shop icons and the rotatable inspector. Same kit the world uses.
import * as T from 'three';
import { ITEMS } from '../data/factory.js';
import { TOOLS, VEHICLES } from '../data/kit.js';
import { ROBOTS } from '../data/robots.js';
import { cargoModel } from './belt-goods.js';
import { contractorFigure } from './cast.js';
import { held, tidyDrone, vehicle } from './equipment.js';
import { factoryPaint } from './factory-art.js';
import { BLUE, box, cyl, DARK, GLOW, mk, RUST, sph, STEEL, WHITE, YEL } from './models.js';
import { robotBrush, robotGeometry } from './robot-art.js';

export const MODULES = ['tether', 'jets', 'pound', 'drone', 'recall', 'aura'];

function robotPreview(kind, tier = 1) {
  const group = new T.Group();
  const paint = factoryPaint();
  group.add(new T.Mesh(robotGeometry(kind, tier), paint));
  const brush = robotBrush(kind);
  const geo = brush.make();
  for (const [x, y, z] of brush.at) {
    const part = new T.Mesh(geo, paint);
    part.position.set(x, y, z);
    group.add(part);
  }
  return group;
}

function jetsPack() {
  const group = new T.Group();
  mk(group, box(0.31, 0.4, 0.13), WHITE, 0, 0.28, 0);
  mk(group, box(0.2, 0.03, 0.2), STEEL, 0, 0.49, 0);
  for (const s of [-1, 1]) {
    mk(group, cyl(0.078, 0.078, 0.38), RUST, s * 0.12, 0.28, 0.08);
    mk(group, cyl(0.081, 0.081, 0.09), WHITE, s * 0.12, 0.34, 0.08);
    mk(group, cyl(0.07, 0.035, 0.09), STEEL, s * 0.12, 0.05, 0.08);
    mk(group, cyl(0.045, 0.07, 0.08), DARK, s * 0.12, 0.51, 0.08);
  }
  return group;
}

function tetherReel() {
  const group = new T.Group();
  mk(group, box(0.28, 0.22, 0.16), WHITE, 0, 0.16, 0);
  mk(group, cyl(0.11, 0.11, 0.08), BLUE, 0, 0.18, 0.1).rotation.x = Math.PI / 2;
  mk(group, cyl(0.04, 0.04, 0.1), STEEL, 0, 0.18, 0.1).rotation.x = Math.PI / 2;
  mk(group, cyl(0.018, 0.018, 0.34), BLUE, 0.16, 0.08, 0.18).rotation.z = 0.7;
  mk(group, sph(0.035), YEL, 0.26, 0.02, 0.28);
  return group;
}

function poundBoots() {
  const group = new T.Group();
  for (const s of [-1, 1]) {
    mk(group, box(0.16, 0.28, 0.14), WHITE, s * 0.12, 0.08, 0.02);
    mk(group, box(0.18, 0.32, 0.06), RUST, s * 0.12, 0.08, -0.08);
    mk(group, box(0.17, 0.08, 0.16), DARK, s * 0.12, -0.08, 0.03);
  }
  return group;
}

function recallBeacon() {
  const group = new T.Group();
  mk(group, cyl(0.16, 0.2, 0.06), DARK, 0, 0.03, 0);
  mk(group, cyl(0.05, 0.07, 0.28), WHITE, 0, 0.2, 0);
  mk(group, sph(0.07), BLUE, 0, 0.38, 0, GLOW);
  mk(group, box(0.22, 0.04, 0.22), RUST, 0, 0.08, 0);
  return group;
}

function auraCollar() {
  const group = new T.Group();
  mk(group, cyl(0.2, 0.22, 0.08), WHITE, 0, 0.08, 0);
  mk(group, cyl(0.24, 0.24, 0.03), RUST, 0, 0.14, 0, { emissive: 0xff5717, emissiveIntensity: 1.4 });
  mk(group, sph(0.06), YEL, 0, 0.2, 0.16, GLOW);
  return group;
}

const MODULE_MODEL = {
  tether: tetherReel,
  jets: jetsPack,
  pound: poundBoots,
  drone: tidyDrone,
  recall: recallBeacon,
  aura: auraCollar,
};

export function kitKeys() {
  return [
    ...TOOLS.flatMap((tool, id) => (tool ? [`tool:${id}`] : [])),
    ...Object.keys(VEHICLES).map(kind => `vehicle:${kind}`),
    ...Object.keys(ROBOTS).map(kind => `robot:${kind}`),
    ...MODULES.map(key => `suit:${key}`),
    ...Object.keys(ITEMS).map(item => `goods:${item}`),
  ];
}

// `shared` means the geometry belongs to the live game and must not be disposed.
export function kitModel(key) {
  const [kind, id] = key.split(':');
  if (kind === 'tool') return { model: held(Number(id), false), shared: false };
  if (kind === 'vehicle') return { model: vehicle(id, false), shared: false };
  if (kind === 'robot') return { model: robotPreview(id), shared: true };
  if (kind === 'suit' && MODULE_MODEL[id]) return { model: MODULE_MODEL[id](), shared: id === 'drone' };
  if (kind === 'suit') return { model: contractorFigure(), shared: false };
  if (kind === 'goods' && ITEMS[id]) return { model: cargoModel(id), shared: false };
  throw new Error(`No preview for ${key}`);
}

export function freeKitModel(model, shared) {
  if (shared) return;
  model.traverse(part => part.geometry?.dispose());
}
