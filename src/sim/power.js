// Power. Pylons, towers and the hub join buildings into grids. Twice a second each
// grid adds up its sunshine and its machines, and shares out what there is.
import { LANDING } from '../data/landing.js';
import { drawOf, POWER, SOLAR } from '../data/power.js';
import { siteOf } from '../world/lattice.js';
import { dot, unit } from '../world/surface.js';

const seconds = 1 / POWER.hz;
const hour = 3600;

// Metres along the ground between two directions.
export function groundMetres(world, a, b) {
  const chord = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  return 2 * world.radius * Math.asin(Math.min(1, chord / 2));
}

/* The sun */

// Where the sun stands, as a direction from the middle of the planet. The sky is
// drawn from the same angle, so a lit panel always looks lit.
export function sunDirection({ time, skyOffset = 0 }) {
  const angle = ((time + skyOffset) / LANDING.sol) * 2 * Math.PI + LANDING.initialSunAngle;
  return unit([Math.sin(angle), 0.3, Math.cos(angle)]);
}

// The share of its peak a panel makes at this place right now.
export function sunlight(colony, p, sun = sunDirection(colony)) {
  const light = Math.max(0, Math.min(1, dot(sun, p) / POWER.fullSun));
  const storm = colony.weather?.axis && dot(colony.weather.axis, p) > LANDING.stormDot;
  return light * (storm ? POWER.storm : 1);
}

export const peakOf = (colony, mk) =>
  POWER.panel[mk] *
  (1 + POWER.solarResearch * (colony.research?.solar || 0)) *
  (colony.solarBonus ? 1 + POWER.solarProject : 1);

export const capacityOf = (colony, mk) =>
  POWER.battery[mk] * (1 + POWER.batteryResearch * (colony.research?.battery || 0));

/* Grids */

export const isConnector = kind => Object.hasOwn(POWER.reach, kind);
export const usesPower = b =>
  isConnector(b.kind) || SOLAR.includes(b.kind) || b.kind === 'battery' || drawOf(b.kind, b.mk) > 0;

// Every pair close enough to share a cable, shortest first.
function pairsOf(world, places) {
  const widest = Math.max(...Object.values(POWER.reach));
  const size = widest / world.radius;
  const key = (x, y, z) => `${x},${y},${z}`;
  const boxes = new Map();
  const boxOf = p => p.map(n => Math.floor(n / size));
  for (const place of places) {
    const id = key(...boxOf(place.p));
    if (!boxes.has(id)) boxes.set(id, []);
    boxes.get(id).push(place);
  }
  const pairs = [];
  const connectors = places.filter(({ b }) => isConnector(b.kind));
  for (const from of connectors) {
    const [x, y, z] = boxOf(from.p);
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (let k = -1; k <= 1; k++)
          for (const to of boxes.get(key(x + i, y + j, z + k)) ?? []) {
            if (to === from) continue;
            const metres = groundMetres(world, from.p, to.p);
            if (metres <= POWER.reach[from.b.kind]) pairs.push({ a: from.b, b: to.b, metres });
          }
  }
  const towers = connectors.filter(({ b }) => b.kind === 'tower');
  towers.forEach((from, i) => {
    for (const to of towers.slice(i + 1)) {
      const metres = groundMetres(world, from.p, to.p);
      if (metres <= POWER.tower) pairs.push({ a: from.b, b: to.b, metres });
    }
  });
  return pairs.sort((a, b) => a.metres - b.metres || a.a.id - b.a.id || a.b.id - b.b.id);
}

// Which buildings share a grid, and the cables that join them. Worked out from the
// layout alone, so the page can draw the same cables the simulation uses.
const known = new WeakMap();
export function gridsOf(world, colony) {
  const old = known.get(world);
  if (old?.version === colony.layoutVersion && old.buildings === colony.buildings) return old;
  const places = colony.buildings
    .filter(b => !b.planned && usesPower(b))
    .map(b => ({ b, p: siteOf(world, b) }));
  const parent = new Map(places.map(({ b }) => [b.id, b.id]));
  function root(id) {
    while (parent.get(id) !== id) {
      parent.set(id, parent.get(parent.get(id)));
      id = parent.get(id);
    }
    return id;
  }
  const cables = [];
  for (const { a, b, metres } of pairsOf(world, places)) {
    const x = root(a.id),
      y = root(b.id);
    if (x === y) continue;
    parent.set(Math.max(x, y), Math.min(x, y));
    cables.push({ a, b, metres });
  }
  const grids = new Map();
  for (const { b, p } of places) {
    const id = root(b.id);
    if (!grids.has(id)) grids.set(id, { id, members: [] });
    grids.get(id).members.push({ b, p });
  }
  const result = {
    version: colony.layoutVersion,
    buildings: colony.buildings,
    cables,
    grids: [...grids.values()],
    of: new Map(places.map(({ b }) => [b.id, root(b.id)])),
  };
  known.set(world, result);
  return result;
}

// What feeds what on the grid of one building: every pair of a source and a machine it can
// reach. A machine only shows its own sources. Anything else shows the whole grid.
const makesPower = b => b.kind === 'hub' || b.kind === 'battery' || SOLAR.includes(b.kind);
export function feedsOf(world, colony, id) {
  const { grids, of } = gridsOf(world, colony);
  const grid = grids.find(grid => grid.id === of.get(id));
  if (!grid) return [];
  const sources = grid.members.filter(({ b }) => makesPower(b));
  let machines = grid.members.filter(({ b }) => !makesPower(b) && !isConnector(b.kind));
  const looked = machines.filter(({ b }) => b.id === id);
  if (looked.length) machines = looked;
  return machines.flatMap(to => sources.map(from => ({ from, to })));
}

// The connector a new building here would join, or null.
export function connectorAt(world, colony, kind, p) {
  let best = null,
    least = Infinity;
  for (const b of colony.buildings) {
    if (b.planned) continue;
    const reach = Math.max(
      POWER.reach[b.kind] ?? 0,
      usesPower(b) ? (POWER.reach[kind] ?? 0) : 0,
      b.kind === 'tower' && kind === 'tower' ? POWER.tower : 0,
    );
    if (!reach) continue;
    const metres = groundMetres(world, siteOf(world, b), p);
    if (metres > reach || metres >= least) continue;
    best = b;
    least = metres;
  }
  return best;
}

/* Sharing it out */

// A starved or blocked machine only idles. Docks, fences and pads are always on.
const waiting = /^(Starved|Blocked|Not linked|Out of range|Receiver full|No recipe)/;
const wants = b => drawOf(b.kind, b.mk) * (waiting.test(b.reason) ? POWER.idle : 1);

// Returns true when a fence has gained or lost its power.
export function tickPower(state) {
  const { world, colony } = state;
  const sun = sunDirection(colony);
  let switched = false;
  const views = [];
  let dark = 0; // Buildings with no source of power at all.
  for (const { id, members } of gridsOf(world, colony).grids) {
    let made = 0,
      wanted = 0,
      stored = 0,
      capacity = 0,
      panels = 0,
      users = 0,
      lit = 0;
    let live = false;
    const batteries = [];
    for (const { b, p } of members) {
      if (b.kind === 'hub') {
        made += POWER.hub;
        live = true;
      } else if (SOLAR.includes(b.kind)) {
        b.made = peakOf(colony, b.mk) * sunlight(colony, p, sun);
        made += b.made;
        panels++;
        if (b.made > 0) lit++;
        live = true;
      } else if (b.kind === 'battery') {
        const most = capacityOf(colony, b.mk);
        b.charge = Math.min(most, b.charge || 0);
        stored += b.charge;
        capacity += most;
        batteries.push({ b, most });
        live = true;
      } else if (!isConnector(b.kind)) {
        wanted += wants(b);
        users++;
      }
    }
    // Batteries fill evenly by the space they have, and empty by what they hold.
    let used = Math.min(made, wanted);
    const spare = ((made - wanted) * seconds) / hour;
    if (spare > 0 && capacity > stored) {
      const share = Math.min(1, spare / (capacity - stored));
      for (const { b, most } of batteries) b.charge += (most - b.charge) * share;
    } else if (spare < 0 && stored > 0) {
      const share = Math.min(1, -spare / stored);
      for (const { b } of batteries) b.charge -= b.charge * share;
      used += (share * stored * hour) / seconds;
    }
    const share = !live ? 0 : wanted > 0 ? Math.max(POWER.floor, Math.min(1, used / wanted)) : 1;
    for (const { b } of members) {
      if (isConnector(b.kind) || SOLAR.includes(b.kind) || b.kind === 'battery') continue;
      if (b.kind === 'fence' && (b.power ?? 1) > 0 !== share > 0) switched = true;
      b.power = share;
    }
    const after = batteries.reduce((n, { b }) => n + b.charge, 0);
    if (!live) dark += users;
    else views.push({ id, made, wanted, used, share, stored: after, capacity, panels, lit, users });
  }
  state.power = { grids: views, dark };
  return switched;
}

// For the monitor: the busiest grids first, plus the colony's totals.
export function powerView(state) {
  const { grids: all = [], dark = 0 } = state.power ?? {};
  const grids = [...all].sort((a, b) => b.wanted - a.wanted || a.id - b.id);
  const sum = key => grids.reduce((n, grid) => n + grid[key], 0);
  return {
    made: sum('made'),
    wanted: sum('wanted'),
    used: sum('used'),
    stored: sum('stored'),
    capacity: sum('capacity'),
    dark,
    grids: grids.slice(0, 40),
  };
}
