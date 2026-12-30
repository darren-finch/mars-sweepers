// Vehicles stand where they were left, or on the pads outside the shop.
import { BASE, BASES } from '../data/colonies.js';
import { KIT, VEHICLES } from '../data/kit.js';
import { padAt, PADS } from '../data/scenery.js';
import { basePoint } from '../world/bases.js';
import { cross, dot, mix, unit } from '../world/surface.js';
import { blocked, setParked } from './collide.js';
import { hubSite } from './kit.js';

const gap = (world, a, b) => Math.hypot(...mix(a, b, 1, -1)) * world.radius;

// Depot axes to a direction on the planet. Landfall is at +Z, with its x axis west.
export function depotPoint(world, x, z) {
  const a = -x / world.radius,
    b = z / world.radius;
  return [a, b, Math.sqrt(1 - a * a - b * b)];
}

// Rings of spaces around another base, starting near the door and facing away.
function spaceAt(world, site, n) {
  const { from, step, turns } = BASE.parking;
  const half = Math.ceil((n % turns) / 2) * (n % 2 ? 1 : -1);
  const angle = ((half + 0.5) * 2 * Math.PI) / turns;
  const far = from + step * Math.floor(n / turns);
  const p = basePoint(world, site, far * Math.sin(angle), far * Math.cos(angle));
  const out = basePoint(world, site, 2 * far * Math.sin(angle), 2 * far * Math.cos(angle));
  return { p, forward: unit(mix(out, p, 1, -dot(out, p))) };
}

function pad(world, n) {
  const p = depotPoint(world, PADS.x, padAt(n));
  const west = [-1, 0, 0];
  return { p, forward: unit(mix(west, p, 1, -dot(west, p))) };
}

// The first pad with nobody on it. Anything standing across a pad counts, whether
// or not it was parked there on purpose.
export function park({ world, colony }, vehicle, site = 0) {
  const others = colony.vehicles.filter(v => v !== vehicle && v.p);
  for (let n = 0; ; n++) {
    const spot = site ? spaceAt(world, site, n) : pad(world, n);
    if (site && blocked(world, spot.p)) continue;
    const free = others.every(
      v => gap(world, v.p, spot.p) >= VEHICLES[v.kind].size + VEHICLES[vehicle.kind].size + 0.4,
    );
    if (!free) continue;
    Object.assign(vehicle, spot);
    setParked(world, colony.vehicles);
    return;
  }
}

export function initFleet(state) {
  for (const v of state.colony.vehicles) if (!v.p && v.driver == null) park(state, v);
  setParked(state.world, state.colony.vehicles);
}

export function recallVehicle(state, id, player) {
  const vehicle = state.colony.vehicles.find(v => v.id === id);
  if (!vehicle) throw new Error('Choose a vehicle from the colony fleet.');
  if (vehicle.driver != null) throw new Error('Someone is driving it. They need to get out first.');
  const site = hubSite(state, player);
  park(state, vehicle, site);
  state.notice = site
    ? `The ${VEHICLES[vehicle.kind].name} is parked outside ${BASES[site].name}.`
    : `The ${VEHICLES[vehicle.kind].name} is on a pad outside the shop.`;
}

// Climb out on the clearest side, clear of the vehicle itself.
function stepOut(state, player, vehicle) {
  const { world } = state;
  const right = cross(player.forward, player.p);
  const away = (VEHICLES[vehicle.kind].size + 1) / world.radius;
  const sides = [mix(right, right, -1, 0), right, mix(player.forward, player.forward, -1, 0)];
  Object.assign(vehicle, { p: [...player.p], forward: [...player.forward] });
  setParked(world, state.colony.vehicles);
  const spots = sides.map(d => unit(mix(player.p, d, Math.cos(away), Math.sin(away))));
  player.p = spots.find(p => !state.blocked(p)) ?? spots[0];
  player.forward = unit(mix(player.forward, player.p, 1, -dot(player.forward, player.p)));
}

export function drive(state, player, id) {
  const { colony, world } = state;
  const current = colony.vehicles.find(v => v.id === player.vehicle);
  const vehicle = id === null ? null : colony.vehicles.find(v => v.id === id);
  if (id !== null) {
    if (!vehicle) throw new Error('Choose a vehicle from the colony fleet.');
    if (vehicle === current) return;
    if (vehicle.driver != null) throw new Error('This vehicle already has a driver.');
    if (player.altitude) throw new Error('Land before boarding.');
    if (gap(world, vehicle.p, player.p) > VEHICLES[vehicle.kind].size + KIT.boardRange)
      throw new Error('Walk up to the vehicle first.');
  }
  if (current) {
    current.driver = null;
    stepOut(state, player, current);
  }
  if (vehicle) {
    vehicle.driver = player.id;
    player.p = [...vehicle.p];
    player.forward = [...vehicle.forward];
    player.pitch = 0;
    player.speed = 0;
    player.glance = 0;
  }
  player.vehicle = id;
  player.vehicleKind = vehicle?.kind ?? null;
  if (id == null) {
    player.speed = 0;
    player.glance = 0;
  }
  player.charge = 0;
  setParked(world, colony.vehicles);
}
