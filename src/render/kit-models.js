// Preview models for shop icons and the rotatable inspector. Same kit the world uses.
import * as T from 'three';
import { ITEMS } from '../data/factory.js';
import { KIT, TOOLS, VEHICLES } from '../data/kit.js';
import { ROBOTS } from '../data/robots.js';
import { cargoModel } from './belt-goods.js';
import { contractorFigure } from './cast.js';
import { held, tidyDrone, vehicle } from './equipment.js';
import { factoryPaint } from './factory-art.js';
import { BLUE, box, cyl, DARK, GLOW, mk, RUST, sph, STEEL, WHITE, YEL } from './models.js';
import { robotBrush, robotGeometry } from './robot-art.js';

export const MODULES = KIT.modules;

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

// A jointed arm on a shoulder plate, setting down a capsule.
function packingArm() {
  const group = new T.Group();
  mk(group, box(0.24, 0.06, 0.2), WHITE, -0.12, 0.03, 0);
  mk(group, cyl(0.06, 0.07, 0.09), RUST, -0.12, 0.1, 0);
  mk(group, box(0.05, 0.3, 0.06), WHITE, -0.12, 0.27, 0);
  mk(group, cyl(0.045, 0.045, 0.09), DARK, -0.12, 0.42, 0).rotation.x = Math.PI / 2;
  mk(group, box(0.3, 0.05, 0.05), WHITE, 0.03, 0.42, 0);
  mk(group, cyl(0.04, 0.04, 0.08), RUST, 0.18, 0.42, 0).rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) mk(group, box(0.02, 0.13, 0.05), STEEL, 0.18 + s * 0.065, 0.33, 0);
  mk(group, cyl(0.055, 0.055, 0.13), BLUE, 0.18, 0.24, 0);
  mk(group, cyl(0.058, 0.058, 0.025), YEL, 0.18, 0.3, 0);
  return group;
}

function dustSkates() {
  const group = new T.Group();
  for (const s of [-1, 1]) {
    mk(group, box(0.13, 0.22, 0.14), WHITE, s * 0.13, 0.27, -0.06);
    mk(group, box(0.13, 0.1, 0.3), WHITE, s * 0.13, 0.16, 0.02);
    mk(group, box(0.135, 0.03, 0.145), RUST, s * 0.13, 0.33, -0.06);
    mk(group, box(0.09, 0.03, 0.36), DARK, s * 0.13, 0.095, 0.02);
    for (const z of [-0.12, -0.02, 0.08, 0.18])
      mk(group, cyl(0.042, 0.042, 0.04), z === 0.18 ? YEL : BLUE, s * 0.13, 0.045, z).rotation.z =
        Math.PI / 2;
  }
  return group;
}

function grappleGun() {
  const group = new T.Group();
  mk(group, cyl(0.12, 0.12, 0.09), RUST, 0, 0.2, -0.12).rotation.z = Math.PI / 2;
  mk(group, cyl(0.05, 0.05, 0.12), STEEL, 0, 0.2, -0.12).rotation.z = Math.PI / 2;
  mk(group, box(0.09, 0.1, 0.24), WHITE, 0, 0.2, 0.03);
  mk(group, cyl(0.03, 0.04, 0.2), DARK, 0, 0.2, 0.22).rotation.x = Math.PI / 2;
  mk(group, box(0.05, 0.14, 0.06), DARK, 0, 0.08, -0.02);
  for (let i = 0; i < 3; i++) {
    const claw = new T.Group();
    mk(claw, box(0.022, 0.12, 0.022), YEL, 0, 0.05, 0.36).rotation.x = -0.7;
    mk(claw, box(0.022, 0.07, 0.022), YEL, 0, 0.1, 0.29).rotation.x = 0.5;
    claw.rotation.z = (i * 2 * Math.PI) / 3;
    claw.position.y = 0.2;
    group.add(claw);
  }
  return group;
}

// A projector with a small contractor of light standing on it.
function shadowLamp() {
  const group = new T.Group();
  mk(group, cyl(0.17, 0.2, 0.07), WHITE, 0, 0.035, 0);
  mk(group, cyl(0.12, 0.12, 0.02), BLUE, 0, 0.08, 0, GLOW);
  mk(group, box(0.05, 0.03, 0.05), RUST, 0, 0.05, 0.18);
  const light = { transparent: true, opacity: 0.6, emissive: 0x7cc8ff, emissiveIntensity: 0.7 };
  mk(group, box(0.11, 0.15, 0.07), BLUE, 0, 0.29, 0, light);
  mk(group, sph(0.055), BLUE, 0, 0.42, 0, light);
  for (const s of [-1, 1]) {
    mk(group, box(0.04, 0.12, 0.05), BLUE, s * 0.03, 0.15, 0, light);
    mk(group, box(0.03, 0.13, 0.04), BLUE, s * 0.08, 0.3, 0, light);
  }
  return group;
}

function stormCoat() {
  const group = new T.Group();
  mk(group, cyl(0.12, 0.2, 0.36, 8), RUST, 0, 0.2, 0);
  mk(group, box(0.03, 0.34, 0.03), YEL, 0, 0.2, 0.16).rotation.x = -0.2;
  mk(group, cyl(0.1, 0.12, 0.05, 8), DARK, 0, 0.4, 0);
  mk(group, sph(0.1), RUST, 0, 0.47, -0.015);
  for (const s of [-1, 1]) {
    mk(group, cyl(0.045, 0.055, 0.28, 8), RUST, s * 0.19, 0.24, 0).rotation.z = s * 0.35;
    mk(group, cyl(0.057, 0.057, 0.03, 8), BLUE, s * 0.235, 0.12, 0).rotation.z = s * 0.35;
  }
  return group;
}

// A cheese slicer with its wire still warm.
function cheeseWire() {
  const group = new T.Group();
  for (const s of [-1, 1]) {
    mk(group, cyl(0.03, 0.035, 0.34, 8), RUST, s * 0.26, 0.24, 0).rotation.z = s * 0.16;
    mk(group, cyl(0.045, 0.045, 0.03, 8), YEL, s * 0.235, 0.38, 0).rotation.z = s * 0.16;
  }
  const hot = { emissive: 0xff5717, emissiveIntensity: 1.8 };
  mk(group, cyl(0.007, 0.007, 0.48, 6), YEL, 0, 0.11, 0, hot).rotation.z = Math.PI / 2;
  mk(group, box(0.3, 0.14, 0.2), RUST, 0, 0.07, -0.16);
  mk(group, box(0.3, 0.02, 0.2), WHITE, 0, 0.15, -0.16);
  return group;
}

// A mailbox with its flag up, and a tank of dust already on its way out.
function mailTube() {
  const group = new T.Group();
  mk(group, box(0.06, 0.16, 0.06), STEEL, 0, 0.08, 0);
  mk(group, box(0.24, 0.14, 0.4), BLUE, 0, 0.23, 0);
  mk(group, cyl(0.12, 0.12, 0.4, 14), BLUE, 0, 0.3, 0).rotation.x = Math.PI / 2;
  mk(group, cyl(0.1, 0.1, 0.02, 14), DARK, 0, 0.29, 0.205).rotation.x = Math.PI / 2;
  mk(group, cyl(0.07, 0.07, 0.2, 12), RUST, 0, 0.29, 0.27).rotation.x = Math.PI / 2;
  mk(group, cyl(0.074, 0.074, 0.03, 12), WHITE, 0, 0.29, 0.3).rotation.x = Math.PI / 2;
  mk(group, box(0.015, 0.2, 0.03), YEL, 0.135, 0.42, -0.06);
  mk(group, box(0.015, 0.07, 0.1), YEL, 0.135, 0.5, -0.01);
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
  packer: packingArm,
  skates: dustSkates,
  grapple: grappleGun,
  shadow: shadowLamp,
  coat: stormCoat,
  wire: cheeseWire,
  sender: mailTube,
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
