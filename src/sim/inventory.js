import { BUILDINGS, DUST } from '../data/factory.js';
import { CAPSULE, HANDLING, PACKING, PACKS, TOOL_BELTS } from '../data/inventory.js';
import { LANDING } from '../data/landing.js';
import { TOOLS } from '../data/kit.js';
import { pathPoints, siteOf } from '../world/lattice.js';
import { mix, unit } from '../world/surface.js';
import { atHub, carrierOf } from './kit.js';
import { receive, room } from './flow.js';
import { carried, equip, isStack, rackOf, moveItem, put, roomFor, select, takeAll } from './slots.js';

const mass = bag => Object.values(bag).reduce((n, v) => n + v, 0);
const distance = (world, p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) * world.radius;
const wholeHold = Math.ceil(HANDLING.holdSeconds * LANDING.hz);
const stations = ['hub', 'hopper', 'crate'];
// Dust waiting in tools that are not in hand.
const stored = p => Object.values(p.tanks).reduce((n, load) => n + load.tank, 0);

export function initInventory({ colony, players }) {
  colony.packages ??= [];
  colony.nextPackage ??= 1;
  for (const p of players) {
    p.tool ??= null;
    p.tanks ??= {};
    p.packRank ??= 0;
    p.beltRank ??= 0;
    p.backpack ??= Array(PACKS[p.packRank].slots).fill(null);
    if (!p.hotbar) {
      p.hotbar = Array(TOOL_BELTS[p.beltRank].slots).fill(null);
      p.hotbar[0] = p.tool;
    }
    p.slot ??= Math.max(0, p.hotbar.indexOf(p.tool));
  }
}

function nearby({ colony, world }, p) {
  let parcel = null,
    station = null;
  let best = Infinity;
  if (p.altitude > 0) return { parcel, station };
  for (const b of colony.buildings) {
    if (b.planned || !stations.includes(b.kind)) continue;
    const d = distance(world, p.p, siteOf(world, b));
    if (d <= (b.kind === 'hub' ? HANDLING.hubRange : HANDLING.fieldRange) && d < best) {
      station = b;
      best = d;
    }
  }
  best = Infinity;
  for (const pack of colony.packages) {
    const d = distance(world, p.p, pack.p);
    if (d <= HANDLING.parcelRange && d < best) {
      parcel = pack;
      best = d;
    }
  }
  return { parcel, station };
}

function target(state, p, station) {
  if (!station) return null;
  const { kind, id } = station;
  const vehicle = carrierOf(state.colony, p);
  // A crate takes the tool in hand. A hub or hopper also takes every other
  // tool and everything stacked in the hotbar and backpack.
  const loaded =
    p.tank > 0 || vehicle.tank > 0 || (kind !== 'crate' && (stored(p) > 0 || mass(carried(p)) > 0));
  if (!loaded) return null;
  return { kind, id, cell: station.cell, label: `Deposit at the ${BUILDINGS[kind].name.toLowerCase()}` };
}

// Move whole capsules and parts. A part-filled kilogram of room stays unused,
// so a stack never ends up holding a fraction of a capsule.
function pourStacks(state, station, p, only = null) {
  let moved = 0;
  for (const list of [p.hotbar, p.backpack]) {
    for (let i = 0; i < list.length; i++) {
      const entry = list[i];
      if (!isStack(entry)) continue;
      if (only && entry.item !== only) continue;
      const space = station.kind === 'hub' ? entry.n : Math.floor(room(station, entry.item) + 1e-9);
      const n = Math.min(entry.n, Math.max(0, space));
      if (n < 1) continue;
      const bag = { [entry.item]: n };
      receive(state, station, bag);
      const left = bag[entry.item] || 0;
      const taken = n - left;
      if (taken <= 0) continue;
      entry.n -= taken;
      moved += taken;
      if (entry.n <= 0) list[i] = null;
    }
  }
  return moved;
}

function emptyTank(state, station, carrier) {
  const before = carrier.tank;
  receive(state, station, carrier.cargo);
  carrier.tank = mass(carrier.cargo);
  return before - carrier.tank;
}

// Whole capsules waiting in the tank of the tool in hand.
export function capsulesIn(cargo) {
  let n = 0;
  for (const kg of Object.values(cargo)) n += Math.floor((kg + CAPSULE.slack) / CAPSULE.kg);
  return n;
}

export function inventoryView(state, p) {
  const { parcel, station } = nearby(state, p);
  return {
    packUpgrade: PACKS[p.packRank + 1] ?? null,
    slotUpgrade: TOOL_BELTS[p.beltRank + 1] ?? null,
    atHub: station?.kind === 'hub',
    // Close enough to the depot to buy backpack and hotbar slots.
    canUpgrade: atHub(state, p),
    parcel,
    blocked: !!parcel && !Object.keys(parcel.contents).some(item => roomFor(p, item) > 0),
    action: target(state, p, station),
    hold: (p.handling?.ticks || 0) / wholeHold,
    packable: capsulesIn(p.cargo),
    packing: p.packing ? p.packing.ticks / packTicks(state.colony) : 0,
  };
}

function parcel(state, p, contents) {
  const { colony, world } = state;
  const at = unit(mix(p.p, p.forward, 1, HANDLING.dropDistance / world.radius));
  colony.packages.push({ id: colony.nextPackage++, p: at, contents });
  state.packagesChanged = true;
}

export function refund(state, p, stock) {
  if (!mass(stock)) return;
  if (put(p, stock)) {
    state.notice = 'Materials packed. Take them to the deposit station.';
    return;
  }
  parcel(state, p, stock);
  state.notice = 'Your backpack is full. The rest is in the package beside you.';
}

// Seconds between pressing Q and having the capsules.
export const packSeconds = colony =>
  Math.max(PACKING.least, PACKING.seconds * (1 - PACKING.rank * (colony.research?.packing || 0)));
const packTicks = colony => Math.round(packSeconds(colony) * LANDING.hz);

// Start packing the tool in hand. The brush rests until it is done.
function startPacking(state, p) {
  if (p.packing) return;
  if (p.tool == null || !TOOLS[p.tool].tank) throw new Error('Hold a cleaning tool to pack its dust.');
  if (!capsulesIn(p.cargo))
    throw new Error(`Sweep up ${CAPSULE.kg} kg of one kind of dust to fill a capsule.`);
  if (!DUST.some(item => p.cargo[item] >= CAPSULE.kg - CAPSULE.slack && roomFor(p, item) >= 1))
    throw new Error('No room. Deposit or drop some capsules first.');
  p.packing = { tool: p.tool, ticks: 0 };
  state.events.push({ type: 'packing', seconds: packSeconds(state.colony) });
}

// One tick of packing. Putting the tool away gives up on it, and so does emptying it.
export function keepPacking(state, p) {
  if (!p.packing) return;
  if (p.packing.tool !== p.tool || p.vehicle != null || !capsulesIn(p.cargo)) p.packing = null;
  else if (++p.packing.ticks >= packTicks(state.colony)) {
    p.packing = null;
    pack(state, p);
  }
}

// For the Packing arm, which has nothing to say about a full backpack.
export function packQuietly(state, p) {
  if (DUST.some(item => p.cargo[item] >= CAPSULE.kg - CAPSULE.slack && roomFor(p, item) >= 1))
    pack(state, p, true);
}

function pack(state, p, quiet = false) {
  let packed = 0,
    whole = 0;
  for (const item of DUST) {
    const kg = p.cargo[item];
    const ready = kg ? Math.floor((kg + CAPSULE.slack) / CAPSULE.kg) : 0;
    whole += ready;
    const n = Math.min(ready, Math.floor(roomFor(p, item)));
    if (n < 1) continue;
    put(p, { [item]: n });
    p.cargo[item] = Math.max(0, kg - n * CAPSULE.kg);
    if (!p.cargo[item]) delete p.cargo[item];
    packed += n;
  }
  p.tank = mass(p.cargo);
  // Something else took the last of the room in the meantime.
  if (!packed) {
    state.notice = 'No room. Deposit or drop some capsules first.';
    return;
  }
  state.stockChanged = true;
  state.events.push({ type: 'pack', n: packed });
  if (quiet) return;
  const rest = packed < whole ? ' Your slots are full.' : '';
  state.notice = `Packed ${packed} ${packed === 1 ? 'capsule' : 'capsules'}.${rest}`;
}

function drop(state, p, { from = { place: 'hotbar', index: p.slot } }) {
  const list = { hotbar: p.hotbar, backpack: p.backpack }[from.place];
  const entry = list?.[from.index];
  if (!isStack(entry ?? null)) throw new Error('Choose capsules or parts to drop.');
  list[from.index] = null;
  parcel(state, p, { [entry.item]: entry.n });
  state.events.push({ type: 'drop' });
}

function pickUp(state, p) {
  const { colony } = state;
  const near = nearby(state, p).parcel;
  if (!near) throw new Error('Nothing to pick up here.');
  const before = mass(near.contents);
  const all = put(p, near.contents);
  if (!all && mass(near.contents) === before) throw new Error('Your backpack is full. Make some room first.');
  if (all) colony.packages.splice(colony.packages.indexOf(near), 1);
  state.packagesChanged = true;
  state.events.push({ type: 'pickup' });
  state.notice = all ? 'Picked up.' : 'Your backpack is full. Come back for the rest.';
}

function upgradeBag(state, p, { part, rank }) {
  const next = part === 'pack' ? PACKS[p.packRank + 1] : part === 'slots' ? TOOL_BELTS[p.beltRank + 1] : null;
  if (!next || next.slots !== rank) throw new Error('That upgrade is unavailable.');
  const { hub } = state.colony;
  if (Object.entries(next.cost).some(([k, n]) => (hub[k] || 0) < n))
    throw new Error('The hub needs more supplies.');
  for (const [k, n] of Object.entries(next.cost)) hub[k] -= n;
  p[part === 'pack' ? 'packRank' : 'beltRank']++;
  const list = part === 'pack' ? p.backpack : p.hotbar;
  while (list.length < next.slots) list.push(null);
  const name = `${part === 'pack' ? 'Backpack' : 'Hotbar'} with ${next.slots} slots`;
  state.events.push({ type: 'achieved', kind: 'bought', player: p.id, name, what: 'bag' });
}

// Tools on the rack are in the shop. Reaching for one, or hanging one up, means being there.
function atRack(state, p, using) {
  if (using && !atHub(state, p)) throw new Error('That tool is at the shop. Go back to a base for it.');
}

// Clear one hotbar slot. Its tool goes to the backpack.
function unequip(p, slot) {
  if (!Number.isInteger(slot) || slot < 0 || slot >= p.hotbar.length)
    throw new Error('Choose an unlocked slot.');
  if (p.hotbar[slot] !== null) moveItem(p, { from: { place: 'hotbar', index: slot } });
}

// Close enough to work a building's panel. The edge counts, not the middle.
export function withinReach({ world }, p, obj) {
  if (obj.path) {
    const points = pathPoints(world, obj.path);
    for (let i = 0; i < points.length; i += 3)
      if (distance(world, p.p, points.subarray(i, i + 3)) <= HANDLING.panelRange) return true;
    return false;
  }
  return distance(world, p.p, siteOf(world, obj)) <= HANDLING.panelRange + BUILDINGS[obj.kind].size / 2;
}

function storage(state, p, target) {
  const b = state.colony.buildings.find(b => b.id === target);
  if (!b || b.planned || !['crate', 'silo'].includes(b.kind))
    throw new Error('Choose a storage crate or silo.');
  if (!withinReach(state, p, b)) throw new Error('Walk closer first.');
  return b;
}

// Whole capsules and parts only, in both directions.
function store(state, p, { target, item = null }) {
  const b = storage(state, p, target);
  if (!mass(carried(p))) throw new Error('You have no capsules or parts to put in.');
  if (!pourStacks(state, b, p, item)) throw new Error('None of that fits here.');
  state.stockChanged = true;
  state.events.push({ type: 'deposit', cells: [b.cell] });
}

function take(state, p, { target, item = null, amount = Infinity }) {
  const b = storage(state, p, target);
  let moved = 0;
  for (const key of item ? [item] : Object.keys(b.output)) {
    const n = Math.min(amount, Math.floor((b.output[key] || 0) + 1e-9), roomFor(p, key));
    if (!(n > 0)) continue;
    put(p, { [key]: n });
    b.output[key] -= n;
    if (b.output[key] <= 1e-9) delete b.output[key];
    moved += n;
  }
  if (!moved)
    throw new Error(
      mass(b.output) >= 1 ? 'Your backpack is full. Make some room first.' : 'Nothing to take yet.',
    );
  state.events.push({ type: 'pickup' });
}

const commands = {
  store,
  take,
  select: (state, p, { slot }) => select(p, slot),
  equip(state, p, { tool, slot }) {
    atRack(state, p, rackOf(p).includes(tool));
    equip(p, tool, slot);
  },
  unequip: (state, p, { slot }) => unequip(p, slot),
  moveItem(state, p, command) {
    atRack(state, p, command.from?.place === 'rack' || command.to?.place === 'rack');
    moveItem(p, command);
  },
  pack: startPacking,
  drop,
  pickUp,
  upgradeBag,
};
export function inventoryCommand(state, p, command) {
  if (!Object.hasOwn(commands, command.type)) return false;
  commands[command.type](state, p, command);
  return true;
}

// One continuous hold performs one transaction. Releasing or leaving range
// cancels progress.
export function handleGoods(state, p, held) {
  if (!held) {
    p.handling = null;
    return;
  }
  if (p.handling?.ticks === wholeHold) return;
  const { station } = nearby(state, p);
  const action = target(state, p, station);
  if (!action) {
    p.handling = null;
    return;
  }
  const key = `${action.kind}:${action.id}`;
  if (p.handling?.key !== key) p.handling = { key, ticks: 0 };
  if (++p.handling.ticks < wholeHold) return;
  const vehicle = carrierOf(state.colony, p);
  let moved = emptyTank(state, station, p);
  if (vehicle !== p) moved += emptyTank(state, station, vehicle);
  if (action.kind !== 'crate') {
    for (const [id, load] of Object.entries(p.tanks)) {
      moved += emptyTank(state, station, load);
      if (!(load.tank > 0)) delete p.tanks[id];
    }
    if (action.kind === 'hub') {
      const stock = takeAll(p);
      moved += mass(stock);
      receive(state, station, stock);
    } else moved += pourStacks(state, station, p);
  }
  if (!moved) {
    state.notice = `This ${BUILDINGS[action.kind].name.toLowerCase()} is full.`;
    return;
  }
  state.stockChanged = true;
  state.events.push({ type: 'deposit', cells: [station.cell] });
  state.notice = target(state, p, station)
    ? 'Not everything fit. The rest stayed with you.'
    : 'Deposit complete.';
}
