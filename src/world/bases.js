// Where things stand at the outlying bases. Each one has its own compass: z points out
// of the control room's door, which faces the widest gap between the outer domes.
import { BASE, BASE_STATIONS } from '../data/colonies.js';
import { cellOf, cellPoint, cellRing, walk } from './lattice.js';
import { ruinIds } from './props.js';
import { cross, direction, dot, mix, unit } from './surface.js';

const frames = new WeakMap();

export function baseFrame(world, site) {
  let known = frames.get(world);
  if (!known) frames.set(world, (known = []));
  return (known[site] ??= makeFrame(world, site));
}

function makeFrame(world, site) {
  const { id } = world.sites[site];
  const up = direction(world, id);
  const cell = cellOf(world, id);
  const ring = cellRing(world, cell);
  const toward = p => unit(mix(p, up, 1, -dot(p, up)));
  const headings = ring.map(next => toward(cellPoint(world, next)));
  // Only the nearest domes can crowd the door.
  const annexes = ruinIds(world.sites[site])
    .slice(1, 4)
    .map(other => toward(direction(world, other)));
  let facing = 0,
    widest = Infinity;
  headings.forEach((heading, k) => {
    const nearest = Math.max(-1, ...annexes.map(a => dot(a, heading)));
    if (nearest < widest - 1e-9) {
      widest = nearest;
      facing = k;
    }
  });
  const north = headings[facing];
  return { up, north, west: cross(up, north), cell, facing, faces: ring.length };
}

// A place in the base's own metres, as a direction on the planet.
export function basePoint(world, site, x, z) {
  const { up, north, west } = baseFrame(world, site);
  const a = x / world.radius,
    b = z / world.radius;
  const flat = mix(west, north, a, b);
  return unit(mix(up, flat, Math.sqrt(1 - a * a - b * b), 1));
}

export function baseSpot(world, site, p) {
  const { up, north, west } = baseFrame(world, site);
  if (dot(p, up) < 0.9) return null;
  return { x: dot(p, west) * world.radius, z: dot(p, north) * world.radius };
}

// Which base this place belongs to, if it is within so many metres of one.
export function baseNear(world, p, metres) {
  const limit = 1 - (metres / world.radius) ** 2 / 2;
  for (let site = 1; site < 4; site++)
    if (dot(p, direction(world, world.sites[site].id)) >= limit) return site;
  return 0;
}

// Three pairs of belt ports behind the control room.
const layouts = new WeakMap();
export function baseDocks(world, site) {
  let known = layouts.get(world);
  if (!known) layouts.set(world, (known = []));
  if (known[site]) return known[site];
  const { cell, facing, faces } = baseFrame(world, site);
  const [ahead, aside] = BASE.docks;
  const inputs = [],
    outputs = [],
    cabinets = new Map(),
    mouths = new Set();
  const first = faces === 6 ? 2 : 1;
  for (let n = 0; n < BASE.dockPairs; n++) {
    const base = walk(world, cell, (facing + first + n) % faces, ahead);
    for (const i of [0, 1]) {
      const spot = walk(world, base.cell, (base.heading + 1) % 6, aside + i);
      const outward = (spot.heading + 5) % 6;
      const inward = (outward + 3) % 6;
      const dock = { cell: spot.cell, deck: 1, slot: 0, outward, inward };
      (i ? outputs : inputs).push(dock);
      mouths.add(spot.cell);
      cabinets.set(walk(world, spot.cell, inward).cell, dock);
    }
  }
  return (known[site] = { inputs, outputs, cabinets, mouths });
}

// Solid things inside a restored base, as points and radii.
const furniture = new WeakMap();
export function baseSolids(world, site) {
  let known = furniture.get(world);
  if (!known) furniture.set(world, (known = []));
  return (known[site] ??= BASE_STATIONS.map(({ x, z, r, h }) => ({
    centre: basePoint(world, site, x, z),
    radius: r * 0.8,
    roof: h,
  })));
}

export const siteIndex = (world, region) => world.sites.findIndex(site => site.id === region);

// Ground at a base that nothing can stand on: the domes, the control room and its ports.
export function baseGround(world, site, cell) {
  const p = cellPoint(world, cell);
  const metres = id => Math.hypot(...mix(p, direction(world, id), 1, -1)) * world.radius;
  const [middle, ...annexes] = ruinIds(world.sites[site]);
  return (
    metres(middle) < BASE.clear ||
    annexes.some(id => metres(id) < BASE.annex) ||
    baseDocks(world, site).cabinets.has(cell)
  );
}
