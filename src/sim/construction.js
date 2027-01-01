import { BUILDINGS, DECKS, goods, ITEMS, RECIPES, isFixed } from '../data/factory.js';
import { NAME_LENGTH, NAMED } from '../data/interface.js';
import { ROBOT } from '../data/robots.js';
import { refund, withinReach } from './inventory.js';
import { FLAGS } from '../world/generate.js';
import { TOOLS } from '../data/kit.js';
import { cellOf, cellPoint, footprint, offsetSpot, offsetTo, siteOf } from '../world/lattice.js';
import { direction, dot } from '../world/surface.js';
import { nearVault } from './bases.js';
import { digOut } from './brush.js';
import { setSolids } from './collide.js';
import { clearSlots, emptySlots, isMachine } from './flow.js';
import { dropBeside } from './packages.js';
import {
  affordable,
  anchors,
  costOf,
  forget,
  joins,
  pasted,
  placement,
  refusal,
  retarget,
  route,
  STILTS,
  topMk,
  unlocked,
  upgradeCost,
  without,
} from './layout.js';
import { linkProblem } from './launchers.js';
import { nearest } from './paths.js';

// Metres of clean ground left around a new building.
const FOOTING = 0.35;

function check(condition, reason) {
  if (!condition) throw new Error(reason);
}

function transfer(stock, amounts, sign = 1) {
  for (const [item, count] of Object.entries(amounts)) stock[item] = (stock[item] || 0) + sign * count;
}

// Everything a building holds: input slots, output and stock.
function empty(stock, b) {
  for (const slot of b.input) transfer(stock, slot);
  transfer(stock, b.output);
}

// Mark the regions under finished buildings, and tell the collision code. Both
// follow from the building list, so nothing here needs saving.
const marked = new WeakMap();
export function settle({ world, colony }) {
  forget(colony);
  for (const region of marked.get(world) ?? []) world.flags[region] &= ~(FLAGS.building | FLAGS.fenced);
  const regions = new Set();
  const built = colony.buildings.filter(b => !b.planned);
  const standing = built.filter(b => b.kind !== 'hub');
  for (const b of standing) if (!STILTS.includes(b.kind)) for (const region of b.regions) regions.add(region);
  for (const region of regions) world.flags[region] |= FLAGS.building;
  // Storm dust never settles near a static fence.
  const metres = ROBOT.fence * (1 + ROBOT.fenceBonus * (colony.research?.fence || 0));
  for (const b of standing) {
    if (b.kind !== 'fence' || b.power === 0) continue;
    const p = siteOf(world, b);
    const shelter = id => {
      world.flags[id] |= FLAGS.fenced;
      regions.add(id);
      return false;
    };
    nearest(world, b.region, shelter, {
      inside: id => dot(direction(world, id), p) > Math.cos(metres / world.radius),
    });
  }
  marked.set(world, regions);
  setSolids(world, built);
}

export function initLayout(state) {
  const { world, colony } = state;
  colony.layoutVersion ??= 0;
  colony.nextId ??= 2;
  const region = world.sites[0].id;
  const cell = cellOf(world, region);
  const home = { cell, cells: footprint(world, cell, BUILDINGS.hub.size), regions: [region] };
  colony.buildings ??= [
    {
      id: 1,
      kind: 'hub',
      region,
      ...home,
      rotation: 0,
      mk: 1,
      input: [],
      output: {},
      planned: false,
    },
  ];
  colony.belts ??= [];
  settle(state);
}

function activate(state, obj) {
  const { colony, world } = state;
  if (!obj.planned || !affordable(colony.hub, obj.cost)) return;
  if (obj.path) {
    if (colony.buildings.some(b => (b.id === obj.from || b.id === obj.to) && b.planned)) return;
    obj.segments = obj.path.map(() => ({}));
  } else if (!STILTS.includes(obj.kind)) (state.footings ??= []).push(obj);
  transfer(colony.hub, obj.cost, -1);
  obj.planned = false;
  colony.layoutVersion++;
  settle(state);
}

// Clear the dust from under whatever has just been put down.
export function digFootings(state) {
  for (const b of state.footings?.splice(0) ?? [])
    digOut(state, cellPoint(state.world, b.cell), BUILDINGS[b.kind].size / 2 + FOOTING);
}

export function buildPlans(state) {
  for (const obj of state.colony.buildings) if (obj.planned) activate(state, obj);
  for (const obj of state.colony.belts) if (obj.planned) activate(state, obj);
  digFootings(state);
}

// Older saves could leave unpaid ghosts. Pay what the hub can, then take the rest down.
export function clearPlans(state) {
  const { colony } = state;
  if (!colony.buildings) return;
  buildPlans(state);
  const ids = [
    ...colony.buildings.filter(b => b.planned).map(b => b.id),
    ...colony.belts.filter(b => b.planned).map(b => b.id),
  ];
  if (!ids.length) return;
  const stock = {};
  remove(state, ids, stock);
  transfer(colony.hub, stock);
  colony.layoutVersion++;
}

function rotationOf(rotation = 0) {
  check(Number.isInteger(rotation) && rotation >= 0 && rotation < 6, 'Invalid rotation.');
  return rotation;
}

function validate(colony, kind, mk) {
  check(unlocked(colony, kind), 'Unlock this blueprint in Advancements first.');
  check(Number.isInteger(mk) && mk >= BUILDINGS[kind].tier && mk <= topMk(colony, kind), 'Unavailable Mk.');
}

function spot(state, kind, cell, rotation, options) {
  const place = placement(state, kind, cell, rotation, options);
  const { cells, regions, colors, region, deck, splice } = place;
  const reason = refusal({ colors });
  check(!reason, reason);
  return {
    cell,
    region,
    rotation: place.rotation,
    cells,
    regions,
    ...(deck && { deck }),
    ...(splice && { splice }),
  };
}

function applyTaps(edits) {
  for (const { line, end, key, id, index } of edits) {
    line[end] = id;
    line[key] = index;
  }
}

function fitSegments(segments, length) {
  if (segments.length === length) return segments;
  const fitted = Array.from({ length }, () => ({}));
  segments.forEach((part, i) => transfer(fitted[Math.min(i, length - 1)], part));
  return fitted;
}

// Keep one id and divide its paid materials, never round up two refunds.
// Goods under the new junction go into its buffer, including on an unpaid
// plan. The remaining segments stay in order on their respective sides.
function insertJunction(colony, obj, { touched, replacements, edits, nextId }) {
  applyTaps(edits);
  for (const [belt, { first, last }] of touched) {
    const pieces = replacements.get(belt.id);
    for (let i = first; i <= last; i++) if (!belt.planned) transfer(obj.output, belt.segments[i]);
    const length = pieces.reduce((n, b) => n + b.path.length, 0);
    const remaining = { ...belt.cost };
    const original = { ...belt };
    for (const piece of pieces) {
      const cost = {};
      for (const [item, n] of Object.entries(remaining)) {
        cost[item] =
          pieces.length === 2 && piece === pieces[0] ? Math.round((n * piece.path.length) / length) : n;
        remaining[item] -= cost[item];
      }
      const incoming = piece.to === obj.id;
      const segments = incoming ? original.segments.slice(0, first) : original.segments.slice(last + 1);
      const line = { ...original, ...piece, cost, segments, reason: '' };
      if (!line.planned) line.segments = fitSegments(segments, line.path.length);
      if (line.id === belt.id) Object.assign(belt, line);
      else colony.belts.push(line);
    }
  }
  colony.nextId = nextId;
}

const picky = ['filter', 'unloader'];
const laned = ['filter', 'priority']; // One of their outputs is special.
function build(state, { kind, cell, rotation, deck = 1, mk = BUILDINGS[kind]?.tier }, insert = true) {
  const { colony, world } = state;
  validate(colony, kind, mk);
  check(kind !== 'belt', 'Choose where the belt starts and ends.');
  check(Number.isInteger(deck) && deck >= 1 && deck <= DECKS, 'Choose a height from 1 to 4 m.');
  const { splice, ...place } = spot(state, kind, cell, rotationOf(rotation), { deck, insert });
  check(
    kind !== 'rocket' || colony.creative || nearVault(world, cellPoint(world, cell)),
    'The rocket works needs the uplink. Build it at the Vault.',
  );
  check(kind !== 'trap' || world.biome[place.region] <= mk, 'Choose a trap rated for this dust.');
  const cost = costOf(kind, mk);
  check(affordable(colony.hub, cost), 'More supplies needed at the hub.');
  const obj = {
    id: colony.nextId++,
    kind,
    ...place,
    mk,
    input: isMachine(kind) ? emptySlots(kind) : [],
    output: {},
    recipe: 'auto',
    filter: picky.includes(kind) ? 'red' : null,
    filterIn: null,
    filterOut: null,
    mode: 'pass',
    ...(laned.includes(kind) && { lane: 0 }),
    cost,
    planned: true,
  };
  colony.buildings.push(obj);
  if (splice) insertJunction(colony, obj, splice);
  activate(state, obj);
  return obj;
}

function connect(state, command) {
  const { mk = 1, filter = null } = command;
  const { colony } = state;
  validate(colony, 'belt', mk);
  check(filter === null || Object.hasOwn(ITEMS, filter), 'Unknown cargo.');
  const line = route(state, command);
  check(line.path, line.reason);
  const cost = costOf('belt', mk, line.path.length);
  check(affordable(colony.hub, cost), 'More supplies needed at the hub.');
  const obj = {
    id: colony.nextId++,
    kind: 'belt',
    mk,
    filter,
    ...line,
    segments: [],
    planned: true,
    cost,
  };
  if (obj.fromCell == null) delete obj.fromCell;
  if (obj.toCell == null) delete obj.toCell;
  colony.belts.push(obj);
  activate(state, obj);
  return obj;
}

// Belts lose their footing when their bridge or ramp tower goes.
function rests(belt, { kind, cells, cell, deck }) {
  if (kind === 'bridge') return belt.path.some(id => cells.includes(id));
  const i = belt.path.indexOf(cell);
  return i >= 0 && (belt.decks[i] === deck || belt.decks[i] === deck + 1);
}

function remove(state, ids, stock) {
  const { colony } = state;
  const remove = new Set(ids);
  for (const b of colony.buildings) if (isFixed(b.kind)) remove.delete(b.id);
  const footings = [];
  const buildings = new Set();
  colony.buildings = colony.buildings.filter(b => {
    if (!remove.has(b.id)) return true;
    buildings.add(b.id);
    if (b.kind === 'bridge' || b.kind === 'ramp') footings.push(b);
    if (!b.planned) transfer(stock, b.cost);
    empty(stock, b);
    return false;
  });
  colony.belts = colony.belts.filter(b => {
    if (
      !remove.has(b.id) &&
      !buildings.has(b.from) &&
      !buildings.has(b.to) &&
      !footings.some(f => rests(b, f))
    )
      return true;
    remove.add(b.id);
    if (!b.planned) {
      transfer(stock, b.cost);
      for (const segment of b.segments) transfer(stock, segment);
    }
    return false;
  });
  // The neighbours of a removed run become free ends, not a chain demolition.
  for (const belt of colony.belts) {
    if (remove.has(belt.from)) belt.from = null;
    if (remove.has(belt.to)) belt.to = null;
  }
  for (const b of colony.buildings) if (remove.has(b.link)) b.link = null;
  settle(state);
}

// Stretch or shorten a belt without losing what is on it.
const stretched = (belt, n, length) => Math.ceil((n * length) / belt.path.length);
function relay(belt, line) {
  const after = line.path.length;
  for (const item in belt.cost) belt.cost[item] = stretched(belt, belt.cost[item], after);
  if (!belt.planned) belt.segments = fitSegments(belt.segments, after);
  Object.assign(belt, line);
}

// Pick a building up and put it down elsewhere. It keeps its id, settings and
// stock, and its belts find a new way. If anything doesn't fit, nothing moves.
function relocate(state, { target, cell, rotation }) {
  const { colony, world } = state;
  const obj = colony.buildings.find(b => b.id === target);
  check(obj && !isFixed(obj.kind), 'Choose a building to move.');
  check(
    !['bridge', 'ramp'].includes(obj.kind) || !colony.belts.some(b => rests(b, obj)),
    'Remove the belts running through this first.',
  );
  const place = spot(state, obj.kind, cell, rotationOf(rotation), {
    deck: obj.deck ?? 1,
    moving: obj.id,
  });
  check(obj.kind !== 'trap' || world.biome[place.region] <= obj.mk, 'Choose a trap rated for this dust.');

  // Try every new belt on a copy of the site first.
  const lines = colony.belts.filter(b => joins(b, obj.id));
  const trial = without(colony, obj.id);
  trial.buildings.push({ ...obj, ...place });
  const routes = [];
  const extra = {};
  for (const line of lines) {
    const next = route({ world, colony: trial }, anchors(colony, line));
    check(next.path, 'Its belts can’t reach that spot.');
    routes.push({ ...next, id: line.id, from: line.from, to: line.to });
    trial.belts.push({ ...line, ...next });
    if (line.planned) continue;
    for (const [item, n] of Object.entries(line.cost))
      transfer(extra, { [item]: stretched(line, n, next.path.length) - n });
  }
  const edits = retarget(colony, new Map(routes.map(line => [line.id, [line]])));
  check(edits, 'Disconnect the side belts first.');
  check(affordable(colony.hub, extra), 'More supplies needed for the longer belts.');
  applyTaps(edits);
  const { splice, ...stood } = place;
  Object.assign(obj, stood);
  transfer(colony.hub, extra, -1);
  lines.forEach((line, i) => relay(line, routes[i]));
  if (splice) insertJunction(colony, obj, splice);
  if (!STILTS.includes(obj.kind)) (state.footings ??= []).push(obj);
  settle(state);
}

function upgrade(colony, obj) {
  check(!obj.planned && obj.mk < topMk(colony, obj.kind), 'No upgrade available.');
  const mk = obj.mk + 1;
  const cost = upgradeCost(obj);
  check(affordable(colony.hub, cost), 'More supplies needed for this upgrade.');
  transfer(colony.hub, cost, -1);
  transfer(obj.cost, cost);
  obj.mk = mk;
}

function configure(state, obj, { recipe, filter, filterIn, filterOut, mode, lane }) {
  if (recipe !== undefined) {
    const rule = RECIPES[recipe];
    check(
      recipe === 'auto' ||
        (rule && (obj.kind === 'reclaimer' || (rule.machine === obj.kind && rule.tier <= obj.mk))),
      'This machine cannot make that.',
    );
  }
  for (const item of [filter, filterIn, filterOut])
    if (item != null) check(Object.hasOwn(ITEMS, item), 'Unknown item.');
  if (mode !== undefined) check(['fill', 'pass'].includes(mode), 'Unknown storage mode.');
  if (lane != null)
    check(laned.includes(obj.kind) && [0, 1, 2].includes(lane), 'Choose one of its three outputs.');
  if (lane != null) obj.lane = lane;
  if (recipe !== undefined && recipe !== obj.recipe) {
    obj.recipe = recipe;
    // What the last recipe was made from has no place in this one.
    const spare = clearSlots(obj);
    if (spare) {
      dropBeside(state, obj, spare);
      const names = Object.keys(spare).map(goods);
      state.notice = `The ${names.join(' and ')} left inside are in a package beside the ${BUILDINGS[obj.kind].name.toLowerCase()}.`;
    }
  }
  if (filter !== undefined) obj.filter = filter;
  if (filterIn !== undefined) obj.filterIn = filterIn;
  if (filterOut !== undefined) obj.filterOut = filterOut;
  if (mode !== undefined) obj.mode = mode;
}

// Point a launcher at whatever will catch its capsules, or at nothing.
function link({ world, colony }, { target, to = null }) {
  const find = id => colony.buildings.find(b => b.id === id && !b.planned);
  const launcher = find(target);
  const problem =
    to === null && launcher?.kind === 'launcher' ? null : linkProblem(world, launcher, find(to));
  check(!problem, problem);
  launcher.link = to;
}

function copy({ world, colony }, ids) {
  const group = colony.buildings.filter(b => !isFixed(b.kind) && ids.includes(b.id));
  check(group.length, 'Select at least one building.');
  const [first] = group;
  const buildings = group.map(
    ({ id, kind, mk, rotation, cell, deck, recipe, filter, filterIn, filterOut, mode, lane, link }) => {
      const offset = offsetTo(world, first.cell, cell);
      check(offset, 'That group is too spread out to copy.');
      // Store which way it faces as seen from the first building.
      const facing = (rotation - offsetSpot(world, first.cell, offset).shift + 6) % 6;
      return {
        id,
        kind,
        mk,
        rotation: facing,
        offset,
        deck,
        recipe,
        filter,
        filterIn,
        filterOut,
        mode,
        lane,
        link,
      };
    },
  );
  const picked = new Set(group.map(b => b.id));
  const belts = colony.belts
    .filter(b => picked.has(b.from) && picked.has(b.to))
    .map(({ from, to, mk, filter, decks, port }) => ({
      from,
      to,
      mk,
      filter,
      port,
      start: decks[0],
      end: decks.at(-1),
    }));
  return { buildings, belts };
}

function paste(state, player, { cell, rotation = 0 }) {
  check(player.blueprint && Number.isInteger(cell) && cell >= 0, 'Copy a layout first.');
  rotationOf(rotation);
  const ids = new Map();
  const { colony } = state;
  const first = colony.nextId,
    version = colony.layoutVersion;
  const originalBuildings = colony.buildings.length,
    originalBelts = colony.belts.length;
  const originalStock = { ...colony.hub };
  try {
    for (const b of player.blueprint.buildings) {
      const place = pasted(state.world, cell, rotation, b);
      check(place.cell !== null, 'That space is taken.');
      const obj = build(state, { ...b, ...place }, false);
      ids.set(b.id, obj.id);
      configure(state, obj, b);
    }
    // A pair copied together stays a pair. Otherwise both launchers share the target,
    // if the new one can reach it.
    for (const b of player.blueprint.buildings) {
      if (b.link == null) continue;
      const obj = colony.buildings.find(other => other.id === ids.get(b.id));
      const target = colony.buildings.find(other => other.id === (ids.get(b.link) ?? b.link));
      if (!linkProblem(state.world, obj, target)) obj.link = target.id;
    }
    for (const line of player.blueprint.belts)
      connect(state, { ...line, from: ids.get(line.from), to: ids.get(line.to) });
  } catch (error) {
    // A layout either fits in full or leaves the site as it was.
    // This is not a demolition. In particular, a new bridge may span an
    // existing line, which must survive without producing a refund.
    colony.buildings.length = originalBuildings;
    colony.belts.length = originalBelts;
    Object.assign(colony.hub, originalStock);
    colony.nextId = first;
    colony.layoutVersion = version;
    state.footings = [];
    settle(state);
    throw error;
  }
}

// A name such as "Iron works". Only letters, numbers and a little punctuation get through.
function plainName(text) {
  check(typeof text === 'string', 'Type a name.');
  const plain = text.replace(/[^\p{L}\p{N} .,’'()#+!?-]/gu, '').replace(/ +/g, ' ');
  return [...plain.trim()].slice(0, NAME_LENGTH).join('').trim() || null;
}

export function construct(state, player, command) {
  const { colony } = state;
  const { type, ids, target } = command;
  const site = [...colony.buildings, ...colony.belts].find(b => b.id === target);
  // A panel opened with E changes settings and Mk without the hammer, from close by.
  const panel = ['configure', 'upgrade'].includes(type) && site && withinReach(state, player, site);
  // Launchers take orders from anywhere, through the overhead camera. So do names.
  const order = ['link', 'name'].includes(type) && site;
  check(panel || order || TOOLS[player.tool]?.special === 'hammer', 'Take the build hammer in hand first.');
  // Tell the renderer and sound where something happened. Never saved.
  const report = (event, cells) => state.events.push({ type: event, cells });
  switch (type) {
    case 'build':
      report('place', build(state, command).cells);
      break;
    case 'route':
      report('place', connect(state, command).path);
      break;
    case 'remove': {
      const stock = {};
      const gone = colony.buildings.filter(b => !isFixed(b.kind) && ids.includes(b.id)).flatMap(b => b.cells);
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
      report('place', [command.cell]);
      break;
    case 'link':
      link(state, command);
      report('link', site.cells);
      break;
    case 'name':
      check(site && NAMED.includes(site.kind), 'This cannot have a name.');
      site.label = plainName(command.text);
      break;
    case 'configure':
    case 'upgrade': {
      const obj = colony.buildings.find(b => b.id === target) ?? colony.belts.find(b => b.id === target);
      check(obj && !isFixed(obj.kind), 'Choose a machine or belt.');
      if (type === 'upgrade') {
        upgrade(colony, obj);
        report('upgrade', obj.cells ?? obj.path);
      } else configure(state, obj, command);
      break;
    }
    default:
      throw new Error('Unknown construction command.');
  }
  digFootings(state);
  colony.layoutVersion++;
}
