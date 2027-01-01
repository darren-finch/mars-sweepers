import { PLANETS } from '../data/planet.js';
import { fromFile, toFile } from './file.js';
import { isRetired, SAVE_VERSION } from './migrate.js';
import { compress, restoreState, snapshotState } from './pack.js';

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

function newSeed() {
  const bytes = new Uint32Array(1);
  globalThis.crypto?.getRandomValues?.(bytes);
  return bytes[0] || Date.now() >>> 0;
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

export async function renameWorld(id, name) {
  const worlds = await listWorlds();
  const world = worlds.find(entry => entry.id === id);
  if (!world) return null;
  const next = (name ?? '').trim();
  if (next) world.name = next;
  await writeCatalog(worlds);
  return world;
}

export async function createWorld({ size, creative = false, testing = false, name, seed } = {}) {
  if (!PLANETS[size]) throw new Error('Choose a planet size.');
  const worlds = await listWorlds();
  const world = {
    id: newId(),
    name: (name ?? '').trim() || `${PLANETS[size].name} world ${worlds.length + 1}`,
    size,
    creative: !!creative,
    ...(testing && { testing: true }),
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
      ...(patch.testing && { testing: true }),
      seed: patch.seed ?? PLANETS[patch.size].seed,
      updated: Date.now(),
    });
  } else Object.assign(world, patch, { updated: Date.now() });
  await writeCatalog(worlds);
}

export async function saveGame(state) {
  const { version, world, colony } = state;
  if (version !== SAVE_VERSION) throw new Error(`Unsupported save version: ${version}`);
  const id = state.worldId ?? defaultWorldId(world.size);
  state.worldId = id;
  const snapshot = snapshotState(state);

  // Autosave and leaving the game can overlap. Commit in call order, even if an
  // earlier write failed or the later snapshot would compress faster.
  const write = (pending.get(id) ?? Promise.resolve()).then(async () => {
    const packed = await compress(snapshot);
    await transact('readwrite', store =>
      store.put({ ...packed, worldId: id, worldName: state.worldName, size: world.size }, id),
    );
    await touchWorld(id, {
      size: world.size,
      creative: !!colony.creative,
      ...(colony.testing && { testing: true }),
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
  return restoreState(record, {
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

/* Moving a world to a co-op server and back. See net/shelf.js. */

async function changeWorld(id, edit) {
  const worlds = await readCatalog();
  const world = worlds.find(entry => entry.id === keyOf(id));
  if (!world) throw new Error('That world is no longer here.');
  edit(world);
  await writeCatalog(worlds);
  return world;
}

// A world is given one name for its trip. If the answer gets lost, trying again replaces
// what arrived the first time instead of leaving two of them on the server.
export async function startOpening(id) {
  const world = await changeWorld(id, entry => (entry.opening ??= newId()));
  return world.opening;
}

export async function packedWorld(id, more = {}) {
  const key = keyOf(id);
  await pending.get(key);
  const record = await transact('readonly', store => store.get(key));
  if (!record) throw new Error('Play this world once before you open it.');
  const meta = await worldMeta(id);
  return toFile({ name: meta?.name ?? record.worldName, ...more }, record);
}

// The server has it now. What is here stays, as a spare.
export const sendAway = (id, shared) =>
  changeWorld(id, world => {
    world.shared = shared;
    delete world.opening;
  });

// Writes a world that came back over its spare, or as a new world here if there is none.
// It stays marked as shared until the server has let go of its own. Returns its id.
export async function bringHome(id, code, file, account) {
  const { header, record } = fromFile(file);
  const worlds = await listWorlds();
  let world = worlds.find(entry => entry.shared?.code === code || entry.id === id);
  if (!world) worlds.push((world = { id: newId() }));
  const { name, size, creative } = header;
  const { world: ground, colony } = await restoreState(record);
  await transact('readwrite', store =>
    store.put({ ...record, worldId: world.id, worldName: name, size }, world.id),
  );
  Object.assign(world, { name, size, creative: !!creative, seed: ground.seed, updated: Date.now() });
  if (colony.testing) world.testing = true;
  world.shared = { code, account };
  await writeCatalog(worlds);
  return world.id;
}

// The copy here is the only one again.
export const reclaimWorld = id =>
  changeWorld(id, world => {
    delete world.shared;
    delete world.opening;
  });

export async function deleteWorld(id) {
  const key = keyOf(id);
  await deleteSave(id);
  const worlds = (await readCatalog()).filter(world => world.id !== key);
  await writeCatalog(worlds);
}
