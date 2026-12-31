import { LANDING } from '../data/landing.js';
import { BUILDINGS } from '../data/factory.js';
import { VEHICLES } from '../data/kit.js';
import { DEPOT, PROPS } from '../data/scenery.js';
import { baseSolids } from '../world/bases.js';
import { hubDocks } from '../world/depot.js';
import { mediumRock, rockSize } from '../world/drifts.js';
import { neighbours, regionAt } from '../world/grid.js';
import { cellPoint } from '../world/lattice.js';
import { landmarks } from '../world/props.js';
import { direction, dot, unit } from '../world/surface.js';

const gap = (a, b, radius) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * radius;

// Buildings by region. The construction code hands over a new list on every change.
const standing = new WeakMap();
const opened = new WeakMap();
export const openBases = world => opened.get(world)?.sites ?? [];
export function setSolids(world, buildings) {
  const byRegion = new Map();
  // Control rooms that are open again. Their domes have been replaced by a hall.
  const open = new Set();
  function stand(centre, radius) {
    const id = regionAt(world, ...centre);
    if (!byRegion.has(id)) byRegion.set(id, []);
    byRegion.get(id).push({ centre, radius });
  }
  const hubs = buildings.filter(b => b.kind === 'hub');
  // Landfall's cabinets are always there, even before the first building list arrives.
  for (const hub of hubs.some(b => !b.site) ? hubs : [{}, ...hubs]) {
    for (const cell of hubDocks(world, hub).cabinets.keys()) stand(cellPoint(world, cell), DEPOT.dockRadius);
    if (!hub.site) continue;
    open.add(hub.region);
    for (const { centre, radius } of baseSolids(world, hub.site)) stand(centre, radius);
  }
  opened.set(world, { ids: open, sites: hubs.filter(b => b.site).map(b => b.site) });
  for (const b of buildings) {
    if (b.kind === 'hub') continue;
    // Walk under anything raised off the ground, and between the legs of a bridge.
    if (b.kind === 'bridge' || (b.deck ?? 1) > 1) continue;
    const solid = {
      centre: cellPoint(world, b.cell),
      radius: (BUILDINGS[b.kind].size / 2) * PROPS.building,
    };
    for (const region of b.regions) {
      if (!byRegion.has(region)) byRegion.set(region, []);
      byRegion.get(region).push(solid);
    }
  }
  standing.set(world, byRegion);
}

// Parked vehicles. One being driven never blocks its own driver.
const parked = new WeakMap();
export function setParked(world, vehicles) {
  parked.set(
    world,
    vehicles
      .filter(v => v.p && v.driver == null)
      .map(v => ({ centre: v.p, radius: VEHICLES[v.kind].size * 0.85 })),
  );
}

function solids(world, p, climbs, above) {
  const found = [];
  const id = regionAt(world, ...p);
  for (const other of [id, ...neighbours(world, id)]) {
    const built = standing.get(world)?.get(other);
    if (built) found.push(...built);
    if (world.features[other] === 2 && !climbs)
      found.push({ centre: direction(world, other), radius: PROPS.large[world.biome[other]] });
    const medium = climbs || above === Infinity ? 0 : mediumRock(world, other);
    if (medium && above < rockSize(world.seed, other, false) * PROPS.mediumTall)
      found.push({ centre: direction(world, other), radius: medium });
  }
  for (const v of parked.get(world) ?? []) if (gap(p, v.centre, world.radius) < v.radius + 8) found.push(v);
  for (const prop of world.solids ?? (world.solids = landmarks(world))) {
    if (climbs || opened.get(world)?.ids.has(prop.id)) continue;
    if (prop.buried && world.remaining[prop.id] === 65535) continue;
    const centre = direction(world, prop.id);
    if (gap(p, centre, world.radius) < prop.radius + 8) found.push({ centre, radius: prop.radius });
  }
  return found;
}

function pushOut(next, from, centre, limit, radius) {
  if (gap(next, centre, radius) >= limit) return next;
  let dx = next[0] - centre[0],
    dy = next[1] - centre[1],
    dz = next[2] - centre[2];
  if (dx * dx + dy * dy + dz * dz < 1e-16) {
    dx = from[0] - centre[0];
    dy = from[1] - centre[1];
    dz = from[2] - centre[2];
  }
  let n = [dx, dy, dz];
  if (Math.hypot(...n) < 1e-8) n = Math.abs(centre[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  n = unit(n);
  const radial = dot(n, centre);
  let tangent = [n[0] - centre[0] * radial, n[1] - centre[1] * radial, n[2] - centre[2] * radial];
  if (Math.hypot(...tangent) < 1e-8) tangent = Math.abs(centre[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  tangent = unit(tangent);
  const angle = limit / radius;
  return [
    centre[0] * Math.cos(angle) + tangent[0] * Math.sin(angle),
    centre[1] * Math.cos(angle) + tangent[1] * Math.sin(angle),
    centre[2] * Math.cos(angle) + tangent[2] * Math.sin(angle),
  ];
}

// How far a climbing vehicle rises over the rocks and ruins under it, in metres. Only
// the picture uses this: the simulation keeps everyone on the ground.
const TALL = 5;
export function climbHeight(world, p) {
  let height = 0;
  function over(centre, radius) {
    const t = gap(p, centre, world.radius) / (radius + 4.5);
    if (t < 1) height = Math.max(height, TALL * (0.5 + 0.5 * Math.cos(Math.PI * t)));
  }
  const id = regionAt(world, ...p);
  for (const other of [id, ...neighbours(world, id)])
    if (world.features[other] === 2) over(direction(world, other), PROPS.large[world.biome[other]]);
  for (const prop of world.solids ?? (world.solids = landmarks(world)))
    if (!opened.get(world)?.ids.has(prop.id) && !(prop.buried && world.remaining[prop.id] === 65535))
      over(direction(world, prop.id), prop.radius);
  return height;
}

// Keep the player outside large rocks and landmarks. Terrain height never blocks.
// Something that climbs only has to go around what has been built. `above` is how high
// someone has jumped. Vehicles pass Infinity, because they drive over medium rocks.
export function block(world, from, next, climbs = false, above = 0) {
  let p = next;
  const reach = LANDING.body;
  for (let pass = 0; pass < 3; pass++) {
    let moved = false;
    for (const { centre, radius } of solids(world, p, climbs, above)) {
      const out = pushOut(p, from, centre, radius + reach, world.radius);
      if (out !== p) {
        p = out;
        moved = true;
      }
    }
    if (!moved) break;
  }
  return p;
}

export function blocked(world, p) {
  const out = block(world, p, p);
  return gap(out, p, world.radius) > 1e-4;
}
