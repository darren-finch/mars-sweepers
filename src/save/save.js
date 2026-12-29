import { LANDING } from '../data/landing.js';
import { checkVersion, isRetired, upgrade, SAVE_VERSION } from './migrate.js';

const STORE = 'planets';
const pending = new Map();

// The original game kept its saves in localStorage. They cannot be converted, so
// the owner asked for them to be removed. Current saves live in IndexedDB.
const OLD_KEYS = ['ms2-small', 'ms2-medium', 'ms2-large', 'ms2-size', 'ms-prefs'];
export function deleteOldSaves() {
  try {
    for (const key of OLD_KEYS) globalThis.localStorage?.removeItem(key);
  } catch {
    // Storage is blocked, so there is nothing to remove either.
  }
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('mars-sweepers', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// One record per planet makes replacement atomic, including when a player leaves.
// A successful put request alone does not guarantee the transaction committed.
async function transact(mode, operation) {
  const db = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const request = operation(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error ?? new Error('Save transaction aborted'));
    });
  } finally {
    db.close();
  }
}

function gzip(blob) {
  return new Response(blob.stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
}

function unpack(data) {
  return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip')));
}

// v3 world: one UTF-8 header line, then raw dust, flags and brush marks in LRU order.
// Static geometry, sites and biomes come from the seed, not a second copy of the grid.
function snapshotWorld({ size, seed, count, remaining, flags, masks }) {
  // Thousands of tiny Blob parts stall the worker when the cache is full.
  const stride = masks.values().next().value?.byteLength ?? 0;
  const header = JSON.stringify({ size, seed, count, stride, ids: [...masks.keys()] });
  const marks = new Uint8Array(stride * masks.size);
  let offset = 0;
  for (const mask of masks.values()) {
    if (mask.byteLength !== stride) throw new Error('Inconsistent brush mark dimensions');
    marks.set(mask, offset);
    offset += stride;
  }
  return new Blob([header, '\n', remaining, flags, marks]);
}

async function restoreWorld(size, data) {
  const [{ generate }, buffer] = await Promise.all([
    import('../world/generate.js'),
    unpack(data).arrayBuffer(),
  ]);
  const bytes = new Uint8Array(buffer);
  const newline = bytes.indexOf(10);
  const header = JSON.parse(new TextDecoder().decode(bytes.subarray(0, newline)));
  if (header.size !== size) throw new Error('Save belongs to another planet');
  const world = generate(size, header.seed);
  if (world.count !== header.count) throw new Error('Saved region count changed');

  let offset = newline + 1;
  for (const field of [world.remaining, world.flags]) {
    const target = new Uint8Array(field.buffer, field.byteOffset, field.byteLength);
    target.set(new Uint8Array(buffer, offset, target.length));
    offset += target.length;
  }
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

export async function saveGame(state) {
  const { version, world, colony, players } = state;
  if (version !== SAVE_VERSION) throw new Error(`Unsupported save version: ${version}`);
  const { size } = world;

  // Snapshot before yielding so subsequent simulation ticks cannot mix into this save.
  const terrain = snapshotWorld(world);
  const shared = new Blob([JSON.stringify(colony)]);
  const personal = players.map(player => ({ id: player.id, blob: new Blob([JSON.stringify(player)]) }));

  // Autosave and leaving the game can overlap. Commit in call order, even if an
  // earlier write failed or the later snapshot would compress faster.
  const write = (pending.get(size) ?? Promise.resolve()).then(async () => {
    const [world, colony, ...parts] = await Promise.all([
      gzip(terrain),
      gzip(shared),
      ...personal.map(player => gzip(player.blob)),
    ]);
    const players = personal.map(({ id }, i) => ({ id, data: parts[i] }));
    await transact('readwrite', store => store.put({ version, world, colony, players }, size));
  });
  pending.set(
    size,
    write.catch(() => {}),
  );
  return write;
}

export async function hasSave(size) {
  await pending.get(size);
  return (await transact('readonly', store => store.count(size))) > 0;
}

export async function loadGame(size) {
  await pending.get(size);
  const record = await transact('readonly', store => store.get(size));
  if (!record) return null;
  const parts = checkVersion(record);
  const [world, colony, ...players] = await Promise.all([
    restoreWorld(size, parts.world),
    unpack(parts.colony).json(),
    ...parts.players.map(player => unpack(player.data).json()),
  ]);
  return upgrade({ version: parts.version, world, colony, players });
}

// Planets saved before the 12 m grid. A newer save is never touched.
export async function deleteRetiredSaves(sizes) {
  for (const size of sizes) {
    const record = await transact('readonly', store => store.get(size));
    if (record && isRetired(record)) await deleteSave(size);
  }
}

export async function deleteSave(size) {
  await pending.get(size);
  await transact('readwrite', store => store.delete(size));
}
