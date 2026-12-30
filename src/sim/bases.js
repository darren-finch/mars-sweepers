// The three buried bases, the rocket works, and the day the contract ends.
import { BASE, BASES, ROCKET } from '../data/colonies.js';
import { BUILDINGS, FACTORY } from '../data/factory.js';
import { LANDING } from '../data/landing.js';
import { siteIndex } from '../world/bases.js';
import { cellOf, footprint } from '../world/lattice.js';
import { direction, dot, mix, cross } from '../world/surface.js';
import { settle } from './construction.js';
import { count } from './tally.js';

const metres = (world, p, id) => Math.hypot(...mix(p, direction(world, id), 1, -1)) * world.radius;

export const isOnline = (colony, site) =>
  site === 0 || colony.buildings.some(b => b.kind === 'hub' && b.site === site);
export const isFound = (colony, site) => site === 0 || !!colony.basesFound?.includes(site);
export const nearVault = (world, p) => metres(world, p, world.sites[3].id) <= ROCKET.reach;

// Clearing the middle region of a base uncovers its control room.
export function discover(state, region, quiet = false) {
  const { world, colony } = state;
  const site = siteIndex(world, region);
  if (site < 1 || site > 3 || isFound(colony, site)) return;
  colony.basesFound.push(site);
  const { name, key } = BASES[site];
  if (!quiet) state.events.push({ type: 'found', site, name });
  // Creative worlds already hold the plans, so the lights come straight on.
  if (colony.advancements.includes(key)) bringOnline(state, site, quiet);
}

export function bringOnline(state, site, quiet = false) {
  const { world, colony } = state;
  if (isOnline(colony, site)) return;
  const region = world.sites[site].id;
  const cell = cellOf(world, region);
  colony.buildings.push({
    id: colony.nextId++,
    kind: 'hub',
    site,
    region,
    cell,
    // The Vault stands on one of the planet's twelve corners, where no footprint fits.
    cells: footprint(world, cell, BUILDINGS.hub.size) ?? [cell],
    regions: [region],
    rotation: 0,
    mk: 1,
    input: [],
    output: {},
    planned: false,
  });
  colony.layoutVersion++;
  settle(state);
  if (!quiet) state.events.push({ type: 'online', site, name: BASES[site].name });
}

export function initBases(state) {
  const { world, colony } = state;
  colony.basesFound ??= [];
  colony.satellites ??= 0;
  colony.founded ??= null;
  for (let site = 1; site < 4; site++)
    if (!world.remaining[world.sites[site].id]) discover(state, world.sites[site].id, true);
}

// Standing by the controls of a base that has been uncovered but not restored.
export function atControls({ world, colony }, player, key) {
  const site = BASES.findIndex(base => base.key === key);
  return (
    site > 0 &&
    isFound(colony, site) &&
    metres(world, player.p, world.sites[site].id) <= BASE.control + BASE.hall
  );
}

const compass = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];

// How far a base is, which way, and how much of the dust over its middle has gone.
export function baseSearch({ world }, player, site) {
  const { id } = world.sites[site];
  const target = direction(world, id);
  const { p } = player;
  const chord = Math.hypot(...mix(p, target, 1, -1));
  const north = Math.abs(p[1]) > 0.999999 ? [0, 0, 1] : mix([0, 1, 0], p, 1, -p[1]);
  const east = cross(north, p);
  const angle = Math.atan2(dot(target, east), dot(target, north));
  return {
    metres: 2 * world.radius * Math.asin(Math.min(1, chord / 2)),
    way: compass[(Math.round((angle * 4) / Math.PI) + 8) % 8],
    share: 1 - world.remaining[id] / 65535,
  };
}

// Satellites go up by themselves as soon as the works has finished one.
function launchSatellites(state) {
  const { colony } = state;
  for (const b of colony.buildings) {
    if (b.kind !== 'rocket' || b.planned || !(b.output.satellite >= 1)) continue;
    const ready = b.liftoff ?? 0;
    if (colony.ticks < ready) continue;
    b.output.satellite -= 1;
    if (b.output.satellite < 1e-9) delete b.output.satellite;
    b.liftoff = colony.ticks + ROCKET.liftoffSeconds * LANDING.hz;
    colony.satellites++;
    colony.layoutVersion++;
    state.events.push({ type: 'liftoff', id: b.id, cell: b.cell, satellites: colony.satellites });
    state.notice = `Halo satellite ${colony.satellites} is in orbit. It can run two Orbital sweepers.`;
  }
}

export function tickBases(state) {
  const { world, colony } = state;
  if (colony.ticks % (LANDING.hz / FACTORY.hz) === 0) launchSatellites(state);
  if (colony.founded || colony.finished < world.count || !isOnline(colony, 3)) return;
  colony.founded = { time: colony.time };
  count(colony, 'founded');
  state.events.push({ type: 'founding' });
}
