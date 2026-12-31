// Convex solids, shared by the picture and the simulation. A rock is drawn from these
// shapes and stops people with the very same ones, so the two can never disagree.
// Metres in the solid's own axes: y is up.

const TOLERANCE = 0.012; // Shapes measured from models are rounded to a centimetre.
const LEVEL = 0.03; // A face leaning less than this is a wall, not a floor or a ceiling.

// The faces of the smallest convex shape around some points. Only run once for each kind
// of shape, on a few dozen points, so the plain way is quick enough.
export function hullOf(source, tolerance = 1e-5) {
  const points = [];
  for (const p of source)
    if (!points.some(q => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < tolerance + 1e-6))
      points.push(p);
  const planes = [];
  const n = points.length;
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++)
      for (let k = j + 1; k < n; k++) {
        const [a, b, c] = [points[i], points[j], points[k]];
        const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
        const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        const w = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const long = Math.hypot(...w);
        // Three points nearly in a line say nothing about which way a face looks.
        if (long < 1e-5 + 4 * tolerance * Math.max(Math.hypot(...u), Math.hypot(...v))) continue;
        for (const s of [1, -1]) {
          const [x, y, z] = w.map(q => (q * s) / long);
          const at = x * a[0] + y * a[1] + z * a[2];
          let most = -Infinity;
          for (const p of points) {
            most = Math.max(most, x * p[0] + y * p[1] + z * p[2]);
            if (most > at + tolerance) break;
          }
          if (most > at + tolerance) continue;
          const known = planes.some(
            q => q[0] * x + q[1] * y + q[2] * z > 0.9998 && Math.abs(q[3] - most) < 2 * tolerance + 1e-6,
          );
          if (!known) planes.push([x, y, z, most]);
        }
      }
  const on = (p, [x, y, z, d]) => x * p[0] + y * p[1] + z * p[2] > d - 2 * tolerance - 1e-6;
  const faces = planes.map(plane => points.flatMap((p, i) => (on(p, plane) ? [i] : [])));
  const touching = points.map((_, i) => new Set(faces.flatMap((f, k) => (f.includes(i) ? [k] : []))));
  const edges = [];
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      let shared = 0;
      for (const k of touching[i]) if (touching[j].has(k)) shared++;
      if (shared > 1) edges.push([i, j]);
    }
  return { points, planes, faces, edges };
}

// Three corners for every triangle, facing outward, ready to be drawn.
export function hullTriangles({ points, planes, faces }) {
  const out = [];
  faces.forEach((face, k) => {
    const [x, y, z] = planes[k];
    const middle = [0, 1, 2].map(d => face.reduce((sum, i) => sum + points[i][d], 0) / face.length);
    const u = Math.abs(y) < 0.9 ? [z, 0, -x] : [0, -z, y];
    const v = [y * u[2] - z * u[1], z * u[0] - x * u[2], x * u[1] - y * u[0]];
    const turn = i => {
      const p = points[i].map((q, d) => q - middle[d]);
      return Math.atan2(p[0] * v[0] + p[1] * v[1] + p[2] * v[2], p[0] * u[0] + p[1] * u[1] + p[2] * u[2]);
    };
    const ring = face.toSorted((a, b) => turn(a) - turn(b));
    for (let i = 1; i + 1 < ring.length; i++) out.push(points[ring[0]], points[ring[i]], points[ring[i + 1]]);
  });
  return out;
}

// The outline around some flat points, anticlockwise. Numbers come in pairs: x, z.
function outline(flat) {
  const n = flat.length / 2;
  if (n < 3) return flat;
  const order = Array.from({ length: n }, (_, i) => i);
  order.sort((a, b) => flat[2 * a] - flat[2 * b] || flat[2 * a + 1] - flat[2 * b + 1]);
  const ring = [];
  for (const way of [1, -1]) {
    const floor = ring.length;
    for (let k = 0; k < n; k++) {
      const i = order[way > 0 ? k : n - 1 - k];
      const [x, z] = [flat[2 * i], flat[2 * i + 1]];
      while (ring.length >= floor + 4) {
        const at = ring.length;
        const cross =
          (ring[at - 2] - ring[at - 4]) * (z - ring[at - 3]) -
          (ring[at - 1] - ring[at - 3]) * (x - ring[at - 4]);
        if (cross > 1e-9) break;
        ring.length = at - 2;
      }
      ring.push(x, z);
    }
    ring.length -= 2;
  }
  return ring;
}

// One shape put somewhere: scaled, tilted about z, then turned about y, like the picture.
export function placed(shape, { x = 0, y = 0, z = 0, w = 1, h = 1, d = 1, yaw = 0, tilt = 0 } = {}) {
  const [ct, st, cy, sy] = [Math.cos(tilt), Math.sin(tilt), Math.cos(yaw), Math.sin(yaw)];
  const turned = (a, b, c) => {
    const across = a * ct - b * st;
    return [across * cy + c * sy, a * st + b * ct, c * cy - across * sy];
  };
  const points = shape.points.map(p => {
    const q = turned(p[0] * w, p[1] * h, p[2] * d);
    return [q[0] + x, q[1] + y, q[2] + z];
  });
  const planes = shape.planes.map(([a, b, c], k) => {
    const n = turned(a / w, b / h, c / d);
    const long = Math.hypot(...n);
    const p = points[shape.faces[k][0]];
    const [nx, ny, nz] = n.map(v => v / long);
    return [nx, ny, nz, nx * p[0] + ny * p[1] + nz * p[2]];
  });
  return pieceOf(points, planes, shape.edges);
}

// What the collision code asks about: a footprint, the faces above and below, and bounds.
export function pieceOf(points, planes, edges) {
  let [lo, hi] = [Infinity, -Infinity];
  const flat = [];
  for (const [x, y, z] of points) {
    lo = Math.min(lo, y);
    hi = Math.max(hi, y);
    flat.push(x, z);
  }
  const foot = outline(flat);
  let [x, z] = [0, 0];
  for (let i = 0; i < foot.length; i += 2) {
    x += (2 * foot[i]) / foot.length;
    z += (2 * foot[i + 1]) / foot.length;
  }
  let reach = 0;
  for (let i = 0; i < foot.length; i += 2) reach = Math.max(reach, Math.hypot(foot[i] - x, foot[i + 1] - z));
  return {
    points,
    edges,
    foot,
    over: planes.filter(p => p[1] > LEVEL),
    under: planes.filter(p => p[1] < -LEVEL),
    lo,
    hi,
    x,
    z,
    reach,
  };
}
export function pieceFrom(points) {
  const { planes, edges, points: kept } = hullOf(points, TOLERANCE);
  return pieceOf(kept, planes, edges);
}

// The height of the top, or the underside, at a place inside the footprint.
export function topAt({ over, hi, lo }, x, z) {
  let y = hi;
  for (const [a, b, c, d] of over) y = Math.min(y, (d - a * x - c * z) / b);
  return Math.max(y, lo);
}
export function lowAt({ under, hi, lo }, x, z) {
  let y = lo;
  for (const [a, b, c, d] of under) y = Math.max(y, (d - a * x - c * z) / b);
  return Math.min(y, hi);
}

// The outline of whatever lies between two heights, or null if nothing does.
export function slice(piece, y0, y1) {
  if (piece.lo >= y1 || piece.hi <= y0) return null;
  if (piece.lo >= y0 && piece.hi <= y1) return piece.foot;
  const { points, edges } = piece;
  const flat = [];
  for (const [x, y, z] of points) if (y > y0 && y < y1) flat.push(x, z);
  for (const [i, j] of edges) {
    const [a, b] = [points[i], points[j]];
    for (const y of [y0, y1]) {
      if (a[1] < y === b[1] < y) continue;
      const t = (y - a[1]) / (b[1] - a[1]);
      flat.push(a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t);
    }
  }
  return flat.length ? outline(flat) : null;
}

// How far a place is from an outline, below zero inside, and the way out. The answer is
// written into one shared object, because this runs for everything near every contractor.
export const gap = { d: 0, x: 0, z: 0 };
export function gapTo(ring, x, z) {
  const n = ring.length;
  let nearest = Infinity,
    deepest = -Infinity,
    [ox, oz, ix, iz] = [1, 0, 1, 0];
  for (let i = 0; i < n; i += 2) {
    const j = (i + 2) % n;
    const [ax, az] = [ring[i], ring[i + 1]];
    const [ux, uz] = [ring[j] - ax, ring[j + 1] - az];
    const long = Math.hypot(ux, uz);
    const t = long ? Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (long * long))) : 0;
    const [dx, dz] = [x - ax - ux * t, z - az - uz * t];
    const far = Math.hypot(dx, dz);
    if (far < nearest) {
      nearest = far;
      if (far > 1e-9) [ox, oz] = [dx / far, dz / far];
    }
    if (long < 1e-9) continue;
    const out = ((x - ax) * uz - (z - az) * ux) / long;
    if (out > deepest) [deepest, ix, iz] = [out, uz / long, -ux / long];
  }
  if (n >= 6 && deepest <= 0) [gap.d, gap.x, gap.z] = [deepest, ix, iz];
  else [gap.d, gap.x, gap.z] = [nearest, ox, oz];
  return gap;
}
