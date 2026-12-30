// Pods between colony stops. A ride is a countdown on the contractor, so a co-op
// browser can run it at once with the same rules as the server.
import { BASE_STATIONS, BASES, LANDFALL_POD, TRANSIT } from '../data/colonies.js';
import { LANDING } from '../data/landing.js';
import { basePoint } from '../world/bases.js';
import { siteOf } from '../world/lattice.js';
import { cross, dot, mix, unit } from '../world/surface.js';
import { blocked } from './collide.js';
import { depotPoint } from './fleet.js';
import { groundMetres } from './power.js';
import { count } from './tally.js';

const pod = BASE_STATIONS.find(s => s.id === 'transit');
const isStop = b => !b.planned && (b.kind === 'hub' || b.kind === 'pad');

// Everywhere a pod can go. Pads are numbered in the order they were built.
export function stopsOf(world, colony) {
  let pads = 0;
  return colony.buildings.filter(isStop).map(b => ({
    id: b.id,
    site: b.kind === 'hub' ? (b.site ?? 0) : null,
    name: b.kind === 'hub' ? BASES[b.site ?? 0].name : `Pad ${++pads}`,
    dark: b.kind === 'pad' && b.power === 0,
    p: doorOf(world, b),
  }));
}

function doorOf(world, b) {
  if (b.kind === 'pad') return siteOf(world, b);
  return b.site ? basePoint(world, b.site, pod.x, pod.z) : depotPoint(world, LANDFALL_POD.x, LANDFALL_POD.z);
}

export function stopNear({ world, colony }, player) {
  let best = null,
    least = TRANSIT.board;
  for (const stop of stopsOf(world, colony)) {
    const away = Math.hypot(...mix(stop.p, player.p, 1, -1)) * world.radius;
    if (away > least) continue;
    best = stop;
    least = away;
  }
  return best;
}

export const rideSeconds = (world, a, b) =>
  TRANSIT.quickest +
  ((TRANSIT.slowest - TRANSIT.quickest) * groundMetres(world, a, b)) / (Math.PI * world.radius);

const facing = (p, to) => unit(mix(to, p, 1, -dot(to, p)));

// Where someone stands after stepping out, and which way they face.
export function arrival({ world, colony }, id) {
  const b = colony.buildings.find(other => other.id === id);
  if (b.kind === 'hub' && !b.site) {
    const p = depotPoint(world, LANDFALL_POD.x + 3.4, LANDFALL_POD.z - 1.2);
    return { p, forward: facing(p, [0, 0, 1]) };
  }
  if (b.kind === 'hub') {
    const p = basePoint(world, b.site, 0, -1);
    return { p, forward: facing(p, basePoint(world, b.site, 0, 20)) };
  }
  const middle = siteOf(world, b);
  const north = facing(middle, Math.abs(middle[1]) > 0.999 ? [0, 0, 1] : [0, 1, 0]);
  const east = cross(north, middle);
  const spots = Array.from({ length: 8 }, (_, i) => {
    const angle = (i * Math.PI) / 4;
    const side = mix(north, east, Math.cos(angle), Math.sin(angle));
    return unit(mix(middle, side, 1, TRANSIT.step / world.radius));
  });
  const p = spots.find(spot => !blocked(world, spot)) ?? spots[0];
  return { p, forward: facing(p, mix(p, middle, 2, -1)) };
}

export function ride(state, player, to) {
  const { world, colony } = state;
  if (player.vehicle != null) throw new Error('Pods only take people. Leave the vehicle here.');
  const from = stopNear(state, player);
  if (!from) throw new Error('Walk up to a transit pod first.');
  const stop = stopsOf(world, colony).find(s => s.id === to);
  if (!stop || stop.id === from.id) throw new Error('Choose another stop.');
  if (from.dark) throw new Error('This pad has no power.');
  if (stop.dark) throw new Error('That pad has no power.');
  const ticks = Math.round(rideSeconds(world, from.p, stop.p) * LANDING.hz);
  player.ride = { from: from.name, to: stop.name, ticks, left: ticks, ...arrival(state, to) };
  player.altitude = player.velocity = 0;
  count(player, 'rides');
  state.events.push({ type: 'ride', to: stop.name });
}

// One tick inside a pod. The planet outside changes halfway, in the dark.
export function rideOn(player) {
  const { ride } = player;
  ride.left--;
  if (ride.left <= ride.ticks / 2 && ride.p) {
    player.p = [...ride.p];
    player.forward = [...ride.forward];
    player.pitch = 0;
    ride.p = null;
  }
  if (ride.left <= 0) player.ride = null;
}
