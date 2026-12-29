import { LANDING } from '../data/landing.js';
import { PLANETS } from '../data/planet.js';
import { checkVersion, isRetired, upgrade, SAVE_VERSION } from './migrate.js';

const STORE = 'planets';
const CATALOG = 'catalog';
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

export const defaultWorldId = size => `size-${size}`;

function keyOf(id) {
  if (id === 0 || id === 1 || id === 2) return defaultWorldId(id);
  return id;
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('mars-sweepers', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// One record per world makes replacement atomic, including when a player leaves.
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

async function readCatalog() {
  return (await transact('readonly', store => store.get(CATALOG))) ?? [];
}

async function writeCatalog(worlds) {
  await transact('readwrite', store => store.put(worlds, CATALOG));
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

async function restoreWorld(data) {
  const [{ generate }, buffer] = await Promise.all([
    import('../world/generate.js'),
    unpack(data).arrayBuffer(),
  ]);
  const bytes = new Uint8Array(buffer);
  const newline = bytes.indexOf(10);
  const header = JSON.parse(new TextDecoder().decode(bytes.subarray(0, newline)));
  const world = generate(header.size, header.seed);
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

function newSeed() {
  const bytes = new Uint32Array(1);
  globalThis.crypto?.getRandomValues?.(bytes);
  return bytes[0] || (Date.now() >>> 0);
}

function newId() {
  return globalThis.crypto?.randomUUID?.() ?? `world-${Date.now()}-${newSeed()}`;
}

// Older builds kept one save per planet size. Move those records onto named worlds.
export async function migrateSizeSaves() {
  const worlds = await readCatalog();
  let changed = false;
  for (const size of [0, 1, 2]) {
    const record = await transact('readonly', store => store.get(size));
    if (!record) continue;
    if (isRetired(record)) {
      await transact('readwrite', store => store.delete(size));
      continue;
    }
    const id = defaultWorldId(size);
    if (!(await transact('readonly', store => store.count(id)))) {
      await transact('readwrite', store => store.put({ ...record, worldId: id, size }, id));
    }
    if (!worlds.some(world => world.id === id)) {
      worlds.push({
        id,
        name: `${PLANETS[size].name} planet`,
        size,
        creative: false,
        seed: PLANETS[size].seed,
        updated: Date.now(),
      });
      changed = true;
    }
    await transact('readwrite', store => store.delete(size));
  }
  if (changed) await writeCatalog(worlds);
  return worlds;
}

export async function listWorlds() {
  return migrateSizeSaves();
}

export async function worldMeta(id) {
  const worlds = await listWorlds();
  return worlds.find(world => world.id === keyOf(id)) ?? null;
}

export async function ensureDefaultWorld(size) {
  const worlds = await listWorlds();
  const id = defaultWorldId(size);
  let meta = worlds.find(world => world.id === id);
  if (meta) return meta;
  meta = {
    id,
    name: `${PLANETS[size].name} planet`,
    size,
    creative: false,
    seed: PLANETS[size].seed,
    updated: Date.now(),
  };
  worlds.push(meta);
  await writeCatalog(worlds);
  return meta;
}

export async function createWorld({ size, creative = false, name, seed } = {}) {
  if (!PLANETS[size]) throw new Error('Choose a planet size.');
  const worlds = await listWorlds();
  const world = {
    id: newId(),
    name: (name ?? '').trim() || `${PLANETS[size].name} world ${worlds.length + 1}`,
    size,
    creative: !!creative,
    seed: seed ?? newSeed(),
    updated: Date.now(),
  };
  worlds.push(world);
  await writeCatalog(worlds);
  return world;
}

async function touchWorld(id, patch) {
  const worlds = await listWorlds();
  const world = worlds.find(entry => entry.id === id);
  if (!world) {
    worlds.push({
      id,
      name: patch.name ?? `${PLANETS[patch.size].name} planet`,
      size: patch.size,
      creative: !!patch.creative,
      seed: patch.seed ?? PLANETS[patch.size].seed,
      updated: Date.now(),
    });
  } else Object.assign(world, patch, { updated: Date.now() });
  await writeCatalog(worlds);
}

export async function saveGame(state) {
  const { version, world, colony, players } = state;
  if (version !== SAVE_VERSION) throw new Error(`Unsupported save version: ${version}`);
  const id = state.worldId ?? defaultWorldId(world.size);
  state.worldId = id;

  // Snapshot before yielding so subsequent simulation ticks cannot mix into this save.
  const terrain = snapshotWorld(world);
  const shared = new Blob([JSON.stringify(colony)]);
  const personal = players.map(player => ({ id: player.id, blob: new Blob([JSON.stringify(player)]) }));

  // Autosave and leaving the game can overlap. Commit in call order, even if an
  // earlier write failed or the later snapshot would compress faster.
  const write = (pending.get(id) ?? Promise.resolve()).then(async () => {
    const [worldBytes, colonyBytes, ...parts] = await Promise.all([
      gzip(terrain),
      gzip(shared),
      ...personal.map(player => gzip(player.blob)),
    ]);
    const packed = personal.map(({ id: playerId }, i) => ({ id: playerId, data: parts[i] }));
    await transact('readwrite', store =>
      store.put(
        {
          version,
          world: worldBytes,
          colony: colonyBytes,
          players: packed,
          worldId: id,
          worldName: state.worldName,
          size: world.size,
        },
        id,
      ),
    );
    await touchWorld(id, {
      size: world.size,
      creative: !!colony.creative,
      seed: world.seed,
      name: state.worldName ?? undefined,
    });
  });
  pending.set(
    id,
    write.catch(() => {}),
  );
  return write;
}

export async function hasSave(id) {
  await migrateSizeSaves();
  const key = keyOf(id);
  await pending.get(key);
  return (await transact('readonly', store => store.count(key))) > 0;
}

export async function loadGame(id) {
  await migrateSizeSaves();
  const key = keyOf(id);
  await pending.get(key);
  const record = await transact('readonly', store => store.get(key));
  if (!record) return null;
  const parts = checkVersion(record);
  const [world, colony, ...players] = await Promise.all([
    restoreWorld(parts.world),
    unpack(parts.colony).json(),
    ...parts.players.map(player => unpack(player.data).json()),
  ]);
  return upgrade({
    version: parts.version,
    world,
    colony,
    players,
    worldId: record.worldId ?? key,
    worldName: record.worldName ?? null,
  });
}

// Planets saved before the 12 m grid. A newer save is never touched.
export async function deleteRetiredSaves(sizes) {
  await migrateSizeSaves();
  for (const size of sizes) {
    for (const key of [size, defaultWorldId(size)]) {
      const record = await transact('readonly', store => store.get(key));
      if (record && isRetired(record)) await deleteSave(key);
    }
  }
}

export async function deleteSave(id) {
  const key = keyOf(id);
  await pending.get(key);
  await transact('readwrite', store => store.delete(key));
  if (typeof id === 'number') await transact('readwrite', store => store.delete(id));
}

export async function deleteWorld(id) {
  const key = keyOf(id);
  await deleteSave(id);
  const worlds = (await readCatalog()).filter(world => world.id !== key);
  await writeCatalog(worlds);
}
