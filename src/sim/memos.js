// Ledger's memos and the survey crew's logs: when each one turns up, and which
// have been read. The words are in data/memos.js.
import { LANDING } from '../data/landing.js';
import { LOG, LOGS, MEMO, MEMOS, RETIRED } from '../data/memos.js';
import { regionAt } from '../world/grid.js';
import { ruinIds } from '../world/props.js';
import { direction, dot, mix, unit } from '../world/surface.js';
import { measure } from './tally.js';

const hz = LANDING.hz;
const byKey = new Map([...MEMOS, ...RETIRED].map(memo => [memo.key, memo]));
export const memoOf = key => byKey.get(key);

const due = (state, { ask, n }) =>
  state.players.length
    ? state.players.some(player => measure(state, player, ask) >= n)
    : measure(state, null, ask) >= n;

export function initMemos(state) {
  const { colony } = state;
  colony.logs ??= [];
  if (colony.memos) return;
  colony.memos = { read: [], next: MEMO.first * hz };
  // A colony from before the memos has already passed most of these moments.
  if (colony.ticks) colony.memos.read = MEMOS.filter(memo => due(state, memo)).map(memo => memo.key);
}

export function tickMemos(state) {
  const { colony } = state;
  if (colony.ticks % (hz / 6) === 0) findLogs(state);
  if (colony.ticks % hz || colony.ticks < colony.memos.next) return;
  const read = new Set(colony.memos.read);
  const memo = MEMOS.find(m => !read.has(m.key) && due(state, m));
  if (!memo) return;
  colony.memos.read.push(memo.key);
  colony.memos.next = colony.ticks + MEMO.gap * hz;
  state.events.push({ type: 'memo', key: memo.key });
}

/* Recordings */

function hear(state, id) {
  const { colony } = state;
  if (colony.logs.includes(id)) return;
  colony.logs.push(id);
  state.events.push({ type: 'log', log: id });
}

// Recorders stand beside the outer domes, on the side that faces the middle.
const places = new WeakMap();
export function recorders(world) {
  let list = places.get(world);
  if (list) return list;
  list = [];
  for (let site = 1; site < 4; site++) {
    const middle = direction(world, world.sites[site].id);
    const domes = ruinIds(world.sites[site]).slice(1);
    LOGS.forEach(({ base }, id) => {
      if (base !== site) return;
      const dome = direction(world, domes[(id % 6) % domes.length]);
      const inward = unit(mix(middle, dome, 1, -dot(middle, dome)));
      const p = unit(mix(dome, inward, 1, LOG.stand / world.radius));
      list.push({ id, site, p, region: regionAt(world, ...p) });
    });
  }
  places.set(world, list);
  return list;
}

function findLogs(state) {
  const { world, colony, players } = state;
  const { found } = colony.finds;
  for (let n = 1; n <= 6 && found.length >= n * LOG.everyFind; n++) hear(state, n - 1);
  if (colony.logs.length === LOGS.length) return;
  for (const { id, p, region } of recorders(world)) {
    if (world.remaining[region] || colony.logs.includes(id)) continue;
    const close = players.some(
      player => Math.hypot(...mix(p, player.p, 1, -1)) * world.radius <= LOG.reach && !player.ride,
    );
    if (close) hear(state, id);
  }
}
