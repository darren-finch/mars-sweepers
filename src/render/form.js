// Flat, faceted shapes with small bevels, for people, story sets and rockets. It uses
// the same measurements as the Blender storyboards in tools/storyboards: metres, Z up,
// and everybody faces -Y. `stand` turns the finished thing to face +Z in the game.
//
// All shapes of one Form end up in a single mesh, painted on its corners.
import * as T from 'three';
import { noise } from '../world/biomes.js';
import { paintedMaterial } from './kit.js';
import { surface, tone } from './look.js';

const TAU = 2 * Math.PI;
const { PI, abs, atan2, cos, hypot, max, min, sign, sin } = Math;

// name: [colour, glow]. Lamps shine by themselves.
const PAINT = {
  cream: [0xede4d6],
  wall: [0xe6dac6],
  white: [0xf6f1e8],
  rust: [0xb8492a],
  orange: [0xd0602f],
  ink: [0x33232a],
  steel: [0x8c8a8c],
  gray: [0x5c5759],
  dark: [0x2a2528],
  blue: [0x2a78bd],
  navy: [0x24425f],
  work: [0x3e6e98],
  yellow: [0xf0b52f],
  straw: [0xd9b36a],
  wood: [0x9b6a43],
  darkwood: [0x67412e],
  skin: [0xd29a73],
  hair: [0x6b5344],
  trousers: [0x51444b],
  paper: [0xf8f4ea],
  leaf: [0x5d8752],
  tileA: [0xbdb1a2],
  tileB: [0xa59a8e],
  carpet: [0x7a4a3e],
  rug: [0x9c5640],
  officedust: [0x79726a],
  officedust2: [0x8a8278],
  dust: [0xbe7b52],
  dust2: [0xb26f47],
  rock: [0x87483a],
  mesa: [0xa9664a],
  bare: [0x7e6a68],
  bare2: [0x8b7571],
  slab: [0x6b6467],
  smoke: [0xd9bfa6],
  sea: [0x2f6fa6],
  land: [0x6c9a57],
  ice: [0xf3f6f5],
  plan: [0x1f5f9e, 0.1],
  planline: [0xe8f4ff, 0.4],
  lamp: [0x3fa4ff, 1.9],
  eye: [0x4db0ff, 1.7],
  warm: [0xffd9a0, 1.9],
  panel: [0xfff3df, 1.5],
  screen: [0x9fe0c8, 0.9],
  redlamp: [0xff6a3c, 2],
  headlamp: [0xf6fbff, 2],
  flame: [0xff8a2a, 2.4],
  flamecore: [0xffe08a, 3.2],
  towerA: [0x7d6a74],
  towerB: [0x9a7c78],
  towerlit: [0xffcf8a, 1.1],
  // Glass keeps its own shiny material.
  visor: [0x121b22],
  glass: [0x1b2b36],
};
const GLASS = new Set(['visor', 'glass']);

const colours = new Map();
function colourOf(paint) {
  if (!colours.has(paint)) {
    const [hex, glow = 0] = typeof paint === 'number' ? [tone(paint)] : PAINT[paint];
    const c = new T.Color(hex);
    const lamp = c.clone().multiplyScalar(glow);
    if (!glow && typeof paint === 'string') {
      // Warm light pushes flat paint towards neon, so it starts out dustier.
      const grey = 0.21 * c.r + 0.72 * c.g + 0.07 * c.b;
      c.lerp(new T.Color(grey, grey, grey), 0.27).multiplyScalar(0.8);
    }
    colours.set(paint, { c, lamp });
  }
  return colours.get(paint);
}

let paint, shine;
const paints = () => (paint ??= paintedMaterial(0));
const glass = () =>
  (shine ??= surface(new T.MeshStandardMaterial({ color: 0x141e26, roughness: 0.12, metalness: 0.4 })));

const vec = p => (p.isVector3 ? p : new T.Vector3(...p));
const spin = ([x, y, z]) => new T.Matrix4().makeRotationFromEuler(new T.Euler(x, y, z, 'ZYX'));
export const place = (at = [0, 0, 0], turn = 0) =>
  (typeof turn === 'number' ? new T.Matrix4().makeRotationZ(turn) : spin(turn)).setPosition(vec(at));
export const axes = (at, x, y, z) =>
  new T.Matrix4()
    .makeBasis(vec(x).clone().normalize(), vec(y).clone().normalize(), vec(z).clone().normalize())
    .setPosition(vec(at));

// A frame whose Z runs along a direction, with Y as near to straight up as it can be.
export function along(way) {
  const z = vec(way).clone().normalize();
  const y = new T.Vector3(0, 0, 1).addScaledVector(z, -z.z);
  if (y.lengthSq() < 1e-6) y.set(0, 1, 0);
  y.normalize();
  return axes([0, 0, 0], y.clone().cross(z), y, z);
}

export class Form {
  constructor({ matrix = new T.Matrix4(), store = null, object = null } = {}) {
    this.matrix = matrix;
    this.store = store ?? { painted: [], shiny: [], extras: [], joints: [] };
    this.object = object ?? new T.Group();
  }
  // Another set of axes. Its shapes still belong to the same mesh.
  at(where, turn) {
    const local = where?.isMatrix4 ? where : place(where, turn);
    return new Form({
      matrix: this.matrix.clone().multiply(local),
      store: this.store,
      object: this.object,
    });
  }
  // A part that moves by itself. `object` can be turned later, in these same axes.
  joint(where = [0, 0, 0], turn = 0) {
    const part = new Form();
    (where.isMatrix4 ? where : place(where, turn)).decompose(
      part.object.position,
      part.object.quaternion,
      part.object.scale,
    );
    this.store.joints.push(part);
    this.object.add(part.object);
    return part;
  }

  // Faces are lists of corners. `out` gives a point each face should look away from.
  // `pick` can choose another paint for each face.
  mesh(color, points, faces, { out, pick, both = false } = {}) {
    const list = GLASS.has(color) ? this.store.shiny : this.store.painted;
    const p = points.map(q => vec(q).clone().applyMatrix4(this.matrix));
    const away =
      out &&
      ((f, i) =>
        vec(typeof out === 'function' ? out(f, i) : out)
          .clone()
          .applyMatrix4(this.matrix));
    const u = new T.Vector3(),
      v = new T.Vector3(),
      n = new T.Vector3();
    faces.forEach((face, index) => {
      const { c, lamp } = colourOf(
        pick
          ? pick(
              face.map(i => vec(points[i])),
              index,
            )
          : color,
      );
      for (let k = 1; k + 1 < face.length; k++) {
        const tri = [p[face[0]], p[face[k]], p[face[k + 1]]];
        n.crossVectors(u.subVectors(tri[1], tri[0]), v.subVectors(tri[2], tri[0]));
        if (n.lengthSq() < 1e-16) continue;
        n.normalize();
        if (away) {
          const from = away(face, index);
          if (n.dot(v.copy(tri[0]).add(tri[1]).add(tri[2]).divideScalar(3).sub(from)) < 0) {
            tri.reverse();
            n.negate();
          }
        }
        for (const q of tri) list.push(q.x, q.y, q.z, n.x, n.y, n.z, c.r, c.g, c.b, lamp.r, lamp.g, lamp.b);
        if (both)
          for (const q of tri.slice().reverse())
            list.push(q.x, q.y, q.z, -n.x, -n.y, -n.z, c.r, c.g, c.b, lamp.r, lamp.g, lamp.b);
      }
    });
    return this;
  }

  box(color, center, size, bevel = 0.012, rot = [0, 0, 0], top = [1, 1]) {
    const f = this.at(center, rot);
    const half = size.map(s => s / 2);
    const b = min(bevel, min(...size) * 0.3);
    const taper = ([x, y, z]) => {
      const t = z / size[2] + 0.5;
      return [x * (1 + (top[0] - 1) * t), y * (1 + (top[1] - 1) * t), z];
    };
    const points = [];
    const id = new Map();
    const corners = [0, 1, 2, 3, 4, 5, 6, 7].map(c => [0, 1, 2].map(k => (c & (1 << k) ? 1 : -1)));
    const plain = b < 0.0015;
    for (let axis = 0; axis < (plain ? 1 : 3); axis++)
      corners.forEach((s, c) => {
        id.set(`${axis}:${c}`, points.length);
        points.push(taper(s.map((v, k) => v * (half[k] - (plain || k === axis ? 0 : b)))));
      });
    const at = (axis, c) => id.get(`${plain ? 0 : axis}:${c}`);
    const faces = [];
    for (let axis = 0; axis < 3; axis++) {
      const [u, v] = [1 << (axis + 1) % 3, 1 << (axis + 2) % 3];
      for (const side of [0, 1 << axis]) faces.push([0, u, u | v, v].map(c => at(axis, side | c)));
      if (plain) continue;
      const [a, d] = [(axis + 1) % 3, (axis + 2) % 3];
      for (const c of [0, u, u | v, v]) {
        const end = c | (1 << axis);
        faces.push([at(a, c), at(a, end), at(d, end), at(d, c)]);
      }
    }
    if (!plain) for (let c = 0; c < 8; c++) faces.push([at(0, c), at(1, c), at(2, c)]);
    f.mesh(color, points, faces, { out: [0, 0, 0] });
    return this;
  }

  tube(color, a, b, r1, r2 = r1, sides = 8, bevel = 0) {
    const [from, to] = [vec(a), vec(b)];
    const way = to.clone().sub(from);
    const long = way.length();
    if (long < 1e-6) return this;
    const f = this.at(along(way).setPosition(from));
    const e = min(bevel, long * 0.3, max(r1, r2) * 0.3);
    f.loft(
      color,
      e > 0.001
        ? [
            [0, 0, 0, r1 - e, r1 - e],
            [0, 0, e, r1, r1],
            [0, 0, long - e, r2, r2],
            [0, 0, long, r2 - e, r2 - e],
          ]
        : [
            [0, 0, 0, r1, r1],
            [0, 0, long, r2, r2],
          ],
      sides,
    );
    return this;
  }

  // Rings are [x, y, z, radius x, radius y]. A higher power makes a squarer outline.
  loft(color, rings, sides = 12, power = 2, turn = 0.5) {
    const points = [];
    for (const [x, y, z, rx, ry] of rings)
      for (let i = 0; i < sides; i++) {
        const a = (TAU * (i + turn)) / sides;
        const [c, s] = [cos(a), sin(a)];
        points.push([x + sign(c) * abs(c) ** (2 / power) * rx, y + sign(s) * abs(s) ** (2 / power) * ry, z]);
      }
    const faces = [];
    for (let row = 0; row + 1 < rings.length; row++)
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides;
        faces.push([row * sides + i, row * sides + j, (row + 1) * sides + j, (row + 1) * sides + i]);
      }
    const walls = faces.length;
    faces.push(Array.from({ length: sides }, (_, i) => i));
    faces.push(Array.from({ length: sides }, (_, i) => points.length - sides + i));
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    const middle = mid(rings[0], rings.at(-1));
    return this.mesh(color, points, faces, {
      out: (_, i) => {
        if (i >= walls) return middle;
        const row = Math.floor(i / sides);
        return mid(rings[row], rings[row + 1]);
      },
    });
  }

  // A chunky frame around a round window.
  ring(color, center, radius, thick, depth, sides = 12, axis = 'y') {
    const points = [];
    const section = [
      [radius, -depth / 2],
      [radius + thick, -depth / 2],
      [radius + thick, depth / 2],
      [radius, depth / 2],
    ];
    const mids = [];
    for (const [r, d] of section)
      for (let i = 0; i < sides; i++) {
        const a = (TAU * (i + 0.5)) / sides;
        const put = (q, e) =>
          ({
            y: [cos(a) * q, e, sin(a) * q],
            x: [e, cos(a) * q, sin(a) * q],
            z: [cos(a) * q, sin(a) * q, e],
          })[axis].map((v, k) => v + center[k]);
        points.push(put(r, d));
        if (mids.length < sides) mids.push(put(radius + thick / 2, 0));
      }
    const faces = [];
    for (let k = 0; k < 4; k++)
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides;
        const n = (k + 1) % 4;
        faces.push([k * sides + i, k * sides + j, n * sides + j, n * sides + i]);
      }
    return this.mesh(color, points, faces, {
      out: (_, i) => mids[i % sides].map((v, k) => (v + mids[((i % sides) + 1) % sides][k]) / 2),
    });
  }

  // A faceted ball: rocks, smoke, planets.
  blob(color, center, radius, seed = 0, rough = 0.16, detail = 2, pick) {
    const ball = new T.IcosahedronGeometry(1, { 1: 0, 2: 1, 3: 3, 4: 7, 5: 15 }[detail]);
    const { position } = ball.attributes;
    const size = Array.isArray(radius) ? radius : [radius, radius, radius];
    const points = [],
      faces = [];
    for (let i = 0; i < position.count; i++) {
      const p = [position.getX(i), position.getY(i), position.getZ(i)];
      const bump = 1 + rough * noise(seed + 11, ...p.map(v => v * 1.7)) * 2;
      points.push(p.map((v, k) => center[k] + v * size[k] * bump));
      if (i % 3 === 2) faces.push([i - 2, i - 1, i]);
    }
    ball.dispose();
    return this.mesh(color, points, faces, {
      out: center,
      pick:
        pick && (face => pick(face[0].clone().add(face[1]).add(face[2]).divideScalar(3).sub(vec(center)))),
    });
  }

  // Words on a clear sheet, facing -Y unless turned. Size is the height of the type.
  text(color, words, at, size, rot = [PI / 2, 0, 0], { bold = true, most = Infinity } = {}) {
    if (typeof OffscreenCanvas === 'undefined') return this;
    const font = `${bold ? 700 : 500} 96px "Barlow Condensed","Arial Narrow",sans-serif`;
    let canvas = new OffscreenCanvas(8, 8);
    let ctx = canvas.getContext('2d');
    ctx.font = font;
    canvas = new OffscreenCanvas(Math.ceil(ctx.measureText(words).width) + 16, 120);
    ctx = canvas.getContext('2d');
    Object.assign(ctx, { font, textAlign: 'center', textBaseline: 'middle' });
    const { c, lamp } = colourOf(color);
    ctx.fillStyle = `#${c.getHexString()}`;
    ctx.fillText(words, canvas.width / 2, 63);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    const material = new T.MeshStandardMaterial({
      map,
      transparent: true,
      roughness: 0.85,
      depthWrite: false,
    });
    if (lamp.r) Object.assign(material, { emissive: lamp, emissiveMap: map });
    // Long words shrink to fit `most` metres across.
    const fits = Math.min(1, (most * 96) / (size * ctx.measureText(words).width));
    const tall = (size * fits * 120) / 96;
    const sheet = new T.Mesh(new T.PlaneGeometry((tall * canvas.width) / canvas.height, tall), material);
    this.matrix.clone().multiply(place(at, rot)).decompose(sheet.position, sheet.quaternion, sheet.scale);
    sheet.receiveShadow = true;
    this.store.extras.push(sheet);
    return this;
  }

  // Any other three.js object, in these axes.
  add(object, at = [0, 0, 0], turn = 0) {
    this.matrix.clone().multiply(place(at, turn)).decompose(object.position, object.quaternion, object.scale);
    this.store.extras.push(object);
    return object;
  }

  done() {
    const { painted, shiny, extras, joints } = this.store;
    for (const [list, material] of [
      [painted, paints],
      [shiny, glass],
    ]) {
      if (!list.length) continue;
      const mesh = new T.Mesh(corners(list), material());
      mesh.castShadow = mesh.receiveShadow = true;
      this.object.add(mesh);
      list.length = 0;
    }
    for (const extra of extras.splice(0)) this.object.add(extra);
    for (const joint of joints) joint.done();
    return this.object;
  }
}

function corners(list) {
  const buffer = new T.InterleavedBuffer(new Float32Array(list), 12);
  const geometry = new T.BufferGeometry();
  const count = list.length / 12;
  ['position', 'normal', 'color', 'glow'].forEach((name, i) => {
    // Plain arrays, so other code can merge these with kit parts.
    const array = new Float32Array(3 * count);
    for (let n = 0; n < count; n++)
      for (let k = 0; k < 3; k++) array[3 * n + k] = buffer.array[12 * n + 3 * i + k];
    geometry.setAttribute(name, new T.BufferAttribute(array, 3));
  });
  geometry.setIndex(Array.from({ length: count }, (_, i) => i));
  return geometry;
}

// From Blender's axes to the game's: Z up becomes Y up, and -Y becomes +Z.
export function stand(form) {
  const upright = new T.Group();
  const inner = form.done();
  upright.add(inner);
  upright.inner = inner;
  upright.rotation.x = -PI / 2;
  const model = new T.Group();
  model.add(upright);
  return model;
}

// The turn that points someone's front, which is -Y, at a target.
export const facing = (at, target) => atan2(target[0] - at[0], at[1] - target[1]);
export const distance = (a, b) => hypot(a[0] - b[0], a[1] - b[1]);
export const free = model =>
  model.traverse(part => {
    part.geometry?.dispose();
    if (part.material?.map) {
      part.material.map.dispose();
      part.material.dispose();
    }
  });
