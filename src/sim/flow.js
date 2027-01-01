import { BELT_RATES, BUILDINGS, DUST, FACTORY as F, ITEMS, RECIPES, SLOTS } from '../data/factory.js';
import { JUNCTIONS } from './layout.js';
import { LANDING } from '../data/landing.js';
import { drawOf, LAUNCHER } from '../data/power.js';
import { ROBOT } from '../data/robots.js';
import { siteOf } from '../world/lattice.js';
import { dot } from '../world/surface.js';
import { dropBeside } from './packages.js';
import { count } from './tally.js';

const epsilon = 1e-9;
const minute = 60 * F.hz;

function mass(stock) {
  let sum = 0;
  for (const item in stock) sum += stock[item];
  return sum;
}

function add(stock, item, n) {
  stock[item] = (stock[item] || 0) + n;
}

function move(source, dest, item, n) {
  add(dest, item, n);
  source[item] -= n;
  if (source[item] <= 0) delete source[item];
}

// Flatten each product once. Recovering one wire, for instance, only counts
// half an ingot because the press makes two wires at once.
function expand(item, amount, raw) {
  const rule = RECIPES[item];
  if (!rule) return add(raw, item, amount);
  for (const input in rule.inputs) expand(input, (amount * rule.inputs[input]) / rule.amount, raw);
}

const machines = { reclaimer: [] };
for (const [item, rule] of Object.entries(RECIPES)) {
  const outputs = {};
  expand(item, F.reclaimShare, outputs);
  const value = mass(outputs);
  const options = (machines[rule.machine] ??= []);
  options.push({ ...rule, item, value, outputs: { [item]: rule.amount } });
  machines.reclaimer.push({
    item,
    value,
    tier: BUILDINGS.reclaimer.tier,
    inputs: { [item]: 1 },
    outputs,
    amount: value,
    seconds: F.reclaimSeconds,
  });
}
for (const options of Object.values(machines)) options.sort((a, b) => b.value - a.value);

// A machine keeps one buffer for each input slot, in recipe order.
export const isMachine = kind => Object.hasOwn(machines, kind);
export const emptySlots = kind => Array.from({ length: SLOTS[kind] ?? 0 }, () => ({}));

const senders = ['trap', 'dock', 'receiver'];
function accepts(b, item, slot) {
  if (senders.includes(b.kind)) return false;
  if (b.kind === 'crate' || b.kind === 'silo') return !b.filterIn || b.filterIn === item;
  if (b.kind === 'unloader') return !b.filter || b.filter === item;
  const rules = machines[b.kind];
  if (!rules) return true;
  return rules.some(
    r =>
      r.tier <= b.mk &&
      (!b.recipe || b.recipe === 'auto' || r.item === b.recipe) &&
      Object.keys(r.inputs)[slot] === item,
  );
}

// A crate's slots each hold one kind of goods. Part-filled slots count as used.
export function crateSlots(stock) {
  const slots = [];
  for (const item in stock)
    for (let n = stock[item]; n > epsilon; n -= F.crateSlot)
      slots.push({ item, n: Math.min(n, F.crateSlot) });
  return slots;
}

// What a slot is for, or null while that is still open. The signs by the ports show it.
export function neededIn(b, slot = 0, now = b) {
  if (!machines[b.kind]) return null;
  const item = recipeOf(b, now);
  return (item && b.kind !== 'reclaimer' && Object.keys(RECIPES[item].inputs)[slot]) || null;
}
// The recipe a machine is set to or is running, or the only one it has.
export function recipeOf(b, now = b) {
  if (b.recipe && b.recipe !== 'auto') return b.recipe;
  const last = now.item ?? b.working ?? b.lastRecipe;
  if (last) return last;
  const rules = (machines[b.kind] ?? []).filter(rule => rule.tier <= b.mk);
  return rules.length === 1 ? rules[0].item : null;
}

// Each slot of a machine that takes several ingredients holds one kind of goods. A machine
// with a single slot may be fed from a mixed belt, so on Auto it sorts out what it gets.
const sorts = b => (SLOTS[b.kind] ?? 1) <= 1 && (!b.recipe || b.recipe === 'auto');
const strangers = (b, item, slot) =>
  !sorts(b) &&
  Object.keys(b.input[slot] ?? {}).some(other => other !== item && b.input[slot][other] > epsilon);

export function room(b, item, slot = 0) {
  if (b.kind === 'hub') return Infinity;
  if (machines[b.kind]) return strangers(b, item, slot) ? 0 : F.inputPerItem - (b.input[slot]?.[item] || 0);
  const stock = b.output;
  switch (b.kind) {
    case 'crate': {
      const slots = crateSlots(stock);
      const open = (F.crateSlots - slots.length) * F.crateSlot;
      return open + slots.reduce((n, s) => n + (s.item === item ? F.crateSlot - s.n : 0), 0);
    }
    case 'silo':
      if (!stock[item] && mass(stock) > 0) return 0;
      return F.siloCapacity - mass(stock);
    case 'hopper':
      return F.hopperCapacity - mass(stock);
    case 'receiver':
      return F.receiverCapacity - mass(stock);
    // Room for two capsules of each kind of goods, so mixed belts never jam it.
    case 'launcher':
      return 2 * LAUNCHER.payload[b.mk] - (stock[item] || 0);
    default:
      return F.junctionCapacity - mass(stock);
  }
}

// The last segment is itself a buffer. If the destination fills, unsent
// cargo stays there. Changes of recipe only affect newly dispatched goods.
export function receive({ colony }, b, cargo, slot = 0) {
  if (b.planned) return;
  const dest = b.kind === 'hub' ? colony.hub : machines[b.kind] ? b.input[slot] : b.output;
  const picky = b.kind === 'crate' || b.kind === 'silo' || !!machines[b.kind];
  for (const item in cargo) {
    if (picky && !accepts(b, item, slot)) continue;
    if (machines[b.kind] && cargo[item] > epsilon && strangers(b, item, slot)) b.turnedAway = true;
    const n = Math.min(cargo[item], room(b, item, slot));
    if (n > 0) move(cargo, dest, item, n);
  }
}

// Take out whatever the machine's recipe has no use for, slot by slot. `all` takes the rest
// as well. Returns what came out, or null.
export function clearSlots(b, all = false) {
  if (!machines[b.kind]) return null;
  const out = {};
  b.input.forEach((held, slot) => {
    const kinds = Object.keys(held).filter(item => held[item] > 0);
    const mixed = kinds.length > 1 && !sorts(b);
    for (const item of kinds) if (all || mixed || !accepts(b, item, slot)) move(held, out, item, held[item]);
  });
  return Object.keys(out).length ? out : null;
}

// Cache only derived connections, never simulation state. Reconstruction on
// load uses the same ordering as construction, including filter/priority ports.
const networks = new WeakMap();
function network(colony) {
  const old = networks.get(colony);
  if (old && old.version === colony.layoutVersion) return old;
  const nodes = new Map();
  for (const b of colony.buildings) {
    if (!b.planned) nodes.set(b.id, { b, lines: [], inbound: machines[b.kind] ? emptySlots(b.kind) : null });
  }
  // Cut only the cached flow graph at a tap. Segment objects, the paid run
  // and its stable id stay intact, including across saves and demolition.
  const runs = new Map();
  for (const belt of colony.belts) {
    if (belt.planned || !belt.segments.length) continue;
    runs.set(belt.id, { belt, cuts: new Set([belt.segments.length]), at: new Map(), ends: new Map() });
  }
  for (const { belt } of runs.values()) {
    const source = runs.get(belt.from);
    if (source) source.cuts.add((belt.port ?? source.belt.segments.length - 1) + 1);
    if (belt.slot) runs.get(belt.to)?.cuts.add(belt.slot);
  }
  function link(source, dest) {
    source.lines.push(dest);
    dest.parents.push(source);
  }
  const routes = [];
  for (const run of runs.values()) {
    const { belt, cuts, at } = run;
    let start = 0;
    for (const end of [...cuts].sort((a, b) => a - b)) {
      const parts = cuts.size === 1 ? belt.segments : belt.segments.slice(start, end);
      const line = { belt, parts, lines: [], parents: [], first: parts[0], filter: belt.filter };
      line.tap = { kind: 'splitter', output: parts.at(-1) };
      if (run.last) link(run.last, line);
      else run.first = line;
      run.last = line;
      at.set(start, line);
      run.ends.set(end - 1, line);
      routes.push(line);
      start = end;
    }
    const source = nodes.get(belt.from),
      dest = nodes.get(belt.to);
    if (source) {
      run.first.port = belt.port ?? source.lines.length;
      source.lines.push(run.first);
    }
    if (dest) {
      run.last.dest = dest.b;
      run.last.slot = belt.slot ?? 0;
      run.last.inbound = dest.inbound?.[run.last.slot];
    }
  }
  for (const { belt, first, last } of runs.values()) {
    const source = runs.get(belt.from),
      dest = runs.get(belt.to);
    if (source) link(source.ends.get(belt.port ?? source.belt.segments.length - 1), first);
    if (dest) link(last, dest.at.get(belt.slot ?? 0));
  }
  for (const { lines } of nodes.values()) lines.sort((a, b) => a.port - b.port);
  // Empty downstream sections first, so a saturated join can still move
  // one full segment every tick. A ring has no sink; defer its new arrivals.
  const groups = [];
  for (const line of routes) line.waiting = line.lines.length;
  let ready = routes.filter(line => !line.waiting);
  while (ready.length) {
    groups.push(ready);
    const next = [];
    for (const line of ready) {
      // Reject an incompatible item at the sender, before it can back up
      // an entire line in front of a distant filter or machine.
      const nextLine = !line.dest && line.lines.length === 1 ? line.lines[0] : null;
      line.gate = line.dest ? line : nextLine?.gate;
      if (nextLine?.filter) {
        line.conflict = nextLine.conflict || (line.filter && line.filter !== nextLine.filter);
        line.filter ||= nextLine.filter;
      }
      for (const parent of line.parents) if (!--parent.waiting) next.push(parent);
    }
    ready = next;
  }
  const rings = routes.filter(line => line.waiting);
  for (const line of rings) line.pending = {};
  if (rings.length) groups.push(rings);
  const result = { version: colony.layoutVersion, nodes: [...nodes.values()], groups, rings };
  networks.set(colony, result);
  return result;
}

function advance(state, route, speed) {
  const { belt, dest, slot, parts, lines } = route;
  const capacity = (BELT_RATES[belt.mk] * speed) / F.hz;
  const end = parts.at(-1);
  if (lines.length) dispatch(state.colony, route.tap, lines);
  if (dest?.kind === 'hub') count(state.colony, 'intake', mass(end));
  if (dest) receive(state, dest, end, slot);
  if (end === belt.segments.at(-1)) belt.reason = mass(end) > epsilon ? 'Blocked output' : '';
  for (let i = parts.length - 1; i > 0; i--) {
    const source = parts[i - 1],
      target = parts[i];
    let space = capacity - mass(target);
    for (const item in source) {
      if (space <= 0) break;
      const n = Math.min(space, source[item]);
      move(source, target, item, n);
      space -= n;
    }
  }
  if (route.waiting) {
    route.first = parts[0];
    for (const item in route.pending) move(route.pending, route.first, item, route.pending[item]);
  }
  route.free = capacity - mass(parts[0]);
  // Reserve space for goods already travelling to each machine. Otherwise
  // one ingredient can completely block a mixed feed before the next arrives.
  if (route.inbound) {
    for (const part of parts) for (const item in part) add(route.inbound, item, part[item]);
  }
}

function wantedLeft(line, stock) {
  if (!line.gate) return false;
  for (const item in stock) if (stock[item] > 0 && accepts(line.gate.dest, item, line.gate.slot)) return true;
  return false;
}

function fillAnyway(dest) {
  // Multi-slot machines keep each ingredient on its own belt. A one-slot
  // machine can still fill that belt to the last tile with goods it refuses.
  return !dest || !machines[dest.kind] || (SLOTS[dest.kind] ?? 1) <= 1;
}

function available(b, line, item, stock) {
  if (line.free <= epsilon || line.conflict || (line.filter && line.filter !== item)) return 0;
  // The picked goods have one output to themselves. Everything else shares the other two.
  if (b.kind === 'filter' && (line.port === laneOf(b)) !== (item === b.filter)) return 0;
  if (line.gate && !accepts(line.gate.dest, item, line.gate.slot)) {
    // Junctions and belt joins keep carrying whatever is already on the run.
    // A store holds a wrong ingredient back from a multi-slot machine, and
    // holds it back from a one-slot machine while a wanted item is still there.
    if (JUNCTIONS.includes(b.kind)) return line.free;
    if (!fillAnyway(line.gate.dest) || wantedLeft(line, stock)) return 0;
  }
  return line.free;
}

// The output a filter sends its pick to, or the one a priority splitter fills first.
export const laneOf = b => b.lane ?? 0;

function dispatch(colony, b, lines) {
  if (!lines.length) return;
  if (b.kind === 'priority' && laneOf(b) && lines.length > 1)
    lines = [...lines].sort((x, y) => (y.port === laneOf(b)) - (x.port === laneOf(b)) || x.port - y.port);
  const stock = b.kind === 'hub' ? colony.hub : b.output;
  if (b.kind === 'silo' && b.mode === 'fill' && mass(stock) < F.siloCapacity) return;
  for (const item in stock) {
    if (!(stock[item] > 0) || (b.filterOut && b.filterOut !== item)) continue;
    // A splitter keeps each belt load intact and hands it to the next open output.
    if (b.kind === 'splitter') {
      while (stock[item] > epsilon) {
        const start = b.turn || 0;
        let sent = false;
        for (let k = 0; k < lines.length; k++) {
          const i = (start + k) % lines.length;
          const line = lines[i];
          const space = available(b, line, item, stock);
          if (space <= epsilon) continue;
          const n = Math.min(space, stock[item]);
          move(stock, line.first, item, n);
          if (line.inbound) add(line.inbound, item, n);
          line.free -= n;
          if (line.free <= epsilon && !line.belt.reason) line.belt.reason = 'Belt at capacity';
          b.turn = (i + 1) % lines.length;
          sent = true;
          break;
        }
        if (!sent) break;
      }
      continue;
    }
    for (const line of lines) {
      const space = available(b, line, item, stock);
      if (space <= epsilon) continue;
      const n = Math.min(space, stock[item]);
      move(stock, line.first, item, n);
      if (line.inbound) add(line.inbound, item, n);
      line.free -= n;
      if (line.free <= epsilon && !line.belt.reason) line.belt.reason = 'Belt at capacity';
      if (!stock[item]) break;
    }
  }
}

// Minute totals plus one-second buckets for the rolling live rate. Only
// resources which have ever been produced or consumed need a saved series.
export function record(stats, item, made, used) {
  const row = (stats.items[item] ??= { seconds: Array(60).fill(null), history: [], current: [0, 0] });
  const index = Math.floor((stats.ticks % minute) / F.hz);
  const pair = (row.seconds[index] ??= [0, 0]);
  pair[0] += made;
  pair[1] += used;
  row.total = (row.total || 0) + made;
  row.current[0] += made;
  row.current[1] += used;
}

function clock(stats) {
  stats.ticks++;
  if (stats.ticks % minute) return;
  for (const row of Object.values(stats.items)) {
    row.history.push(row.current);
    if (row.history.length > F.historyMinutes) row.history.shift();
    row.current = [0, 0];
  }
}

// How many times faster than the recipe card this machine works.
export function speedOf(colony, b) {
  const baseMk = b.kind === 'reclaimer' ? BUILDINGS.reclaimer.tier : 1;
  let speed = (1 + (b.mk - baseMk) * F.mkSpeed) * (1 + (colony.research.machine || 0) * F.machineSpeed);
  if (colony.machineBonus) speed *= 1 + F.machineBonus;
  if (colony.kilnBonus && b.kind === 'kiln' && b.mk === 1) speed *= 1 + F.kilnBonus;
  return speed * powerOf(b);
}

// The share of its power a building is getting. New ones wait for the next reading.
export const powerOf = b => (drawOf(b.kind, b.mk) ? (b.power ?? 1) : 1);
export const unpowered = b => !(powerOf(b) > 0);

function craft(b, colony, stats) {
  const research = colony.research;
  const factor =
    b.kind === 'reclaimer' ? 1 : 1 - Math.min(F.maxEfficiency, (research.efficiency || 0) * F.efficiency);
  const automatic = !b.recipe || b.recipe === 'auto';
  let chosen;
  for (const rule of machines[b.kind]) {
    if (rule.tier > b.mk || (!automatic && rule.item !== b.recipe)) continue;
    const ready = Object.keys(rule.inputs).every(
      (input, k) => (b.input[k][input] || 0) + epsilon >= rule.inputs[input] * factor,
    );
    if (!ready) continue;
    chosen ??= rule;
    if (rule.item === b.working) {
      chosen = rule;
      break;
    }
  }
  const refused = b.turnedAway;
  delete b.turnedAway;
  if (!chosen) {
    b.reason = 'Starved of input';
    // New goods are waiting behind the last of the old ones, which cannot make a batch.
    if (refused && automatic) return clearSlots(b, true);
    return;
  }
  if (mass(b.output) + chosen.amount > F.outputCapacity) {
    b.reason = 'Blocked output';
    return;
  }
  if ((b.working || b.lastRecipe) !== chosen.item) b.progress = 0;
  b.working = chosen.item;
  if (unpowered(b)) {
    b.reason = 'No power';
    return;
  }
  b.progress += speedOf(colony, b) / F.hz;
  if (b.progress + epsilon < chosen.seconds) return;
  // Commit the entire batch together. Demolition during a craft simply
  // refunds the ordinary input buffer, as does a save before completion.
  b.progress = Math.max(0, b.progress - chosen.seconds);
  Object.keys(chosen.inputs).forEach((input, k) => {
    const amount = chosen.inputs[input] * factor;
    b.input[k][input] -= amount;
    if (b.input[k][input] <= epsilon) delete b.input[k][input];
    record(stats, input, 0, amount);
  });
  for (const item in chosen.outputs) {
    const amount = chosen.outputs[item];
    add(b.output, item, amount);
    record(stats, item, amount, 0);
  }
  b.lastRecipe = chosen.item;
  b.working = null;
}

function collect({ world, colony }, b, stats) {
  const tier = world.biome[b.region];
  if (tier > b.mk) return;
  const item = DUST[tier];
  const storm = colony.weather && dot(colony.weather.axis, siteOf(world, b)) > LANDING.stormDot;
  const rate =
    F.trapRate * (storm ? F.stormMultiplier : 1) * (1 + (colony.research.traps || 0) * F.trapBonus);
  const n = Math.min(F.outputCapacity - mass(b.output), rate / F.hz);
  if (n > 0) {
    add(b.output, item, n);
    record(stats, item, n, 0);
  } else b.reason = 'Blocked output';
}

// What a panel needs to know about one belt right now. Segments stay in the
// worker, so the report adds up the goods on the whole line.
export function beltView(belt) {
  const output = {};
  for (const part of belt.segments) for (const item in part) add(output, item, part[item]);
  return { id: belt.id, output, reason: belt.reason || '' };
}

// What a panel or a look-at line needs to know about one building right now.
export function siteView(colony, b) {
  const view = { id: b.id, output: b.output, reason: b.reason || '' };
  if (drawOf(b.kind, b.mk)) view.power = b.power ?? 1;
  if (b.made !== undefined) view.made = b.made;
  if (b.charge !== undefined) view.charge = b.charge;
  if (!isMachine(b.kind)) return view;
  const item = recipeOf(b);
  const rule = machines[b.kind].find(r => r.item === item);
  const speed = speedOf(colony, b);
  return {
    ...view,
    input: b.input,
    item,
    working: !!b.working && !b.reason,
    progress: rule && b.working ? Math.min(1, (b.progress || 0) / rule.seconds) : 0,
    perMinute: rule ? (60 * speed * rule.amount) / rule.seconds : 0,
    seconds: rule && speed ? rule.seconds / speed : 0,
  };
}

export function flow(state) {
  const { colony } = state;
  const stats = (colony.production ??= { ticks: 0, items: {} });
  const { nodes, groups, rings } = network(colony);
  const speed = 1 + (colony.research.belt || 0) * F.beltSpeed;
  if (stats.ticks % F.hz === 0) {
    const index = (stats.ticks % minute) / F.hz;
    for (const row of Object.values(stats.items)) row.seconds[index] = null;
  }
  for (const { inbound } of nodes) {
    if (inbound) for (const slot of inbound) for (const item in slot) slot[item] = 0;
  }
  for (const line of rings) {
    line.first = line.pending;
    line.free = (BELT_RATES[line.belt.mk] * speed) / F.hz - mass(line.parts[0]);
  }
  // Rotate the first delivery so colliding inputs to a full merger take turns.
  for (const routes of groups)
    for (let i = 0; i < routes.length; i++) advance(state, routes[(i + stats.ticks) % routes.length], speed);
  for (const { b, lines } of nodes) {
    b.reason = '';
    if (machines[b.kind]) {
      const spare = craft(b, colony, stats);
      if (spare) dropBeside(state, b, spare);
      if (!b.reason) b.ran = (b.ran || 0) + 1;
    } else if (b.kind === 'trap') collect(state, b, stats);
    else if (b.kind === 'hopper' && mass(b.output) >= F.hopperCapacity) {
      b.reason = b.mk >= 3 ? 'Catcher full' : 'Blocked output';
    } else if (b.kind === 'dock' && mass(b.output) > ROBOT.buffer[b.mk] - 1) b.reason = 'Blocked output';
    else if (b.kind === 'receiver' && mass(b.output) > F.receiverCapacity - 1) b.reason = 'Blocked output';
    else if ((b.kind === 'dock' || b.kind === 'fence') && unpowered(b)) b.reason = 'No power';
    dispatch(colony, b, lines);
  }
  clock(stats);
}

export function statsView(state) {
  const { colony, world } = state;
  const rows = {};
  const flags = [];
  for (const id in ITEMS) {
    const series = colony.production?.items[id];
    let made = 0,
      used = 0;
    for (const pair of series?.seconds ?? []) {
      if (!pair) continue;
      made += pair[0];
      used += pair[1];
    }
    rows[id] = { id, made, used, history: series?.history ?? [], makers: [], users: [] };
  }
  for (const b of colony.buildings) {
    if (b.planned) continue;
    if (b.reason) flags.push({ id: b.id, reason: b.reason });
    if (b.kind === 'trap') rows[DUST[world.biome[b.region]]].makers.push(b.id);
    const selected = b.recipe && b.recipe !== 'auto' ? b.recipe : b.working || b.lastRecipe;
    for (const rule of machines[b.kind] ?? []) {
      if (b.mk < rule.tier || (selected && rule.item !== selected)) continue;
      for (const item in rule.inputs) {
        const users = rows[item].users;
        if (users.at(-1) !== b.id) users.push(b.id);
      }
      for (const item in rule.outputs) {
        const makers = rows[item].makers;
        if (makers.at(-1) !== b.id) makers.push(b.id);
      }
    }
  }
  for (const belt of colony.belts) {
    if (!belt.planned && belt.reason) flags.push({ id: belt.id, reason: belt.reason });
  }
  return { items: Object.values(rows), flags };
}
