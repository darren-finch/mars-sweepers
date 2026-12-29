// Pure queries shared by the hammer's preview and the authoritative worker.
import { BELT_SECTION, BUILDINGS, buildCost, DECKS, SLOTS } from '../data/factory.js';
import { DEPOT, HALL, PROPS } from '../data/scenery.js';
import { FLAGS } from '../world/generate.js';
import { cellPoint, cellRing, footprint, offsetSpot, regionOf, spacing, walk } from '../world/lattice.js';
import { direction, dot, mix, unit } from '../world/surface.js';

export function unlocked(colony, kind) {
  const rule = BUILDINGS[kind];
  return (
    !!rule &&
    kind !== 'hub' &&
    kind !== 'rocket' &&
    rule.tier <= colony.level + 1 &&
    (!rule.advancement || colony.advancements.includes(rule.advancement))
  );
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
  };
  for (const b of buildings) {
    if (b.kind === 'ramp') table.ramps.set(b.cell, b);
    if (b.kind === 'bridge') for (const cell of b.cells) table.bridges.set(cell, b);
    else for (const deck of decksOf(b)) for (const cell of b.cells) table.solid.set(keyOf(cell, deck), b);
  }
  for (const belt of belts)
    belt.path.forEach((cell, i) => {
      table.lines.set(keyOf(cell, belt.decks[i]), belt);
      // The top of a ramp belongs to the belt too.
      if (i + 1 < belt.path.length && belt.decks[i + 1] !== belt.decks[i])
        table.lines.set(keyOf(cell, belt.decks[i + 1]), belt);
    });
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
function rough(world, cell, building, size = 1) {
  const region = regionOf(world, cell);
  const flags = world.flags[region];
  if (region < 12 || flags & FLAGS.ruin) return true;
  const p = cellPoint(world, cell);
  if (flags & FLAGS.large) {
    if (building) return true;
    const gap = Math.hypot(...mix(p, direction(world, region), 1, -1)) * world.radius;
    if (gap < PROPS.large[world.biome[region]] + 0.6) return true;
  }
  if (p[2] < 0.99) return false;
  // The depot model faces north, which puts its own x axis to the west.
  const x = -p[0] * world.radius,
    z = p[1] * world.radius;
  const middle = Math.hypot(x, z);
  if (building && size > 3 && middle < DEPOT.indoors) return true;
  const doorway = (z > 0 && Math.abs(x) < DEPOT.door) || Math.abs(z) < DEPOT.door;
  if (!doorway && Math.abs(middle - HALL) < DEPOT.wall) return true;
  return DEPOT.solids.some(s => Math.hypot(x - s.x, z - s.z) < s.r);
}

export const regionsUnder = (world, cells) => [...new Set(cells.map(cell => regionOf(world, cell)))];

// A building being moved doesn't block itself, and its own belts get new routes.
export function placement({ world, colony }, kind, cell, rotation = 0, { deck = 1, moving = null } = {}) {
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
  const decks = decksOf(base);
  const regions = new Map();
  const colors = cells.map(id => {
    const region = regionOf(world, id);
    regions.set(region, true);
    if (bridges.has(id) || rough(world, id, kind !== 'ramp', size)) return 'red';
    for (const d of kind === 'bridge' ? decksOf({}) : decks) {
      const key = keyOf(id, d);
      if (solid.has(key) || (kind !== 'bridge' && lines.has(key))) return 'red';
    }
    return kind !== 'ramp' && world.remaining[region] ? 'yellow' : 'green';
  });
  return { ...base, cells, regions: [...regions.keys()], colors };
}

// Reasons the ghost is red or yellow, in the same words on both sides.
export function refusal({ colors }) {
  if (colors.includes('red')) return 'That space is taken.';
  return colors.includes('yellow') ? 'Finish every region under it first.' : null;
}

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
  filter: [[3], [0, 1]],
  priority: [[3], [0, 1, 5]],
  trap: [[], [0]],
  belt: [[], []],
  ramp: [[], []],
  bridge: [[], []],
};
const docked = new WeakMap();

// Where belts meet a building. Inputs are at the back, one deck for each
// ingredient. The output is at the front. The hub takes belts from any side.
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
    for (let k = 0; k < 6; k++) {
      const beside = walk(world, b.cell, k, 1);
      const corner = beside && walk(world, beside.cell, (beside.heading + 1) % 6, 1);
      const spots = [
        walk(world, b.cell, k, reach),
        corner && { cell: corner.cell, heading: (corner.heading + 5) % 6 },
      ];
      for (let deck = 1; deck <= DECKS; deck++) for (const spot of spots) add(result.inputs, spot, deck, 0);
    }
    result.outputs = result.inputs;
  } else {
    const [ins, outs] = sides[b.kind] ?? [[3], [0]];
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
    if (!blocked.has(cell)) blocked.set(cell, ringOf(cell).length !== 6 || rough(world, cell, false));
    return !blocked.get(cell);
  }
  return { ringOf, free, ramps };
}

// A* over cell, deck and heading. Belts turn by 60 degrees at most, and only a
// ramp tower changes their height. The search never touches a planet-sized table.
function search({ world }, { ringOf, free, ramps }, starts, target, arrived, reach) {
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
    const end = climbs ? null : arrived(node);
    if (end) {
      const path = [],
        decks = [];
      for (let step = node; step; step = step.from) {
        path.push(step.cell);
        decks.push(step.deck);
      }
      if (new Set(path).size !== path.length) break;
      return { path: path.reverse(), decks: decks.reverse(), end };
    }
    const ring = ringOf(cell);
    const level = climbs ? 2 * ramp.deck + 1 - deck : deck;
    for (const turn of climbs ? [0] : [0, 1, 5]) {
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

// Plan a belt from one building to another, or to bare ground for a preview.
// Returns the route, or a reason a player can act on.
export function route(
  state,
  { from, to = null, cell = null, deck = 1, start = deck, end = deck, port = null },
) {
  const { world, colony } = state;
  const source = colony.buildings.find(b => b.id === from);
  const dest = to === null ? null : colony.buildings.find(b => b.id === to);
  if (!source || (to !== null && !dest) || from === to) return { reason: 'Choose two different buildings.' };
  if (dest?.kind === 'bridge' || dest?.kind === 'ramp' || source.kind === 'bridge' || source.kind === 'ramp')
    return { reason: 'Run the belt through it, not into it.' };
  const name = b => (b.kind === 'hub' ? 'Landfall' : `The ${BUILDINGS[b.kind].name.toLowerCase()}`);

  const { outputs } = docksOf(world, source);
  let starts = source.kind === 'hub' ? outputs.filter(d => d.deck === start) : outputs;
  starts = starts.map((dock, i) => ({ ...dock, port: i })).filter(dock => !isTaken(colony, dock));
  if (port !== null && source.kind !== 'hub') starts = starts.filter(dock => dock.port === port);
  if (!starts.length)
    return { reason: outputs.length ? 'All outputs are connected.' : `${name(source)} has no output.` };
  // The first belt gets the first output. That is what filters and priorities go by.
  if (source.kind !== 'hub') starts = starts.slice(0, 1);

  const ground = openGround(state);
  const blocked = b => `${name(b)} faces something solid. Turn it, or move it.`;
  starts = starts.filter(dock => ground.free(dock.cell, dock.deck));
  if (!starts.length) return { reason: blocked(source) };

  let found;
  if (dest) {
    const { inputs } = docksOf(world, dest);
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
      dest.cell,
      node =>
        goals.find(
          dock =>
            dock.cell === node.cell &&
            dock.deck === node.deck &&
            [0, 1, 5].includes((dock.inward - node.heading + 6) % 6),
        ),
      Math.ceil(BUILDINGS[dest.kind].size / 2),
    );
  } else found = search(state, ground, starts, cell, node => node.cell === cell && node.deck === end, 0);
  if (found.boxed) return { reason: blocked(source) };
  if (!found.path) {
    const level = source.kind === 'hub' ? start : starts[0].deck;
    return {
      reason:
        level === end
          ? 'No clear route. Try another height.'
          : `This belt starts at ${metres(level)}. Add a ramp tower to reach ${metres(end)}.`,
    };
  }
  const { path, decks } = found;
  const first = starts.find(dock => dock.cell === path[0] && dock.deck === decks[0]);
  return { path, decks, port: first.port, slot: found.end.slot ?? 0 };
}

// Where a belt's first and last pieces meet their buildings, for drawing.
export function endsOf(world, colony, belt) {
  const find = (id, list, cell) => {
    const b = colony.buildings.find(b => b.id === id);
    return b && docksOf(world, b)[list].find(dock => dock.cell === cell);
  };
  return {
    from: find(belt.from, 'outputs', belt.path[0])?.inward,
    to: find(belt.to, 'inputs', belt.path.at(-1))?.inward,
  };
}
