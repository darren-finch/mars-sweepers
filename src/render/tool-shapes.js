// Shapes for things seen from half a metre away: turned parts, bent bars, rounded blocks,
// cables and bristles. Rounder than the rest of the kit, but still made of flat facets.
import * as T from 'three';

const { PI, cos, max, min, sin } = Math;
const TAU = 2 * PI;
const ROUND = 18; // Sides of anything as thick as an arm.
const vec = p => new T.Vector3(...p);

function geometryOf(points, index) {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

// A part from a lathe. The profile is [radius, how far along], from the near end to the far
// end. Coming back again at a smaller radius makes it hollow.
export function turned(profile, sides = ROUND, axis = 'z') {
  const geometry = new T.LatheGeometry(
    profile.map(([r, y]) => new T.Vector2(max(r, 0), y)),
    sides,
  );
  if (axis === 'z') geometry.rotateX(PI / 2);
  if (axis === 'x') geometry.rotateZ(-PI / 2);
  return geometry;
}
// A plain rod or drum with its edges taken off, starting at zero.
export function drum(r1, r2, length, { sides = ROUND, axis = 'z', edge = 0.12 } = {}) {
  const e = min(length * 0.3, max(r1, r2) * edge);
  return turned(
    [
      [0, 0],
      [r1 - e, 0],
      [r1, e],
      [r2, length - e],
      [r2 - e, length],
      [0, length],
    ],
    sides,
    axis,
  );
}

// Several swept shapes in one geometry. `size(k)` is half the width and half the height at
// each point of a path, and `up` is what the height is measured along.
function sweepInto(points, index, path, size, { up = [0, 1, 0], outline, sides = 12, open = false }) {
  const spots = path.map(vec);
  const over = vec(up);
  const ring =
    outline ??
    Array.from({ length: sides }, (_, i) => [cos((TAU * (i + 0.5)) / sides), sin((TAU * (i + 0.5)) / sides)]);
  const n = ring.length;
  const start = points.length / 3;
  spots.forEach((spot, k) => {
    const way = spots[min(k + 1, spots.length - 1)]
      .clone()
      .sub(spots[max(k - 1, 0)])
      .normalize();
    const side = over.clone().cross(way).normalize();
    const top = way.clone().cross(side);
    const [w, h] = size(k);
    for (const [a, b] of ring) {
      const p = spot
        .clone()
        .addScaledVector(side, a * w)
        .addScaledVector(top, b * h);
      points.push(p.x, p.y, p.z);
    }
  });
  for (let k = 0; k + 1 < spots.length; k++)
    for (let i = 0; i < n; i++) {
      const [a, b] = [start + k * n + i, start + k * n + ((i + 1) % n)];
      index.push(a, b, b + n, a, b + n, a + n);
    }
  if (open) return;
  const last = start + (spots.length - 1) * n;
  for (let i = 1; i + 1 < n; i++) {
    index.push(start, start + i + 1, start + i);
    index.push(last, last + i, last + i + 1);
  }
}

// A bar bent along a path. A list of sizes gives one [half width, half height] per point.
export function bar(path, size, options = {}) {
  const points = [],
    index = [];
  const at = Array.isArray(size) ? k => (Array.isArray(size[k]) ? size[k] : size) : () => [size, size];
  sweepInto(points, index, path, at, options);
  return geometryOf(points, index);
}

// The outline of a rounded rectangle.
function rounded(w, d, r, steps = 3) {
  const list = [];
  for (let corner = 0; corner < 4; corner++)
    for (let i = 0; i <= steps; i++) {
      const a = ((corner + i / steps) * PI) / 2;
      const [sx, sz] = [
        [1, 1],
        [-1, 1],
        [-1, -1],
        [1, -1],
      ][corner];
      list.push([sx * (w / 2 - r) + cos(a) * r, sz * (d / 2 - r) + sin(a) * r]);
    }
  return list;
}
// A block with rounded corners and bevelled edges, around its middle. `top` narrows it.
export function block(w, h, d, { round = 0.3, edge = 0.14, top = [1, 1] } = {}) {
  const r = min(w, d) * round;
  const e = min(h, w, d) * edge;
  const points = [],
    faces = [];
  const levels = [
    [-h / 2, e],
    [-h / 2 + e, 0],
    [h / 2 - e, 0],
    [h / 2, e],
  ];
  let n = 0;
  for (const [y, inset] of levels) {
    const t = y / h + 0.5;
    const ring = rounded(w - 2 * inset, d - 2 * inset, max(r - inset, 0.001));
    n = ring.length;
    for (const [x, z] of ring) points.push(x * (1 + (top[0] - 1) * t), y, z * (1 + (top[1] - 1) * t));
  }
  for (let k = 0; k < 3; k++)
    for (let i = 0; i < n; i++) {
      const [a, b] = [k * n + i, k * n + ((i + 1) % n)];
      faces.push(a, b + n, b, a, a + n, b + n);
    }
  for (let i = 1; i + 1 < n; i++) {
    faces.push(0, i, i + 1);
    faces.push(3 * n, 3 * n + i + 1, 3 * n + i);
  }
  return geometryOf(points, faces);
}

// Bristles in tufts: gathered where they are set, and spread at the ends. Nothing is
// random, so a broom looks the same every time it is built.
export function tufts(
  { width, depth, columns, rows, top, tall, thick = 0.4, splay = 0.16 },
  only = () => true,
) {
  const points = [],
    index = [];
  const pitch = width / columns;
  for (let i = 0; i < columns; i++)
    for (let j = 0; j < rows; j++) {
      if (!only(i, j)) continue;
      const shake = k => (((i * 37 + j * 61 + k * 23) % 11) / 5 - 1) * pitch;
      const x = (i + 0.5 + (j % 2 ? 0.2 : -0.2)) * pitch - width / 2;
      const z = rows > 1 ? (j / (rows - 1) - 0.5) * depth : 0;
      const long = tall * (1 + 0.04 * (shake(3) / pitch));
      const end = [x + (x / width) * splay * tall + shake(1) * 0.16, z + (z / depth) * splay * tall];
      const middle = [(x * 2 + end[0]) / 3, (z * 2 + end[1]) / 3];
      const r = pitch * thick;
      sweepInto(
        points,
        index,
        [
          [x, top, z],
          [middle[0], top - long * 0.45, middle[1]],
          [end[0] + shake(2) * 0.1, top - long, end[1]],
        ],
        k =>
          [
            [r * 0.8, r * 0.8],
            [r, r],
            [r * 1.35, r * 1.25],
          ][k],
        { up: [0, 0, 1], sides: 5 },
      );
    }
  return geometryOf(points, index);
}

const curve = points => new T.CatmullRomCurve3(points.map(vec));
export const cable = (points, r = 0.008, steps = 6 * points.length, sides = 8) =>
  new T.TubeGeometry(curve(points), steps, r, sides);
// Where to put things along a cable: [place, direction].
export function alongCable(points, count) {
  const line = curve(points);
  return Array.from({ length: count }, (_, i) => {
    const t = (i + 0.5) / count;
    return [line.getPointAt(t), line.getTangentAt(t)];
  });
}
export const loop = (r, t, sides = 28) => new T.TorusGeometry(r, t, 8, sides);
export const ball = r => new T.IcosahedronGeometry(r, r > 0.1 ? 4 : 2);
// A hexagonal bolt head with a washer, standing up along an axis.
export const bolt = (r = 0.012, axis = 'y') =>
  turned(
    [
      [0, 0],
      [r * 1.35, 0],
      [r * 1.35, r * 0.25],
      [r, r * 0.25],
      [r, r * 0.8],
      [r * 0.8, r],
      [0, r],
    ],
    6,
    axis,
  );
