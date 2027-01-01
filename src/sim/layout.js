// Pure queries shared by the hammer's preview and the authoritative worker.
import { BELT_SECTION, BUILDINGS, buildCost, DECKS, isFixed, SLOTS } from '../data/factory.js';
import { DEPOT } from '../data/scenery.js';
import { LAUNCHER } from '../data/power.js';
import { BASES } from '../data/colonies.js';
import { baseGround, baseNear } from '../world/bases.js';
import { depotDocks, hubDocks } from '../world/depot.js';
import { FLAGS } from '../world/generate.js';
import {
  CELLS,
  cellPoint,
  cellRing,
  footprint,
  offsetSpot,
  regionOf,
  spacing,
  walk,
} from '../world/lattice.js';
import { rockGap } from '../world/rocks.js';
import { dot, mix, unit } from '../world/surface.js';

export function unlocked(colony, kind) {
  const rule = BUILDINGS[kind];
  if (!rule || isFixed(kind)) return false;
  if (colony.creative) return true;
  return (
    rule.tier <= colony.level + 1 && (!rule.advancement || colony.advancements.includes(rule.advancement))
  );
}

// The best Mk this colony can build, of one kind or in general.
export function topMk(colony, kind) {
  let mk = colony.creative ? 5 : colony.level + 1;
  if (kind === 'launcher' && !colony.creative && !colony.advancements.includes('longRange'))
    mk = Math.min(mk, LAUNCHER.longRange - 1);
  return Math.min(mk, BUILDINGS[kind]?.max ?? 5);
}

// A belt is priced by its length in metres. Prices stay whole.
export function costOf(kind, mk, length = 1) {
  const share = kind === 'belt' ? length / BELT_SECTION : 1;
  return Object.fromEntries(
    Object.entries(buildCost(kind, mk)).map(([item, n]) => [item, Math.ceil(n * share)]),
  );
}

export function upgradeCost(obj) {
  if (obj.path) return costOf('belt', obj.mk + 1, obj.path.length);
  const cost = costOf(obj.kind, obj.mk + 1);
  for (const [item, n] of Object.entries(costOf(obj.kind, obj.mk))) {
    cost[item] -= n;
    if (!cost[item]) delete cost[item];
  }
  return cost;
}

export const affordable = (hub, cost) => Object.entries(cost).every(([item, n]) => (hub[item] || 0) >= n);
export const joins = (belt, id) => belt.from === id || belt.to === id;

/* What stands where */

// Junctions sit on one deck, so they can be stacked. A ramp joins two decks.
// Everything else fills its cells from the ground up.
export const JUNCTIONS = ['splitter', 'merger', 'filter', 'priority', 'unloader'];
// These stand on legs, so there may be dust or rock underneath.
export const STILTS = ['ramp', 'pylon', 'tower'];
function decksOf({ kind, deck = 1 }) {
  if (JUNCTIONS.includes(kind)) return [deck];
  if (kind === 'ramp') return [deck, deck + 1];
  return Array.from({ length: DECKS }, (_, i) => i + 1);
}
const keyOf = (cell, deck) => cell * (DECKS + 1) + deck;

// Occupied cells are looked up, never stored for the planet. The table is rebuilt
// from the buildings and belts whenever either list or the layout changes.
const tables = new WeakMap();
export function occupancy(colony) {
  const { buildings, belts, layoutVersion } = colony;
  const old = tables.get(colony);
  if (
    old?.version === layoutVersion &&
    old.buildings === buildings &&
    old.belts === belts &&
    old.size === buildings.length * 1e6 + belts.length
  )
    return old;
  const table = {
    version: layoutVersion,
    buildings,
    belts,
    size: buildings.length * 1e6 + belts.length,
    solid: new Map(),
    lines: new Map(),
    ramps: new Map(),
    bridges: new Map(),
    byId: new Map(),
    attached: new Map(),
    hubs: buildings.filter(b => b.kind === 'hub'),
  };
  for (const b of buildings) {
    table.byId.set(b.id, b);
    if (b.kind === 'ramp') table.ramps.set(b.cell, b);
    if (b.kind === 'bridge') for (const cell of b.cells) table.bridges.set(cell, b);
    else for (const deck of decksOf(b)) for (const cell of b.cells) table.solid.set(keyOf(cell, deck), b);
  }
  for (const belt of belts) {
    table.byId.set(belt.id, belt);
    for (const id of [belt.from, belt.to]) {
      if (id == null) continue;
      if (!table.attached.has(id)) table.attached.set(id, []);
      table.attached.get(id).push(belt);
    }
    belt.path.forEach((cell, i) => {
      table.lines.set(keyOf(cell, belt.decks[i]), belt);
      // The top of a ramp belongs to the belt too.
      if (i + 1 < belt.path.length && belt.decks[i + 1] !== belt.decks[i])
        table.lines.set(keyOf(cell, belt.decks[i + 1]), belt);
    });
  }
  tables.set(colony, table);
  return table;
}
export const forget = colony => tables.delete(colony);
export const buildingAt = (colony, cell, deck) => {
  const { solid, bridges } = occupancy(colony);
  if (deck) return solid.get(keyOf(cell, deck)) ?? bridges.get(cell) ?? null;
  for (let d = 1; d <= DECKS; d++) if (solid.has(keyOf(cell, d))) return solid.get(keyOf(cell, d));
  return bridges.get(cell) ?? null;
};
export const beltAt = (colony, cell, deck) => {
  const { lines } = occupancy(colony);
  if (deck) return lines.get(keyOf(cell, deck)) ?? null;
  for (let d = DECKS; d > 0; d--) if (lines.has(keyOf(cell, d))) return lines.get(keyOf(cell, d));
  return null;
};
// The same colony with one building, and the belts joined to it, lifted out.
export const without = (colony, id) => ({
  ...colony,
  buildings: colony.buildings.filter(b => b.id !== id),
  belts: colony.belts.filter(b => !joins(b, id)),
});

// Rock, ruins, region pentagons and the depot itself. Large rocks only take the
// ground they stand on, but a region with one can never hold a building.
function rough(world, colony, cell, building, placing = false) {
  const region = regionOf(world, cell);
  const flags = world.flags[region];
  if (region < 12) return true;
  const p = cellPoint(world, cell);
  if (flags & FLAGS.ruin) {
    // A base that is back online shares its ground, apart from the domes.
    const site = baseNear(world, p, 95);
    const hub = site && occupancy(colony).hubs.find(b => b.site === site);
    if (!hub || baseGround(world, site, cell)) return true;
    if (placing && hubDocks(world, hub).mouths.has(cell)) return true;
  }
  if (flags & FLAGS.large && building) return true;
  if (rockGap(world, region, p) < 0.6) return true;
  if (p[2] < 0.99) return false;
  // The depot model faces north, which puts its own x axis to the west.
  const x = -p[0] * world.radius,
    z = p[1] * world.radius;
  const middle = Math.hypot(x, z);
  if (middle < DEPOT.indoors) return true;
  const { cabinets, mouths } = depotDocks(world);
  if (cabinets.has(cell) || (placing && mouths.has(cell))) return true;
  return DEPOT.solids.some(s => Math.hypot(x - s.x, z - s.z) < s.r);
}

export const regionsUnder = (world, cells) => [...new Set(cells.map(cell => regionOf(world, cell)))];

// A building being moved doesn't block itself, and its own belts get new routes.
export function placement(
  { world, colony },
  kind,
  cell,
  rotation = 0,
  { deck = 1, moving = null, insert = true } = {},
) {
  if (!Number.isInteger(cell) || cell < 0) throw new Error('Choose a spot.');
  const { size } = BUILDINGS[kind];
  const base = { kind, cell, region: regionOf(world, cell), rotation };
  if (JUNCTIONS.includes(kind)) base.deck = deck;
  // A ramp at the top deck would have nowhere to go.
  if (kind === 'ramp') base.deck = Math.min(deck, DECKS - 1);
  const cells = footprint(world, cell, size, rotation);
  if (!cells) return { ...base, cells: [cell], regions: [base.region], colors: ['red'] };
  const site = moving === null ? colony : without(colony, moving);
  const { solid, lines, bridges } = occupancy(site);
  const run = insert && INSERTABLE.includes(kind) ? lines.get(keyOf(cell, deck)) : null;
  const onRun = !!run;
  // Slot 0 of a through-building sits on the belt it replaces.
  if (onRun && !JUNCTIONS.includes(kind)) base.deck = deck;
  const decks = decksOf(base);
  const regions = new Map();
  const colors = cells.map(id => {
    const region = regionOf(world, id);
    regions.set(region, true);
    if (bridges.has(id) || rough(world, site, id, !STILTS.includes(kind), true)) return 'red';
    for (const d of kind === 'bridge' ? decksOf({}) : decks) {
      const key = keyOf(id, d);
      if (solid.has(key) || (kind !== 'bridge' && !onRun && lines.has(key))) return 'red';
    }
    return 'green';
  });
  const place = { ...base, cells, regions: [...regions.keys()], colors };
  if (onRun && !colors.includes('red')) {
    const splice = insertion(world, site, place);
    if (!splice) colors.fill('red');
    else place.splice = splice;
  }
  return place;
}

// Why the ghost is red, in the same words on both sides.
export const refusal = ({ colors }) => (colors.includes('red') ? 'That space is taken.' : null);

// Turn a copied offset and heading to match where the layout is going.
export function pasted(world, cell, rotation, { offset, rotation: own }) {
  const [heading, ahead, aside] = offset;
  const spot = offsetSpot(world, cell, [(heading + rotation) % 6, ahead, aside]);
  return spot ? { cell: spot.cell, rotation: (rotation + own + spot.shift) % 6 } : { cell: null, rotation };
}

/* Docks */

const sides = {
  splitter: [[3], [0, 1, 5]],
  merger: [[3, 2, 4], [0]],
  filter: [[3], [0, 1, 5]],
  priority: [[3], [0, 1, 5]],
  trap: [[], [0]],
  dock: [[], [0]],
  beacon: [[], []],
  fence: [[], []],
  belt: [[], []],
  ramp: [[], []],
  bridge: [[], []],
  solar: [[], []],
  array: [[], []],
  battery: [[], []],
  pylon: [[], []],
  tower: [[], []],
  launcher: [[3], []],
  receiver: [[], [0]],
  pad: [[], []],
  // Satellites leave upwards.
  rocket: [[3], []],
  earth: [[], []],
};
// Which sides take goods in and which send them out.
export const mouthsOf = kind => sides[kind] ?? [[3], [0]];
// A building can drop onto a belt when goods can enter it and leave again.
export const INSERTABLE = Object.keys(BUILDINGS).filter(kind => {
  if (isFixed(kind) || kind === 'belt') return false;
  const [ins, outs] = mouthsOf(kind);
  return ins.length > 0 && outs.length > 0;
});
const docked = new WeakMap();

// Where belts meet a building. Inputs are at the back, one deck for each
// ingredient. The output is at the front. Landfall has six exterior pairs.
export function docksOf(world, b) {
  const old = docked.get(b);
  if (old?.cell === b.cell && old.rotation === b.rotation && old.deck === b.deck) return old;
  const { size } = BUILDINGS[b.kind];
  const result = { cell: b.cell, rotation: b.rotation, deck: b.deck, inputs: [], outputs: [] };
  const reach = Math.ceil(size / 2);
  function add(list, spot, deck, slot) {
    if (spot)
      list.push({ cell: spot.cell, deck, slot, outward: spot.heading, inward: (spot.heading + 3) % 6 });
  }
  if (b.kind === 'hub') {
    const { inputs, outputs } = hubDocks(world, b);
    result.inputs = inputs;
    result.outputs = outputs;
  } else {
    const [ins, outs] = mouthsOf(b.kind);
    const at = side => walk(world, b.cell, (b.rotation + side) % 6, reach);
    const deck = b.deck ?? 1;
    for (const side of ins)
      for (let slot = 0; slot < (SLOTS[b.kind] ?? 1); slot++) add(result.inputs, at(side), deck + slot, slot);
    for (const side of outs) add(result.outputs, at(side), deck, 0);
  }
  docked.set(b, result);
  return result;
}

/* Routes */

// Steps looked at before giving up. The hammer searches again whenever the aim moves,
// so a hopeless route has to fail quickly.
const LIMIT = 9000;
const TURN = 0.35; // A turn costs this much of a metre, so belts prefer to run straight.

function heap() {
  const items = [];
  const less = (a, b) => a.f < b.f || (a.f === b.f && a.g > b.g);
  return {
    get size() {
      return items.length;
    },
    push(item) {
      let i = items.push(item) - 1;
      while (i) {
        const up = (i - 1) >> 1;
        if (!less(item, items[up])) break;
        items[i] = items[up];
        i = up;
      }
      items[i] = item;
    },
    pop() {
      const top = items[0];
      const last = items.pop();
      if (items.length) {
        let i = 0;
        for (;;) {
          let next = 2 * i + 1;
          if (next >= items.length) break;
          if (next + 1 < items.length && less(items[next + 1], items[next])) next++;
          if (!less(items[next], last)) break;
          items[i] = items[next];
          i = next;
        }
        items[i] = last;
      }
      return top;
    },
  };
}

// Steps between two places on a hex grid, measured on the ground around the goal.
function stepsTo(world, cell) {
  const goal = cellPoint(world, cell);
  const ring = cellRing(world, cell).map(id => unit(mix(cellPoint(world, id), goal, 1, -1)));
  const normals = [0, 1, 2].map(k => unit(mix(ring[k], ring[k + 1], 1, 1)));
  const scale = ((2 / Math.sqrt(3)) * world.radius) / spacing(world, cell);
  return p => {
    const d = mix(p, goal, 1, -1);
    return scale * Math.max(...normals.map(n => Math.abs(dot(d, n))));
  };
}

// Where a belt may run. Remembers what it has looked up for one search.
function openGround({ world, colony }) {
  const { solid, lines, ramps, bridges } = occupancy(colony);
  const rings = new Map(),
    blocked = new Map();
  const ringOf = cell => {
    if (!rings.has(cell)) rings.set(cell, cellRing(world, cell));
    return rings.get(cell);
  };
  function free(cell, deck) {
    const key = keyOf(cell, deck);
    const ramp = ramps.get(cell);
    if (ramp && (deck === ramp.deck || deck === ramp.deck + 1)) return !lines.has(keyOf(cell, ramp.deck));
    if (solid.has(key) || (lines.has(key) && !bridges.has(cell))) return false;
    if (!blocked.has(cell)) blocked.set(cell, ringOf(cell).length !== 6 || rough(world, colony, cell, false));
    return !blocked.get(cell);
  }
  return { ringOf, free, ramps };
}

// A* over cell, deck and heading. Belts turn by 60 degrees at most, and only a
// ramp tower changes their height. The search never touches a planet-sized table.
function search({ world }, { ringOf, free, ramps }, starts, target, arrived, reach, straight) {
  const steps = stepsTo(world, target);
  const estimate = cell => Math.max(0, steps(cellPoint(world, cell)) - reach);
  const best = new Map();
  const open = heap();
  function visit(cell, deck, heading, g, from) {
    const key = keyOf(cell, deck) * 6 + heading;
    if ((best.get(key) ?? Infinity) <= g) return;
    best.set(key, g);
    open.push({ cell, deck, heading, g, f: g + estimate(cell), from, key });
  }
  for (const { cell, deck, outward } of starts) visit(cell, deck, outward, 0, null);
  let n = 0;
  for (; open.size && n < LIMIT; n++) {
    const node = open.pop();
    if (best.get(node.key) < node.g) continue;
    const { cell, deck, heading, g } = node;
    const ramp = ramps.get(cell);
    const climbs = !!ramp && (deck === ramp.deck || deck === ramp.deck + 1);
    const exitDeck = climbs ? 2 * ramp.deck + 1 - deck : deck;
    // A ramp is never a dead end: arriving on it means the belt runs through.
    let end = climbs ? arrived({ cell, deck: exitDeck, heading }) : arrived(node);
    if (end) {
      const path = [],
        decks = [];
      for (let step = node; step; step = step.from) {
        path.push(step.cell);
        decks.push(step.deck);
      }
      path.reverse();
      decks.reverse();
      if (climbs) {
        const next = ringOf(cell)[heading];
        if (next != null && free(next, exitDeck) && !path.includes(next)) {
          path.push(next);
          decks.push(exitDeck);
        } else decks[decks.length - 1] = exitDeck;
      }
      if (new Set(path).size !== path.length) break;
      return { path, decks, end };
    }
    const ring = ringOf(cell);
    const level = climbs ? 2 * ramp.deck + 1 - deck : deck;
    // A belt the player has turned leaves exactly the way it was pointed.
    for (const turn of climbs || (straight && !node.from) ? [0] : [0, 1, 5]) {
      const next = ring[(heading + turn) % 6];
      if (!free(next, level)) continue;
      const on = (ringOf(next).indexOf(cell) + 3) % 6;
      visit(next, level, on, g + 1 + (turn ? TURN : 0), node);
    }
  }
  // Only a few steps were possible, so the way out itself is shut.
  return { boxed: n < 12 };
}

const isTaken = (colony, dock) => occupancy(colony).lines.has(keyOf(dock.cell, dock.deck));
const metres = deck => `${deck} m`;

// The existing belt owns the joint itself. Start or finish on a neighbouring
// cell so the new run neither pays for nor occupies the same metre twice.
// For belt endpoints, port / slot are the sending / receiving segment index.
function taps(world, belt, index) {
  const cell = belt.path[index];
  return cellRing(world, cell).map(next => {
    const inward = cellRing(world, next).indexOf(cell);
    return { cell: next, deck: belt.decks[index], inward, outward: (inward + 3) % 6, slot: index };
  });
}

const validCell = (world, cell) =>
  Number.isInteger(cell) && cell >= 0 && cell < 10 * (world.F * CELLS) ** 2 + 2;
const validDeck = deck => Number.isInteger(deck) && deck >= 1 && deck <= DECKS;
const name = b =>
  b.kind === 'hub' ? BASES[b.site ?? 0].name : `The ${BUILDINGS[b.kind].name.toLowerCase()}`;
const blocked = b =>
  b && !b.path
    ? `${name(b)} faces something solid. Turn it, or move it.`
    : 'No clear route. Choose another spot.';

// A hub body pick is not an explicit dock choice. Only lock the route to
// a specific pad if the player actually aimed at one.
function aimed(world, b, which, cell) {
  const docks = docksOf(world, b);
  // A body pick is not an explicit dock choice. Only lock the route when the
  // player actually aimed at one mouth.
  if (![...docks.inputs, ...docks.outputs].some(d => d.cell === cell)) return docks[which];
  return docks[which].filter(d => d.cell === cell);
}

// The mouth of a building closest to a point on the ground or on its walls. Looking
// at a machine's back means its input, even though the port stands a metre outside.
export function nearestMouth(world, b, p) {
  const { inputs, outputs } = docksOf(world, b);
  let best = null,
    least = Infinity;
  for (const [which, list] of [
    ['outputs', outputs],
    ['inputs', inputs],
  ])
    for (const dock of list) {
      const away = Math.hypot(...mix(cellPoint(world, dock.cell), p, 1, -1));
      if (away >= least - 1e-12) continue;
      least = away;
      best = { which, dock };
    }
  return best;
}

// The port a belt would use at this building, going by where the player is looking. A free
// one wins over a nearer one that already has a belt. Ports stacked on one cell count once.
export function aimedMouth({ world, colony }, b, p, which = null) {
  const docks = docksOf(world, b);
  let best = null,
    least = Infinity;
  for (const list of which ? [which] : ['outputs', 'inputs'])
    for (const dock of docks[list]) {
      const metres = Math.hypot(...mix(cellPoint(world, dock.cell), p, 1, -1)) * world.radius;
      const score = metres + (isTaken(colony, dock) ? 1000 : 0);
      if (score >= least - 1e-6) continue;
      least = score;
      best = { b, which: list, dock, metres };
    }
  return best;
}

// The free port near a spot on the ground, so a belt snaps to it from a step away.
export function mouthNear(state, p, which, metres) {
  const { world, colony } = state;
  let best = null;
  for (const b of colony.buildings) {
    const reach = (BUILDINGS[b.kind].size / 2 + 3 + metres) / world.radius;
    if (b.kind !== 'hub' && Math.hypot(...mix(cellPoint(world, b.cell), p, 1, -1)) > reach) continue;
    const mouth = aimedMouth(state, b, p, which);
    if (!mouth || mouth.metres > metres || isTaken(colony, mouth.dock)) continue;
    if (!best || mouth.metres < best.metres) best = mouth;
  }
  return best;
}

// The first click may be an input. Goods still flow from an output, so the
// hammer swaps the two clicks before it asks for a route.
export function beltClick(state, spec) {
  const { colony } = state;
  const source = occupancy(colony).byId.get(spec.from);
  if (source && !source.path) {
    const docks = docksOf(state.world, source);
    const aimedIn = docks.inputs.filter(dock => dock.cell === spec.fromCell);
    const aimedOut = docks.outputs.some(dock => dock.cell === spec.fromCell);
    if ((aimedIn.length && !aimedOut) || (!docks.outputs.length && docks.inputs.length)) {
      const free = (aimedIn.length ? aimedIn : docks.inputs).filter(dock => !isTaken(colony, dock));
      // Stacked inputs share a cell. Take the height the player chose, or the lowest open one.
      const dock = free.find(d => d.deck === spec.start) ?? free[0];
      return { sink: true, source, dock, reason: dock ? undefined : 'All inputs are connected.' };
    }
  }
  return beltStart(state, spec);
}

// Put the clicks in flow order. Two inputs or two outputs cannot make a belt.
export function beltEnds(state, first, second) {
  const a = beltClick(state, first);
  const b = beltClick(state, {
    from: second.to,
    fromCell: second.toCell,
    start: second.end,
    port: second.port,
  });
  if (a.sink && b.sink) return { reason: 'Both ends take goods in.' };
  if (a.sink && a.reason) return { reason: a.reason };
  if (!a.sink && !b.sink && a.reason) return { reason: a.reason };
  if (a.sink && !b.sink && b.reason) return { reason: b.reason };
  if (!a.sink && b.sink === false && second.to != null) {
    const dest = occupancy(state.colony).byId.get(second.to);
    if (dest && !dest.path) {
      const docks = docksOf(state.world, dest);
      const aimedOut = second.toCell != null && docks.outputs.some(dock => dock.cell === second.toCell);
      const aimedIn = second.toCell != null && docks.inputs.some(dock => dock.cell === second.toCell);
      if (aimedOut && !aimedIn) return { reason: 'Both ends send goods out.' };
    }
  }
  if (a.sink)
    return {
      from: second.to,
      fromCell: second.toCell,
      start: second.end,
      to: first.from,
      toCell: first.fromCell,
      end: first.start,
      port: second.port ?? null,
    };
  return { ...first, ...second };
}

// Check the first click independently so an occupied pad or an obstacle
// never starts an impossible run.
export function beltStart(
  state,
  { from = null, fromCell, start = 1, port = null, heading = null },
  ground = openGround(state),
) {
  const { world, colony } = state;
  const { byId } = occupancy(colony);
  const source = byId.get(from);
  if (!validDeck(start)) return { reason: 'Choose a height from 1 to 4 m.' };
  if (from != null ? !source : !validCell(world, fromCell)) return { reason: 'Choose a starting point.' };
  if (source?.kind === 'bridge' || source?.kind === 'ramp')
    return beltStart(state, { from: null, fromCell: fromCell ?? source.cell, start, port, heading }, ground);
  let starts;
  if (!source) {
    starts = [0, 1, 2, 3, 4, 5].map(outward => ({ cell: fromCell, deck: start, outward, port: 0 }));
  } else if (source.path) {
    const sourceIndex = source.path.indexOf(fromCell ?? source.path.at(-1));
    if (sourceIndex < 0) return { reason: 'Aim at a cell on the belt.' };
    if (sourceIndex !== source.path.length - 1) return { reason: 'Start this belt at the end of the run.' };
    starts = taps(world, source, sourceIndex).map(d => ({ ...d, port: sourceIndex }));
  } else {
    const outputs = aimed(world, source, 'outputs', fromCell);
    if (!outputs.length) return { reason: `${name(source)} has no output here.` };
    const mouths = docksOf(world, source).outputs;
    starts = outputs
      .map(dock => ({
        ...dock,
        port: mouths.findIndex(other => other.cell === dock.cell && other.deck === dock.deck),
        deck: source.kind === 'hub' ? start : dock.deck,
      }))
      .filter(dock => !isTaken(colony, dock));
    if (port !== null) starts = starts.filter(dock => dock.port === port);
    if (!starts.length) return { reason: 'All outputs are connected.' };
  }
  starts = starts.filter(dock => ground.free(dock.cell, dock.deck));
  if (!starts.length) return { reason: blocked(source) };
  // A building's port decides which way its belt leaves. Anywhere else the player can.
  if (heading !== null && (!source || source.path)) {
    starts = starts.filter(dock => dock.outward === heading);
    if (!starts.length) return { reason: 'No room that way. Turn the belt.' };
    return { starts, source, straight: true };
  }
  return { starts, source };
}

// A null id with a cell is open ground. A belt id without a cell extends
// its downstream end (or feeds its upstream end).
export function route(
  state,
  {
    from = null,
    to = null,
    cell,
    fromCell,
    toCell = cell,
    deck = 1,
    start = deck,
    end = deck,
    port = null,
    heading = null,
  },
) {
  const lead = { from, fromCell, start, port };
  if (beltClick(state, lead).sink) {
    const ordered = beltEnds(state, lead, { to, toCell, end, port });
    if (ordered.reason) return { reason: ordered.reason };
    ({ from, fromCell, start, to, toCell, end, port } = ordered);
    heading = null;
  }
  const { world, colony } = state;
  const { byId, ramps } = occupancy(colony);
  let dest = byId.get(to);
  if (!validDeck(end)) return { reason: 'Choose a height from 1 to 4 m.' };
  if (dest?.kind === 'bridge' || dest?.kind === 'ramp') {
    toCell = toCell ?? dest.cell;
    dest = null;
    to = null;
  }
  if (
    (to != null ? !dest : !validCell(world, toCell)) ||
    (from === to && (from != null || fromCell === toCell))
  )
    return { reason: 'Choose two different spots.' };
  const ground = openGround(state);
  const { starts, source, reason, straight } = beltStart(
    state,
    { from, fromCell, start, port, heading },
    ground,
  );
  if (reason) return { reason };

  let found;
  if (dest) {
    const destIndex = dest.path?.indexOf(toCell ?? dest.path[0]);
    if (destIndex < 0) return { reason: 'Aim at a cell on the belt.' };
    if (dest.path && destIndex !== 0) return { reason: 'Join this belt at its start.' };
    const inputs = dest.path ? taps(world, dest, destIndex) : aimed(world, dest, 'inputs', toCell);
    if (!inputs.length) return { reason: `${name(dest)} has no input.` };
    const level = inputs.filter(dock => dock.deck === end);
    if (!level.length)
      return {
        reason: `${name(dest)} takes belts at ${[...new Set(inputs.map(d => metres(d.deck)))].join(', ')}.`,
      };
    let goals = level.filter(dock => !isTaken(colony, dock));
    if (!goals.length)
      return {
        reason: level.length > 1 ? 'All inputs are connected.' : `The slot at ${metres(end)} is taken.`,
      };
    goals = goals.filter(dock => ground.free(dock.cell, dock.deck));
    if (!goals.length) return { reason: blocked(dest) };
    found = search(
      state,
      ground,
      starts,
      dest.path ? dest.path[destIndex] : dest.cell,
      node =>
        goals.find(
          dock =>
            dock.cell === node.cell &&
            dock.deck === node.deck &&
            [0, 1, 5].includes((dock.inward - node.heading + 6) % 6),
        ),
      dest.path
        ? 1
        : dest.kind === 'hub'
          ? Math.max(...depotDocks(world).offsets.map(([n, side]) => n + Math.abs(side)))
          : Math.ceil(BUILDINGS[dest.kind].size / 2),
      straight,
    );
  } else {
    const ramp = ramps.get(toCell);
    const decks = ramp ? [ramp.deck, ramp.deck + 1] : [end];
    if (!decks.some(level => ground.free(toCell, level))) return { reason: blocked(null) };
    found = search(
      state,
      ground,
      starts,
      toCell,
      node => node.cell === toCell && decks.includes(node.deck),
      0,
      straight,
    );
  }
  if (found.boxed) return { reason: blocked(source) };
  if (!found.path) {
    const level = starts[0].deck;
    return {
      reason:
        level === end
          ? 'No clear route. Try another height.'
          : `This belt starts at ${metres(level)}. Add a ramp tower to reach ${metres(end)}.`,
    };
  }
  const { path, decks } = found;
  const first = starts.find(dock => dock.cell === path[0] && dock.deck === decks[0]);
  return { path, decks, port: first.port, slot: found.end.slot ?? 0, from, to, fromCell, toCell };
}

// Where a belt's first and last pieces meet a building or another run.
export function endsOf(world, colony, belt) {
  const { byId, attached } = occupancy(colony);
  const find = (id, list, cell, index) => {
    const b = byId.get(id);
    if (b && !b.path) return docksOf(world, b)[list].find(dock => dock.cell === cell)?.inward;
    let adjacent = b?.path[index];
    if (!b && belt.id != null) {
      const joining = attached.get(belt.id);
      adjacent =
        list === 'outputs'
          ? joining?.find(other => other.to === belt.id && other.slot === 0)?.path.at(-1)
          : joining?.find(other => other.from === belt.id && other.port === belt.path.length - 1)?.path[0];
    }
    if (adjacent != null) return cellRing(world, cell).indexOf(adjacent);
  };
  return {
    from: find(belt.from, 'outputs', belt.path[0], belt.port),
    to: find(belt.to, 'inputs', belt.path.at(-1), belt.slot),
  };
}

// Reuse the far endpoint when a building moves or a new junction cuts a
// line. A belt endpoint names a cell on the OTHER belt, not the one on ours.
export function anchors(colony, belt) {
  const { byId } = occupancy(colony);
  return {
    from: belt.from,
    to: belt.to,
    port: belt.port,
    fromCell: byId.get(belt.from)?.path?.[belt.port] ?? belt.path[0],
    toCell: byId.get(belt.to)?.path?.[belt.slot] ?? belt.path.at(-1),
    start: belt.decks[0],
    end: belt.decks.at(-1),
  };
}

// A tap must still meet the same cell after its host is shortened or moved.
// Collect the edits first, so a failed preview never mutates live belts.
export function retarget(colony, replacements) {
  const edits = [];
  const { attached, byId } = occupancy(colony);
  for (const [id, pieces] of replacements) {
    const host = byId.get(id);
    for (const other of attached.get(id) ?? []) {
      const [end, key] = other.from === id ? ['from', 'port'] : ['to', 'slot'];
      const line = replacements.get(other.id)?.find(p => p[end] === id) ?? other;
      if (replacements.has(other.id) && line === other) continue;
      const cell = host.path[other[key]];
      const piece = pieces.find(b => b.path.includes(cell));
      if (!piece) return null;
      const index = piece.path.indexOf(cell);
      if (piece.decks[index] !== host.decks[other[key]]) return null;
      edits.push({ line, end, key, id: piece.id, index });
    }
  }
  return edits;
}

// Replace the part under the footprint, not the entire conveyor. The same
// trial layout powers both the placement ghost and the worker transaction.
function insertion(world, colony, place) {
  const { cell, cells, deck, kind } = place;
  const { lines } = occupancy(colony);
  const touched = new Map();
  for (const spot of cells) {
    const belt = lines.get(keyOf(spot, deck));
    if (!belt) continue;
    const index = belt.path.indexOf(spot);
    const cut = touched.get(belt) ?? { first: index, last: index };
    cut.first = Math.min(cut.first, index);
    cut.last = Math.max(cut.last, index);
    touched.set(belt, cut);
  }
  const main = lines.get(keyOf(cell, deck));
  if (!main) return null;
  const ids = new Set([...touched.keys()].map(b => b.id));
  const at = main.path.indexOf(cell);
  if (at < 0) return null;
  const ring = cellRing(world, cell);
  const back = ring.indexOf(main.path[at - 1]),
    front = ring.indexOf(main.path[at + 1]);
  if (front >= 0 && (back < 0 || kind === 'merger')) place.rotation = front;
  else if (back >= 0) place.rotation = (back + 3) % 6;

  const junction = { ...place, id: colony.nextId ?? -1 };
  const trial = {
    ...colony,
    buildings: [...colony.buildings, junction],
    belts: colony.belts.filter(b => !touched.has(b)),
  };
  const docks = docksOf(world, junction);
  const replacements = new Map();
  const reroute = [];
  let inputs = 0,
    outputs = 0;
  let nextId = junction.id + 1;
  for (const [belt, { first, last }] of touched) {
    const end = belt.path.length - 1;
    if (!first && last === end) return null;
    // Never swallow an unrelated crossing, a remote machine port or a loop.
    if (first && last < end && belt !== main) return null;
    if (!first && belt.from != null && !ids.has(belt.from)) return null;
    if (last === end && belt.to != null && !ids.has(belt.to)) return null;
    if (first && ++inputs > docks.inputs.length) return null;
    if (last < end && ++outputs > docks.outputs.length) return null;
    for (let i = first; i <= last; i++)
      if (belt.decks[i] !== deck || !cells.includes(belt.path[i])) return null;
    const pieces = [];
    replacements.set(belt.id, pieces);
    const remote = anchors(colony, belt);
    for (const incoming of [true, false]) {
      if (incoming ? !first : last === end) continue;
      const start = incoming ? 0 : last + 1,
        stop = incoming ? first : end + 1;
      const path = belt.path.slice(start, stop),
        decks = belt.decks.slice(start, stop);
      const ports = incoming ? docks.inputs : docks.outputs;
      const index = ports.findIndex(d => d.cell === (incoming ? path.at(-1) : path[0]));
      const spec = incoming
        ? { ...remote, to: junction.id, end: deck }
        : { ...remote, from: junction.id, start: deck, port: null };
      const line = { id: pieces.length ? nextId++ : belt.id, from: spec.from, to: spec.to };
      pieces.push(line);
      if (index < 0) {
        reroute.push({ line, spec });
        continue;
      }
      Object.assign(line, {
        path,
        decks,
        port: incoming ? belt.port : index,
        slot: incoming ? 0 : belt.slot,
      });
      trial.belts.push(line);
    }
  }
  // Reserve the straight stretches before routing bends and side feeds:
  // a new approach must not take another arm's cells or physical mouth.
  for (const { line, spec } of reroute) {
    const plan = route({ world, colony: trial }, spec);
    if (!plan.path) return null;
    Object.assign(line, plan);
    trial.belts.push(line);
  }
  const edits = retarget(colony, replacements);
  return edits && { touched, replacements, edits, nextId };
}
