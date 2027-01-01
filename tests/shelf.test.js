// One kind of world: played alone, opened for a crew, and taken home again.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import WebSocket from 'ws';
import { startCoop } from '../server/index.js';
import { createProfiles } from '../server/profiles.js';
import { emptyProfile, measure, mergeRecord, settle } from '../server/progress.js';
import { COOP } from '../src/data/coop.js';
import { PROTOCOL, unframe } from '../src/net/protocol.js';
import { createServers } from '../src/net/servers.js';
import { createShelf, mergeWorlds } from '../src/net/shelf.js';
import { toFile } from '../src/save/file.js';
import { compress, gzip, snapshotState } from '../src/save/pack.js';
import { createWorld, listWorlds, loadGame, saveGame } from '../src/save/save.js';
import { careerReport, signIn } from '../src/sim/career.js';
import { act, begin } from '../src/sim/commands.js';
import { generate } from '../src/world/generate.js';

// Just enough of IndexedDB for one page.
function storage(t) {
  const slots = new Map();
  const store = {
    get: key => ({ result: structuredClone(slots.get(key)) }),
    count: key => ({ result: +slots.has(key) }),
    delete: key => (slots.delete(key), {}),
    put: (value, key) => (slots.set(key, structuredClone(value)), {}),
  };
  const db = {
    close() {},
    transaction() {
      const tx = { objectStore: () => store };
      queueMicrotask(() => tx.oncomplete());
      return tx;
    },
  };
  const before = Object.getOwnPropertyDescriptor(globalThis, 'indexedDB');
  const open = () => {
    const request = { result: db };
    queueMicrotask(() => request.onsuccess());
    return request;
  };
  Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: { open } });
  t.after(() =>
    before ? Object.defineProperty(globalThis, 'indexedDB', before) : delete globalThis.indexedDB,
  );
}

async function server(t) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'mars-shelf-'));
  const profiles = createProfiles({ guests: true });
  const coop = await startCoop({ port: 0, dir, guests: true, profiles, reportEvery: 0.1 });
  t.after(async () => {
    await coop.stop();
    await fs.rm(dir, { recursive: true, force: true });
  });
  return { coop, profiles };
}
const accountOf = name => ({
  signedIn: true,
  id: `guest:${name.toLowerCase()}`,
  token: async () => `guest:${name}`,
});
function shelfOf(coop, name) {
  globalThis.location ??= new URL('http://localhost/');
  const account = accountOf(name);
  const servers = createServers([{ id: '1', url: `http://localhost:${coop.port}` }], account);
  return { shelf: createShelf({ account, servers }), servers };
}
const visit = (coop, name, code) =>
  new Promise((resolve, reject) => {
    const socket = new WebSocket(`ws://localhost:${coop.port}/play`);
    socket.binaryType = 'arraybuffer';
    socket.on('open', () =>
      socket.send(JSON.stringify({ t: 'hello', protocol: PROTOCOL, token: `guest:${name}`, code })),
    );
    socket.on('message', (data, binary) => {
      if (binary) return resolve({ socket, ...unframe(data).message });
      const message = JSON.parse(data);
      if (message.t === 'bye') reject(new Error(message.reason));
    });
  });
async function leave(coop, code, ...visits) {
  for (const { socket } of visits) socket.close();
  while (coop.rooms.get(code)?.live.room.size) await new Promise(done => setTimeout(done, 20));
}

// A world played alone for a while, saved the way the page's worker does it.
async function played(options = {}) {
  const meta = await createWorld({ size: 0, name: 'Red plains', seed: 7, ...options });
  const state = begin(generate(0, 7), null, {
    worldId: meta.id,
    name: meta.name,
    run: `run-${meta.id}`,
    creative: options.creative,
    testing: options.testing,
  });
  const [player] = state.players;
  signIn(state, player, { account: 'guest:ada' });
  act(state, { id: 1, type: 'seen', scene: 'opening' });
  act(state, { id: 1, type: 'step', ticks: 120, input: { move: 1, yaw: 3 } });
  act(state, { id: 1, type: 'step', ticks: 240, input: { move: 1, sweep: true, pitch: -0.8 } });
  state.colony.hub.red = 321;
  await saveGame(state);
  return { meta, state, player };
}

test('a world played alone opens for a crew with everything in it, and comes home again', async t => {
  storage(t);
  const { coop, profiles } = await server(t);
  const { shelf } = shelfOf(coop, 'Ada');
  const { meta, state, player } = await played();
  const alone = careerReport(state, 'guest:ada');
  assert.ok(alone.kg > 0);

  const code = await shelf.open(meta.id);
  assert.match(code, new RegExp(`^1[${COOP.codeLetters}]{6}$`));
  let worlds = await shelf.all();
  assert.equal(worlds.length, 1, 'one world, not one here and one there');
  assert.deepEqual([worlds[0].id, worlds[0].code, worlds[0].mine], [meta.id, code, true]);

  const ada = await visit(coop, 'Ada', code);
  assert.equal(ada.host, true);
  const [me] = ada.snapshot.players;
  assert.equal(me.tank, player.tank);
  assert.deepEqual(me.p, player.p);
  assert.equal(me.seen.opening, true, 'the opening does not play twice');
  assert.equal(ada.snapshot.colony.hub.red, 321);
  assert.equal(ada.snapshot.colony.careersAlone, undefined, 'careers stay on the server');
  const bo = await visit(coop, 'Bo', code);
  assert.equal(bo.host, false);

  // Together, only what is done together counts.
  const { room } = coop.rooms.get(code).live;
  assert.equal(careerReport(room.state, 'guest:ada').kg, 0);
  await assert.rejects(shelf.close(worlds[0]), /still working/);
  room.state.colony.hub.red = 500;
  room.state.players.find(p => p.name === 'Bo').backpack[0] = { item: 'red', n: 3 };
  await leave(coop, code, bo, ada);

  await shelf.close(worlds[0]);
  worlds = await shelf.all();
  assert.deepEqual([worlds.length, worlds[0].id, worlds[0].code], [1, meta.id, undefined]);
  await assert.rejects(visit(coop, 'Bo', code), /No world/);
  const home = await loadGame(meta.id);
  assert.equal(home.colony.hub.red, 500);
  assert.deepEqual(
    home.players.map(p => p.account),
    ['guest:ada', 'guest:bo'],
    'the owner first',
  );
  assert.equal(home.colony.careers['guest:ada'].kg, state.colony.careers['guest:ada'].kg);
  assert.equal(home.colony.run, state.colony.run);
  await profiles.idle();

  // Opened a second time, the crew find their things where they left them.
  await saveGame(home);
  const again = await shelf.open(meta.id);
  assert.notEqual(again, code);
  const back = await visit(coop, 'Bo', again);
  assert.deepEqual(back.snapshot.players[0].backpack[0], { item: 'red', n: 3 });
  back.socket.terminate();
});

test('an answer that gets lost does not leave two of the same world', async t => {
  storage(t);
  const { coop } = await server(t);
  const { shelf, servers } = shelfOf(coop, 'Ada');
  const { meta } = await played();
  const { open } = servers;
  servers.open = async body => {
    await open(body);
    throw new Error('The co-op server isn’t answering.');
  };
  await assert.rejects(shelf.open(meta.id), /answering/);
  assert.equal((await listWorlds())[0].shared, undefined, 'still played alone');
  servers.open = open;
  await shelf.open(meta.id);
  assert.equal((await servers.list()).worlds.length, 1);
});

test('creative and testing worlds open too, and still earn nothing', async t => {
  storage(t);
  const { coop } = await server(t);
  const { shelf } = shelfOf(coop, 'Ada');
  for (const kind of ['creative', 'testing']) {
    const { meta } = await played({ [kind]: true });
    const code = await shelf.open(meta.id);
    const ada = await visit(coop, 'Ada', code);
    const { room } = coop.rooms.get(code).live;
    assert.equal(!!room.state.colony[kind], true);
    assert.equal(careerReport(room.state, 'guest:ada'), null);
    await leave(coop, code, ada);
    await shelf.close((await shelf.all()).find(world => world.code === code));
    assert.equal((await listWorlds()).find(world => world.id === meta.id)[kind], true);
  }
});

test('only the owner takes a world home, and damaged or dangerous files are refused', async t => {
  storage(t);
  t.mock.method(console, 'error', () => {});
  const { coop } = await server(t);
  const { servers } = shelfOf(coop, 'Ada');
  const { state } = await played();
  const pack = async (edit = () => {}) => {
    const copy = structuredClone({ ...snapshotless(state) });
    edit(copy);
    return compress(snapshotState(copy));
  };
  const snapshotless = ({ version, world, colony, players }) => ({ version, world, colony, players });
  const good = await pack();
  const { code } = await servers.open(toFile({ name: '<b>Hi</b>' }, good));
  await assert.rejects(shelfOf(coop, 'Bo').servers.fetch(code), /Only the person/);
  assert.ok((await servers.fetch(code)).length > 100);

  const bad = {
    noise: new Uint8Array(500).fill(7),
    empty: new Uint8Array(0),
    cut: toFile({}, good).subarray(0, -50),
    nobody: toFile({}, { ...good, players: [] }),
    bomb: toFile({}, { ...good, colony: await gzip(new Blob([new Uint8Array(COOP.savePartBytes + 10)])) }),
    markup: toFile({}, await pack(s => (s.colony.paint = '<img src=x onerror=alert(1)>'))),
    count: toFile({}, await pack(s => (s.colony.finished = 1e9))),
    twins: toFile({}, await pack(s => s.players.push({ ...s.players[0], account: 'guest:zed' }))),
  };
  for (const [name, file] of Object.entries(bad))
    await assert.rejects(servers.open(file), /can’t be opened/, name);
  await assert.rejects(servers.open(toFile({}, { ...good, version: 99 })), /different version/);
  assert.equal((await servers.list()).worlds.length, 1);

  // Nobody can hand someone else a record they did not earn.
  const forged = await pack(s => {
    s.colony.careers['guest:bo'] = { ...s.colony.careers['guest:ada'], mystery: { oneColleague: 50 } };
    s.colony.careersAlone = { 'guest:bo': s.colony.careers['guest:bo'] };
  });
  const { code: second } = await servers.open(toFile({}, forged));
  const bo = await visit(coop, 'Bo', second);
  assert.deepEqual(careerReport(coop.rooms.get(second).live.room.state, 'guest:bo').mystery, {});
  bo.socket.terminate();
});

test('the list has every world once, and a spare only takes over when its twin is gone', () => {
  const alone = { id: 'a', name: 'A', size: 0 };
  const open = { id: 'b', name: 'B', size: 1, shared: { code: '1B', account: 'ada' } };
  const card = { code: '1B', name: 'B', size: 1, mine: true, online: 1 };
  const friend = { code: '1C', name: 'C', size: 2, mine: false };
  const ids = (...args) => mergeWorlds(...args).map(w => [w.id, w.code, !!w.away, !!w.reclaim]);
  assert.deepEqual(ids([alone, open], [card, friend], { whole: true, account: 'ada' }), [
    ['a', undefined, false, false],
    ['b', '1B', false, false],
    ['code-1C', '1C', false, false],
  ]);
  const away = ['b', '1B', true, false];
  assert.deepEqual(ids([open]), [away], 'signed out');
  assert.deepEqual(ids([open], [], { whole: false, account: 'ada' }), [away], 'a server is down');
  assert.deepEqual(ids([open], [], { whole: true, account: 'bo' }), [away], 'somebody else is signed in');
  assert.deepEqual(ids([open], [], { whole: true, account: 'ada' }), [['b', undefined, false, true]]);
});

test('time alone and time together are two records of one planet', () => {
  const profile = emptyProfile({ id: 'ada' });
  const record = (more = {}) => ({
    run: 'one',
    size: 0,
    regions: 40,
    kg: 10,
    earned: ['westOnline'],
    ...more,
  });
  mergeRecord(profile, record());
  const crew = { coop: true, host: true, crew: 2 };
  mergeRecord(profile, record({ regions: 5, kg: 1, earned: ['foundry'] }), { ...crew, place: '1B' });
  mergeRecord(profile, record({ regions: 5, kg: 1, earned: ['foundry'] }), { ...crew, place: '1B' });
  mergeRecord(profile, record({ regions: 2, kg: 1, earned: [] }), { ...crew, place: '1C' });
  settle(profile, 1);
  assert.equal(profile.stats.worlds, 1);
  assert.equal(profile.stats.regions, 47);
  assert.equal(measure(profile, ['coopRegions']), 7);
  assert.equal(measure(profile, ['hosted', 'westOnline']), 0, 'earned alone is not hosted');
  assert.equal(measure(profile, ['earnedTogether', ['westOnline', 'foundry']]), 2);
});

test('the host sees the office, and a contractor in a story scene is marked as away', async t => {
  storage(t);
  const { coop } = await server(t);
  const { shelf } = shelfOf(coop, 'Ada');
  const { meta } = await played();
  const code = await shelf.open(meta.id);
  const bo = await visit(coop, 'Bo', code);
  const { room } = coop.rooms.get(code).live;
  const boId = room.clientOf('guest:bo').player.id;
  assert.equal(room.lead, undefined, 'no host here, so whoever flies it sees the office');
  const ada = await visit(coop, 'Ada', code);
  assert.equal(room.lead, room.clientOf('guest:ada').player.id);
  assert.notEqual(room.lead, boId);
  const bosClient = room.clientOf('guest:bo');
  const adas = room.clientOf('guest:ada');
  room.receive(bosClient, { t: 'input', steps: [{ seq: 1, ticks: 1, input: {} }], away: true });
  assert.match(room.snapshot(adas, { full: true }), /"away":true/);
  room.receive(bosClient, { t: 'input', steps: [{ seq: 2, ticks: 1, input: {} }], away: false });
  assert.doesNotMatch(room.snapshot(adas, { full: true }), /"away":true/);
  bo.socket.terminate();
  ada.socket.terminate();
});
