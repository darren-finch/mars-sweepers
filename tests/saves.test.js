import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LANDING } from '../src/data/landing.js';
import {
  createWorld,
  deleteOldSaves,
  deleteRetiredSaves,
  deleteSave,
  hasSave,
  listWorlds,
  loadGame,
  renameWorld,
  saveGame,
} from '../src/save/save.js';
import { HAMMER } from '../src/data/kit.js';
import { SAVE_VERSION, upgrade } from '../src/save/migrate.js';
import { compress, restoreState, snapshotState } from '../src/save/pack.js';
import { fingerprint } from '../src/net/protocol.js';
import { act, begin } from '../src/sim/commands.js';
import { coverOf } from '../src/world/cover.js';
import { generate } from '../src/world/generate.js';
import { cellOf, walk } from '../src/world/lattice.js';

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
  const record = slots.get('size-2');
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
  assert.deepEqual(
    { version: loaded.version, world: loaded.world, colony: loaded.colony, players: loaded.players },
    game(world),
  );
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
  const again = await loadGame(0);
  assert.deepEqual(
    { version: again.version, world: again.world, colony: again.colony, players: again.players },
    { version: state.version, world: state.world, colony: state.colony, players: state.players },
  );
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

  const slot = slots.get('size-1');
  slot.players[0].data = slot.players[0].data.slice(0, -8);
  await assert.rejects(loadGame(1));
  assert.equal(await hasSave(1), true);
});

test('current saves keep belt heights, machine slots, crate stock and filters through a round trip', async t => {
  storage(t);
  const s = begin(generate(0));
  const { colony, world } = s;
  colony.hub.red = 500;
  colony.advancements.push('hammer', 'logistics', 'kiln', 'crate');
  s.players[0].owned.push(HAMMER);
  const send = (type, args) => act(s, { id: 1, type, ...args });
  const spot = i => walk(world, cellOf(world, world.sites[0].id), i, 18);
  send('equip', { tool: HAMMER });
  send('build', { kind: 'kiln', cell: spot(1).cell, rotation: (spot(1).heading + 4) % 6 });
  const kiln = colony.buildings.at(-1);
  send('route', { from: 1, to: kiln.id, filter: 'red' });
  send('route', { from: kiln.id, to: 1, filter: 'brick' });
  send('build', { kind: 'crate', cell: spot(2).cell });
  const crate = colony.buildings.at(-1);
  crate.output = { red: 260 };
  send('configure', { target: crate.id, filterIn: 'red', filterOut: 'red' });
  send('step', { ticks: 240, input: {} });
  assert.ok(kiln.input[0].red > 0);
  await saveGame(s);
  const restored = await loadGame(0);
  assert.equal(restored.version, SAVE_VERSION);
  const resumed = begin(restored.world, restored);
  assert.deepEqual(resumed.colony, colony);
  for (const copy of [s, resumed]) act(copy, { id: 1, type: 'step', ticks: LANDING.hz * 20, input: {} });
  assert.ok(colony.hub.brick > 0);
  assert.deepEqual(resumed.colony.hub, colony.hub);
  assert.deepEqual(resumed.colony.buildings, colony.buildings);
  assert.deepEqual(resumed.colony.belts, colony.belts);
});

test('saves from before the 12 m grid are deleted when the game opens; current ones are kept', async t => {
  const { slots } = storage(t);
  slots.set(0, { version: 8 });
  slots.set(1, { version: SAVE_VERSION });
  slots.set(2, { version: 3 });
  await deleteRetiredSaves([0, 1, 2]);
  assert.equal(slots.has(0), false);
  assert.equal(slots.has(2), false);
  assert.equal(slots.get(1)?.version ?? slots.get('size-1')?.version, SAVE_VERSION);
});

test('a world can be renamed without changing its save', async t => {
  storage(t);
  const world = await createWorld({ size: 0, name: 'Dusty yard' });
  const renamed = await renameWorld(world.id, '  Red plains  ');
  assert.equal(renamed.name, 'Red plains');
  assert.equal((await listWorlds()).find(entry => entry.id === world.id).name, 'Red plains');
});

test('each world keeps one current save, and older size slots become worlds', async t => {
  const { slots } = storage(t);
  const first = await createWorld({ size: 0, name: 'Dusty yard' });
  const second = await createWorld({ size: 0, name: 'Other yard', creative: true });
  assert.notEqual(first.id, second.id);
  const a = begin(generate(0, first.seed), null, first);
  const b = begin(generate(0, second.seed), null, second);
  a.colony.hub.red = 11;
  b.colony.hub.red = 22;
  await saveGame(a);
  await saveGame(b);
  a.colony.hub.red = 33;
  await saveGame(a);
  assert.equal((await loadGame(first.id)).colony.hub.red, 33);
  assert.equal((await loadGame(second.id)).colony.hub.red, 22);
  assert.equal((await listWorlds()).length, 2);
  assert.equal(slots.has(first.id), true);
  assert.equal([...slots.keys()].filter(key => key !== 'catalog').length, 2);

  const medium = begin(generate(1, 42));
  medium.world.masks = new Map();
  medium.colony.hub.red = 44;
  await saveGame(medium);
  slots.set(1, slots.get('size-1'));
  slots.delete('size-1');
  const catalog = slots.get('catalog').filter(world => world.id !== 'size-1');
  slots.set('catalog', catalog);
  const migrated = await listWorlds();
  assert.ok(migrated.some(world => world.id === 'size-1' && world.size === 1));
  assert.equal(await hasSave(1), true);
  assert.equal((await loadGame(1)).colony.hub.red, 44);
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

test('a version 14 save pays unpaid plans the hub can afford and removes the rest', () => {
  const s = begin(generate(0));
  const { colony, world } = s;
  colony.advancements.push('hammer', 'logistics');
  s.players[0].owned.push(HAMMER);
  colony.hub.red = 100;
  act(s, { id: 1, type: 'equip', tool: HAMMER });
  const first = walk(world, cellOf(world, world.sites[0].id), 1, 18);
  const second = walk(world, cellOf(world, world.sites[0].id), 2, 18);
  act(s, { id: 1, type: 'build', kind: 'hopper', cell: first.cell, rotation: (first.heading + 3) % 6 });
  act(s, { id: 1, type: 'build', kind: 'hopper', cell: second.cell, rotation: (second.heading + 3) % 6 });
  const [paid, spare] = colony.buildings.slice(-2);
  paid.planned = true;
  spare.planned = true;
  spare.output.red = 4;
  colony.hub.red = 20;
  s.version = 14;
  upgrade(s);
  assert.equal(s.version, SAVE_VERSION);
  assert.equal(colony.buildings.includes(paid), true);
  assert.equal(paid.planned, false);
  assert.equal(colony.buildings.includes(spare), false);
  assert.equal(colony.hub.red, 4);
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
  for (const version of [8, SAVE_VERSION + 1]) {
    slots.set('size-1', { version });
    await assert.rejects(loadGame(1), /version/i);
  }
});

test('version 17 saves get the new rocks, except where something is built', async () => {
  const s = begin(generate(0), null, { creative: true });
  const { world, colony, players } = s;
  // Two regions with a new rock. One has a kiln on it, the other has been half swept.
  const rocks = [...world.featureIds].filter(id => world.features[id] === 2 && world.biome[id] === 1);
  const [built, swept] = rocks.filter(id => coverOf(world, id).open < 4500);
  const cell = cellOf(world, built);
  colony.buildings = [
    ...colony.buildings,
    {
      id: 900,
      kind: 'kiln',
      mk: 1,
      cell,
      region: built,
      regions: [built],
      rotation: 0,
      deck: 1,
      cells: [cell],
      buffer: {},
      input: [{}],
      output: {},
    },
  ];
  world.masks.set(swept, new Uint8Array(72 * 72).fill(200));
  world.remaining[swept] = Math.round((65535 * 200) / 255);
  const old = structuredClone({ version: 17, world, colony, players });
  // What an older save knew about its rocks.
  old.world.flags[built] &= ~8;
  old.world.flags[swept] &= ~8;
  const dust = old.colony.hub.red;
  const next = upgrade(old);
  assert.equal(next.version, SAVE_VERSION);
  assert.deepEqual(next.world.bare, [built]);
  assert.equal(next.world.features[built], 0);
  assert.ok(!next.world.featureIds.includes(built));
  assert.equal(next.world.features[swept], 2);
  const under = 72 * 72 - coverOf(next.world, swept).open;
  const kg = (under * 200 * LANDING.kg) / (72 * 72 * 255);
  assert.ok(Math.abs(next.colony.hub.red - dust - kg) < 1e-6, 'the dust under the rock went to the hub');
  assert.ok(Math.abs(next.world.remaining[swept] - (65535 * 200) / 255) < 2);
  // Saved and opened again, the kiln still stands on open ground.
  const again = await restoreState(await compress(snapshotState(next)));
  assert.deepEqual([...again.world.features], [...next.world.features]);
  assert.deepEqual(
    [...again.world.flags],
    [...next.world.flags].map((f, id) => (id === built ? f & ~24 : id === swept ? f | 8 : f)),
  );
  assert.equal(fingerprint(again.world), fingerprint(next.world));
});
