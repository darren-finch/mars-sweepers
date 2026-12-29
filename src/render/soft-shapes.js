// Boxes and drums with a small bevel on every edge. Each face keeps its own flat
// normals and the bevel blends between them, so edges catch the light. A soft box
// has the same 24 corners as a plain one.
import * as T from 'three';

const { PI, cos, max, min, sin } = Math;
const SHARE = 0.17; // Of the thinnest side.
const WIDEST = 0.055; // Metres.
const THIN = 0.1; // Anything finer stays sharp: nobody would see it.

function solid(position, normal, faces) {
  const index = [];
  const at = i => position.slice(3 * i, 3 * i + 3);
  // Every shape here is convex around its middle, so outward is away from it.
  for (const face of faces)
    for (let i = 1; i + 1 < face.length; i++) {
      const [a, b, c] = [face[0], face[i], face[i + 1]].map(at);
      const u = b.map((v, k) => v - a[k]),
        v = c.map((w, k) => w - a[k]);
      const out =
        (u[1] * v[2] - u[2] * v[1]) * (a[0] + b[0] + c[0]) +
        (u[2] * v[0] - u[0] * v[2]) * (a[1] + b[1] + c[1]) +
        (u[0] * v[1] - u[1] * v[0]) * (a[2] + b[2] + c[2]);
      index.push(face[0], ...(out < 0 ? [face[i + 1], face[i]] : [face[i], face[i + 1]]));
    }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new T.Float32BufferAttribute(normal, 3));
  geometry.setIndex(index);
  return geometry;
}

export function softBox(width, height, depth) {
  const size = [width, height, depth];
  const thin = min(...size);
  if (thin < THIN) return new T.BoxGeometry(width, height, depth);
  const bevel = min(WIDEST, thin * SHARE);
  const position = [],
    normal = [];
  const corner = new Map();
  for (let axis = 0; axis < 3; axis++)
    for (let c = 0; c < 8; c++) {
      const signs = [0, 1, 2].map(k => (c & (1 << k) ? 1 : -1));
      corner.set(`${axis}:${c}`, position.length / 3);
      position.push(...signs.map((s, k) => s * (size[k] / 2 - (k === axis ? 0 : bevel))));
      normal.push(...signs.map((s, k) => (k === axis ? s : 0)));
    }
  const id = (axis, c) => corner.get(`${axis}:${c}`);
  const faces = [];
  for (let axis = 0; axis < 3; axis++) {
    const [u, v] = [1 << (axis + 1) % 3, 1 << (axis + 2) % 3];
    for (const side of [0, 1 << axis]) faces.push([0, u, u | v, v].map(c => id(axis, side | c)));
    // The bevels along this axis join the two other faces.
    const [a, b] = [(axis + 1) % 3, (axis + 2) % 3];
    for (const c of [0, u, u | v, v]) {
      const end = c | (1 << axis);
      faces.push([id(a, c), id(a, end), id(b, end), id(b, c)]);
    }
  }
  for (let c = 0; c < 8; c++) faces.push([id(0, c), id(1, c), id(2, c)]);
  return solid(position, normal, faces);
}

export function softDrum(top, bottom, height, sides = 20) {
  if (sides < 12 || height < THIN || max(top, bottom) < THIN)
    return new T.CylinderGeometry(top, bottom, height, sides);
  const position = [],
    normal = [];
  const slope = (bottom - top) / height;
  const lean = 1 / Math.hypot(1, slope);
  const ends = [
    [top, 1],
    [bottom, -1],
  ].map(([radius, up]) => {
    const bevel = min(WIDEST, height * SHARE, radius * SHARE);
    const start = position.length / 3;
    const side = radius + up * slope * bevel; // Stay on the taper.
    for (let i = 0; i < sides; i++) {
      const a = (i * 2 * PI) / sides;
      position.push(sin(a) * side, up * (height / 2 - bevel), cos(a) * side);
      normal.push(sin(a) * lean, slope * lean, cos(a) * lean);
      position.push(sin(a) * (radius - bevel), (up * height) / 2, cos(a) * (radius - bevel));
      normal.push(0, up, 0);
    }
    return start;
  });
  const faces = [];
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    faces.push([ends[0] + 2 * i, ends[0] + 2 * j, ends[1] + 2 * j, ends[1] + 2 * i]);
    for (const end of ends) faces.push([end + 2 * i, end + 2 * j, end + 2 * j + 1, end + 2 * i + 1]);
  }
  for (const end of ends) faces.push(Array.from({ length: sides }, (_, i) => end + 2 * i + 1));
  return solid(position, normal, faces);
}
