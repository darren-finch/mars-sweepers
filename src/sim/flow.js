import { BELT_RATES, BUILDINGS, DUST, FACTORY as F, ITEMS, RECIPES } from '../data/factory.js';
import { CAPSULE } from '../data/inventory.js';
import { LANDING } from '../data/landing.js';
import { direction, dot } from '../world/surface.js';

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

function accepts(b, item) {
  if (b.kind === 'trap' || b.kind === 'packager') return false;
  if (b.kind === 'unloader') return !b.filter || b.filter === item;
  const rules = machines[b.kind];
  if (!rules) return true;
  return rules.some(
    r => r.tier <= b.mk && (!b.recipe || b.recipe === 'auto' || r.item === b.recipe) && r.inputs[item],
  );
}

function room(b, item) {
  if (b.kind === 'hub') return Infinity;
  if (machines[b.kind]) return F.inputPerItem - (b.input[item] || 0);
  const stock = b.output;
  switch (b.kind) {
    case 'crate':
      if (!stock[item] && Object.keys(stock).length >= F.crateTypes) return 0;
      return F.crateCapacity - mass(stock);
    case 'silo':
      if (!stock[item] && mass(stock) > 0) return 0;
      return F.siloCapacity - mass(stock);
    case 'hopper':
      return F.hopperCapacity - mass(stock);
    case 'packager':
      return F.packagerCapacity - mass(stock);
    default:
      return F.junctionCapacity - mass(stock);
  }
}

// The last segment is itself a buffer. If the destination fills, unsent
// cargo stays there. Changes of recipe only affect newly dispatched goods.
export function receive({ colony }, b, cargo) {
  if (b.planned) return;
  const dest = b.kind === 'hub' ? colony.hub : machines[b.kind] ? b.input : b.output;
  for (const item in cargo) {
    const n = Math.min(cargo[item], room(b, item));
    if (n > 0) move(cargo, dest, item, n);
  }
}

// Cache only derived connections, never simulation state. Reconstruction on
// load uses the same ordering as construction, including filter/priority ports.
const networks = new WeakMap();
function network(colony) {
  const old = networks.get(colony);
  if (old && old.version === colony.layoutVersion) return old;
  const nodes = new Map();
  for (const b of colony.buildings) {
    if (!b.planned) nodes.set(b.id, { b, lines: [], inbound: machines[b.kind] ? {} : null });
  }
  const routes = [];
  for (const belt of colony.belts) {
    if (belt.planned || !belt.segments.length) continue;
    const source = nodes.get(belt.from),
      dest = nodes.get(belt.to);
    if (!source || !dest) continue;
    const route = { belt, dest: dest.b, inbound: dest.inbound, port: source.lines.length };
    source.lines.push(route);
    routes.push(route);
  }
  const result = { version: colony.layoutVersion, nodes: [...nodes.values()], routes };
  networks.set(colony, result);
  return result;
}

function advance(state, route, speed) {
  const { belt, dest } = route;
  const parts = belt.segments;
  const capacity = (BELT_RATES[belt.mk] * speed) / F.hz;
  const end = parts.at(-1);
  receive(state, dest, end);
  belt.reason = mass(end) > epsilon ? 'Blocked output' : '';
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
  route.free = capacity - mass(parts[0]);
  // Reserve space for goods already travelling to each machine. Otherwise
  // one ingredient can completely block a mixed feed before the next arrives.
  if (route.inbound) {
    for (const part of parts) for (const item in part) add(route.inbound, item, part[item]);
  }
}

function available(b, line, item) {
  if (line.free <= epsilon || (line.belt.filter && line.belt.filter !== item)) return 0;
  if (b.kind === 'filter' && line.port !== (item === b.filter ? 0 : 1)) return 0;
  if (!accepts(line.dest, item)) return 0;
  if (!line.inbound) return line.free;
  return Math.min(line.free, room(line.dest, item) - (line.inbound[item] || 0));
}

function dispatch(colony, b, lines) {
  if (!lines.length) return;
  const stock = b.kind === 'hub' ? colony.hub : b.output;
  if (b.kind === 'silo' && b.mode === 'fill' && mass(stock) < F.siloCapacity) return;
  for (const item in stock) {
    if (!(stock[item] > 0)) continue;
    // Re-divide any remainder from slower belts among the open outputs.
    do {
      let share = stock[item];
      if (b.kind === 'splitter') {
        let count = 0;
        for (const line of lines) if (available(b, line, item) > epsilon) count++;
        if (!count) break;
        share /= count;
      }
      for (const line of lines) {
        const space = available(b, line, item);
        if (space <= epsilon) continue;
        const n = Math.min(share, space, stock[item]);
        move(stock, line.belt.segments[0], item, n);
        if (line.inbound) add(line.inbound, item, n);
        line.free -= n;
        if (line.free <= epsilon && !line.belt.reason) line.belt.reason = 'Belt at capacity';
        if (!stock[item]) break;
      }
    } while (b.kind === 'splitter' && stock[item] > epsilon);
  }
}

// A packager only sends whole capsules. A part-filled one waits for more dust.
function sendCapsules(b, lines) {
  for (const item in b.output) {
    for (const line of lines) {
      const space = Math.min(available(b, line, item), b.output[item] || 0);
      const kg = Math.floor(space / CAPSULE.kg + epsilon) * CAPSULE.kg;
      if (!kg) continue;
      move(b.output, line.belt.segments[0], item, kg);
      if (line.inbound) add(line.inbound, item, kg);
      line.free -= kg;
    }
  }
  if (!lines.length && mass(b.output) >= CAPSULE.kg) b.reason = 'Needs a belt';
}

// Minute totals plus one-second buckets for the rolling live rate. Only
// resources which have ever been produced or consumed need a saved series.
function record(stats, item, made, used) {
  const row = (stats.items[item] ??= { seconds: Array(60).fill(null), history: [], current: [0, 0] });
  const index = Math.floor((stats.ticks % minute) / F.hz);
  const pair = (row.seconds[index] ??= [0, 0]);
  pair[0] += made;
  pair[1] += used;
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

function craft(b, colony, stats) {
  const research = colony.research;
  const factor =
    b.kind === 'reclaimer' ? 1 : 1 - Math.min(F.maxEfficiency, (research.efficiency || 0) * F.efficiency);
  const automatic = !b.recipe || b.recipe === 'auto';
  let chosen;
  for (const rule of machines[b.kind]) {
    if (rule.tier > b.mk || (!automatic && rule.item !== b.recipe)) continue;
    let ready = true;
    for (const input in rule.inputs) {
      if ((b.input[input] || 0) + epsilon < rule.inputs[input] * factor) {
        ready = false;
        break;
      }
    }
    if (!ready) continue;
    chosen ??= rule;
    if (rule.item === b.working) {
      chosen = rule;
      break;
    }
  }
  if (!chosen) {
    b.reason = 'Starved of input';
    return;
  }
  if (mass(b.output) + chosen.amount > F.outputCapacity) {
    b.reason = 'Blocked output';
    return;
  }
  if ((b.working || b.lastRecipe) !== chosen.item) b.progress = 0;
  b.working = chosen.item;
  const baseMk = b.kind === 'reclaimer' ? BUILDINGS.reclaimer.tier : 1;
  let speed = (1 + (b.mk - baseMk) * F.mkSpeed) * (1 + (research.machine || 0) * F.machineSpeed);
  if (colony.machineBonus) speed *= 1 + F.machineBonus;
  if (colony.kilnBonus && b.kind === 'kiln' && b.mk === 1) speed *= 1 + F.kilnBonus;
  b.progress += speed / F.hz;
  if (b.progress + epsilon < chosen.seconds) return;
  // Commit the entire batch together. Demolition during a craft simply
  // refunds the ordinary input buffer, as does a save before completion.
  b.progress = Math.max(0, b.progress - chosen.seconds);
  for (const input in chosen.inputs) {
    const amount = chosen.inputs[input] * factor;
    b.input[input] -= amount;
    if (b.input[input] <= 0) delete b.input[input];
    record(stats, input, 0, amount);
  }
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
  const storm = colony.weather && dot(colony.weather.axis, direction(world, b.region)) > LANDING.stormDot;
  const rate =
    F.trapRate * (storm ? F.stormMultiplier : 1) * (1 + (colony.research.traps || 0) * F.trapBonus);
  const n = Math.min(F.outputCapacity - mass(b.output), rate / F.hz);
  if (n > 0) {
    add(b.output, item, n);
    record(stats, item, n, 0);
  } else b.reason = 'Blocked output';
}

export function flow(state) {
  const { colony } = state;
  const stats = (colony.production ??= { ticks: 0, items: {} });
  const { nodes, routes } = network(colony);
  const speed = 1 + (colony.research.belt || 0) * F.beltSpeed;
  if (stats.ticks % F.hz === 0) {
    const index = (stats.ticks % minute) / F.hz;
    for (const row of Object.values(stats.items)) row.seconds[index] = null;
  }
  for (const { inbound } of nodes) {
    if (inbound) for (const item in inbound) inbound[item] = 0;
  }
  // Rotate the first delivery so colliding inputs to a full merger take turns.
  for (let i = 0; i < routes.length; i++) advance(state, routes[(i + stats.ticks) % routes.length], speed);
  for (const { b, lines } of nodes) {
    b.reason = '';
    if (machines[b.kind]) craft(b, colony, stats);
    else if (b.kind === 'trap') collect(state, b, stats);
    else if (b.kind === 'hopper' && mass(b.output) >= F.hopperCapacity) {
      b.reason = b.mk >= 3 ? 'Catcher full' : 'Blocked output';
    }
    if (b.kind === 'packager') sendCapsules(b, lines);
    else dispatch(colony, b, lines);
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
