// Worlds that players send here from their own computer, and take home again. A file from
// a browser may have been tampered with, so nothing in it is taken on trust.
import { COOP } from '../src/data/coop.js';
import { PLANETS } from '../src/data/planet.js';
import { fromFile, toFile } from '../src/save/file.js';
import { compress, restoreState, snapshotState } from '../src/save/pack.js';
import { careersAlone, careersTogether } from '../src/sim/career.js';
import { begin } from '../src/sim/commands.js';

const BAD = 'That world can’t be opened. The save may be damaged.';
const KEYS = new Set(['__proto__', 'constructor', 'prototype']);

// Nothing in a save is ever markup. Text from one ends up on other people's screens.
function plain(value, depth = 0) {
  if (typeof value === 'string') return value.length <= COOP.saveText && !/[<>&"`]/.test(value);
  if (!value || typeof value !== 'object') return true;
  if (depth > 12) return false;
  return Object.entries(value).every(
    ([key, inner]) => !KEYS.has(key) && plain(key) && plain(inner, depth + 1),
  );
}

// Returns { state, players, name, origin } or throws a sentence for the player.
export async function unpackArrival(bytes, who) {
  try {
    const { header, record } = fromFile(bytes);
    if (record.players.length < 1 || record.players.length > COOP.savePlayers) throw new Error(BAD);
    const saved = await restoreState(record, {}, COOP.savePartBytes);
    const { world, colony } = saved;
    if (!PLANETS[world.size] || !plain(colony) || !plain(saved.players)) throw new Error(BAD);
    if (!Number.isInteger(colony.finished) || colony.finished < 0 || colony.finished > world.count)
      throw new Error(BAD);
    for (const id of world.masks.keys())
      if (!Number.isInteger(id) || id < 0 || id >= world.count) throw new Error(BAD);

    // Whoever sent it is the contractor who played it. Crew from an earlier time keep
    // their own kit, for when they come back.
    const [first, ...others] = saved.players;
    first.account = who.account;
    first.name = who.name;
    const crew = others.filter(p => typeof p.account === 'string' && p.account !== who.account);
    const players = [first, ...crew];
    if (new Set(players.map(p => p.id)).size !== players.length) throw new Error(BAD);
    if (!players.every(p => Number.isInteger(p.id) && p.id > 0)) throw new Error(BAD);
    for (const player of players) player.vehicle = null;
    for (const vehicle of colony.vehicles ?? []) vehicle.driver = null;
    careersTogether(colony, who.account);
    const { name, origin } = header;
    return {
      state: begin(world, { ...saved, players: [] }),
      players,
      name: typeof name === 'string' ? name : '',
      origin: typeof origin === 'string' && /^[\w-]{8,64}$/.test(origin) ? origin : undefined,
    };
  } catch (error) {
    if (/^Unsupported save version/.test(error.message))
      throw new Error('This world was saved by a different version of the game. Update, then try again.');
    if (error.message !== BAD) console.error('A world was turned away.', error);
    throw new Error(BAD);
  }
}

// The same world as a file for its owner's computer, with the owner's contractor first.
export async function packForHome({ info, state }) {
  const { colony } = state;
  careersAlone(colony);
  for (const vehicle of colony.vehicles ?? []) vehicle.driver = null;
  for (const player of state.players) player.vehicle = null;
  const mine = player => player.account === info.owner;
  const players = [...state.players.filter(mine), ...state.players.filter(player => !mine(player))];
  const { name, size, creative } = info;
  return toFile({ name, size, creative }, await compress(snapshotState({ ...state, players })));
}
