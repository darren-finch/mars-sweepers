// Turns a world into compressed bytes and back. The browser keeps the result in
// IndexedDB and the co-op server keeps it on disk, so nothing here may use either.
import { LANDING } from '../data/landing.js';
import { FLAGS, generate, keepBare } from '../world/generate.js';
import { checkVersion, upgrade } from './migrate.js';

export function gzip(blob) {
  return new Response(blob.stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
}

// `most` is the largest a part may turn out to be. A few bytes can unpack to gigabytes.
function unpack(data, most = Infinity) {
  let size = 0;
  const count = new TransformStream({
    transform(chunk, out) {
      size += chunk.byteLength;
      if (size > most) throw new Error('This save is too large.');
      out.enqueue(chunk);
    },
  });
  const plain = new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(plain.pipeThrough(count));
}

// v3 world: one UTF-8 header line, then raw dust, flags and brush marks in LRU order.
// Static geometry, sites and biomes come from the seed, not a second copy of the grid.
export function snapshotWorld({ size, seed, count, remaining, flags, masks, bare }) {
  // Thousands of tiny Blob parts stall the worker when the cache is full.
  const stride = masks.values().next().value?.byteLength ?? 0;
  const header = JSON.stringify({ size, seed, count, stride, ids: [...masks.keys()], bare });
  const marks = new Uint8Array(stride * masks.size);
  let offset = 0;
  for (const mask of masks.values()) {
    if (mask.byteLength !== stride) throw new Error('Inconsistent brush mark dimensions');
    marks.set(mask, offset);
    offset += stride;
  }
  return new Blob([header, '\n', remaining, flags, marks]);
}

export async function restoreWorld(data, most) {
  const buffer = await unpack(data, most).arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const newline = bytes.indexOf(10);
  const header = JSON.parse(new TextDecoder().decode(bytes.subarray(0, newline)));
  const world = generate(header.size, header.seed);
  if (world.count !== header.count) throw new Error('Saved region count changed');
  if (header.bare?.length) keepBare(world, header.bare);
  // Which regions have rocks comes from the seed, whatever the save remembers.
  const rocky = FLAGS.large | FLAGS.hidden;
  const rocks = world.flags.map(flag => flag & rocky);

  let offset = newline + 1;
  for (const field of [world.remaining, world.flags]) {
    const target = new Uint8Array(field.buffer, field.byteOffset, field.byteLength);
    target.set(new Uint8Array(buffer, offset, target.length));
    offset += target.length;
  }
  for (let id = 0; id < world.count; id++) world.flags[id] = (world.flags[id] & ~rocky) | rocks[id];
  const { ids, stride } = header;
  if (ids.length && stride > LANDING.maskSize ** 2) throw new Error('Brush marks are too detailed');
  if (offset + ids.length * stride !== bytes.length) throw new Error('Invalid brush marks in save');
  world.masks = new Map();
  for (const id of ids) {
    world.masks.set(id, bytes.slice(offset, offset + stride));
    offset += stride;
  }
  return world;
}

// Copy everything before yielding, so later ticks cannot mix into this save.
export function snapshotState({ version, world, colony, players }) {
  const json = value => new Blob([JSON.stringify(value)]);
  return {
    version,
    world: snapshotWorld(world),
    colony: json(colony),
    // An emote is over by the time anyone opens the save.
    players: players.map(({ emote, ...player }) => ({ id: player.id, blob: json(player) })),
  };
}

export async function compress({ version, world, colony, players }) {
  const [worldBytes, colonyBytes, ...parts] = await Promise.all([
    gzip(world),
    gzip(colony),
    ...players.map(player => gzip(player.blob)),
  ]);
  return {
    version,
    world: worldBytes,
    colony: colonyBytes,
    players: players.map(({ id }, i) => ({ id, data: parts[i] })),
  };
}

export async function restoreState(record, extra = {}, most) {
  const parts = checkVersion(record);
  const [world, colony, ...players] = await Promise.all([
    restoreWorld(parts.world, most),
    unpack(parts.colony, most).json(),
    ...parts.players.map(player => unpack(player.data, most).json()),
  ]);
  return upgrade({ version: parts.version, world, colony, players, ...extra });
}
