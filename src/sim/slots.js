// Hotbar and backpack slots. A slot is null, a tool id, or a stack { item, n }.
// The tool in hand keeps its dust in player.cargo and player.tank. Every other
// tool's dust waits in player.tanks until that tool is picked up again.
import { STACK } from '../data/inventory.js';
import { TOOLS } from '../data/kit.js';

export const isTool = entry => typeof entry === 'number';
export const isStack = entry => entry !== null && typeof entry === 'object';
const slotted = (p, tool) => p.hotbar.includes(tool) || p.backpack.includes(tool);
// Tools the player owns but isn't carrying.
export const rackOf = p => p.owned.filter(id => !slotted(p, id));

function check(condition, reason) {
  if (!condition) throw new Error(reason);
}

function holdTool(p, tool) {
  if (tool === p.tool) return;
  if (p.tool != null && p.tank > 0) p.tanks[p.tool] = { cargo: p.cargo, tank: p.tank };
  const load = p.tanks[tool];
  delete p.tanks[tool];
  p.tool = tool;
  p.cargo = load?.cargo ?? {};
  p.tank = load?.tank ?? 0;
  p.charge = 0;
}

// The hand always holds whatever is in the selected hotbar slot.
function sync(p) {
  const entry = p.hotbar[p.slot];
  holdTool(p, isTool(entry) ? entry : null);
}

export function select(p, slot) {
  check(Number.isInteger(slot) && slot >= 0 && slot < p.hotbar.length, 'Choose an unlocked slot.');
  p.slot = slot;
  sync(p);
}

// Top up matching stacks first, then use empty slots. Returns true if all of it fit.
function putInto(lists, stock) {
  for (const item of Object.keys(stock)) {
    for (const empty of [false, true]) {
      for (const list of lists) {
        for (let i = 0; i < list.length && stock[item] > 0; i++) {
          const entry = list[i];
          if (empty ? entry !== null : !isStack(entry) || entry.item !== item) continue;
          const n = Math.min(stock[item], STACK - (entry?.n ?? 0));
          if (n <= 0) continue;
          if (entry) entry.n += n;
          else list[i] = { item, n };
          stock[item] -= n;
        }
      }
    }
    if (!(stock[item] > 0)) delete stock[item];
  }
  return Object.keys(stock).length === 0;
}
export const put = (p, stock) => putInto([p.backpack, p.hotbar], stock);

// How much more of one item the player can carry.
export function roomFor(p, item) {
  let room = 0;
  for (const entry of [...p.backpack, ...p.hotbar]) {
    if (entry === null) room += STACK;
    else if (isStack(entry) && entry.item === item) room += STACK - entry.n;
  }
  return room;
}

// Everything stacked in the player's slots. Tools and their tanks are separate.
export function carried(p) {
  const stock = {};
  for (const entry of [...p.hotbar, ...p.backpack])
    if (isStack(entry)) stock[entry.item] = (stock[entry.item] || 0) + entry.n;
  return stock;
}

export function takeAll(p) {
  const stock = carried(p);
  for (const list of [p.hotbar, p.backpack])
    list.forEach((entry, i) => {
      if (isStack(entry)) list[i] = null;
    });
  return stock;
}

// A new tool goes straight onto the hotbar when there's room.
export function stash(p, tool) {
  if (!p.hotbar || slotted(p, tool)) return;
  for (const list of [p.hotbar, p.backpack]) {
    const i = list.indexOf(null);
    if (i < 0) continue;
    list[i] = tool;
    if (list === p.hotbar) sync(p);
    return;
  }
}

function cell(p, ref) {
  const list = { hotbar: p.hotbar, backpack: p.backpack }[ref?.place];
  check(list && Number.isInteger(ref.index) && ref.index >= 0 && ref.index < list.length, 'Choose a slot.');
  return list;
}

// Without a destination, send the item across to the other side.
function quickMove(p, from, list, entry) {
  const toHotbar = from.place !== 'hotbar';
  const dest = toHotbar ? p.hotbar : p.backpack;
  const full = toHotbar ? 'Your hotbar is full.' : 'Your backpack is full.';
  if (isStack(entry)) {
    const stock = { [entry.item]: entry.n };
    const all = putInto([dest], stock);
    check(all || stock[entry.item] < entry.n, full);
    if (all) list[from.index] = null;
    else entry.n = stock[entry.item];
    return;
  }
  const free = dest.indexOf(null);
  // A tool that won't fit in the backpack goes back on the rack.
  check(free >= 0 || !toHotbar, full);
  if (free >= 0) dest[free] = entry;
  if (list) list[from.index] = null;
}

export function moveItem(p, { from, to, amount }) {
  const racked = from?.place === 'rack';
  const list = racked ? null : cell(p, from);
  const entry = racked ? from.tool : list[from.index];
  if (racked) check(isTool(entry) && rackOf(p).includes(entry), 'Unlock this tool first.');
  check(entry !== null, 'That slot is empty.');
  if (!to) quickMove(p, from, list, entry);
  else if (to.place === 'rack') {
    check(isTool(entry), 'Only tools go on the rack.');
    if (list) list[from.index] = null;
  } else {
    const dest = cell(p, to);
    const target = dest[to.index];
    if (target === entry) return;
    const part = amount !== undefined && isStack(entry) && amount < entry.n;
    if (amount !== undefined) check(Number.isFinite(amount) && amount > 0, 'Choose an amount.');
    if (isStack(entry) && isStack(target) && target.item === entry.item && target.n < STACK) {
      const n = Math.min(amount ?? entry.n, entry.n, STACK - target.n);
      target.n += n;
      entry.n -= n;
      if (entry.n <= 0) list[from.index] = null;
    } else if (part) {
      check(target === null, 'Choose an empty slot.');
      dest[to.index] = { item: entry.item, n: amount };
      entry.n -= amount;
    } else {
      if (list) list[from.index] = target;
      else if (isStack(target)) {
        const free = p.backpack.indexOf(null);
        check(free >= 0, 'Your backpack is full.');
        p.backpack[free] = target;
      }
      dest[to.index] = entry;
    }
  }
  sync(p);
}

function find(p, tool) {
  for (const place of ['hotbar', 'backpack']) {
    const index = p[place].indexOf(tool);
    if (index >= 0) return { place, index };
  }
  return { place: 'rack', tool };
}

// Put a tool in the player's hand, wherever it is now.
export function equip(p, tool, slot) {
  check(Number.isInteger(tool) && p.owned.includes(tool) && TOOLS[tool], 'Unlock this tool first.');
  const from = find(p, tool);
  if (slot === undefined) {
    slot = from.place === 'hotbar' ? from.index : p.hotbar.indexOf(null);
    if (slot < 0) slot = p.slot;
  }
  check(Number.isInteger(slot) && slot >= 0 && slot < p.hotbar.length, 'Choose an unlocked slot.');
  if (from.place !== 'hotbar' || from.index !== slot)
    moveItem(p, { from, to: { place: 'hotbar', index: slot } });
  select(p, slot);
}
