// Shapes that lie on the contractor. Everything is in the axes of one body part, as in
// cast.js: metres, Z up, front towards -Y, and the contractor's left is +X.
const { abs, cos, sign, sin, PI, max, min } = Math;

// The outline of the torso and the helmet: height, middle, half width, half depth.
const TORSO = {
  power: 2.6,
  rings: [
    [-0.02, 0, 0.185, 0.145],
    [0.14, -0.005, 0.215, 0.165],
    [0.3, 0, 0.24, 0.17],
    [0.4, 0, 0.17, 0.135],
    [0.46, 0, 0.17, 0.16],
  ],
};
const HELMET = {
  power: 2,
  rings: [
    [-0.01, 0, 0.15, 0.15],
    [0.07, 0, 0.195, 0.195],
    [0.18, 0, 0.212, 0.216],
    [0.29, 0, 0.185, 0.195],
    [0.37, 0, 0.11, 0.12],
    [0.39, 0, 0.04, 0.05],
  ],
};
// The outside of the belt, which the hips never reach past.
const HIPS = {
  power: 2.6,
  rings: [
    [-0.1, 0, 0.2, 0.158],
    [0.12, 0, 0.203, 0.161],
  ],
};
const THIGH = {
  power: 2.3,
  rings: [
    [-0.35, 0, 0.082, 0.09],
    [-0.18, 0, 0.1, 0.108],
    [0.02, 0, 0.112, 0.118],
  ],
};

// A place on the body. Angles go round from straight ahead: 0.25 is a quarter turn to
// the contractor's left. `lift` is how far above the cloth.
function on({ power, rings }, turn, z, lift) {
  let k = 0;
  while (k < rings.length - 2 && z > rings[k + 1][0]) k++;
  const [a, b] = [rings[k], rings[k + 1]];
  const t = max(0, min(1, (z - a[0]) / (b[0] - a[0])));
  const [y, rx, ry] = [1, 2, 3].map(i => a[i] + (b[i] - a[i]) * t);
  const angle = (turn - 0.25) * 2 * PI;
  const [c, s] = [cos(angle), sin(angle)];
  return [
    sign(c) * abs(c) ** (2 / power) * (rx + lift),
    y + sign(s) * abs(s) ** (2 / power) * (ry + lift),
    z,
  ];
}
export const onTorso = (turn, z, lift = 0.012) => on(TORSO, turn, z, lift);
export const onHelmet = (turn, z, lift = 0.01) => on(HELMET, turn, z, lift);

// The middle of the helmet is 0.18 m up. How far its skin is from there in a direction.
const MIDDLE = 0.18;
function within(x, y, high) {
  const { rings } = HELMET;
  if (high >= rings[rings.length - 1][0]) return false;
  let k = 0;
  while (k < rings.length - 2 && high > rings[k + 1][0]) k++;
  const [a, b] = [rings[k], rings[k + 1]];
  const t = max(0, (high - a[0]) / (b[0] - a[0]));
  const rx = a[2] + (b[2] - a[2]) * t;
  const ry = a[3] + (b[3] - a[3]) * t;
  return (x / rx) ** 2 + (y / ry) ** 2 < 1;
}
function reachOf(x, y, z) {
  let [near, far] = [0, 0.4];
  for (let i = 0; i < 16; i++) {
    const middle = (near + far) / 2;
    if (within(x * middle, y * middle, MIDDLE + z * middle)) near = middle;
    else far = middle;
  }
  return near;
}
// How far a place is above the helmet. Below zero is inside it.
export function aboveHelmet([x, y, z]) {
  const far = Math.hypot(x, y, z - MIDDLE);
  return far - reachOf(x / far, y / far, (z - MIDDLE) / far);
}
// Moves a place straight out until it is at least `lift` above the helmet.
export function clearOfHelmet(at, lift) {
  // Most places are clear, and one look settles that.
  const far = Math.hypot(at[0], at[1], at[2] - MIDDLE);
  const s = 1 - lift / far;
  if (s > 0 && !within(at[0] * s, at[1] * s, MIDDLE + (at[2] - MIDDLE) * s)) return at;
  const short = lift - aboveHelmet(at);
  if (short <= 0) return at;
  const grow = 1 + short / far;
  at[0] *= grow;
  at[1] *= grow;
  at[2] = MIDDLE + (at[2] - MIDDLE) * grow;
  return at;
}
export const onHips = (turn, z, lift = 0.012) => on(HIPS, turn, z, lift);
export const onThigh = (turn, z, lift = 0.012) => on(THIGH, turn, z, lift);

// Joins rows of points into a sheet with two sides.
export function sheet(f, color, rows) {
  const n = rows[0].length;
  const faces = [];
  for (let row = 0; row + 1 < rows.length; row++)
    for (let i = 0; i + 1 < n; i++)
      faces.push([row * n + i, row * n + i + 1, (row + 1) * n + i + 1, (row + 1) * n + i]);
  f.mesh(color, rows.flat(), faces, { both: true });
  return f;
}

// Heights where an outline above changes direction. Cloth has to bend there too.
const BENDS = [...TORSO.rings, ...HELMET.rings, ...THIGH.rings].map(([z]) => z);
function bent(rows) {
  const all = [rows[0]];
  for (let i = 0; i + 1 < rows.length; i++) {
    const [a, b] = [rows[i], rows[i + 1]];
    const within = BENDS.filter(z => (z - a[0]) * (z - b[0]) < -1e-6).sort((p, q) => (p - q) * (b[0] - a[0]));
    for (const z of within) all.push(a.map((v, k) => v + ((b[k] - v) * (z - a[0])) / (b[0] - a[0])));
    all.push(b);
  }
  return all;
}

// Cloth laid over the body. `rows` are [height, half width in turns, lift].
export function drape(f, color, place, rows, { steps = 8, middle = 0 } = {}) {
  return sheet(
    f,
    color,
    bent(rows).map(([z, half, lift]) =>
      Array.from({ length: steps + 1 }, (_, i) => place(middle + half * ((2 * i) / steps - 1), z, lift)),
    ),
  );
}

// A ribbon over the body between two [turn, height] ends.
export function ribbon(f, color, place, [from, low], [to, high], width, { lift = 0.014, steps = 9 } = {}) {
  const edge = side =>
    Array.from({ length: steps + 1 }, (_, i) => {
      const t = i / steps;
      return place(from + (to - from) * t, low + (high - low) * t + side * width, lift);
    });
  return sheet(f, color, [edge(-0.5), edge(0.5)]);
}

// Points along the body, for things that hang on it.
export const spots = (n, make) => Array.from({ length: n }, (_, i) => make(n > 1 ? i / (n - 1) : 0, i));

// The brim of a hat: a flat ring that can droop. `reach(turn)` gives its width.
export function brim(
  f,
  color,
  { inner, outer, z, drop = () => 0, from = 0, to = 1, steps = 14, thick = 0.012 },
) {
  const row = (r, height) =>
    Array.from({ length: steps + 1 }, (_, i) => {
      const turn = from + ((to - from) * i) / steps;
      const angle = (turn - 0.25) * 2 * PI;
      const reach = typeof r === 'function' ? r(turn) : r;
      return [cos(angle) * reach, sin(angle) * reach, height(turn)];
    });
  const edge = turn => z - drop(turn);
  const rows = [
    row(inner, () => z),
    row(outer, edge),
    row(outer, turn => edge(turn) - thick),
    row(inner, () => z - thick),
  ];
  return sheet(f, color, rows);
}

// A flat plate cut to an outline of [across, up], standing on edge.
export function plate(f, color, outline, thick) {
  const n = outline.length;
  const points = [-1, 1].flatMap(side => outline.map(([x, z]) => [x, (side * thick) / 2, z]));
  const faces = [outline.map((_, k) => k), outline.map((_, k) => n + k)];
  outline.forEach((_, k) => faces.push([k, (k + 1) % n, n + ((k + 1) % n), n + k]));
  const middle = [0, 1].map(k => outline.reduce((sum, p) => sum + p[k], 0) / n);
  return f.mesh(color, points, faces, { out: [middle[0], 0, middle[1]] });
}

// A string of short tubes through a list of points.
export function rope(f, color, points, radius, sides = 6) {
  for (let i = 0; i + 1 < points.length; i++) {
    const [a, b] = [points[i], points[i + 1]];
    // A little overlap hides the gap on the outside of each bend.
    const longer = b.map((v, k) => v + (v - a[k]) * 0.12);
    f.tube(color, a, longer, radius, radius, sides);
  }
  return f;
}
