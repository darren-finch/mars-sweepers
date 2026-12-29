import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LANDING } from '../src/data/landing.js';
import { deleteOldSaves, deleteSave, hasSave, loadGame, saveGame } from '../src/save/save.js';
import { HAMMER } from '../src/data/kit.js';
import { SAVE_VERSION } from '../src/save/migrate.js';
import { act, begin } from '../src/sim/commands.js';
import { generate } from '../src/world/generate.js';

function install(t, name, value) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, name);
  Object.defineProperty(globalThis, name, { configurable: true, value });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, name, previous);
    else delete globalThis[name];
  });
}

// Node provides the real gzip streams, but not IndexedDB. Model one atomic request
// per transaction, including a failure after put() but before commit.
function storage(t) {
  const slots = new Map();
  const db = {
    close() {},
    createObjectStore() {},
    transaction() {
      const tx = {
        objectStore: () => ({
          get: key => ({ result: structuredClone(slots.get(key)) }),
          count: key => ({ result: Number(slots.has(key)) }),
          delete(key) {
            tx.commit = () => slots.delete(key);
            return {};
          },
          put(value, key) {
            const copy = structuredClone(value);
            tx.commit = () => slots.set(key, copy);
            return {};
          },
        }),
      };
      queueMicrotask(() => {
        if (db.fail && tx.commit) {
          tx.error = new Error('Out of space');
          tx.onabort();
        } else {
          tx.commit?.();
          tx.oncomplete();
        }
      });
      return tx;
    },
  };
  install(t, 'indexedDB', {
    open() {
      const request = { result: db };
      queueMicrotask(() => {
        if (!db.created) request.onupgradeneeded();
        db.created = true;
        request.onsuccess();
      });
      return request;
    },
  });
  return { db, slots };
}

function game(world) {
  return {
    version: SAVE_VERSION,
    world,
    colony: { hub: { dust: 19.25 }, sol: 3, settings: { music: false } },
    players: [
      { id: 7, position: [0, 0, 1], tools: [1, 3] },
      { id: 2, position: [0, 1, 0], tools: [2] },
    ],
  };
}

test('saves snapshot large worlds, LRU brush marks, colony and separate players', async t => {
  const { slots } = storage(t);
  const world = generate(2, 87654);
  world.remaining.set([0, 65535, 12789, 25613]);
  world.flags[3] ^= 1;
  world.masks = new Map();
  for (let id = LANDING.maskLimit + 1; id >= 2; id--) {
    const mask = new Uint8Array(LANDING.maskSize ** 2).fill(id % 255);
    mask.fill(0, id % mask.length);
    world.masks.set(id, mask);
  }
  const state = game(world);
  const start = performance.now();
  const saving = saveGame(state);
  world.remaining[3] = 0;
  world.masks.get(2)[0] = 0;
  state.colony.sol++;
  state.players[1].tools.push(4);
  await saving;
  const saved = performance.now();
  const loaded = await loadGame(2);
  const end = performance.now();
  const record = slots.get(2);
  assert.equal(record.version, SAVE_VERSION);
  assert.deepEqual(
    record.players.map(player => player.id),
    [7, 2],
  );
  const parts = [record.world, record.colony, ...record.players.map(player => player.data)];
  for (const part of parts) assert.deepEqual([...new Uint8Array(part, 0, 2)], [0x1f, 0x8b]);
  const bytes = parts.reduce((total, part) => total + part.byteLength, 0);
  t.diagnostic(
    `Large: ${bytes} bytes, save ${(saved - start).toFixed()} ms, load ${(end - saved).toFixed()} ms`,
  );
  world.remaining[3] = 25613;
  world.masks.get(2)[0] = 2;
  assert.deepEqual([...loaded.world.masks.keys()], [...world.masks.keys()]);
  assert.deepEqual(loaded, game(world));
});

test('slots are independent; overlapping saves commit in order and failed writes keep the last save', async t => {
  const { db } = storage(t);
  const state = game(generate(0, 42));
  state.world.masks = new Map();
  assert.equal(await hasSave(0), false);
  assert.equal(await loadGame(0), null);
  const first = saveGame(state);
  state.colony.sol = 8;
  state.players.pop();
  await Promise.all([first, saveGame(state)]);
  assert.equal(await hasSave(0), true);
  assert.equal(await hasSave(1), false);
  assert.equal(await loadGame(1), null);
  db.fail = true;
  state.colony.sol = 9;
  await assert.rejects(saveGame(state), /Out of space/);
  assert.equal((await loadGame(0)).colony.sol, 8);
  db.fail = false;
  await saveGame(state);
  assert.deepEqual(await loadGame(0), state);
});

test('a medium planet resumes mid-jump; a damaged player part is not treated as an empty slot', async t => {
  const { slots } = storage(t);
  const state = begin(generate(1, 123));
  const id = state.players[0].id;
  act(state, { type: 'step', id, input: { jump: true, move: 1, yaw: 0.25 }, ticks: 5 });
  await saveGame(state);
  const saved = await loadGame(1);
  const resumed = begin(saved.world, saved);
  const next = { type: 'step', id, input: { move: 1 }, ticks: 15 };
  act(state, next);
  act(resumed, next);
  assert.deepEqual(resumed.players, state.players);
  assert.deepEqual(resumed.colony, state.colony);

  const slot = slots.get(1);
  slot.players[0].data = slot.players[0].data.slice(0, -8);
  await assert.rejects(loadGame(1));
  assert.equal(await hasSave(1), true);
});

test('version 3 saves gain finer brush marks and dust around region-sized rocks', async t => {
  const { slots } = storage(t);
  const state = game(generate(0, 42));
  const { world, colony } = state;
  const rocks = [];
  for (let id = 0; id < world.count; id++) if (world.features[id] === 2) rocks.push(id);
  for (const id of rocks) world.remaining[id] = 0;
  colony.finished = rocks.length + 40;
  const swept = 5000;
  world.remaining[swept] = 30000;
  const mask = Uint8Array.from({ length: 24 * 24 }, (_, i) => i % 251);
  world.masks = new Map([[swept, mask]]);
  await saveGame(state);
  slots.get(0).version = 3;
  const loaded = await loadGame(0);
  assert.equal(loaded.version, SAVE_VERSION);
  assert.equal(loaded.colony.finished, 40);
  for (const id of rocks) assert.equal(loaded.world.remaining[id], 65535);
  assert.equal(loaded.world.remaining[swept], 30000);
  const fine = loaded.world.masks.get(swept);
  const { maskSize } = LANDING;
  assert.equal(fine.length, maskSize ** 2);
  for (let y = 0; y < maskSize; y++)
    for (let x = 0; x < maskSize; x++)
      assert.equal(fine[y * maskSize + x], mask[Math.floor(y / 3) * 24 + Math.floor(x / 3)]);
});

test('Stage 1 stock, brush ownership and partial tank migrate without a reset', async t => {
  const { slots } = storage(t);
  const state = begin(generate(0));
  const { id, p, pitch, forward, altitude, velocity } = state.players[0];
  state.players = [{ id, p, pitch, forward, altitude, velocity, owned: [0, 1, 2, 3], tool: 3, tank: 21 }];
  state.colony = { time: 0, ticks: 0, red: 124, finished: 37, next: 999, weather: null, rng: 42 };
  await saveGame(state);
  slots.get(0).version = 4;
  const loaded = await loadGame(0);
  const resumed = begin(loaded.world, loaded);
  assert.equal(resumed.colony.hub.red, 124);
  assert.equal(resumed.players[0].cargo.red, 21);
  assert.deepEqual(resumed.players[0].owned, [0, 1, 2, 3]);
  assert.equal(resumed.players[0].tool, 3);
  assert.equal(resumed.colony.buildings[0].kind, 'hub');
});

test('a live production line resumes with identical cargo, output and inventory', async t => {
  storage(t);
  const s = begin(generate(0));
  const { colony } = s;
  colony.hub.red = 500;
  colony.advancements.push('logistics', 'kiln');
  s.players[0].owned.push(HAMMER);
  const send = (type, args) => act(s, { id: 1, type, ...args });
  send('equip', { tool: HAMMER });
  send('build', { kind: 'kiln', region: s.world.sites[0].regions[1] });
  const machine = colony.buildings.at(-1).id;
  send('route', { from: 1, to: machine, filter: 'red' });
  send('route', { from: machine, to: 1, filter: 'brick' });
  send('step', { ticks: 53, input: {} });
  await saveGame(s);
  const restored = await loadGame(0);
  const resumed = begin(restored.world, restored);
  for (const copy of [s, resumed]) act(copy, { id: 1, type: 'step', ticks: LANDING.hz * 10, input: {} });
  assert.ok(colony.hub.brick > 0);
  assert.deepEqual(resumed.colony.hub, colony.hub);
  assert.deepEqual(resumed.colony.buildings, colony.buildings);
  assert.deepEqual(resumed.colony.belts, colony.belts);
});

test('a cleared hotbar, backpack upgrades and partial ground package persist in IndexedDB', async t => {
  storage(t);
  const s = begin(generate(0));
  const run = (type, args) => act(s, { id: 1, type, ...args });
  s.colony.hub.red = 200;
  run('upgradeBag', { part: 'pack', rank: 20 });
  run('upgradeBag', { part: 'slots', rank: 3 });
  run('unequip', { slot: 0 });
  s.players[0].backpack[1] = { item: 'wire', n: 10 };
  s.players[0].backpack[2] = { item: 'plate', n: 6 };
  s.players[0].tanks[0] = { cargo: { red: 3 }, tank: 3 };
  run('drop', { from: { place: 'backpack', index: 1 } });
  await saveGame(s);
  const saved = await loadGame(0);
  const restored = begin(saved.world, saved);
  assert.deepEqual(restored.players[0].hotbar, [null, null, null]);
  assert.equal(restored.players[0].tool, null);
  assert.equal(restored.players[0].packRank, 1);
  assert.equal(restored.players[0].backpack.length, 20);
  assert.deepEqual(restored.players[0].backpack, s.players[0].backpack);
  assert.deepEqual(restored.players[0].tanks, { 0: { cargo: { red: 3 }, tank: 3 } });
  assert.deepEqual(restored.colony.packages, s.colony.packages);
  assert.equal(restored.colony.packages[0].contents.wire, 10);
});

test('saves from the original game are deleted, and nothing else is', () => {
  const store = new Map(
    ['ms2-small', 'ms2-medium', 'ms2-large', 'ms2-size', 'ms-prefs', 'mars-sweepers-settings'].map(k => [
      k,
      '1',
    ]),
  );
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const install = value => Object.defineProperty(globalThis, 'localStorage', { configurable: true, value });
  try {
    install({ removeItem: key => store.delete(key) });
    deleteOldSaves();
    assert.deepEqual([...store.keys()], ['mars-sweepers-settings']);
    install({
      removeItem() {
        throw new Error('Storage blocked');
      },
    });
    assert.doesNotThrow(deleteOldSaves);
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  }
});

test('starting over removes one planet; unknown versions are refused', async t => {
  const { slots } = storage(t);
  for (const size of [0, 1]) {
    const state = game(generate(size, 42));
    state.world.masks = new Map();
    await saveGame(state);
  }
  await deleteSave(0);
  assert.equal(await hasSave(0), false);
  assert.equal(await hasSave(1), true);
  for (const version of [2, SAVE_VERSION + 1]) {
    slots.set(1, { version });
    await assert.rejects(loadGame(1), /version/i);
  }
});
