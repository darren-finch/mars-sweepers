// The dual of a subdivided icosahedron. Only the 20 original faces need topology
// tables. Number vertices first, then shared edge interiors, then face interiors.
const vertices = [[0, 1, 0]];
const faces = [];
const edges = [];
const edgeIndex = new Int8Array(12 * 12).fill(-1);
const turns = Array.from({ length: 12 }, () => new Map());

function cross([x, y, z], [u, v, w]) {
  return [y * w - z * v, z * u - x * w, x * v - y * u];
}

function dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

for (let i = 0; i < 10; i++) {
  const angle = (((i % 5) + (i < 5 ? 0 : 0.5)) * 2 * Math.PI) / 5;
  const h = 1 / Math.sqrt(5);
  vertices.push([2 * h * Math.cos(angle), i < 5 ? h : -h, 2 * h * Math.sin(angle)]);
}
vertices.push([0, -1, 0]);

function addFace(a, b, c) {
  if (dot(vertices[a], cross(vertices[b], vertices[c])) < 0) [b, c] = [c, b];
  const face = [a, b, c];
  for (let k = 0; k < 3; k++) {
    const from = face[k],
      to = face[(k + 1) % 3];
    turns[from].set(to, face[(k + 2) % 3]);
    if (edgeIndex[12 * from + to] < 0) {
      edgeIndex[12 * from + to] = edgeIndex[12 * to + from] = edges.length;
      edges.push({ a: Math.min(from, to), b: Math.max(from, to) });
    }
    const edge = edges[edgeIndex[12 * from + to]];
    edge[from === edge.a ? 'left' : 'right'] = { face: faces.length, rotation: k };
  }
  faces.push(face);
}

for (let i = 0; i < 5; i++) {
  const j = (i + 1) % 5;
  addFace(0, 1 + i, 1 + j);
  addFace(1 + i, 1 + j, 6 + i);
  addFace(6 + i, 6 + j, 1 + j);
  addFace(11, 6 + i, 6 + j);
}

function edgeVertex(F, a, b, t) {
  if (t === 0) return a;
  if (t === F) return b;
  return 12 + edgeIndex[12 * a + b] * (F - 1) + (a < b ? t : F - t) - 1;
}

function rowStart(F, i) {
  return ((i - 1) * (2 * F - i - 2)) / 2;
}

// Face coordinates are barycentric weights (F-i-j, i, j), counterclockwise
// when viewed from outside. An edge has the same ids from either face.
export function triangle(grid, face, i, j) {
  const F = grid.F;
  const v = faces[face];
  if (i === 0) return edgeVertex(F, v[0], v[2], j);
  if (j === 0) return edgeVertex(F, v[0], v[1], i);
  if (i + j === F) return edgeVertex(F, v[1], v[2], j);
  return 12 + 30 * (F - 1) + face * (((F - 1) * (F - 2)) / 2) + rowStart(F, i) + j - 1;
}

function across(grid, side, t) {
  // Step one row off an edge into its adjoining face, in that face's local frame.
  if (side.rotation === 0) return triangle(grid, side.face, t, 1);
  if (side.rotation === 1) return triangle(grid, side.face, grid.F - t - 1, t);
  return triangle(grid, side.face, 1, grid.F - t - 1);
}

export function neighbours(grid, id, out = []) {
  const F = grid.F;
  if (id < 12) {
    const turn = turns[id];
    let next = turn.keys().next().value;
    out.length = 5;
    for (let i = 0; i < 5; i++) {
      out[i] = edgeVertex(F, id, next, 1);
      next = turn.get(next);
    }
    return out;
  }

  out.length = 6;
  const interior = id - 12 - 30 * (F - 1);
  if (interior < 0) {
    const { a, b, left, right } = edges[Math.floor((id - 12) / (F - 1))];
    const t = ((id - 12) % (F - 1)) + 1;
    out[0] = edgeVertex(F, a, b, t + 1);
    out[1] = across(grid, left, t);
    out[2] = across(grid, left, t - 1);
    out[3] = edgeVertex(F, a, b, t - 1);
    out[4] = across(grid, right, F - t);
    out[5] = across(grid, right, F - t - 1);
    return out;
  }

  const perFace = ((F - 1) * (F - 2)) / 2;
  const face = Math.floor(interior / perFace);
  const offset = interior % perFace;
  // Invert the triangular row offsets without a per-region lookup table.
  const width = 2 * F - 3;
  const i = 1 + Math.floor((width - Math.sqrt(width * width - 8 * offset)) / 2);
  const j = offset - rowStart(F, i) + 1;
  out[0] = triangle(grid, face, i + 1, j);
  out[1] = triangle(grid, face, i, j + 1);
  out[2] = triangle(grid, face, i - 1, j + 1);
  out[3] = triangle(grid, face, i - 1, j);
  out[4] = triangle(grid, face, i, j - 1);
  out[5] = triangle(grid, face, i + 1, j - 1);
  return out;
}

function alignAxes(F) {
  if (F < 4) return vertices;
  // Odd frequencies have no equatorial row. A small linear change of basis
  // puts the nearest lattice points exactly on +X and +Z, keeping both poles.
  const k = Math.round(F / 4),
    t = Math.round(F / 2);
  const east = vertices[1].map((n, d) => n * (F - 2 * k) + k * (vertices[6][d] + vertices[10][d]));
  const start = vertices[2].map((n, d) => n * t + (F - t) * vertices[7][d]);
  return vertices.map(([x, y, z]) => {
    const X = x - (z * start[0]) / start[2];
    return [X, y - (X * east[1]) / east[0] - (z * start[1]) / start[2], z];
  });
}

export function createGrid(F) {
  const count = 10 * F * F + 2;
  const centres = new Float32Array(3 * count);
  const faceNormals = new Float64Array(20 * 3);
  const faceBasis = new Float64Array(20 * 6);
  const points = alignAxes(F);
  const grid = { F, count, centres, faceNormals, faceBasis, axes: points };
  for (let f = 0; f < faces.length; f++) {
    const [a, b, c] = faces[f].map(id => points[id]);
    const u = cross(b, c),
      v = cross(c, a),
      w = cross(a, b);
    const det = dot(a, u);
    for (let d = 0; d < 3; d++) {
      faceNormals[3 * f + d] = (u[d] + v[d] + w[d]) / det;
      faceBasis[6 * f + d] = v[d] / det;
      faceBasis[6 * f + d + 3] = w[d] / det;
    }
    for (let i = 0; i <= F; i++) {
      for (let j = 0; j <= F - i; j++) {
        const idx = 3 * triangle(grid, f, i, j);
        const k = F - i - j;
        const x = a[0] * k + b[0] * i + c[0] * j;
        const y = a[1] * k + b[1] * i + c[1] * j;
        const z = a[2] * k + b[2] * i + c[2] * j;
        const length = Math.sqrt(x * x + y * y + z * z);
        centres[idx] = x / length;
        centres[idx + 1] = y / length;
        centres[idx + 2] = z / length;
      }
    }
  }
  return grid;
}

// The direction of any lattice point, worked out from its id alone. A finer
// lattice on the same axes needs no table of centres.
export function pointOf({ F, axes }, id) {
  let a, b, c, i, j;
  const interior = id - 12 - 30 * (F - 1);
  if (id < 12) {
    a = b = c = axes[id];
    i = j = 0;
  } else if (interior < 0) {
    const edge = edges[Math.floor((id - 12) / (F - 1))];
    a = axes[edge.a];
    b = c = axes[edge.b];
    i = ((id - 12) % (F - 1)) + 1;
    j = 0;
  } else {
    const perFace = ((F - 1) * (F - 2)) / 2;
    const offset = interior % perFace;
    const width = 2 * F - 3;
    [a, b, c] = faces[Math.floor(interior / perFace)].map(v => axes[v]);
    i = 1 + Math.floor((width - Math.sqrt(width * width - 8 * offset)) / 2);
    j = offset - rowStart(F, i) + 1;
  }
  const k = F - i - j;
  const p = [0, 1, 2].map(d => a[d] * k + b[d] * i + c[d] * j);
  const length = Math.hypot(...p);
  return p.map(v => v / length);
}

// The nearest lattice point, by rounding on the flat face. Regions use the exact
// test in regionAt; at one metre the difference is far below a millimetre.
export function pointAt(grid, x, y, z) {
  const { F, faceNormals, faceBasis } = grid;
  let face = 0,
    best = -Infinity;
  for (let n = 0; n < faceNormals.length; n += 3) {
    const d = x * faceNormals[n] + y * faceNormals[n + 1] + z * faceNormals[n + 2];
    if (d > best) {
      best = d;
      face = n / 3;
    }
  }
  const n = 6 * face;
  const u = Math.max(0, ((x * faceBasis[n] + y * faceBasis[n + 1] + z * faceBasis[n + 2]) * F) / best);
  const v = Math.max(0, ((x * faceBasis[n + 3] + y * faceBasis[n + 4] + z * faceBasis[n + 5]) * F) / best);
  const w = Math.max(0, F - u - v);
  let i = Math.round(u),
    j = Math.round(v);
  const k = Math.round(w);
  const du = Math.abs(i - u),
    dv = Math.abs(j - v),
    dw = Math.abs(k - w);
  if (du > dv && du > dw) i = F - j - k;
  else if (dv > dw) j = F - i - k;
  return triangle(grid, face, i, j);
}

function determinant(p, i, j, x, y, z) {
  return (
    x * (p[i + 1] * p[j + 2] - p[i + 2] * p[j + 1]) +
    y * (p[i + 2] * p[j] - p[i] * p[j + 2]) +
    z * (p[i] * p[j + 1] - p[i + 1] * p[j])
  );
}

export function regionAt(grid, x, y, z) {
  const { F, faceNormals, faceBasis, centres } = grid;
  let face = 0,
    best = -Infinity;
  for (let n = 0; n < faceNormals.length; n += 3) {
    const dot = x * faceNormals[n] + y * faceNormals[n + 1] + z * faceNormals[n + 2];
    if (dot > best) {
      best = dot;
      face = n / 3;
    }
  }
  const n = 6 * face;
  const u = Math.max(0, ((x * faceBasis[n] + y * faceBasis[n + 1] + z * faceBasis[n + 2]) * F) / best);
  const v = Math.max(0, ((x * faceBasis[n + 3] + y * faceBasis[n + 4] + z * faceBasis[n + 5]) * F) / best);
  const i = Math.floor(u),
    j = Math.floor(v);
  if (i + j === F) return triangle(grid, face, i, j);
  const upper = i + j < F - 1 && u + v > i + j + 1;
  const a = upper ? triangle(grid, face, i + 1, j + 1) : triangle(grid, face, i, j);
  const b = triangle(grid, face, i + 1, j);
  const c = triangle(grid, face, i, j + 1);
  // Pick the largest barycentric coordinate on the actual normalized triangle,
  // not on the flat icosahedron. That makes the three-way tie its drawn centroid.
  const sign = upper ? -1 : 1;
  const wa = sign * determinant(centres, 3 * b, 3 * c, x, y, z);
  const wb = sign * determinant(centres, 3 * c, 3 * a, x, y, z);
  const wc = sign * determinant(centres, 3 * a, 3 * b, x, y, z);
  if (wa >= wb && wa >= wc) return a;
  return wb >= wc ? b : c;
}
