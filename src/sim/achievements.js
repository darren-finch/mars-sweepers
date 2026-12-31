// Earning the achievements in data/achievements.js, and choosing which three to show on
// the HUD. Every one is a question and a number, so there is no code for any single one.
import { ACHIEVEMENTS, DEEDS, PAINTS, SUITS, targetOf } from '../data/achievements.js';
import { LANDING } from '../data/landing.js';
import { initDeeds, tickDeeds, tooLate } from './deeds.js';
import { measure } from './tally.js';

const hz = LANDING.hz;
const byKey = new Map(ACHIEVEMENTS.map(row => [row.key, row]));
export const achievementOf = key => byKey.get(key);

const has = (map, key) => Object.hasOwn(map ?? {}, key);
export const isEarned = ({ colony }, player, row) => has(row.mine ? player?.earned : colony.earned, row.key);
const reached = (state, player, row) =>
  measure(state, player, row.ask) >= targetOf(row, state.world.size) - 1e-6;

// The salvage is paid once for a colony, whoever earns it, so new arrivals mint nothing.
function earn(state, player, row, quiet) {
  const { colony } = state;
  const first = !has(colony.earned, row.key);
  if (row.mine) player.earned[row.key] = colony.ticks;
  if (first) {
    colony.earned[row.key] = colony.ticks;
    colony.hub.salvage = (colony.hub.salvage || 0) + row.salvage;
    state.stockChanged = true;
  }
  if (quiet) return;
  state.events.push({
    type: 'achieved',
    kind: 'achievement',
    key: row.key,
    name: row.name,
    salvage: first ? row.salvage : 0,
    ...(row.mine ? { player: player.id } : {}),
  });
}

function check(state, rows, quiet = false) {
  let n = 0;
  for (const row of rows) {
    for (const player of row.mine ? state.players : [null]) {
      if (isEarned(state, player, row) || !reached(state, player ?? state.players[0], row)) continue;
      earn(state, player, row, quiet);
      n++;
    }
  }
  return n;
}

// Creative and testing worlds keep no score.
const unscored = colony => !!(colony.creative || colony.testing);

export function initAchievements(state) {
  const { colony, players } = state;
  initDeeds(state);
  for (const player of players) player.earned ??= {};
  if (colony.earned) return;
  colony.earned = {};
  if (!colony.ticks || unscored(colony)) return;
  // An older colony has done plenty already. Pay it all at once, without a parade.
  const n = check(state, ACHIEVEMENTS, true);
  if (n)
    state.notice = `Ledger has caught up on ${n} achievements you had already earned. The salvage is in the hub.`;
}

/* The three on the goal card */

function shareOf(state, player, row) {
  return Math.min(1, measure(state, player, row.ask) / targetOf(row, state.world.size));
}

// The ones nearest to done, with a head start for the easy ones.
function closest(state, player, not = []) {
  return ACHIEVEMENTS.filter(
    row =>
      row.level <= state.colony.level &&
      !not.includes(row.key) &&
      !isEarned(state, player, row) &&
      !tooLate(state, row.key),
  )
    .map((row, i) => ({ row, i, score: shareOf(state, player, row) + 6 / (10 + row.salvage) }))
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .map(({ row }) => row);
}

function feature(state, player) {
  const { colony } = state;
  const old = player.feature;
  if (!old || colony.ticks - old.at >= DEEDS.refresh * hz) {
    player.feature = {
      keys: closest(state, player)
        .slice(0, DEEDS.featured)
        .map(row => row.key),
      at: colony.ticks,
    };
    return;
  }
  const keys = old.keys.filter(key => !isEarned(state, player, byKey.get(key)) && !tooLate(state, key));
  const missing = DEEDS.featured - keys.length;
  if (!missing) return;
  const fresh = closest(state, player, keys).slice(0, missing);
  if (!fresh.length && keys.length === old.keys.length) return;
  old.keys = [...keys, ...fresh.map(row => row.key)];
  if (!fresh.length) return;
  const [{ key, name }] = fresh;
  state.events.push({
    type: 'assigned',
    kind: 'achievement',
    key,
    name,
    size: state.world.size,
    player: player.id,
  });
}

const quarters = Array.from({ length: DEEDS.hz }, (_, i) =>
  ACHIEVEMENTS.filter((row, n) => n % DEEDS.hz === i),
);

export function tickAchievements(state) {
  const { colony, players } = state;
  tickDeeds(state);
  if (unscored(colony) || colony.ticks % (hz / DEEDS.hz)) return;
  const turn = (colony.ticks / (hz / DEEDS.hz)) % DEEDS.hz;
  check(state, quarters[turn]);
  if (turn === 0) for (const player of players) feature(state, player);
}

/* What the screen shows */

const view = (state, player) => row => ({ key: row.key, now: measure(state, player, row.ask) });

export const featuredView = (state, player) =>
  unscored(state.colony) ? [] : (player.feature?.keys ?? []).map(key => view(state, player)(byKey.get(key)));

export const achievementsView = (state, player) =>
  ACHIEVEMENTS.map(row => ({
    ...view(state, player)(row),
    done: isEarned(state, player, row),
    late: tooLate(state, row.key),
  }));

/* Suit colours and depot paint */

export const canUse = (state, player, field, key) =>
  key === 'standard' ||
  unscored(state.colony) ||
  ACHIEVEMENTS.some(row => row[field] === key && isEarned(state, player, row));

export function dressCommand(state, player, { type, key }) {
  const wear = type === 'wear';
  if (!has(wear ? SUITS : PAINTS, key)) throw new Error('Choose one of the colours on the list.');
  if (!canUse(state, player, wear ? 'suit' : 'paint', key)) throw new Error('Earn its achievement first.');
  if (wear) player.suit = key;
  else state.colony.paint = key;
}
