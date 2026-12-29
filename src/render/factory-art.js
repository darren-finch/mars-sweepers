import * as T from 'three';
import { BLUE, DARK, GLOW, RUST, STEEL, WHITE, YEL, box, cyl, machModel, mk, sph, tor } from './models.js';
import { cargoModel } from './belt-goods.js';
import { slots } from './belt-stream.js';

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

function junction(g, kind) {
  const color = { splitter: BLUE, merger: RUST, priority: YEL, filter: 0x469999, unloader: STEEL }[kind];
  mk(g, cyl(1.35, 1.5, 1, 8), WHITE, 0, 0.75);
  mk(g, cyl(1.42, 1.42, 0.19, 8), color, 0, 1.26);
  mk(g, cyl(0.78, 1, 0.4, 8), windowBlue, 0, 1.54);
  mk(g, cyl(0.45, 0.45, 0.08, 8), color, 0, 1.77);
  for (const lane of kind === 'unloader' ? [0, 3] : [0, 1, 3, 5]) {
    const port = new T.Group();
    g.add(port);
    port.rotation.y = (lane * PI) / 3;
    mk(port, box(0.97, 0.84, 0.72), color, 0, 0.87, 1.48);
    mk(port, box(0.78, 0.58, 0.1), DARK, 0, 0.86, 1.84);
    const sign = (kind === 'merger') === (lane === 3) ? 1 : -1;
    for (const s of [-1, 1])
      mk(port, box(0.1, 0.05, 0.4), WHITE, s * 0.13, 1.31, 1.56).rotation.y = -s * sign * 0.8;
  }
  if (kind === 'filter') {
    for (let i = 0; i < 5; i++) mk(g, box(1.05, 0.1, 0.08), STEEL, 0, 1.87, i * 0.19 - 0.38);
  } else if (kind === 'priority') {
    mk(g, cyl(0.14, 0.24, 0.52), YEL, 0, 2);
    mk(g, sph(0.11), WHITE, 0, 2.29, 0, GLOW);
  } else if (kind === 'unloader') {
    for (const x of [-0.63, 0.63]) mk(g, box(0.12, 1.9, 0.25), RUST, x, 1.2, 0);
    mk(g, box(1.55, 0.22, 0.5), YEL, 0, 2.13);
  }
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
  mk(g, cyl(1.95, 2.1, 0.28, 28), 0x565b6b, 0, 0.09);
  switch (kind) {
    case 'hub':
      mk(g, cyl(1.3, 1.5, 1.1), WHITE, 0, 0.75);
      mk(g, cyl(1.75, 1, 0.9), BLUE, 0, 1.75);
      band(g, 1.75, 2.2, WHITE);
      mk(g, cyl(1.65, 1.65, 0.03), DARK, 0, 2.2);
      break;
    case 'packager':
      // Dust drops through the funnel, is capped by the twin press and rolls out of the side.
      mk(g, box(2.5, 1.45, 1.9), WHITE, 0, 0.98);
      for (const [y, c] of [
        [0.33, DARK],
        [1.66, RUST],
      ])
        mk(g, box(2.58, 0.17, 1.98), c, 0, y);
      mk(g, box(1.62, 0.78, 0.08), windowBlue, -0.2, 1.12, 0.95);
      for (const x of [-0.72, -0.2, 0.32]) {
        mk(g, cyl(0.2, 0.2, 0.46, 12), 0xe55828, x, 1.1, 0.98);
        for (const y of [0.87, 1.33]) mk(g, cyl(0.22, 0.22, 0.07, 12), 0x19324a, x, y, 0.98);
      }
      mk(g, cyl(0.98, 0.42, 0.82), BLUE, -0.45, 2.12, -0.1);
      band(g, 0.97, 2.53, WHITE, -0.45, -0.1);
      mk(g, cyl(0.9, 0.9, 0.03), DARK, -0.45, 2.5, -0.1);
      for (const z of [-0.45, 0.35]) {
        mk(g, cyl(0.13, 0.13, 1.1, 10), STEEL, 0.88, 2.25, z);
        mk(g, cyl(0.2, 0.2, 0.3, 10), YEL, 0.88, 1.9, z);
      }
      mk(g, box(0.42, 0.2, 1.3), RUST, 0.88, 2.85, -0.05);
      mk(g, box(0.5, 0.86, 1), RUST, 1.42, 0.9, 0);
      mk(g, box(0.08, 0.62, 0.76), DARK, 1.68, 0.9, 0);
      for (let i = -2; i <= 2; i++) mk(g, box(0.14, 0.1, 0.03), i % 2 ? DARK : YEL, i * 0.14 + 0.9, 1.66, 1);
      break;
    case 'bridge':
      for (const x of [-1.6, 1.6]) {
        mk(g, box(0.35, 4.4, 0.65), BLUE, x, 2.2);
        for (const y of [1, 1.4, 3.7]) mk(g, box(0.37, 0.18, 0.68), WHITE, x, y);
      }
      mk(g, box(3.8, 0.26, 1.2), STEEL, 0, 4.35);
      mk(g, box(3.8, 0.12, 1.21), YEL, 0, 4.51);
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

// A unit span runs along +Z. Each installation stretches only the length.
function conveyor(tier) {
  const g = new T.Group();
  mk(g, box(1.04, 0.21, 1), DARK, 0, -0.1);
  for (const x of [-0.51, 0.51]) {
    mk(g, box(0.09, 0.3, 1), STEEL, x, 0);
    mk(g, box(0.1, 0.07, 1), paint[tier], x, 0.16);
  }
  // One spare repeat slides off the end while its twin enters at the start.
  // All installations of this Mk share these same moving vertices.
  for (let i = -1; i < slots; i++) {
    const z = (i + 0.5) / slots - 0.5;
    for (let j = -2; j <= 2; j++)
      mk(g, box(0.91, 0.04, 0.036), j ? 0x504c59 : 0x605968, 0, treadTop - 0.02, z + j * 0.04).name = 'tread';
    for (const s of [-1, 1]) {
      const arm = box(0.345, 0.012, 0.008);
      arm.applyMatrix4(new T.Matrix4().makeShear(0, -s * 0.055, 0, 0, 0, 0));
      mk(g, arm, YEL, s * 0.17, treadTop + 0.006, z).name = 'tread';
    }
  }
  return g;
}

export function moveTreads(geometry, phase) {
  const { start, rest } = geometry.userData.treads;
  const position = geometry.attributes.position;
  for (let i = 0; i < rest.length; i++)
    position.setZ(start + i, Math.max(-0.5, Math.min(0.5, rest[i] + phase / slots)));
  position.needsUpdate = true;
}

function model(kind, tier) {
  if (kind === 'belt') return conveyor(tier);
  const g = Object.hasOwn(original, kind) ? machModel(original[kind]) : extraModel(kind);
  // Recessed control box and a row of illuminated Mk indicators on the service side.
  const z = kind === 'hopper' ? 0.68 : 1.8;
  mk(g, box(1.02, 0.63, 0.46), STEEL, 0, 0.44, z - 0.17);
  mk(g, box(0.89, 0.42, 0.08), windowBlue, 0, 0.49, z + 0.07);
  for (let i = 0; i < 5; i++)
    mk(
      g,
      box(0.095, 0.19, 0.04),
      i < tier ? WHITE : DARK,
      (i - 2) * 0.155,
      0.5,
      z + 0.12,
      i < tier ? GLOW : undefined,
    );
  mk(g, box(1.05, 0.09, 0.52), paint[tier], 0, 0.79, z - 0.13);
  if (kind === 'kiln') {
    for (const y of [3.45, 4.04]) band(g, 0.38, y, STEEL);
    for (const x of [-0.56, 0.56]) mk(g, box(0.13, 1, 0.31), DARK, x, 0.85, 1.44);
  }
  if (kind === 'hopper') for (const x of [-0.52, 0.52]) mk(g, box(0.23, 0.14, 1.77), YEL, x, 1.96);
  return g;
}

// Bake the painted parts once. A whole row of identical machines is one draw,
// including the hot windows and indicator lights.
export function factoryGeometry(kind, tier = 1) {
  return bake(model(kind, tier));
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
  const treads = geometry.userData.treads;
  if (treads) {
    const pos = geometry.attributes.position;
    pos.setUsage(T.DynamicDrawUsage);
    treads.rest = new Float32Array(pos.count - treads.start);
    for (let i = 0; i < treads.rest.length; i++) treads.rest[i] = pos.getZ(treads.start + i);
    moveTreads(geometry, 0);
  }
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
