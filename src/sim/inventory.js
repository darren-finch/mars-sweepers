import { ITEMS, BUILDINGS, DUST } from '../data/factory.js';
import { PACKS, TOOL_BELTS, HANDLING } from '../data/inventory.js';
import { LANDING } from '../data/landing.js';
import { TOOLS } from '../data/kit.js';
import { direction, mix, unit } from '../world/surface.js';
import { equipment, carrierOf } from './kit.js';
import { receive } from './flow.js';

const mass = bag => Object.values(bag).reduce((n, v) => n + v, 0);
const free = p => Math.max(0, PACKS[p.packRank].capacity - mass(p.backpack));
const distance = (world, p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) * world.radius;
const wholeHold = Math.ceil(HANDLING.holdSeconds * LANDING.hz);

export function initInventory({ colony, players }) {
  colony.packages ??= [];
  colony.nextPackage ??= 1;
  for (const p of players) {
    p.backpack ??= {};
    p.packRank ??= 0;
    p.beltRank ??= 0;
    if (!p.hotbar) {
      p.hotbar = Array(TOOL_BELTS[p.beltRank].slots).fill(null);
      p.hotbar[0] = p.tool ?? null;
    }
  }
}

export function changeTool(p, { type, slot, tool }) {
  const bar = p.hotbar;
  if (slot !== undefined && (!Number.isInteger(slot) || slot < 0 || slot >= bar.length))
    throw new Error('Choose an unlocked slot.');
  if (type === 'unequip') {
    if (slot === undefined) throw new Error('Choose a slot to clear.');
    if (bar[slot] === p.tool) p.tool = null;
    bar[slot] = null;
  } else {
    if (!Number.isInteger(tool) || !p.owned.includes(tool) || !TOOLS[tool])
      throw new Error('Unlock this tool first.');
    const old = bar.indexOf(tool);
    // Explicit slot selection swaps both tools. A quick equip from the rack
    // uses an empty slot before replacing the tool currently in hand.
    if (slot === undefined) {
      slot = old >= 0 ? old : bar.indexOf(null);
      if (slot < 0) slot = Math.max(0, bar.indexOf(p.tool));
    }
    if (old >= 0) bar[old] = bar[slot];
    bar[slot] = tool;
    p.tool = tool;
  }
  p.charge = 0;
}

function nearby({ colony, world }, p) {
  let parcel = null,
    station = null;
  let best = Infinity;
  if (p.altitude > 0) return { parcel, station };
  for (const b of colony.buildings) {
    if (b.planned || !['hub', 'hopper', 'crate'].includes(b.kind)) continue;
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

function target(state, p, { parcel, station }) {
  const carrier = carrierOf(state.colony, p);
  if (station && (mass(p.backpack) > 0 || p.tank || carrier.tank))
    return {
      kind: station.kind,
      id: station.id,
      label: `Deposit at ${BUILDINGS[station.kind].name.toLowerCase()}`,
    };
  if (parcel) return { kind: 'parcel', id: parcel.id, label: 'Pick up package', full: free(p) <= 0 };
  return null;
}

export function inventoryView(state, p) {
  const near = nearby(state, p);
  const action = target(state, p, near);
  return {
    capacity: PACKS[p.packRank].capacity,
    used: mass(p.backpack),
    packUpgrade: PACKS[p.packRank + 1] ?? null,
    slotUpgrade: TOOL_BELTS[p.beltRank + 1] ?? null,
    atHub: near.station?.kind === 'hub',
    parcel: near.parcel,
    action,
    hold: (p.handling?.ticks || 0) / wholeHold,
    tankCapacity: equipment(state.colony, { ...p, vehicle: null }).tank,
  };
}

function move(src, dest, item, n) {
  dest[item] = (dest[item] || 0) + n;
  src[item] -= n;
  if (!src[item]) delete src[item];
}
function fill(p, stock) {
  let room = free(p);
  for (const [item, n] of Object.entries(stock)) {
    const take = Math.min(n, room);
    if (take > 0) move(stock, p.backpack, item, take);
    room -= take;
    if (room <= 0) break;
  }
}

function parcel(state, p, contents) {
  const { colony, world } = state;
  const at = unit(mix(p.p, p.forward, 1, HANDLING.dropDistance / world.radius));
  colony.packages.push({ id: colony.nextPackage++, p: at, contents });
  state.packagesChanged = true;
}

export function refund(state, p, stock) {
  if (!mass(stock)) return;
  fill(p, stock);
  if (mass(stock)) {
    parcel(state, p, stock);
    state.notice = 'Your backpack is full. The rest is in the package beside you.';
  } else state.notice = 'Materials packed. Take them to the deposit station.';
}

function transfer(state, p, { action, item, amount }) {
  if (!Object.hasOwn(ITEMS, item) || !Number.isFinite(amount) || amount <= 0)
    throw new Error('Choose an item and a positive amount.');
  const { atHub, tankCapacity } = inventoryView(state, p);
  const dropped = {};
  let source = p.backpack,
    dest = p.backpack,
    room = free(p);
  switch (action) {
    case 'withdraw':
      if (!atHub) throw new Error('Stand by the deposit station to take supplies.');
      source = state.colony.hub;
      break;
    case 'drop':
      dest = dropped;
      room = Infinity;
      break;
    case 'pack':
      source = p.cargo;
      break;
    case 'unpack':
      if (!DUST.includes(item)) throw new Error('Only dust fits in the tank.');
      dest = p.cargo;
      room = tankCapacity - p.tank;
      break;
    default:
      throw new Error('Unknown transfer.');
  }
  const n = Math.min(source[item] || 0, amount, room);
  if (!(n > 0)) throw new Error('No room or no stock left.');
  move(source, dest, item, n);
  if (action === 'drop') parcel(state, p, dropped);
  if (source === p.cargo || dest === p.cargo) p.tank = mass(p.cargo);
}

export function inventoryCommand(state, p, command) {
  if (command.type === 'transfer') {
    transfer(state, p, command);
    return true;
  }
  if (command.type !== 'upgradeBag') return false;
  const { part, rank } = command;
  const next = part === 'pack' ? PACKS[p.packRank + 1] : part === 'slots' ? TOOL_BELTS[p.beltRank + 1] : null;
  if (!next || (next.capacity ?? next.slots) !== rank) throw new Error('That upgrade is unavailable.');
  const { hub } = state.colony;
  if (Object.entries(next.cost).some(([k, n]) => (hub[k] || 0) < n))
    throw new Error('The hub needs more supplies.');
  for (const [k, n] of Object.entries(next.cost)) hub[k] -= n;
  if (part === 'pack') p.packRank++;
  else {
    p.beltRank++;
    while (p.hotbar.length < next.slots) p.hotbar.push(null);
  }
  return true;
}

// One continuous hold performs one transaction. Releasing or leaving range
// cancels progress, so a parcel beside the intake cannot immediately redeposit.
export function handleGoods(state, p, held) {
  if (!held) {
    p.handling = null;
    return;
  }
  if (p.handling?.ticks === wholeHold) return;
  const near = nearby(state, p),
    action = target(state, p, near);
  if (!action || action.full) {
    p.handling = null;
    return;
  }
  const key = `${action.kind}:${action.id}`;
  if (p.handling?.key !== key) p.handling = { key, ticks: 0 };
  if (++p.handling.ticks < wholeHold) return;
  if (action.kind === 'parcel') {
    fill(p, near.parcel.contents);
    const remaining = mass(near.parcel.contents);
    if (!remaining) state.colony.packages.splice(state.colony.packages.indexOf(near.parcel), 1);
    state.packagesChanged = true;
    state.notice = remaining ? 'Backpack full. Come back for the rest.' : 'Package collected.';
  } else {
    const { station } = near;
    for (const carrier of new Set([p, carrierOf(state.colony, p)])) {
      receive(state, station, carrier.cargo);
      carrier.tank = mass(carrier.cargo);
    }
    receive(state, station, p.backpack);
    state.stockChanged = true;
    state.notice = target(state, p, { station })
      ? 'Not everything fit. The rest stayed with you.'
      : 'Deposit complete.';
  }
}
