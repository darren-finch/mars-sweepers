// The 1 m build grid. Every region edge is split into twelve, so each region's
// centre is also a cell. Cells are only ever ids: nothing is stored per cell.
import { neighbours, pointAt, pointOf, regionAt } from './grid.js';
import { cross, direction, dot, levelHeight, mix, unit } from './surface.js';

export const CELLS = 12;

const lattices = new WeakMap();
function lattice(world) {
  let grid = lattices.get(world);
  if (!grid) {
    const { axes, faceNormals, faceBasis } = world;
    grid = { F: world.F * CELLS, axes, faceNormals, faceBasis };
    lattices.set(world, grid);
  }
  return grid;
}

export const cellAt = (world, p) => pointAt(lattice(world), ...p);
export const cellPoint = (world, cell) => pointOf(lattice(world), cell);
export const cellRing = (world, cell) => neighbours(lattice(world), cell);
export const cellOf = (world, region) => cellAt(world, direction(world, region));
export const regionOf = (world, cell) => regionAt(world, ...cellPoint(world, cell));

// Cells are a little tighter near the twelve pentagons and wider between them.
export function spacing(world, cell) {
  const p = cellPoint(world, cell);
  const ring = cellRing(world, cell);
  let sum = 0;
  for (const id of ring) sum += Math.hypot(...mix(cellPoint(world, id), p, 1, -1));
  return (sum * world.radius) / ring.length;
}

// Walk straight along one of the six headings. A heading is a place in the ring of
// the current cell, so it is carried over from cell to cell, even across a seam.
// There is no straight on at a pentagon.
export function walk(world, cell, heading, steps = 1) {
  for (let i = 0; i < steps; i++) {
    const next = cellRing(world, cell)[heading];
    const ring = next === undefined ? [] : cellRing(world, next);
    if (ring.length !== 6) return null;
    heading = (ring.indexOf(cell) + 3) % 6;
    cell = next;
  }
  return { cell, heading };
}

// Go some steps along a heading, turn 60 degrees, then go some more. Every nearby
// cell has exactly one such offset, which is how copied layouts are stored.
export function offsetCell(world, cell, offset) {
  return offsetSpot(world, cell, offset)?.cell ?? null;
}

// Headings are numbered cell by cell, and the numbers shift where two faces of the
// planet meet. This also says by how much, so a direction can be kept across a seam.
export function offsetSpot(world, cell, [heading, ahead, aside]) {
  const corner = walk(world, cell, heading % 6, ahead);
  const spot = corner && walk(world, corner.cell, (corner.heading + 1) % 6, aside);
  return spot && { cell: spot.cell, shift: (spot.heading - heading - 1 + 12) % 6 };
}

// The heading at one cell that points the same way as a heading at another.
export function sameHeading(world, from, to, heading) {
  const offset = offsetTo(world, from, to);
  return offset ? (heading + offsetSpot(world, from, offset).shift) % 6 : heading;
}

export function offsetTo(world, from, to) {
  if (from === to) return [0, 0, 0];
  const up = cellPoint(world, from);
  const delta = mix(cellPoint(world, to), up, 1, -1);
  const ring = cellRing(world, from).map(id => mix(cellPoint(world, id), up, 1, -1));
  for (let k = 0; k < ring.length; k++) {
    const a = ring[k],
      b = ring[(k + 1) % ring.length];
    const area = dot(cross(a, b), up);
    const ahead = Math.round(dot(cross(delta, b), up) / area);
    const aside = Math.round(dot(cross(a, delta), up) / area);
    if (ahead < 0 || aside < -1) continue;
    // The estimate drifts by a cell or two over a long way.
    for (let i = Math.max(1, ahead - 2); i <= ahead + 2; i++)
      for (let j = Math.max(0, aside - 2); j <= aside + 2; j++)
        if (offsetCell(world, from, [k, i, j]) === to) return [k, i, j];
  }
  return null;
}

// The cells under a round footprint this many cells across, or null at a pentagon.
export function footprint(world, cell, size, rotation = 0) {
  const ring = cellRing(world, cell);
  if (ring.length !== 6) return null;
  if (size === 2) return [cell, ring[rotation % 6], ring[(rotation + 1) % 6]];
  const cells = [cell];
  const reach = size / 2;
  for (let k = 0; k < 6; k++)
    for (let i = 1; i < reach; i++)
      for (let j = 0; i * i + i * j + j * j < reach * reach; j++) {
        const id = offsetCell(world, cell, [k, i, j]);
        if (id === null) return null;
        cells.push(id);
      }
  return cells;
}

// The level ground a cell is built on. Drawing and aiming ask for the same few thousand cells
// again and again, so keep those and forget the rest.
const heights = new WeakMap();
export function cellGround(world, cell) {
  let known = heights.get(world);
  if (!known || known.size > 60000) heights.set(world, (known = new Map()));
  let height = known.get(cell);
  if (height === undefined) {
    const p = cellPoint(world, cell);
    height = levelHeight(world, regionAt(world, ...p), p);
    known.set(cell, height);
  }
  return height;
}

// The points along a belt, three numbers each. Kept for as long as the path is.
const lines = new WeakMap();
export function pathPoints(world, path) {
  let points = lines.get(path);
  if (!points) {
    points = new Float64Array(3 * path.length);
    path.forEach((cell, i) => points.set(cellPoint(world, cell), 3 * i));
    lines.set(path, points);
  }
  return points;
}

// Where something stands. Buildings have a cell; anything older only has a region.
export const siteOf = (world, { cell, region }) =>
  cell === undefined ? direction(world, region) : cellPoint(world, cell);

// Straight ahead of a cell, along the ground.
export function facing(world, cell, heading) {
  const up = cellPoint(world, cell);
  const toward = cellPoint(world, cellRing(world, cell)[heading % 6]);
  return unit(mix(toward, up, 1, -dot(toward, up)));
}
