// What achievements need to know that nothing else keeps: how clean each sector is, who
// has stood where, and how long the machines and the lights have kept going.
// Lasting facts live on the colony or a contractor. Rolling ones start again on load.
import { isFixed } from '../data/factory.js';
import { DEEDS } from '../data/achievements.js';
import { RAW_DUST, TOOLS } from '../data/kit.js';
import { LANDING } from '../data/landing.js';
import { PLANETS } from '../data/planet.js';
import { ADVANCEMENTS } from '../data/progression.js';
import { neighbours, regionAt } from '../world/grid.js';
import { direction, dot, mix, unit } from '../world/surface.js';
import { isMachine } from './flow.js';
import { linkMetres } from './launchers.js';
import { gridsOf } from './power.js';
import { count, tallied, yardOf } from './tally.js';

const hz = LANDING.hz;
const sol = LANDING.sol;
const PENTAGONS = 12;
const DROP = 4; // The crashed supply drop's place in world.sites.
const FROST = 5;

/* How clean everything is */

// Counted once from the planet, then kept up to date region by region.
function censusOf(state) {
  if (state.census) return state.census;
  const { world } = state;
  const { count: regions, remaining, biome, sector, centres } = world;
  const sectors = PLANETS[world.size].sectors;
  const pair = n => ({ done: new Uint32Array(n), total: new Uint32Array(n) });
  const census = {
    biomes: pair(RAW_DUST.length),
    sectors: pair(sectors),
    rust: pair(sectors),
    caps: pair(2),
    north: new Uint8Array(sectors),
  };
  const height = new Float64Array(sectors);
  for (let id = 0; id < regions; id++) {
    height[sector[id]] += centres[3 * id + 1];
    tick(census, world, id, 'total');
    if (!remaining[id]) tick(census, world, id, 'done');
  }
  for (let s = 0; s < sectors; s++) census.north[s] = +(height[s] > 0);
  // Every planet has a rustiest sector, even if none of them has very much.
  census.rustEnough = Math.min(DEEDS.rustSector, Math.max(...census.rust.total));
  return (state.census = census);

  function tick(to, { biome: kinds }, id, key) {
    const kind = kinds[id];
    to.biomes[key][kind]++;
    to.sectors[key][sector[id]]++;
    if (kind === 2) to.rust[key][sector[id]]++;
    if (biome[id] === FROST) to.caps[key][+(centres[3 * id + 1] < 0)]++;
  }
}

export function markClean(state, id) {
  const { census, world } = state;
  if (!census) return;
  const kind = world.biome[id];
  census.biomes.done[kind]++;
  census.sectors.done[world.sector[id]]++;
  if (kind === 2) census.rust.done[world.sector[id]]++;
  if (kind === FROST) census.caps.done[+(world.centres[3 * id + 1] < 0)]++;
}

const best = ({ done, total }, test = () => true) => {
  let share = 0;
  for (let i = 0; i < total.length; i++)
    if (total[i] && test(i)) share = Math.max(share, (100 * done[i]) / total[i]);
  return share;
};

/* What a contractor's hands did this tick */

export function noteWork(state, player, kit, { kg, finished, blasted, blast }) {
  if (kit.kind) {
    if (kit.kind === 'titan' && !tallied(player, 'titan')) count(player, 'titan');
    if (kit.kind === 'plow' && finished) count(player, 'plowed', finished);
  } else if (finished && player.tool === 0) count(player, 'toothbrush', finished);
  if (kit.special === 'blower' && kg) count(player, 'blown', kg);
  if (blast === 'bomb' && blasted) count(player, 'bombed', blasted);
  if (!state.tiers) return;
  // One bit for each kind of dust that was swept up.
  for (let tier = 1; tier < RAW_DUST.length; tier++)
    if (state.tiers & (1 << tier)) been(state, player, `dust${tier}`);
}

/* Where a contractor has been */

function been({ colony }, player, place) {
  (player.been ??= {})[place] = colony.ticks;
}

const flat = p => Math.hypot(p[0], p[1]);

// A lap in quarters: away from Landfall, to the far side, halfway back, and home, with
// the way back on the other side of the planet from the way out. `now.out` keeps the way
// out of Landfall, so a finished lap still knows which direction it went.
function lap(world, player) {
  const now = (player.lap ??= { quarter: 0, home: false });
  if (now.quarter !== 4) circle(world, player, now);
}

export function circle(world, player, now) {
  const { p } = player;
  const angle = Math.acos(Math.max(-1, Math.min(1, p[2])));
  if (player.ride) return Object.assign(now, { quarter: 0, home: false });
  if (angle * world.radius < DEEDS.place * 2) {
    if (now.quarter === 3) now.quarter = 4;
    else Object.assign(now, { quarter: 0, home: true });
    return;
  }
  if (!now.home) return;
  const across = [p[0] / flat(p), p[1] / flat(p)];
  if (now.quarter === 0 && angle > Math.PI / 4) Object.assign(now, { quarter: 1, out: across });
  if (now.quarter === 1) {
    // Wandering sideways on the near side only changes where the lap starts from.
    if (angle < Math.PI / 2) now.out = across;
    if (angle > Math.PI * 0.85) now.quarter = 2;
  }
  if (now.quarter === 2 && angle < Math.PI / 2)
    now.quarter = across[0] * now.out[0] + across[1] * now.out[1] < 0 ? 3 : 1;
  if (now.quarter === 3 && angle > Math.PI * 0.85) now.quarter = 2;
}

export const atNorthPole = (world, { p, ride }) =>
  !ride && Math.hypot(...mix([0, 1, 0], p, 1, -1)) * world.radius < DEEDS.pole;

function visitPlaces(state, player) {
  const { world, colony } = state;
  lap(world, player);
  if (player.ride) return;
  const metres = p => Math.hypot(...mix(p, player.p, 1, -1)) * world.radius;
  if (atNorthPole(world, player)) been(state, player, 'north');
  if (metres([0, -1, 0]) < DEEDS.pole) been(state, player, 'south');
  if (metres(direction(world, world.sites[DROP].id)) < DEEDS.place) been(state, player, 'drop');
  for (let site = 0; site < 4; site++) {
    const open = site === 0 || colony.basesFound?.includes(site);
    if (open && metres(direction(world, world.sites[site].id)) < DEEDS.place)
      been(state, player, `base${site}`);
  }
  const here = regionAt(world, ...player.p);
  if (here < PENTAGONS && !player.markers?.includes(here)) (player.markers ??= []).push(here);
  for (const id of [here, ...neighbours(world, here)]) {
    const kind = world.biome[id];
    if (world.features[id] !== 2 || kind < 3 || player.sights?.includes(kind)) continue;
    (player.sights ??= []).push(kind);
  }
}

// How many of a group of places were visited inside one sol, ending now.
const GROUPS = {
  pole: ['north', 'south'],
  base: [0, 1, 2, 3].map(site => `base${site}`),
  dust: [1, 2, 3, 4, 5].map(tier => `dust${tier}`),
};
const within = ({ colony }, player, group) =>
  GROUPS[group].reduce(
    (n, place) => n + (colony.ticks - (player?.been?.[place] ?? -Infinity) <= sol * hz ? 1 : 0),
    0,
  );

/* Machines, belts and power, looked at once a second */

const freshWatch = () => ({ machines: new Map(), grids: new Map(), intake: [], line: 0, storm: null });

function watchMachines(state, watch) {
  const { colony } = state;
  const minute = colony.ticks % (60 * hz) === 0;
  const standing = new Set();
  for (const b of colony.buildings) {
    if (b.planned || !isMachine(b.kind)) continue;
    standing.add(b.id);
    let m = watch.machines.get(b.id);
    if (!m)
      watch.machines.set(b.id, (m = { ran: b.ran || 0, stuck: 0, worked: 0, from: b.ran || 0, log: [] }));
    const ran = (b.ran || 0) - m.ran;
    m.ran = b.ran || 0;
    if (!ran) {
      // One that has never made anything is unfinished, not stuck.
      m.stuck += b.lastRecipe ? 1 : 0;
      m.worked = 0;
    } else if (m.stuck < DEEDS.stuck) m.stuck = 0;
    else if (++m.worked >= DEEDS.fixed) {
      count(colony, 'fixed');
      m.stuck = m.worked = 0;
    }
    if (!minute) continue;
    m.log.push(m.ran - m.from);
    m.from = m.ran;
    if (m.log.length > DEEDS.line.minutes) m.log.shift();
  }
  for (const id of watch.machines.keys()) if (!standing.has(id)) watch.machines.delete(id);
  if (minute) watch.line = longestLine(colony, watch);
}

// The most busy machines joined up by belts. A hub is in every line, so it joins none.
function longestLine(colony, { machines }) {
  const { minutes, busy } = DEEDS.line;
  const parent = new Map();
  const isBusy = id => {
    const { log } = machines.get(id);
    return log.length === minutes && log.reduce((a, b) => a + b, 0) >= busy * minutes * 600;
  };
  let steady = 0;
  for (const b of colony.buildings) {
    if (b.planned || isFixed(b.kind)) continue;
    if (isMachine(b.kind)) {
      if (!isBusy(b.id)) continue;
      steady++;
    }
    parent.set(b.id, b.id);
  }
  if (!steady) return 0;
  for (const b of colony.belts) if (!b.planned) parent.set(b.id, b.id);
  function root(id) {
    while (parent.get(id) !== id) {
      parent.set(id, parent.get(parent.get(id)));
      id = parent.get(id);
    }
    return id;
  }
  for (const belt of colony.belts) {
    if (belt.planned) continue;
    for (const end of [belt.from, belt.to]) if (parent.has(end)) parent.set(root(belt.id), root(end));
  }
  const sizes = new Map();
  for (const id of machines.keys()) if (parent.has(id)) sizes.set(root(id), (sizes.get(root(id)) || 0) + 1);
  return Math.max(...sizes.values());
}

function watchPower(state, watch) {
  const { colony, power } = state;
  const grids = power?.grids ?? [];
  const steady = grid => grid.wanted > 0 && grid.share >= DEEDS.full;
  const seen = new Set();
  for (const grid of grids) {
    if (!grid.panels) continue;
    seen.add(grid.id);
    let g = watch.grids.get(grid.id);
    if (!g) watch.grids.set(grid.id, (g = { dark: 0, held: true, both: 0 }));
    if (grid.lit) {
      if (g.held && g.dark >= DEEDS.night * sol) count(colony, 'nights');
      Object.assign(g, { dark: 0, held: true });
    } else {
      g.dark++;
      g.held &&= steady(grid);
    }
    g.both = grid.lit && grid.lit < grid.panels && steady(grid) ? g.both + 1 : 0;
  }
  for (const id of watch.grids.keys()) if (!seen.has(id)) watch.grids.delete(id);

  const solar = grids.some(grid => grid.panels && grid.wanted > 0);
  const failing = grids.some(grid => grid.wanted > 0 && !steady(grid));
  watch.failing = failing;
  if (colony.weather) {
    watch.storm ??= { held: true };
    watch.storm.held &&= solar && !failing;
  } else if (watch.storm) {
    if (watch.storm.held) count(colony, 'stormProof');
    watch.storm = null;
  }
}

export function initDeeds(state) {
  const { colony } = state;
  state.watch = freshWatch();
  if (colony.reached) return;
  // Nobody wrote down when an older colony reached its levels.
  colony.reached = {};
  for (let level = 1; level <= colony.level; level++) colony.reached[level] = null;
}

export function tickDeeds(state) {
  const { colony, players, watch } = state;
  if (colony.ticks % (hz / 4) === 0) for (const player of players) if (player.p) visitPlaces(state, player);
  if (colony.level && colony.reached[colony.level] === undefined) colony.reached[colony.level] = colony.time;
  if (colony.ticks % hz) return;
  watchMachines(state, watch);
  watchPower(state, watch);
  watch.intake.push(tallied(colony, 'intake'));
  if (watch.intake.length > 61) watch.intake.shift();
}

/* The questions, asked through measure() in tally.js */

const share = (part, whole) => (whole ? (100 * part) / whole : 0);

// How far around the planet the belts that match would reach, as a percentage.
export const beltLap = ({ world, colony }, test = () => true) =>
  share(
    colony.belts.reduce((n, b) => n + (!b.planned && test(b) ? b.path.length : 0), 0),
    2 * Math.PI * world.radius,
  );

export const DEED_QUESTIONS = {
  swept: ({ colony }, player, item) => tallied(colony, item ? `swept ${item}` : 'swept'),
  biome: (state, player, tier) =>
    censusOf(state).biomes.done[tier] - (tier === 1 ? yardOf(state.world, state.colony) : 0),
  biomeShare(state, player, tier) {
    const { done, total } = censusOf(state).biomes;
    return share(done[tier], total[tier]);
  },
  bestSector: state => best(censusOf(state).sectors),
  sectors(state) {
    const { done, total } = censusOf(state).sectors;
    return done.reduce((n, clean, i) => n + (total[i] && clean === total[i] ? 1 : 0), 0);
  },
  north(state) {
    const { sectors, north } = censusOf(state);
    let done = 0,
      total = 0;
    north.forEach((is, i) => {
      if (!is) return;
      done += sectors.done[i];
      total += sectors.total[i];
    });
    return share(done, total);
  },
  rustSector(state) {
    const { rust, rustEnough } = censusOf(state);
    return best(rust, i => rust.total[i] >= rustEnough);
  },
  frostCap: state => best(censusOf(state).caps),

  been: (state, player, place) => +(player?.been?.[place] !== undefined),
  within,
  lap: (state, player) => player?.lap?.quarter || 0,
  markers: (state, player) =>
    (player?.markers ?? []).filter(id => Math.abs(state.world.centres[3 * id + 1]) < 0.99).length,
  allMarkers: (state, player) => player?.markers?.length || 0,
  sights: (state, player) => player?.sights?.length || 0,

  kit: (state, player, mk) => (player?.owned ?? []).filter(id => TOOLS[id]?.mk === mk).length,
  weather: (state, player) => player?.weatherCaught || 0,
  topRobots({ colony: { robots } }) {
    return share(robots.filter(r => r.mk === DEEDS.topMk).length, Math.max(robots.length, DEEDS.fleet));
  },

  line: ({ watch }) => watch?.line || 0,
  intake({ watch }) {
    const taken = watch?.intake ?? [];
    return taken.length > 60 ? (taken[60] - taken[0]) / 60 : 0;
  },
  beltLap: state => beltLap(state),

  charged: ({ power }) =>
    (power?.grids ?? []).reduce(
      (most, { stored, capacity }) =>
        Math.max(most, stored > 0.999 * capacity ? share(capacity, capacity) : share(stored, capacity)),
      0,
    ),
  kilowatts: ({ power }) => (power?.grids ?? []).reduce((n, grid) => n + grid.made, 0),
  hubsJoined: ({ world, colony }) =>
    gridsOf(world, colony).grids.reduce(
      (most, { members }) => Math.max(most, members.filter(({ b }) => b.kind === 'hub').length),
      0,
    ),
  allSol: ({ watch }) => share(Math.max(0, ...[...(watch?.grids.values() ?? [])].map(g => g.both)), sol),
  linked: ({ colony }) => linksOf(colony).length,
  linkFar: ({ world, colony }) =>
    linksOf(colony).reduce((most, [a, b]) => Math.max(most, linkMetres(world, a, b)), 0),

  // The minute a level was reached, if that was soon enough.
  early: ({ world, colony }) =>
    +(colony.reached?.[1] != null && colony.reached[1] <= 60 * DEEDS.early[world.size]),
  advanced: ({ colony }) =>
    ADVANCEMENTS.flat().reduce((n, row) => n + (colony.advancements.includes(row.key) ? 1 : 0), 0),
};

function linksOf({ buildings }) {
  const links = [];
  for (const b of buildings) {
    if (b.kind !== 'launcher' || b.planned || b.link == null) continue;
    const target = buildings.find(other => other.id === b.link && !other.planned);
    if (target) links.push([b, target]);
  }
  return links;
}

// The one that has a closing date.
export const tooLate = ({ world, colony }, key) =>
  key === 'early' && (colony.reached?.[1] === null || colony.time > 60 * DEEDS.early[world.size]);
