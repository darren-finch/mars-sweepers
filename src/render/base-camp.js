// Depot, hall, stations and the planet map.
import * as T from 'three';
import { BIOMES } from '../data/planet.js';
import { HALL, padAt, PADS, STATIONS, STN, WALL } from '../data/scenery.js';
import { regionAt } from '../world/grid.js';
import { hasKit, kit } from './kit.js';
import * as shared from './models.js';
import { DEPOT_PAINT } from './suits.js';
const { BLUE, DARK, GLOW, RUST, STEEL, WHITE, YEL, box, cyl, mk, sph, toolModel, tor } = shared;
const { PI, cos, round, sin } = Math;

// A tabletop globe with Landfall facing the aisle. Sample the actual biomes
// once, without a second camera, render target or full-sized orbit mesh.
function planetMap(p, world) {
  mk(p, cyl(0.5, 0.7, 0.95), WHITE, 0, 0.48);
  mk(p, cyl(0.69, 0.71, 0.12), RUST, 0, 0.1);
  mk(p, cyl(0.55, 0.52, 0.1), DARK, 0, 0.93);
  mk(p, tor(0.44, 0.035), BLUE, 0, 0.99, 0, GLOW).rotation.x = PI / 2;
  const geometry = new T.SphereGeometry(0.72, 72, 48);
  const normals = geometry.attributes.normal;
  const colors = new T.BufferAttribute(new Float32Array(3 * normals.count), 3);
  const tint = new T.Color();
  for (let i = 0; i < normals.count; i++) {
    const id = regionAt(world, normals.getX(i), normals.getY(i), normals.getZ(i));
    tint.setHex(BIOMES[world.biome[id]].color);
    colors.setXYZ(i, tint.r, tint.g, tint.b);
  }
  geometry.setAttribute('color', colors);
  const paint = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.68, emissive: 0x341608 });
  mk(p, geometry, paint, 0, 1.8);
  mk(p, tor(0.85, 0.032), STEEL, 0, 1.8).rotation.y = 0.58;
  mk(p, tor(0.079, 0.016), WHITE, 0, 1.8, 0.72);
  mk(p, sph(0.05), BLUE, 0, 1.8, 0.73, GLOW);
  sign(p, 2, 0.5, 'Planet map', '', 0, 2.95, -0.45);
}

export function sign(g, w, h, a, b, x, y, z) {
  const c = new OffscreenCanvas(1024, round((1024 * h) / w));
  const q = c.getContext('2d'),
    t = new T.CanvasTexture(c),
    H2 = c.height;
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  q.fillStyle = '#b4481f';
  q.fillRect(0, 0, 1024, H2);
  q.fillStyle = '#fff';
  q.textAlign = 'center';
  q.textBaseline = 'middle';
  q.font = `700 ${H2 * (b ? 0.5 : 0.66)}px "Barlow Condensed","Arial Narrow",sans-serif`;
  q.fillText(a, 512, H2 * (b ? 0.36 : 0.53), 960);
  if (b) {
    q.font = `600 ${H2 * 0.24}px "Barlow Condensed","Arial Narrow",sans-serif`;
    q.fillText(b, 512, H2 * 0.77, 960);
  }
  t.needsUpdate = true;
  shared.mk(g, shared.box(w + 0.16, h + 0.16, 0.1), shared.WHITE, x, y, z);
  const s = shared.mk(
    g,
    new T.PlaneGeometry(w, h),
    new T.MeshStandardMaterial({ map: t, roughness: 0.7 }),
    x,
    y,
    z + 0.06,
  );
  s.castShadow = false;
}

// One backlit face for the three door lintels and the three sides of the intake.
function depositSigns() {
  const canvas = new OffscreenCanvas(1024, 208);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0b6fc4';
  ctx.fillRect(0, 0, 1024, 208);
  ctx.fillStyle = '#f4efe9';
  ctx.fillRect(0, 0, 200, 208);
  ctx.strokeStyle = '#0b6fc4';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.moveTo(100, 30);
  ctx.lineTo(100, 121);
  ctx.moveTo(56, 77);
  ctx.lineTo(100, 121);
  ctx.lineTo(144, 77);
  ctx.moveTo(34, 123);
  ctx.lineTo(34, 163);
  ctx.lineTo(166, 163);
  ctx.lineTo(166, 123);
  ctx.stroke();
  ctx.font = '700 132px "Barlow Condensed","Arial Narrow",sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Deposit station', 612, 109, 770);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return new T.InstancedMesh(
    new T.PlaneGeometry(3, 0.61),
    new T.MeshBasicMaterial({ map, toneMapped: false }),
    6,
  );
}

function depositStation(g) {
  // Keep the intake and its three feed ports inside the existing solid footprint.
  mk(g, cyl(1.3, 1.5, 1.1, 24), WHITE, 0, 0.6);
  mk(g, cyl(1.51, 1.58, 0.17, 24), DARK, 0, 0.16);
  mk(g, cyl(1.35, 1.38, 0.11, 24), RUST, 0, 1.06);
  mk(g, new T.CylinderGeometry(1.75, 1, 0.9, 24, 1, true), BLUE, 0, 1.55);
  const throat = new T.CylinderGeometry(1.73, 0.68, 0.76, 24, 1, true);
  mk(g, throat, new T.MeshStandardMaterial({ color: STEEL, side: T.BackSide }), 0, 1.61);
  mk(g, cyl(0.7, 0.7, 0.12), DARK, 0, 1.17);
  mk(g, tor(1.75, 0.09), WHITE, 0, 2).rotation.x = PI / 2;
  mk(g, tor(1.68, 0.045), BLUE, 0, 1.9, 0, GLOW).rotation.x = PI / 2;
  for (let i = -3; i <= 3; i++) mk(g, box(0.045, 0.04, 1.38), STEEL, i * 0.17, 1.24);
  mk(g, cyl(0.35, 0.35, 9.4, 16), WHITE, 0, 4.8, -1.6);
  for (const y of [2.35, 3.25, 9.4]) mk(g, cyl(0.42, 0.42, 0.24, 16), RUST, 0, y, -1.6);
  mk(g, box(3.22, 0.26, 0.2), STEEL, 0, 2.8, -1.55);
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) * PI) / 6;
    const rib = mk(g, box(0.12, 1.14, 0.11), STEEL, 1.39 * sin(a), 1.55, 1.39 * cos(a));
    rib.rotation.set(0.69, a, 0, 'YXZ');
    mk(g, cyl(0.052, 0.052, 0.08, 6), DARK, 1.74 * sin(a), 2.08, 1.74 * cos(a));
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
      mk(lane, box(3.2, 0.78, 0.16), WHITE, 0, y, z);
      const face = new T.Matrix4().makeRotationY(yaw);
      face.setPosition((z + 0.085) * sin(yaw), y, (z + 0.085) * cos(yaw));
      signs.setMatrixAt(index++, face);
    }
    mk(lane, box(1.38, 1.06, 0.5), RUST, 0, 0.82, 1.28);
    mk(lane, box(1.15, 0.64, 0.09), DARK, 0, 0.89, 1.54);
    mk(lane, box(1.26, 0.11, 0.41), STEEL, 0, 0.57, 1.52);
    mk(lane, box(0.88, 0.042, 0.07), BLUE, 0, 1.15, 1.59, GLOW);
    for (let j = -3; j <= 3; j++)
      mk(lane, box(0.095, 0.22, 0.04), YEL, j * 0.164, 0.41, 1.53).rotation.z = -0.48;
    for (const side of [-1, 1]) {
      mk(lane, box(0.075, 0.66, 0.13), WHITE, side * 0.56, 0.89, 1.58);
      for (const y of [0.78, 0.98])
        mk(lane, box(0.32, 0.063, 0.03), WHITE, side * 0.125, y, 1.6, GLOW).rotation.z = side * 0.55;
      // Inlaid approach lanes stay flat and leave the doorways clear.
      mk(lane, box(0.08, 0.012, 6.3), BLUE, side * 0.99, 0.068, 7.3);
      for (const z of [2.9, 4.9, 6.5, 8.1, 9.7])
        mk(lane, box(0.74, 0.014, 0.14), WHITE, side * 0.3, 0.069, z, GLOW).rotation.y = -side * 0.52;
    }
  }
}

// Ground away from the middle of the depot falls away with the planet.
function onGround(g, world, x, z) {
  const p = new T.Group();
  const up = new T.Vector3(x / world.radius, 1, z / world.radius).normalize();
  p.position.set(x, -(x * x + z * z) / (2 * world.radius), z);
  p.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), up);
  g.add(p);
  return p;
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
  const canvas = new OffscreenCanvas(512, 320);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#12304a';
  ctx.fillRect(0, 0, 512, 320);
  ctx.fillStyle = '#f4efe9';
  ctx.font = '700 44px "Barlow Condensed","Arial Narrow",sans-serif';
  ctx.fillText('Hub stock', 26, 56);
  ['#eb6a3a', '#df6c41', '#abbac6', '#7cc8ff'].forEach((color, i) => {
    ctx.fillStyle = '#ffffff22';
    ctx.fillRect(26, 84 + i * 30, 210, 16);
    ctx.fillStyle = color;
    ctx.fillRect(26, 84 + i * 30, [180, 120, 74, 150][i], 16);
  });
  chart(ctx, 266, 90, 220, 110, '#7cc8ff', [0.1, 0.3, 0.26, 0.55, 0.5, 0.82, 0.9]);
  chart(ctx, 266, 90, 220, 110, '#ff8a55', [0.05, 0.12, 0.3, 0.28, 0.46, 0.44, 0.6]);
  ctx.fillStyle = '#ffffff33';
  for (let i = 0; i < 4; i++) ctx.fillRect(266, 224 + i * 20, 220 - i * 34, 9);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  mk(p, cyl(0.42, 0.55, 0.12, 20), DARK, 0, 0.06);
  mk(p, cyl(0.09, 0.11, 1.35, 12), STEEL, 0, 0.7);
  mk(p, box(1.55, 1.06, 0.13), WHITE, 0, 1.75, 0);
  mk(p, box(1.62, 0.1, 0.17), RUST, 0, 2.31, 0);
  mk(p, box(0.5, 0.06, 0.06), BLUE, 0, 1.18, 0.08, GLOW);
  mk(p, box(1.1, 0.07, 0.42), STEEL, 0, 1.08, 0.2).rotation.x = 0.3;
  const face = mk(
    p,
    new T.PlaneGeometry(1.38, 0.87),
    new T.MeshBasicMaterial({ map, toneMapped: false }),
    0,
    1.76,
    0.072,
  );
  face.castShadow = false;
}

// The lab stands by the north door: a glass chamber, a console and its tanks.
function researchLab(g, world) {
  const { x, z } = STATIONS.find(s => s.id === 'lab');
  const p = onGround(g, world, x, z);
  mk(p, cyl(2.9, 3.05, 0.5, 8), 0x565b6b, 0, 0, 0).rotation.y = PI / 8;
  mk(p, cyl(2.72, 2.8, 0.1, 8), WHITE, 0, 0.28, 0).rotation.y = PI / 8;
  mk(p, box(4.2, 0.95, 1.5), WHITE, 0, 0.78, -0.75);
  mk(p, box(4.3, 0.14, 1.6), RUST, 0, 1.28, -0.75);
  const chamber = new T.MeshStandardMaterial({
    color: 0x9fd4ff,
    transparent: true,
    opacity: 0.32,
    roughness: 0.05,
    depthWrite: false,
  });
  mk(p, cyl(1.02, 1.02, 1.75, 24), chamber, 0, 2.2, -0.75).castShadow = false;
  mk(p, cyl(1.18, 1.18, 0.16, 24), DARK, 0, 1.4, -0.75);
  mk(p, cyl(1.12, 1.24, 0.42, 24), WHITE, 0, 3.24, -0.75);
  mk(p, tor(1.16, 0.07), BLUE, 0, 3.07, -0.75, GLOW).rotation.x = PI / 2;
  mk(p, sph(1.05, 0, 6.3, 0, 1.57), STEEL, 0, 3.42, -0.75).scale.y = 0.42;
  // Something small and blue is always being looked at.
  mk(p, cyl(0.3, 0.36, 0.14, 16), STEEL, 0, 1.54, -0.75);
  mk(p, new T.IcosahedronGeometry(0.27, 0), BLUE, 0, 2.02, -0.75, GLOW);
  for (const s of [-1, 1]) {
    mk(p, cyl(0.07, 0.07, 0.5, 8), STEEL, s * 0.4, 2.82, -0.75).rotation.z = s * 0.5;
    mk(p, cyl(0.4, 0.4, 1.5, 18), s < 0 ? BLUE : WHITE, s * 1.72, 2.05, -0.95);
    mk(p, sph(0.4, 0, 6.3, 0, 1.57), STEEL, s * 1.72, 2.8, -0.95);
    for (const y of [1.6, 2.4]) mk(p, tor(0.41, 0.04), RUST, s * 1.72, y, -0.95).rotation.x = PI / 2;
    mk(p, cyl(0.06, 0.06, 0.8, 8), STEEL, s * 1.24, 2.95, -0.85).rotation.z = PI / 2;
    mk(p, box(0.5, 0.5, 0.08), DARK, s * 1.35, 0.82, 0.02);
    mk(p, box(0.3, 0.06, 0.06), YEL, s * 1.35, 0.98, 0.07);
  }
  mk(p, box(1.1, 0.75, 0.42), DARK, 0, 0.7, 0.55);
  const desk = mk(p, box(1.5, 0.09, 0.72), WHITE, 0, 1.12, 0.68);
  desk.rotation.x = 0.42;
  const screen = mk(p, box(1.2, 0.03, 0.5), 0x18303f, 0, 1.18, 0.7, {
    emissive: 0x7cc8ff,
    emissiveIntensity: 0.65,
  });
  screen.rotation.x = 0.42;
  kit(p, 'deskScreen', -1.95, 0.33, 0.75, 2.3, 0.5);
  kit(p, 'chair', -1.6, 0.33, 1.5, 2.5, PI + 0.7);
  kit(p, 'tankLarge', 2.05, 0.33, 0.85, 1.15, 0.4);
  kit(p, 'scanner', 0, 0.33, -2, [0.8, 1, 0.9], PI / 2);
  sign(p, 2.6, 0.54, 'Research lab', '', 0, 4.35, -0.75);
  for (const s of [-1, 1]) mk(p, cyl(0.05, 0.05, 0.75, 8), STEEL, s * 1.1, 3.9, -0.82);
}

// Painted bays in a row outside the west door.
function pads(g, world) {
  for (let n = 0; n < 4; n++) {
    const p = onGround(g, world, PADS.x, padAt(n));
    mk(p, cyl(PADS.radius - 0.15, PADS.radius, 0.12, 40), 0x565b6b, 0, 0, 0).castShadow = false;
    const ring = mk(p, tor(PADS.radius - 0.45, 0.07), BLUE, 0, 0.06, 0, GLOW);
    ring.rotation.x = PI / 2;
    for (const s of [-1, 1]) {
      mk(p, box(4.6, 0.03, 0.18), YEL, 0, 0.07, s * 2.15);
      for (let i = 0; i < 3; i++)
        mk(p, box(0.85, 0.03, 0.17), WHITE, 1.7 + i * 0.45, 0.07, s * 0.29).rotation.y = s * 0.62;
    }
    mk(p, box(0.18, 0.5, 0.18), RUST, -PADS.radius + 0.35, 0.3, 0);
    mk(p, box(0.2, 0.12, 0.2), BLUE, -PADS.radius + 0.35, 0.6, 0, GLOW);
    for (const s of [-1, 1]) kit(p, 'cone', 2.6, 0.05, s * 2.75, 1.7);
    if (n % 2) kit(p, 'barrels', -2.7, 0.05, 2.5, 1.7, 0.7);
    else kit(p, 'boxLarge', -2.7, 0.05, 2.5, 0.85, 0.5);
  }
}

function oldDish(g) {
  shared.mk(g, shared.cyl(0.18, 0.3, 5, 12), STEEL, 9, 2.8, -10);
  const e = shared.mk(
    g,
    sph(1.9, 0, 6.3, 0, 0.95),
    new T.MeshStandardMaterial({ color: shared.WHITE, side: T.DoubleSide }),
    9,
    5.1,
    -10,
  );
  e.rotation.x = -2.35;
  shared.mk(g, shared.cyl(0.05, 0.05, 1.6, 8), STEEL, 9, 5.7, -9.3).rotation.x = 0.8;
}

export function baseCamp(world) {
  const g = new T.Group();
  g.name = 'Landfall';
  shared.mk(g, shared.cyl(10.6, 10.9, 0.16, 64), 0x565b6b, 0, -0.02, 0, { roughness: 0.6 }).castShadow =
    false;
  const ring = shared.mk(g, tor(3.9, 0.06), 0xffffff, 0, 0.08, 0, GLOW);
  ring.rotation.x = PI / 2;
  ring.castShadow = false;
  depositStation(g);
  // the hall: 24 wall panels, three open doorways, windows, a dome you can stand on
  const glass = new T.MeshStandardMaterial({
    color: 0x9fd4ff,
    transparent: true,
    opacity: 0.22,
    roughness: 0.05,
    side: T.DoubleSide,
    depthWrite: false,
  });
  for (let k = 0; k < 24; k++) {
    const a = ((k + 0.5) * PI) / 12,
      p = new T.Group();
    p.position.set(sin(a) * HALL, 0, cos(a) * HALL);
    p.rotation.y = a;
    g.add(p);
    const w = 2.5;
    if ([23, 0, 5, 6, 17, 18].includes(k)) {
      shared.mk(p, shared.box(w, 0.9, 0.4), shared.WHITE, 0, WALL - 0.45, 0);
      shared.mk(p, shared.box(w, 0.14, 0.5), DEPOT_PAINT.trim, 0, WALL - 0.95, 0);
      const side = [0, 6, 18].includes(k) ? 1 : -1;
      shared.mk(p, shared.box(0.3, WALL - 0.9, 0.6), DEPOT_PAINT.base, side * 1.12, (WALL - 0.9) / 2, 0);
    } else if ([2, 3, 8, 9, 14, 15, 20, 21].includes(k)) {
      shared.mk(p, shared.box(w, 1.3, 0.4), shared.WHITE, 0, 0.65, 0);
      shared.mk(p, shared.box(w, 0.8, 0.4), shared.WHITE, 0, WALL - 0.4, 0);
      shared.mk(p, shared.box(0.16, 1.95, 0.42), shared.WHITE, -1.18, 2.25, 0);
      shared.mk(p, shared.box(0.16, 1.95, 0.42), shared.WHITE, 1.18, 2.25, 0);
      shared.mk(p, shared.box(2.3, 1.9, 0.05), glass, 0, 2.25, 0).castShadow = false;
    } else shared.mk(p, shared.box(w, WALL, 0.4), shared.WHITE, 0, WALL / 2, 0);
    if (![23, 0, 5, 6, 17, 18].includes(k))
      shared.mk(p, shared.box(w, 0.3, 0.46), DEPOT_PAINT.base, 0, 0.35, 0);
  }
  const shell = new T.MeshStandardMaterial({ color: shared.WHITE, roughness: 0.6, side: T.DoubleSide }),
    dome = shared.mk(g, sph(HALL + 0.4, 0, 6.3, 0.36, 1.211), shell, 0, WALL, 0);
  dome.scale.y = 3.6 / (HALL + 0.4);
  const eye = shared.mk(g, sph(HALL + 0.4, 0, 6.3, 0, 0.36), glass, 0, WALL, 0);
  eye.scale.y = dome.scale.y;
  eye.castShadow = false;
  shared.mk(g, tor(HALL + 0.3, 0.16), DEPOT_PAINT.trim, 0, WALL, 0).rotation.x = PI / 2;
  shared.mk(g, tor(3.3, 0.12), DEPOT_PAINT.trim, 0, WALL + 3.37, 0).rotation.x = PI / 2;
  sign(
    g,
    6,
    1.3,
    'Red Planet Sanitation',
    'Landfall depot. Please wipe your feet.',
    0,
    WALL + 0.75,
    HALL + 0.55,
  );
  const bulb = new T.PointLight(0xffe2c0, 34, 15, 1.2);
  bulb.position.set(0, 5, 1);
  g.add(bulb);
  for (let k = 0; k < 6; k++) {
    const a = (k * PI) / 3 + PI / 6,
      m = shared.mk(g, shared.box(1.7, 0.08, 0.22), 0xffffff, sin(a) * 6.6, 5.9, cos(a) * 6.6, GLOW);
    m.rotation.y = a;
    m.castShadow = false;
  }
  // stations: each faces the chute
  for (const o of STN) {
    const p = new T.Group();
    p.position.set(sin(o.a) * 7.5, 0.06, cos(o.a) * 7.5);
    p.rotation.y = o.a + PI;
    g.add(p);
    if (o.id === 'shop') {
      shared.mk(p, shared.box(3, 1, 0.8), RUST, 0, 0.5, 0.35);
      shared.mk(p, shared.box(3.1, 0.09, 0.95), shared.WHITE, 0, 1.04, 0.35);
      shared.mk(p, shared.box(0.6, 0.42, 0.05), 0x18303f, -0.9, 1.42, 0.3, {
        emissive: 0x7cc8ff,
        emissiveIntensity: 0.5,
      }).rotation.x = -0.2;
      for (const y of [1.3, 2]) shared.mk(p, shared.box(2.9, 0.07, 0.45), STEEL, 0, y, -0.65);
      // Stock on the shelves and by the counter.
      ['boxSmall', 'barrel', 'boxWide', 'boxSmall', 'barrel', 'boxLong'].forEach((part, k) => {
        const size = part === 'barrel' ? 1.5 : 0.62;
        kit(p, part, -1.2 + k * 0.48, k % 2 ? 1.34 : 2.04, -0.65, size, k * 0.4);
      });
      kit(p, 'boxLarge', -1.85, 0, 0.1, 0.8, 0.25);
      kit(p, 'boxSmall', -1.8, 0.44, 0.1, 0.75, -0.2);
      kit(p, 'boxSmall', 0.85, 1.085, 0.35, 0.6, 0.3);
      if (!hasKit())
        [
          [shared.BLUE, 0.35],
          [YEL, 0.3],
          [shared.WHITE, 0.4],
          [RUST, 0.32],
          [shared.BLUE, 0.28],
          [YEL, 0.4],
        ].forEach(([c, h], k) =>
          shared.mk(p, shared.box(0.36, h, 0.34), c, -1.2 + k * 0.48, (k % 2 ? 1.34 : 2.04) + h / 2, -0.65),
        );
      const b = toolModel(2);
      b.scale.setScalar(0.7);
      b.rotation.x = -PI / 2 + 0.12;
      b.position.set(1.7, 2.2, -0.2);
      p.add(b);
      sign(p, 2.4, 0.5, 'Shop', '', 0, 2.95, -0.7);
    }
    if (o.id === 'map') planetMap(p, world);
    if (o.id === 'brew') {
      shared.mk(p, shared.box(2.4, 0.95, 0.7), shared.WHITE, 0, 0.48, 0);
      shared.mk(p, shared.box(2.5, 0.08, 0.8), shared.BLUE, 0, 0.98, 0);
      shared.mk(p, shared.box(0.7, 0.85, 0.5), RUST, -0.4, 1.45, 0);
      shared.mk(p, shared.box(0.5, 0.35, 0.3), DARK, -0.4, 1.4, 0.18);
      shared.mk(p, shared.cyl(0.09, 0.08, 0.16, 16), shared.WHITE, -0.4, 1.3, 0.26);
      for (let k = 0; k < 4; k++) {
        shared.mk(p, shared.cyl(0.09, 0.08, 0.17, 16), k % 2 ? YEL : shared.BLUE, 0.35 + k * 0.21, 1.1, 0.1);
        shared.mk(p, tor(0.05, 0.015), shared.WHITE, 0.35 + k * 0.21 + 0.1, 1.1, 0.1);
      }
      kit(p, 'stool', 0.95, 0, 0.85, 2.7);
      kit(p, 'stool', 0.25, 0, 1.05, 2.7);
      kit(p, 'boxSmall', -1.55, 0, 0.1, 0.8, 0.2);
      sign(p, 1.7, 0.5, 'Coffee', '', 0, 2.6, -0.3);
    }
    if (o.id === 'bed') {
      shared.mk(p, shared.box(2.5, 0.35, 1.2), shared.WHITE, 0, 0.3, 0);
      shared.mk(p, shared.box(2.4, 0.2, 1.1), 0xf7f2ee, 0, 0.55, 0);
      shared.mk(p, shared.box(1.6, 0.14, 1.16), shared.BLUE, 0.38, 0.65, 0);
      shared.mk(p, shared.box(0.5, 0.16, 0.75), shared.WHITE, -0.88, 0.72, 0);
      shared.mk(p, shared.box(0.12, 1, 1.25), RUST, -1.25, 0.6, 0);
      kit(p, 'boxWide', -1.72, 0, -0.1, 0.72);
      kit(p, 'beacon', -1.72, 0.4, -0.2, 0.42);
      sign(p, 1.7, 0.5, 'Bunk', '', 0, 2.6, -0.4);
    }
  }
  monitorStand(g);
  researchLab(g, world);
  pads(g, world);
  // trophy shelf fills with the things you dig up
  {
    const p = new T.Group();
    p.position.set(0, 0.06, -8.3);
    g.add(p);
    for (const y of [0.75, 1.75]) shared.mk(p, shared.box(3.9, 0.08, 0.6), STEEL, 0, y, 0);
    for (const x of [-1.95, 1.95]) shared.mk(p, shared.box(0.1, 2, 0.6), shared.WHITE, x, 1, 0);
    kit(p, 'boxLarge', -2.35, 0, 0, 0.75, 0.2);
    kit(p, 'boxLong', 2.35, 0, 0, 0.75, PI / 2 - 0.2);
    sign(p, 2.6, 0.5, 'Lost property', '', 0, 2.95, -0.1);
  }
  // comms and solar
  shared.mk(g, shared.cyl(1.9, 2.2, 1, 20), 0x565b6b, 9, 0, -10);
  if (hasKit()) {
    kit(g, 'dishLarge', 9, 0.45, -10, 5, 0.6);
    kit(g, 'generatorLarge', 7.6, -0.08, -11.4, 1.5, 0.5);
    kit(g, 'tankLarge', 10.9, -0.12, -11.2, 1.7, 0.3);
  }
  kit(g, 'tankLarge', -12.1, -0.16, 11, 1.9, 0.4);
  kit(g, 'generator', -13.4, -0.18, 11, 2.6, PI / 2);
  if (!hasKit()) oldDish(g);
  for (const z of [9, 13]) {
    const p = shared.mk(g, shared.box(4.6, 0.08, 2.2), 0x1f3f78, -13, 1.5, z, {
      roughness: 0.2,
      metalness: 0.5,
    });
    p.rotation.x = 0.5;
    shared.mk(g, shared.cyl(0.08, 0.08, 2, 8), STEEL, -13, 0.5, z);
    for (let k = -2; k < 3; k++) {
      const q = shared.mk(g, shared.box(0.04, 0.1, 2.2), shared.WHITE, -13 + k * 0.92, 1.5, z);
      q.rotation.x = 0.5;
    }
  }
  return g;
}
