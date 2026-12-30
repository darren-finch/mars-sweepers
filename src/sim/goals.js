// Which goal each contractor is working on. A goal is kept until it is finished or
// something more important opens. Choosing the cheapest one afresh every time would
// flip between goals as stock changes, and announce each flip as new work.
import { PACKS, TOOL_BELTS } from '../data/inventory.js';
import { TOOLS } from '../data/kit.js';
import { ADVANCEMENTS } from '../data/progression.js';
import { baseSearch } from './bases.js';
import { carrierOf } from './kit.js';
import { progressView, weight } from './progression.js';
import { carried, rackOf } from './slots.js';

const moduleNames = Object.fromEntries(
  ADVANCEMENTS.flat()
    .filter(row => row.ability)
    .map(row => [row.ability, row.name]),
);

// Hub stock and everything on the player: tanks, capsules, parts and the vehicle.
export function goalStock(state, player) {
  const stock = { ...state.colony.hub };
  const add = bag => {
    for (const [item, n] of Object.entries(bag ?? {})) stock[item] = (stock[item] || 0) + n;
  };
  add(player.cargo);
  for (const load of Object.values(player.tanks ?? {})) add(load.cargo);
  if (player.hotbar) add(carried(player));
  const vehicle = carrierOf(state.colony, player);
  if (vehicle !== player) add(vehicle.cargo);
  return stock;
}

// Lower tiers come first. The colony project has its own bar, so it is not here.
const TIERS = { waiting: 0, required: 1, kit: 2, blueprint: 3, extra: 4 };

function openGoals(state, player) {
  const { colony } = state;
  const goals = [];
  const rack = player.hotbar ? rackOf(player) : [];
  for (const tool of player.gifts ?? [])
    if (rack.includes(tool))
      goals.push({
        key: `take:${tool}`,
        tier: TIERS.waiting,
        action: 'take',
        station: 'shop',
        name: TOOLS[tool].name,
        cost: {},
      });
  if (player.modules.length < colony.level)
    for (const module of player.abilities)
      if (!player.modules.includes(module))
        goals.push({
          key: `fit:${module}`,
          tier: TIERS.waiting,
          action: 'fit',
          station: 'shop',
          name: moduleNames[module],
          cost: {},
        });

  const { advancements, research, upgrades } = progressView(state, player);
  const buy = (row, tier, station) =>
    row.command &&
    goals.push({
      key: Object.values(row.command).join(':'),
      tier,
      action: 'buy',
      station,
      name: row.cap ? `${row.name}, rank ${row.rank + 1} of ${row.cap}` : row.name,
      cost: row.cost,
    });
  // A base still under the dust: finding it is the goal, and there is nothing to pay.
  for (const { base, waits } of advancements)
    if (waits?.site)
      goals.push({
        key: `find:${base}`,
        tier: TIERS.blueprint,
        action: 'find',
        station: null,
        name: waits.name,
        site: base,
        cost: {},
      });
  for (const row of advancements)
    buy(row, row.required ? TIERS.required : row.kit ? TIERS.kit : TIERS.blueprint, row.kit ? 'shop' : 'lab');
  for (const row of research) buy(row, row.kit ? TIERS.kit : TIERS.extra, row.kit ? 'shop' : 'lab');
  for (const row of upgrades) buy(row, TIERS.extra, 'shop');
  for (const [part, next, name] of [
    ['pack', PACKS[player.packRank + 1], 'Backpack'],
    ['slots', TOOL_BELTS[player.beltRank + 1], 'Hotbar'],
  ])
    if (next)
      goals.push({
        key: `${part}:${next.slots}`,
        tier: TIERS.extra,
        action: 'buy',
        station: 'backpack',
        name: `${name} with ${next.slots} slots`,
        cost: next.cost,
      });
  return goals;
}

const workLeft = (cost, stock) =>
  Object.entries(cost).reduce(
    (sum, [item, n]) => sum + weight(item) * Math.max(0, n - (stock[item] || 0)),
    0,
  );
const covered = (cost, stock) => Object.entries(cost).every(([item, n]) => (stock[item] || 0) + 1e-6 >= n);

function choose(state, player) {
  const stock = goalStock(state, player);
  const goals = openGoals(state, player).map(goal => ({ ...goal, left: workLeft(goal.cost, stock) }));
  const best = goals.reduce(
    (a, b) => (!a || b.tier < a.tier || (b.tier === a.tier && b.left < a.left) ? b : a),
    null,
  );
  const current = goals.find(goal => goal.key === player.goal?.key);
  return { goal: current && current.tier <= best.tier ? current : best, stock };
}

// Two separate moments: the goods for a goal are all there, and a new goal is given.
export function updateGoals(state) {
  for (const player of state.players) {
    if (player.gifts?.length && player.hotbar) {
      const rack = rackOf(player);
      player.gifts = player.gifts.filter(tool => rack.includes(tool));
    }
    const { goal, stock } = choose(state, player);
    if (!goal) {
      player.goal = null;
      continue;
    }
    const ready = goal.action === 'buy' && covered(goal.cost, stock);
    const { action, name, station } = goal;
    if (player.goal?.key !== goal.key) {
      player.goal = { key: goal.key, ready };
      state.events.push({ type: 'assigned', kind: 'goal', player: player.id, action, name, station, ready });
    } else if (ready && !player.goal.ready) {
      player.goal.ready = true;
      state.events.push({ type: 'achieved', kind: 'ready', player: player.id, name, station });
    }
  }
}

// The goal card: the chosen goal with what there is toward each cost.
export function goalView(state, player) {
  const { goal, stock } = choose(state, player);
  if (!goal) return null;
  const have = Object.fromEntries(
    Object.entries(goal.cost).map(([item, n]) => [item, Math.min(n, stock[item] || 0)]),
  );
  const parts = Object.entries(goal.cost);
  const search = goal.site ? baseSearch(state, player, goal.site) : null;
  return {
    ...(search && { search }),
    key: goal.key,
    action: goal.action,
    station: goal.station,
    name: goal.name,
    cost: goal.cost,
    have,
    ready: goal.action !== 'find' && (goal.action !== 'buy' || covered(goal.cost, stock)),
    share: search
      ? search.share
      : parts.length
        ? parts.reduce((sum, [item, n]) => sum + have[item] / n, 0) / parts.length
        : 1,
  };
}
