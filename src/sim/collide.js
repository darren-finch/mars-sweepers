// What stops people and what holds them up. Every solid is a handful of convex pieces
// taken from the picture: rocks from src/world/rocks.js, everything else from
// src/world/solids.js. A contractor is a post `body` metres round and `head` tall whose
// foot rises over anything lower than `body`.
import { LANDING } from '../data/landing.js';
import { VEHICLES } from '../data/kit.js';
import { hubDocks } from '../world/depot.js';
import { neighbours, regionAt } from '../world/grid.js';
import { gapTo, lowAt, slice, topAt } from '../world/hull.js';
import { rockSolid } from '../world/rocks.js';
import {
  baseParts,
  buildingSolid,
  cabinetSolid,
  domeAt,
  heightOf,
  inside,
  landfallPod,
  landscape,
  vehicleSolid,
} from '../world/solids.js';
import { unit, walkingHeight } from '../world/surface.js';

const { body, head, wheels } = LANDING;
const { hypot, max, min } = Math;
const PASSES = 8;
const gap = (a, b, radius) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * radius;

/* ---------- What stands where ---------- */

// Buildings by region. The construction code hands over a new list on every change.
const standing = new WeakMap();
const opened = new WeakMap();
export const openBases = world => opened.get(world)?.sites ?? [];
export function setSolids(world, buildings) {
  const byRegion = new Map();
  function stand(region, make) {
    if (!byRegion.has(region)) byRegion.set(region, []);
    byRegion.get(region).push(make);
  }
  // Shapes are only worked out for what somebody comes near.
  const once = make => {
    let solid;
    return () => (solid ??= make());
  };
  const hubs = buildings.filter(b => b.kind === 'hub');
  // Landfall's cabinets are always there, even before the first building list arrives.
  for (const hub of hubs.some(b => !b.site) ? hubs : [{}, ...hubs]) {
    for (const [cell, dock] of hubDocks(world, hub).cabinets) {
      const cabinet = once(() => cabinetSolid(world, cell, dock));
      stand(regionAt(world, ...cabinet().up), cabinet);
    }
    if (hub.site) for (const part of baseParts(world, hub.site)) stand(hub.region, () => part);
  }
  if (buildings.some(b => (b.kind === 'hub' && b.site) || b.kind === 'pad')) {
    const pod = landfallPod(world);
    stand(regionAt(world, ...pod.up), () => pod);
  }
  // Control rooms that are open again. Their domes have been replaced by a hall.
  const bases = hubs.filter(b => b.site);
  opened.set(world, { ids: new Set(bases.map(b => b.region)), sites: bases.map(b => b.site) });
  for (const b of buildings) {
    if (b.kind === 'belt' || b.kind === 'hub') continue;
    const solid = () => buildingSolid(world, b);
    for (const region of b.regions) stand(region, solid);
  }
  standing.set(world, byRegion);
}

// Parked vehicles. One being driven never blocks its own driver.
const parked = new WeakMap();
export function setParked(world, vehicles) {
  parked.set(
    world,
    vehicles.filter(v => v.p && v.driver == null).map(v => ({ v, reach: VEHICLES[v.kind].size + 1 })),
  );
}

// Everything that can reach this place. `mover` is null on foot, or { climbs } on wheels:
// those roll over medium rocks, and the largest climb over whatever nature or history left.
function solidsNear(world, p, mover) {
  const found = [];
  const climbs = mover?.climbs;
  const id = regionAt(world, ...p);
  for (const solid of landscape(world).get(id) ?? [])
    if (solid.id === undefined || (!climbs && !opened.get(world)?.ids.has(solid.id))) found.push(solid);
  const built = standing.get(world);
  for (const other of [id, ...neighbours(world, id)]) {
    for (const make of built?.get(other) ?? []) {
      const solid = make();
      if (!found.includes(solid)) found.push(solid);
    }
    if (climbs || !world.features?.[other]) continue;
    if (mover && world.features[other] !== 2) continue;
    const rock = rockSolid(world, other);
    if (rock) found.push(rock);
  }
  for (const { v, reach } of parked.get(world) ?? [])
    if (gap(p, v.p, world.radius) < reach) found.push(vehicleSolid(world, v));
  return found;
}

/* ---------- Up and down ---------- */

const spot = { x: 0, y: 0, z: 0 };

// The height that carries someone `altitude` metres over the ground, or 0 for the ground
// itself. Left out, it is the top of whatever stands here.
export function standHeight(world, p, altitude = Infinity) {
  const near = solidsNear(world, p, null);
  if (!near.length) return 0;
  const ground = walkingHeight(world, p);
  let floor = 0;
  for (const solid of near) {
    if (heightOf(world, solid) === -Infinity) continue;
    inside(world, solid, p, ground, spot);
    const { x, y, z } = spot;
    const size = solid.size ?? 1;
    if (hypot(x, z) > solid.reach + body / size) continue;
    // Tops are measured from the ground here. Anything higher is not a step.
    const most = altitude + body;
    if (solid.dome) {
      const top = domeAt(solid.dome, x, z);
      if (top !== null && top - y <= most) floor = max(floor, top - y);
      continue;
    }
    for (const piece of solid.pieces) {
      const reach = body / size;
      if (piece.hi - y <= floor || hypot(x - piece.x, z - piece.z) > piece.reach + reach) continue;
      const { d, x: nx, z: nz } = gapTo(piece.foot, x, z);
      if (d >= reach) continue;
      // Half off an edge the foot sinks, so nobody stands on thin air beside it.
      const out = max(0, d);
      const top = topAt(piece, x - nx * out, z - nz * out) - out * size - y;
      if (top <= most) floor = max(floor, top);
    }
  }
  return floor;
}

// How high someone can rise before their helmet touches something.
export function roomAbove(world, p, altitude) {
  const near = solidsNear(world, p, null);
  if (!near.length) return Infinity;
  const ground = walkingHeight(world, p);
  let room = Infinity;
  for (const solid of near) {
    if (heightOf(world, solid) === -Infinity) continue;
    inside(world, solid, p, ground, spot);
    const { x, y, z } = spot;
    if (hypot(x, z) > solid.reach) continue;
    if (solid.dome) {
      const under = domeAt(solid.dome, x, z);
      if (under !== null && under - y > altitude + body) room = min(room, under - y - head);
      continue;
    }
    for (const piece of solid.pieces) {
      if (piece.lo - y > room + head || hypot(x - piece.x, z - piece.z) > piece.reach) continue;
      if (gapTo(piece.foot, x, z).d > 0) continue;
      const under = lowAt(piece, x, z) - y;
      if (under >= altitude + head - 0.05) room = min(room, under - head);
    }
  }
  return max(room, 0);
}

/* ---------- Sideways ---------- */

// Push a place out of everything around it. Returns the same place when it is free.
function pushOut(world, p, mover, altitude) {
  const near = solidsNear(world, p, mover);
  if (!near.length) return p;
  const step = mover ? wheels : body;
  let at = p;
  for (let pass = 0; pass < PASSES; pass++) {
    const ground = walkingHeight(world, at);
    let moved = false;
    for (const solid of near) {
      if (solid.dome || heightOf(world, solid) === -Infinity) continue;
      const { size = 1 } = solid;
      const reach = body / size;
      inside(world, solid, at, ground + altitude, spot);
      let { x, z } = spot;
      const { y } = spot;
      if (hypot(x, z) > solid.reach + reach) continue;
      let shifted = false;
      for (const piece of solid.pieces) {
        if (piece.hi <= y + step || piece.lo >= y + head) continue;
        if (hypot(x - piece.x, z - piece.z) > piece.reach + reach) continue;
        const ring = slice(piece, y + step, y + head);
        if (!ring) continue;
        const { d, x: nx, z: nz } = gapTo(ring, x, z);
        if (d >= reach - 1e-4) continue;
        x += nx * (reach - d);
        z += nz * (reach - d);
        shifted = true;
      }
      if (!shifted) continue;
      const [dx, dz] = [((x - spot.x) * size) / world.radius, ((z - spot.z) * size) / world.radius];
      at = unit(at.map((v, i) => v + solid.x[i] * dx + solid.z[i] * dz));
      moved = true;
    }
    if (!moved) return at;
  }
  return null;
}

// Keep someone moving from one place to the next out of everything solid. The slope of
// the ground never blocks. If there is no way round they stay where they were, unless
// that is inside something too.
export function block(world, from, next, mover = null, altitude = 0) {
  const out = pushOut(world, next, mover, altitude);
  if (out) return out;
  return from !== next && pushOut(world, from, mover, altitude) === from ? from : next;
}
export const blocked = (world, p, altitude = 0) => pushOut(world, p, null, altitude) !== p;

/* ---------- Through the air ---------- */

// How far something `size` metres round can go in a straight line before it meets the
// ground, a wall, a rock or the skin of a dome. `from` is in metres from the middle of the
// planet and `way` is one metre long. Only the camera uses this.
const STRIDE = 0.12;
export function clearAhead(world, from, way, far, size) {
  const at = d => from.map((v, i) => v + way[i] * d);
  const near = solidsNear(world, unit(from), null).filter(solid => heightOf(world, solid) !== -Infinity);
  const under = solid => {
    const top = domeAt(solid.dome, spot.x, spot.z);
    return top !== null && spot.y < top;
  };
  const sheltered = near.map(
    solid =>
      solid.dome && under(inside(world, solid, unit(from), hypot(...from) - world.radius, spot) && solid),
  );
  const meets = d => {
    const point = at(d);
    const p = unit(point);
    const altitude = hypot(...point) - world.radius;
    if (altitude < walkingHeight(world, p) + size) return true;
    return near.some((solid, i) => {
      inside(world, solid, p, altitude, spot);
      if (solid.dome) return under(solid) !== sheltered[i];
      const reach = size / (solid.size ?? 1);
      const { x, y, z } = spot;
      if (hypot(x, z) > solid.reach + reach) return false;
      return solid.pieces.some(piece => {
        if (hypot(x - piece.x, z - piece.z) > piece.reach + reach) return false;
        const ring = slice(piece, y - size, y + size);
        return !!ring && gapTo(ring, x, z).d < reach;
      });
    });
  };
  for (let d = STRIDE; d < far; d += STRIDE) if (meets(d)) return d - STRIDE;
  return meets(far) ? max(0, far - STRIDE) : far;
}

/* ---------- Over the top ---------- */

// How far a climbing vehicle rises over the rocks and ruins under it, in metres. Only
// the picture uses this: the simulation keeps everyone on the ground.
const TALL = 5;
export function climbHeight(world, p) {
  let height = 0;
  function over(solid) {
    const t = gap(p, solid.up, world.radius) / (solid.reach + 4);
    if (t < 1) height = max(height, TALL * (0.5 + 0.5 * Math.cos(Math.PI * t)));
  }
  const id = regionAt(world, ...p);
  for (const other of [id, ...neighbours(world, id)])
    if (world.features[other] === 2) over(rockSolid(world, other));
  for (const solid of landscape(world).get(id) ?? [])
    if (solid.id !== undefined && !opened.get(world)?.ids.has(solid.id) && heightOf(world, solid) > -Infinity)
      over(solid);
  return height;
}
