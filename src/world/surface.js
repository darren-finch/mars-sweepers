import { neighbours, regionAt } from './grid.js';
import { LANDING } from '../data/landing.js';
import { DEPOT } from '../data/scenery.js';
import { dip } from './bumps.js';
import { coverOf } from './cover.js';
import { dustDepth } from './drifts.js';

export function direction(world, id) {
  const i = 3 * id,
    c = world.centres;
  return [c[i], c[i + 1], c[i + 2]];
}

export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const unit = a => scale(a, 1 / Math.hypot(...a));
export const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const mix = (a, b, u, v) => [a[0] * u + b[0] * v, a[1] * u + b[1] * v, a[2] * u + b[2] * v];
// Part of the way along the ground from one direction to another. Opposite points have
// no single shortest way, so go over a side that is always the same.
export function slerp(a, b, t) {
  const angle = Math.acos(Math.max(-1, Math.min(1, dot(a, b))));
  if (angle < 1e-6) return unit(mix(a, b, 1 - t, t));
  let side = mix(b, a, 1, -Math.cos(angle));
  if (Math.hypot(...side) < 1e-6) side = cross(a, Math.abs(a[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]);
  return mix(a, unit(side), Math.cos(angle * t), Math.sin(angle * t));
}
export const midpoint = (a, b) => a.map((x, i) => (x + b[i]) / 2);

export function centre(world, id) {
  return scale(direction(world, id), world.radius + world.height[id]);
}

// Dual of the triangular lattice. Sum in canonical order so all three
// owners emit the very same corner, even across icosahedron faces.
export function corners(world, id) {
  const ring = neighbours(world, id),
    c = world.centres,
    h = world.height;
  const points = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i],
      b = ring[(i + 1) % ring.length];
    const lo = Math.min(id, a, b),
      hi = Math.max(id, a, b),
      mid = id + a + b - lo - hi;
    const x = 3 * lo,
      y = 3 * mid,
      z = 3 * hi;
    const dx = c[x] + c[y] + c[z],
      dy = c[x + 1] + c[y + 1] + c[z + 1],
      dz = c[x + 2] + c[y + 2] + c[z + 2];
    const r = (world.radius + (h[lo] + h[mid] + h[hi]) / 3) / Math.sqrt(dx * dx + dy * dy + dz * dz);
    points.push([dx * r, dy * r, dz * r, lo, mid, hi]);
  }
  const o = centre(world, id);
  if (dot(o, cross(mix(points[0], o, 1, -1), mix(points[1], o, 1, -1))) < 0) points.reverse();
  return points;
}

// Unfold a mask into six quadrilateral tiles. Each is bounded by the
// centre, two edge midpoints and one corner. Split one pentagon edge
// in two: every mask uses every byte, including at the poles.
export function tiles(origin, polygon, visit) {
  const points = polygon.slice();
  if (points.length === 5) points.push(midpoint(points[4], points[0]));
  for (let i = 0; i < 6; i++) {
    const b = points[i];
    visit(origin, midpoint(points[(i + 5) % 6], b), b, midpoint(b, points[(i + 1) % 6]), i);
  }
}

export const cols = LANDING.maskSize / 3,
  rows = LANDING.maskSize / 2;
export const maskIndex = (tile, x, y) =>
  (Math.floor(tile / 3) * rows + y) * LANDING.maskSize + (tile % 3) * cols + x;

// Linear on either side of the centre-to-corner diagonal, matching the mesh.
export function tilePoint(o, a, b, c, u, v) {
  const d = u > v ? a : c;
  const w = Math.min(u, v),
    k = Math.abs(u - v);
  return o.map((x, i) => x + (d[i] - x) * k + (b[i] - x) * w);
}

export function maskPoints(world, id) {
  const result = new Float32Array(3 * LANDING.maskSize ** 2);
  tiles(centre(world, id), corners(world, id), (o, a, b, c, t) => {
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++) {
        // tilePoint without its temporary arrays: this runs for thousands of cells.
        const u = (x + 0.5) / cols,
          v = (y + 0.5) / rows;
        const d = u > v ? a : c,
          w = Math.min(u, v),
          k = Math.abs(u - v);
        const i = 3 * maskIndex(t, x, y);
        for (let n = 0; n < 3; n++) result[i + n] = o[n] + (d[n] - o[n]) * k + (b[n] - o[n]) * w;
      }
  });
  return result;
}

// Intersect a radial line with a triangle of the dual fan. Returns the height of
// the region's flat facet and the brush cell on top of it.
function groundUnder(world, id, p) {
  const o = centre(world, id),
    poly = corners(world, id);
  const offset = mix(p, o, dot(p, o), -1);
  let best = -Infinity,
    value = world.height[id],
    cell = 0;
  tiles(o, poly, (origin, a, b, c, t) => {
    for (const [s, e] of [
      [a, b],
      [b, c],
    ]) {
      const x = mix(s, o, 1, -1),
        y = mix(e, o, 1, -1);
      const det = dot(cross(x, y), p);
      const u = dot(cross(offset, y), p) / det,
        v = dot(cross(x, offset), p) / det;
      const score = Math.min(u, v, 1 - u - v);
      if (score <= best) continue;
      best = score;
      value = dot(p, o) + u * dot(p, x) + v * dot(p, y) - world.radius;
      const column = Math.floor(Math.max(0, s === a ? u + v : u) * cols);
      const row = Math.floor(Math.max(0, s === a ? v : u + v) * rows);
      cell = maskIndex(t, Math.min(cols - 1, column), Math.min(rows - 1, row));
    }
  });
  return { value, cell };
}

// The flat of a region, which buildings are set on, and the ground that is cut into it.
export const levelHeight = (world, id, p) => groundUnder(world, id, p).value;
export const bareHeight = (world, id, p) => levelHeight(world, id, p) - dip(world, id, unit(p));

// How much of its dust one brush cell still has, from 0 to 1.
function shareOf(world, id, cell) {
  const mask = world.masks?.get(id);
  if (mask) return mask[cell] / 255;
  const share = world.remaining[id] / 65535;
  return share && coverOf(world, id)?.covered[cell] ? 0 : share;
}
export const dustShare = (world, id, p) =>
  world.remaining[id] ? shareOf(world, id, groundUnder(world, id, p).cell) : 0;

export function heightAt(world, id, p) {
  const { value, cell } = groundUnder(world, id, p);
  const up = unit(p);
  const ground = value - dip(world, id, up);
  const share = shareOf(world, id, cell);
  return share ? ground + share * dustDepth(world, id, up) : ground;
}

// What feet, wheels and loose cargo stand on: the dust, or Landfall's flat deck, which
// sits a little above the curved ground.
export function walkingHeight(world, p, id = regionAt(world, ...p)) {
  const { radius } = world;
  if (p[2] > 0.99 && Math.hypot(p[0], p[1]) * radius < DEPOT.floor)
    return (radius + DEPOT.step) / p[2] - radius;
  return heightAt(world, id, p);
}
