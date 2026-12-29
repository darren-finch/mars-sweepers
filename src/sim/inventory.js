import { BUILDINGS, DUST, FACTORY } from '../data/factory.js';
import { CAPSULE, HANDLING, PACKS, TOOL_BELTS } from '../data/inventory.js';
import { LANDING } from '../data/landing.js';
import { HAMMER, TOOLS } from '../data/kit.js';
import { direction, mix, unit } from '../world/surface.js';
import { carrierOf } from './kit.js';
import { receive } from './flow.js';
import { carried, equip, isStack, moveItem, put, roomFor, select, stash, takeAll } from './slots.js';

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

// Version 6 had one shared tank, a backpack measured in kg and a hammer that
// wasn't a tool. Nothing the player was carrying may disappear.
export function convertInventory(state) {
  const { colony, players } = state;
  const bags = players.map(p => {
    const bag = p.backpack;
    if (!bag) return {};
    p.packRank = Math.min(p.packRank ?? 0, PACKS.length - 1);
    delete p.backpack;
    return bag;
  });
  initInventory(state);
  players.forEach((p, i) => {
    p.handling = null;
    // Dust carried with empty hands moves to the roomiest tool. Do this before
    // the hammer can land in the selected slot and change what is in hand.
    if (p.tank > 0 && !TOOLS[p.tool]?.tank) {
      const roomiest = p.owned.reduce((a, b) => (TOOLS[b].tank > TOOLS[a].tank ? b : a));
      p.tanks[roomiest] = { cargo: p.cargo, tank: p.tank };
      p.cargo = {};
      p.tank = 0;
    }
    if (p.hammer) {
      if (!p.owned.includes(HAMMER)) p.owned.push(HAMMER);
      stash(p, HAMMER);
    }
    delete p.hammer;
    select(p, p.slot);
    if (!put(p, bags[i])) colony.packages.push({ id: colony.nextPackage++, p: [...p.p], contents: bags[i] });
  });
}

function nearby({ colony, world }, p) {
  let parcel = null,
    station = null;
  let best = Infinity;
  if (p.altitude > 0) return { parcel, station };
  for (const b of colony.buildings) {
    if (b.planned || !stations.includes(b.kind)) continue;
    const d = distance(world, p.p, direction(world, b.region));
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
  return { kind, id, region: station.region, label: `Deposit at ${BUILDINGS[kind].name.toLowerCase()}` };
}

// Move whole capsules and parts. A part-filled kilogram of room stays unused,
// so a stack never ends up holding a fraction of a capsule.
function pourStacks(state, station, p) {
  let moved = 0;
  for (const list of [p.hotbar, p.backpack]) {
    for (let i = 0; i < list.length; i++) {
      const entry = list[i];
      if (!isStack(entry)) continue;
      const room =
        station.kind === 'hub' ? entry.n : Math.floor(FACTORY.hopperCapacity - mass(station.output) + 1e-9);
      const n = Math.min(entry.n, Math.max(0, room));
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
    parcel,
    blocked: !!parcel && !Object.keys(parcel.contents).some(item => roomFor(p, item) > 0),
    action: target(state, p, station),
    hold: (p.handling?.ticks || 0) / wholeHold,
    packable: capsulesIn(p.cargo),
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

function pack(state, p) {
  if (p.tool == null || !TOOLS[p.tool].tank) throw new Error('Hold a cleaning tool to pack its dust.');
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
  if (!whole) throw new Error(`Sweep up ${CAPSULE.kg} kg of one kind of dust to fill a capsule.`);
  if (!packed) throw new Error('No room. Deposit or drop some capsules first.');
  state.events.push({ type: 'pack', n: packed });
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
}

// Clear one hotbar slot. Its tool goes to the backpack, or the rack if that's full.
function unequip(p, slot) {
  if (!Number.isInteger(slot) || slot < 0 || slot >= p.hotbar.length)
    throw new Error('Choose an unlocked slot.');
  if (p.hotbar[slot] !== null) moveItem(p, { from: { place: 'hotbar', index: slot } });
}

const commands = {
  select: (state, p, { slot }) => select(p, slot),
  equip: (state, p, { tool, slot }) => equip(p, tool, slot),
  unequip: (state, p, { slot }) => unequip(p, slot),
  moveItem: (state, p, command) => moveItem(p, command),
  pack,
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
  state.events.push({ type: 'deposit', regions: [station.region] });
  state.notice = target(state, p, station)
    ? 'Not everything fit. The rest stayed with you.'
    : 'Deposit complete.';
}
