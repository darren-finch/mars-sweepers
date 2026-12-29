import { BUILDINGS, ITEMS, RECIPES } from '../data/factory.js';
import { refund } from './inventory.js';
import { FLAGS } from '../world/generate.js';
import { TOOLS } from '../data/kit.js';
import { affordable, costOf, frameAt, joins, placement, route, unlocked, upgradeCost } from './layout.js';

function check(condition, reason) {
  if (!condition) throw new Error(reason);
}

function transfer(stock, amounts, sign = 1) {
  for (const [item, count] of Object.entries(amounts)) stock[item] = (stock[item] || 0) + sign * count;
}

export function initLayout({ world, colony }) {
  colony.layoutVersion ??= 0;
  colony.nextId ??= 2;
  const region = world.sites[0].id;
  colony.buildings ??= [
    {
      id: 1,
      kind: 'hub',
      region,
      cells: [region],
      rotation: 0,
      mk: 1,
      input: {},
      output: {},
      planned: false,
    },
  ];
  colony.belts ??= [];
}

function activate({ colony, world }, obj) {
  if (!obj.planned || !affordable(colony.hub, obj.cost)) return;
  if (obj.path) {
    if (colony.buildings.some(b => (b.id === obj.from || b.id === obj.to) && b.planned)) return;
    obj.segments = Array.from({ length: obj.path.length - 1 }, () => ({}));
  } else {
    for (const id of obj.cells) {
      if (world.remaining[id]) return;
    }
    for (const id of obj.cells) world.flags[id] |= FLAGS.building;
  }
  transfer(colony.hub, obj.cost, -1);
  obj.planned = false;
  colony.layoutVersion++;
}

export function buildPlans(state) {
  for (const obj of state.colony.buildings) if (obj.planned) activate(state, obj);
  for (const obj of state.colony.belts) if (obj.planned) activate(state, obj);
}

function rotationOf(rotation = 0) {
  check(Number.isInteger(rotation) && rotation >= 0 && rotation < 6, 'Invalid rotation.');
  return rotation;
}

function validate(colony, kind, mk) {
  check(unlocked(colony, kind), 'Unlock this blueprint in Advancements first.');
  check(Number.isInteger(mk) && mk >= BUILDINGS[kind].tier && mk <= colony.level + 1, 'Unavailable Mk.');
}

function build(state, { kind, region, rotation, mk = BUILDINGS[kind]?.tier }) {
  const { colony, world } = state;
  validate(colony, kind, mk);
  check(kind !== 'belt', 'Drag from the sending building to the receiving one.');
  rotation = rotationOf(rotation);
  const { cells, colors } = placement(state, kind, region, rotation);
  check(!colors.includes('red'), 'That space is taken.');
  check(!colors.includes('yellow'), 'Finish the whole footprint first.');
  check(kind !== 'trap' || world.biome[region] <= mk, 'Choose a trap rated for this dust.');
  const obj = {
    id: colony.nextId++,
    kind,
    region,
    rotation,
    mk,
    cells,
    input: {},
    output: {},
    recipe: 'auto',
    filter: 'red',
    mode: 'pass',
    cost: costOf(kind, mk),
    planned: true,
  };
  colony.buildings.push(obj);
  activate(state, obj);
  return obj;
}

const ports = { splitter: [1, 3], merger: [3, 1], filter: [1, 2], priority: [1, 3] };

function connect(state, { from, to, mk = 1, filter = null }) {
  const { colony } = state;
  validate(colony, 'belt', mk);
  check(filter === null || Object.hasOwn(ITEMS, filter), 'Unknown cargo.');
  const source = colony.buildings.find(b => b.id === from);
  const dest = colony.buildings.find(b => b.id === to);
  check(source && dest && source !== dest, 'Choose two different buildings.');
  check(dest.kind !== 'packager', 'Load a packager by hand. Its belt only carries capsules away.');
  check(source.kind !== 'bridge' && dest.kind !== 'bridge', 'Route across the bridge, not into it.');
  const lines = colony.belts;
  check(!lines.some(b => b.from === from && b.to === to), 'Already connected in that direction.');
  check(
    lines.filter(b => b.from === from).length < (ports[source.kind]?.[1] ?? Infinity),
    'All outputs are connected.',
  );
  check(
    lines.filter(b => b.to === to).length < (ports[dest.kind]?.[0] ?? Infinity),
    'All inputs are connected.',
  );
  const path = route(state, from, to);
  check(path, 'No clear route. Try adding a bridge.');
  const obj = {
    id: colony.nextId++,
    kind: 'belt',
    from,
    to,
    mk,
    filter,
    path,
    segments: [],
    planned: true,
    cost: costOf('belt', mk, path.length - 1),
  };
  lines.push(obj);
  activate(state, obj);
  return obj;
}

function remove({ colony, world }, ids, stock) {
  const remove = new Set(ids);
  remove.delete(1);
  const bridges = new Set();
  colony.buildings = colony.buildings.filter(b => {
    if (!remove.has(b.id)) return true;
    if (b.kind === 'bridge') bridges.add(b.region);
    if (!b.planned) {
      transfer(stock, b.cost);
      transfer(stock, b.input);
      transfer(stock, b.output);
      for (const id of b.cells) world.flags[id] &= ~FLAGS.building;
    }
    return false;
  });
  colony.belts = colony.belts.filter(b => {
    if (!remove.has(b.id) && !remove.has(b.from) && !remove.has(b.to) && !b.path.some(id => bridges.has(id)))
      return true;
    if (!b.planned) {
      transfer(stock, b.cost);
      for (const segment of b.segments) transfer(stock, segment);
    }
    return false;
  });
}

// Stretch or shorten a belt without losing what is on it.
function relay(belt, path) {
  const before = belt.path.length - 1,
    after = path.length - 1;
  for (const item in belt.cost) belt.cost[item] = (belt.cost[item] / before) * after;
  if (!belt.planned) {
    const segments = Array.from({ length: after }, () => ({}));
    belt.segments.forEach((goods, i) => transfer(segments[Math.min(i, after - 1)], goods));
    belt.segments = segments;
  }
  belt.path = path;
}

// Pick a building up and put it down elsewhere. It keeps its id, settings and
// stock, and its belts find a new way. If anything doesn't fit, nothing moves.
function relocate(state, { target, region, rotation }) {
  const { colony, world } = state;
  const obj = colony.buildings.find(b => b.id === target);
  check(obj && obj.kind !== 'hub', 'Choose a building to move.');
  const { belts } = colony;
  check(
    obj.kind !== 'bridge' || !belts.some(b => b.path.includes(obj.region)),
    'Remove the belts on this bridge first.',
  );
  rotation = rotationOf(rotation);
  const { cells, colors } = placement(state, obj.kind, region, rotation, obj.id);
  check(!colors.includes('red'), 'That space is taken.');
  check(!colors.includes('yellow'), 'Finish the whole footprint first.');
  check(obj.kind !== 'trap' || world.biome[region] <= obj.mk, 'Choose a trap rated for this dust.');

  const old = { region: obj.region, rotation: obj.rotation, cells: obj.cells };
  const lines = belts.filter(b => joins(b, obj.id));
  const paths = [];
  const extra = {};
  Object.assign(obj, { region, rotation, cells });
  colony.belts = belts.filter(b => !lines.includes(b));
  try {
    for (const line of lines) {
      const path = route(state, line.from, line.to);
      check(path, 'Its belts can’t reach that spot.');
      paths.push(path);
      colony.belts.push({ ...line, path });
      if (line.planned) continue;
      const before = line.path.length - 1;
      for (const [item, n] of Object.entries(line.cost))
        transfer(extra, { [item]: (n / before) * (path.length - 1 - before) });
    }
    check(affordable(colony.hub, extra), 'More supplies needed for the longer belts.');
  } catch (error) {
    Object.assign(obj, old);
    throw error;
  } finally {
    colony.belts = belts;
  }
  transfer(colony.hub, extra, -1);
  lines.forEach((line, i) => relay(line, paths[i]));
  if (obj.planned) return;
  for (const id of old.cells) world.flags[id] &= ~FLAGS.building;
  for (const id of cells) world.flags[id] |= FLAGS.building;
}

function upgrade(colony, obj) {
  check(!obj.planned && obj.mk < colony.level + 1, 'No upgrade available.');
  const mk = obj.mk + 1;
  const cost = upgradeCost(obj);
  check(affordable(colony.hub, cost), 'More supplies needed for this upgrade.');
  transfer(colony.hub, cost, -1);
  transfer(obj.cost, cost);
  obj.mk = mk;
}

function configure(obj, { recipe, filter, mode }) {
  if (recipe !== undefined) {
    const rule = RECIPES[recipe];
    check(
      recipe === 'auto' ||
        (rule && (obj.kind === 'reclaimer' || (rule.machine === obj.kind && rule.tier <= obj.mk))),
      'This machine cannot make that.',
    );
  }
  if (filter != null) check(Object.hasOwn(ITEMS, filter), 'Unknown item.');
  if (mode !== undefined) check(['fill', 'pass'].includes(mode), 'Unknown storage mode.');
  if (recipe !== undefined) obj.recipe = recipe;
  if (filter !== undefined) obj.filter = filter;
  if (mode !== undefined) obj.mode = mode;
}

function copy({ world, colony }, ids) {
  const group = colony.buildings.filter(b => b.kind !== 'hub' && ids.includes(b.id));
  check(group.length, 'Select at least one building.');
  const frame = frameAt(world, group[0].region);
  const buildings = group.map(({ id, kind, mk, rotation, region, recipe, filter, mode }) => ({
    id,
    kind,
    mk,
    rotation,
    offset: frame.offset(region),
    recipe,
    filter,
    mode,
  }));
  const picked = new Set(group.map(b => b.id));
  const belts = colony.belts
    .filter(b => picked.has(b.from) && picked.has(b.to))
    .map(({ from, to, mk, filter }) => ({ from, to, mk, filter }));
  return { buildings, belts };
}

function paste(state, player, { region, rotation = 0 }) {
  check(
    player.blueprint && Number.isInteger(region) && region >= 0 && region < state.world.count,
    'Copy a layout first.',
  );
  const frame = frameAt(state.world, region, rotationOf(rotation));
  const ids = new Map();
  const { colony } = state;
  const first = colony.nextId,
    version = colony.layoutVersion;
  const originalBuildings = colony.buildings.length,
    originalBelts = colony.belts.length;
  const originalStock = { ...colony.hub };
  try {
    for (const b of player.blueprint.buildings) {
      const obj = build(state, { ...b, region: frame.at(b.offset), rotation: (rotation + b.rotation) % 6 });
      ids.set(b.id, obj.id);
      configure(obj, b);
    }
    for (const line of player.blueprint.belts)
      connect(state, { ...line, from: ids.get(line.from), to: ids.get(line.to) });
  } catch (error) {
    // A layout either fits in full or leaves the site as it was.
    // This is not a demolition. In particular, a new bridge may span an
    // existing line, which must survive without producing a refund.
    for (const b of colony.buildings.splice(originalBuildings)) {
      if (!b.planned) for (const id of b.cells) state.world.flags[id] &= ~FLAGS.building;
    }
    colony.belts.length = originalBelts;
    Object.assign(colony.hub, originalStock);
    colony.nextId = first;
    colony.layoutVersion = version;
    throw error;
  }
}

export function construct(state, player, command) {
  const { colony } = state;
  check(TOOLS[player.tool]?.special === 'hammer', 'Take the build hammer in hand first.');
  const { type, ids, target } = command;
  // Tell the renderer and sound where something happened. Never saved.
  const report = (event, regions) => state.events.push({ type: event, regions });
  switch (type) {
    case 'build':
      report('place', build(state, command).cells);
      break;
    case 'route':
      report('place', connect(state, command).path.slice(1));
      break;
    case 'remove': {
      const stock = {};
      const gone = colony.buildings.filter(b => b.id !== 1 && ids.includes(b.id)).flatMap(b => b.cells);
      const lines = colony.belts.filter(b => ids.includes(b.id)).flatMap(b => b.path);
      remove(state, ids, stock);
      refund(state, player, stock);
      report('demolish', gone.length ? gone : lines);
      break;
    }
    case 'move':
      relocate(state, command);
      report('place', colony.buildings.find(b => b.id === target).cells);
      break;
    case 'copy':
      player.blueprint = copy(state, ids);
      return;
    case 'paste':
      paste(state, player, command);
      report('place', [command.region]);
      break;
    case 'configure':
    case 'upgrade': {
      const obj = colony.buildings.find(b => b.id === target) ?? colony.belts.find(b => b.id === target);
      check(obj && target !== 1, 'Choose a machine or belt.');
      if (type === 'upgrade') {
        upgrade(colony, obj);
        report('upgrade', obj.cells ?? obj.path);
      } else configure(obj, command);
      break;
    }
    default:
      throw new Error('Unknown construction command.');
  }
  colony.layoutVersion++;
}
