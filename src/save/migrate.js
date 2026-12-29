import { LANDING } from '../data/landing.js';
import { convertInventory } from '../sim/inventory.js';

export const SAVE_VERSION = 8;
const OLDEST = 3;

export function checkVersion(record) {
  if (!(record.version >= OLDEST && record.version <= SAVE_VERSION))
    throw new Error(`Unsupported save version: ${record.version}`);
  return record;
}

// Repeat each cell k × k times. The six tiles of a mask are laid out like an
// image, so enlarging the image also enlarges every tile in place.
function enlarge(mask, from, to) {
  const k = to / from;
  const result = new Uint8Array(to * to);
  for (let y = 0; y < to; y++)
    for (let x = 0; x < to; x++) result[y * to + x] = mask[Math.floor(y / k) * from + Math.floor(x / k)];
  return result;
}

// Version 4 has finer brush marks, and dust around region-sized rocks. Version 3
// counted those regions as finished without the player ever touching them.
function from3({ world, colony }) {
  for (const [id, mask] of world.masks) {
    const size = Math.sqrt(mask.length);
    if (size !== LANDING.maskSize) world.masks.set(id, enlarge(mask, size, LANDING.maskSize));
  }
  for (let id = 0; id < world.count; id++) {
    if (world.features[id] !== 2 || world.remaining[id]) continue;
    world.remaining[id] = 65535;
    colony.finished--;
  }
}

// The packager is gone. Each one becomes a hopper and keeps its stock and belts.
function retirePackagers({ colony, players }) {
  for (const b of colony.buildings ?? []) if (b.kind === 'packager') b.kind = 'hopper';
  for (const p of players) {
    for (const b of p.blueprint?.buildings ?? []) if (b.kind === 'packager') b.kind = 'hopper';
  }
}

export function upgrade(state) {
  if (state.version === 3) from3(state);
  if (state.version < 5) {
    const { colony, players } = state;
    colony.hub ??= { red: colony.red ?? 0 };
    delete colony.red;
    for (const player of players) player.cargo ??= player.tank ? { red: player.tank } : {};
  }
  if (state.version < 7) convertInventory(state);
  if (state.version < 8) retirePackagers(state);
  state.version = SAVE_VERSION;
  return state;
}
