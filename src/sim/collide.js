import { LANDING } from '../data/landing.js';
import { BUILDINGS, ROOFS } from '../data/factory.js';
import { VEHICLES } from '../data/kit.js';
import { BASE } from '../data/colonies.js';
import { DEPOT, HALL, PROPS, WALL } from '../data/scenery.js';
import { baseSolids } from '../world/bases.js';
import { hubDocks } from '../world/depot.js';
import { mediumRock, rockSize } from '../world/drifts.js';
import { neighbours, regionAt } from '../world/grid.js';
import { cellPoint } from '../world/lattice.js';
import { landmarks } from '../world/props.js';
import { direction, dot, unit } from '../world/surface.js';

const gap = (a, b, radius) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * radius;

function roofOf(b) {
  if (b.kind === 'ramp') return (b.deck ?? 1) + ROOFS.ramp;
  if (b.kind === 'hub') return b.site ? BASE.height : WALL;
  const roof = ROOFS[b.kind];
  if (roof == null) return null;
  return roof + Math.max(0, (b.deck ?? 1) - 1);
}

function standRadius(b) {
  if (b.kind === 'ramp') return 0.85;
  if (b.kind === 'hub') return b.site ? BASE.hall : HALL;
  return (BUILDINGS[b.kind].size / 2) * PROPS.building;
}

// Buildings by region. The construction code hands over a new list on every change.
const standing = new WeakMap();
const opened = new WeakMap();
export const openBases = world => opened.get(world)?.sites ?? [];
export function setSolids(world, buildings) {
  const byRegion = new Map();
  // Control rooms that are open again. Their domes have been replaced by a hall.
  const open = new Set();
  function stand(centre, radius, roof) {
    const id = regionAt(world, ...centre);
    if (!byRegion.has(id)) byRegion.set(id, []);
    byRegion.get(id).push({ centre, radius, roof });
  }
  const hubs = buildings.filter(b => b.kind === 'hub');
  // Landfall's cabinets are always there, even before the first building list arrives.
  for (const hub of hubs.some(b => !b.site) ? hubs : [{}, ...hubs]) {
    for (const cell of hubDocks(world, hub).cabinets.keys())
      stand(cellPoint(world, cell), DEPOT.dockRadius, DEPOT.dockHeight);
    if (!hub.site) continue;
    open.add(hub.region);
    for (const { centre, radius, roof } of baseSolids(world, hub.site)) stand(centre, radius, roof);
  }
  opened.set(world, { ids: open, sites: hubs.filter(b => b.site).map(b => b.site) });
  for (const b of buildings) {
    if (b.kind === 'belt') continue;
    const roof = roofOf(b);
    const raised = (b.deck ?? 1) > 1;
    // Walk under anything raised off the ground, through the hall, and under a
    // belt bridge. Those still have a roof a contractor can land on.
    if (raised && roof == null) continue;
    const solid = {
      centre: cellPoint(world, b.cell),
      radius: standRadius(b),
      roof,
      open: raised || b.kind === 'hub' || b.kind === 'bridge',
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
      .map(v => ({ centre: v.p, radius: VEHICLES[v.kind].size * 0.85, roof: VEHICLES[v.kind].roof })),
  );
}

function solids(world, p, climbs, above) {
  const found = [];
  const id = regionAt(world, ...p);
  for (const other of [id, ...neighbours(world, id)]) {
    const built = standing.get(world)?.get(other);
    if (built) found.push(...built);
    if (world.features[other] === 2 && !climbs)
      found.push({
        centre: direction(world, other),
        radius: PROPS.large[world.biome[other]],
        roof: rockSize(world.seed, other, true) * PROPS.largeTall,
      });
    const medium = climbs || above === Infinity ? 0 : mediumRock(world, other);
    if (medium)
      found.push({
        centre: direction(world, other),
        radius: medium,
        roof: rockSize(world.seed, other, false) * PROPS.mediumTall,
      });
  }
  for (const v of parked.get(world) ?? []) if (gap(p, v.centre, world.radius) < v.radius + 8) found.push(v);
  for (const prop of world.solids ?? (world.solids = landmarks(world))) {
    if (climbs || opened.get(world)?.ids.has(prop.id)) continue;
    if (prop.buried && world.remaining[prop.id] === 65535) continue;
    const centre = direction(world, prop.id);
    if (gap(p, centre, world.radius) < prop.radius + 8)
      found.push({ centre, radius: prop.radius, roof: prop.roof });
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

// How high the contractor can stand at this point. The roof covers the same rim
// that walking collision uses, so a landing on the edge stays up.
export function standHeight(world, p) {
  let height = 0;
  for (const solid of solids(world, p, false, 0)) {
    if (solid.roof != null && gap(p, solid.centre, world.radius) < solid.radius + LANDING.body)
      height = Math.max(height, solid.roof);
  }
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
    for (const solid of solids(world, p, climbs, above)) {
      const { centre, radius, roof, open } = solid;
      // Raised gantries stay open underneath. A roof only holds someone already on it.
      if (open && (above === Infinity || roof == null || above < roof - 0.04)) continue;
      if (above !== Infinity && roof != null && above >= roof - 0.04) continue;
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
