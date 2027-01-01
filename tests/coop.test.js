import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import WebSocket from 'ws';
import { createAccounts } from '../server/accounts.js';
import { startCoop } from '../server/index.js';
import { Room } from '../server/room.js';
import { createProfiles } from '../server/profiles.js';
import { openStore } from '../server/worlds.js';
import { emptyProfile } from '../server/progress.js';
import { COOP } from '../src/data/coop.js';
import { LANDING } from '../src/data/landing.js';
import { DEVELOPER, PLAIN } from '../src/data/skins.js';
import { decodeChanges, PROTOCOL, unframe } from '../src/net/protocol.js';
import { restoreWorld } from '../src/save/pack.js';
import { act, begin, look, predict } from '../src/sim/commands.js';
import { generate } from '../src/world/generate.js';

const STRIDE = LANDING.maskSize ** 2;

function room({ creative = false, seed = 7 } = {}) {
  const state = begin(generate(0, seed), null, { players: [], creative });
  return new Room('1TEST', state, { name: 'Test' });
}

test('crew from a test server get their contractor back by name, once', async () => {
  const place = room();
  const local = await join(place, 'Blake');
  const old = local.client.player;
  old.account = 'guest:blake';
  old.owned.push('scrubber');
  place.leave(local.client);

  const stranger = await join(place, 'Cass', { account: 'id-3' });
  assert.notEqual(stranger.client.player.id, old.id);
  const back = await join(place, 'Blake', { account: 'id-1' });
  assert.equal(back.client.player.id, old.id);
  assert.equal(back.client.player.account, 'id-1');
  assert.ok(back.client.player.owned.includes('scrubber'));
  const namesake = await join(place, 'Blake', { account: 'id-2' });
  assert.notEqual(namesake.client.player.id, old.id);
});

test('a guest’s world can be handed to the first real account that signs in', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'adopt-'));
  const signIn = http.createServer((req, res) => {
    const name = req.headers.authorization.slice(7);
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ id: `id-${name}`, user_metadata: { display_name: name } }));
  });
  await new Promise(done => signIn.listen(0, done));
  t.after(() => signIn.close());
  const list = async (coop, token) => {
    const headers = { Authorization: `Bearer ${token}` };
    return (await fetch(`http://localhost:${coop.port}/worlds`, { headers })).json();
  };
  const local = await startCoop({ port: 0, dir, guests: true });
  const made = await fetch(`http://localhost:${local.port}/worlds`, {
    method: 'POST',
    headers: { Authorization: 'Bearer guest:Ada' },
    body: JSON.stringify({ name: 'Ours', size: 0 }),
  });
  const { code } = await made.json();
  await local.stop();

  const supabaseUrl = `http://localhost:${signIn.address().port}`;
  const coop = await startCoop({ port: 0, dir, adopt: code, supabaseUrl, supabaseKey: 'k' });
  t.after(() => coop.stop());
  const [world] = await list(coop, 'Ann');
  assert.equal(world.code, code);
  assert.equal(world.mine, true);
  assert.deepEqual(await list(coop, 'Bo'), []);
});

// A browser without the browser: it keeps the world the way session.js does.
async function join(place, name, look = {}) {
  const screen = { messages: [], events: [], notices: [], completed: [], seq: 0, colony: {} };
  const inbox = [];
  let world;
  const read = bytes => {
    const { message, bytes: ground } = unframe(bytes.buffer);
    if (message.t === 'beat') {
      for (const [id, remaining, mask] of decodeChanges(ground, world.masks, STRIDE)) {
        world.remaining[id] = remaining;
        if (mask) world.masks.set(id, mask);
        else world.masks.delete(id);
      }
      screen.events.push(...message.events);
      screen.completed.push(...message.completed);
      if (message.notice) screen.notices.push(message.notice);
      screen.replies = message.replies;
      screen.ack = message.ack;
    }
    const { colony, ...rest } = message.snapshot;
    Object.assign(screen.colony, colony);
    Object.assign(screen, rest);
    screen.messages.push(message);
  };
  screen.client = await place.join(
    { account: name.toLowerCase(), name, ...look },
    {
      send: bytes => {
        if (typeof bytes === 'string') {
          screen.chat = [...(screen.chat ?? []), JSON.parse(bytes)];
          return;
        }
        world ? read(bytes) : inbox.push(bytes);
      },
      close: reason => (screen.closed = reason),
    },
  );
  world = screen.world = await restoreWorld(unframe(inbox[0].buffer).bytes);
  inbox.forEach(read);
  screen.hold = (ticks, input) =>
    place.receive(screen.client, { t: 'input', steps: [{ seq: ++screen.seq, ticks, input }] });
  screen.ask = (type, args) => {
    place.receive(screen.client, { t: 'command', n: 1, type, args });
    place.beat(0);
    return screen.replies[0].error;
  };
  return screen;
}

const run = (place, ticks) => {
  for (let i = 0; i < ticks; i += 3) place.beat(3);
};

test('one contractor in a room plays exactly like single player', async () => {
  const place = room();
  const screen = await join(place, 'Ada');
  const alone = begin(generate(0, 7), null, {});
  const steps = [
    [30, { move: 1, yaw: 3.1 }],
    [60, { move: 1, run: true }],
    [6, { jump: true }],
    [180, { move: 1, pitch: -0.7, sweep: true }],
    [240, { move: 1, strafe: 0.4, sweep: true, yaw: 0.2 }],
  ];
  for (const [ticks, input] of steps) {
    for (let at = 0; at < ticks; at += 6) {
      const part = at ? { ...input, yaw: 0, pitch: 0, jump: false } : input;
      screen.hold(6, part);
      place.beat(3);
      place.beat(3);
      act(alone, { type: 'step', id: 1, ticks: 6, input: part });
    }
  }
  const [player] = alone.players;
  assert.ok(player.tank > 0, 'dust was swept');
  for (const key of ['p', 'forward', 'pitch', 'tank', 'cargo', 'altitude'])
    assert.deepEqual(screen.players[0][key], JSON.parse(JSON.stringify(player[key])), key);
  assert.equal(place.state.colony.rng, alone.colony.rng);
  assert.deepEqual(place.state.world.remaining, alone.world.remaining);
});

test('two contractors share the hub, the ground and research, but not their kit', async () => {
  const place = room({ creative: false });
  const ada = await join(place, 'Ada');
  const bo = await join(place, 'Bo');
  assert.equal(ada.players[0].name, 'Ada');
  place.beat(3);
  assert.deepEqual(
    ada.players.map(p => p.name),
    ['Ada', 'Bo'],
  );
  assert.equal(ada.players[1].backpack, undefined, 'a backpack is private');
  assert.ok(ada.chat.some(line => line.kind === 'join' && line.name === 'Bo'));

  // Both walk out and sweep different ground.
  for (const [screen, yaw] of [
    [ada, Math.PI],
    [bo, 2.4],
  ]) {
    screen.hold(60, { move: 1, run: true, yaw });
    screen.hold(30, { move: 1, run: true });
  }
  run(place, 90);
  for (let i = 0; i < 8; i++) {
    ada.hold(30, { move: 1, sweep: true, pitch: i ? 0 : -0.8 });
    bo.hold(30, { move: 1, sweep: true, pitch: i ? 0 : -0.8 });
    run(place, 30);
  }
  assert.ok(ada.players[0].tank > 0 && bo.players[0].tank > 0);
  for (const screen of [ada, bo]) {
    assert.deepEqual(screen.world.remaining, place.state.world.remaining);
    assert.deepEqual([...screen.world.masks.keys()].sort(), [...place.state.world.masks.keys()].sort());
    for (const [id, mask] of place.state.world.masks) assert.deepEqual(screen.world.masks.get(id), mask);
  }

  place.state.colony.hub = { red: 100000, bricks: 100000, salvage: 100000 };
  const [a, b] = place.state.players;
  a.p = b.p = [0, 0, 1];
  run(place, 30);
  const offer = ada.progress.advancements.find(row => row.tool != null && row.command);
  assert.equal(ada.ask(offer.command.type, offer.command), undefined);
  assert.ok(ada.players[0].owned.includes(offer.tool));
  assert.ok(!bo.players[0].owned.includes(offer.tool), 'a tool belongs to its buyer');
  run(place, 30);
  assert.equal(ada.colony.hub.red, bo.colony.hub.red, 'the hub is shared');
  assert.ok(ada.events.some(e => e.type === 'achieved' && e.kind === 'bought'));
  assert.ok(!bo.events.some(e => e.type === 'achieved' && e.kind === 'bought'));

  const line = ada.progress.research.find(row => row.ranks && row.command);
  assert.equal(ada.ask('research', line.command), undefined);
  assert.equal(bo.colony.research[line.key], line.rank + 1, 'research is shared');
});

test('a vehicle has one driver, and is free again when they leave', async () => {
  const place = room({ creative: true });
  const ada = await join(place, 'Ada');
  const bo = await join(place, 'Bo');
  assert.equal(bo.players[0].owned.length, ada.players[0].owned.length, 'creative kit for everyone');
  const [vehicle] = place.state.colony.vehicles;
  for (const player of place.state.players) player.p = [...vehicle.p];
  assert.equal(ada.ask('drive', { vehicle: vehicle.id }), undefined);
  assert.match(bo.ask('drive', { vehicle: vehicle.id }), /already has a driver/);
  place.beat(3);
  assert.equal(bo.players[1].vehicleKind, vehicle.kind);
  place.leave(ada.client);
  assert.equal(vehicle.driver, null);
  assert.equal(bo.ask('drive', { vehicle: vehicle.id }), undefined);
});

test('a room is full at four, and one account is one contractor', async () => {
  const place = room();
  const crew = [];
  for (const name of ['Ada', 'Bo', 'Cy', 'Di']) crew.push(await join(place, name));
  await assert.rejects(join(place, 'Ed'), /full/);
  const again = await join(place, 'Ada');
  assert.equal(place.size, 4);
  assert.match(crew[0].closed, /somewhere else/);
  assert.equal(again.players[0].id, crew[0].players[0].id);
});

test('browsers cannot run the clock, teleport, act as someone else or move too fast', async () => {
  const place = room();
  const ada = await join(place, 'Ada');
  const bo = await join(place, 'Bo');
  for (const type of ['step', 'visit', 'save', 'test', 'constructor', 'account', 'wear'])
    assert.match(ada.ask(type, { ticks: 60, label: 'dust' }), /not something/);
  ada.ask('select', { slot: 2, id: bo.players[0].id });
  assert.equal(place.state.players[1].slot, 0);

  // Ten seconds of walking sent within one second of real time.
  const start = [...place.state.players[0].p];
  for (let i = 0; i < 100; i++) ada.hold(6, { move: 1e9, yaw: 0 });
  run(place, 60);
  const metres =
    Math.hypot(...place.state.players[0].p.map((n, i) => n - start[i])) * place.state.world.radius;
  assert.ok(metres < LANDING.walk * 1.6, `${metres} m in a second`);
  ada.hold(3, { move: NaN, yaw: 'left', sweep: 'yes', p: [0, 1, 0] });
  run(place, 120);
  assert.ok(place.state.players[0].p.every(Number.isFinite));
});

test('a browser that predicts its own steps lands where the server puts it', async () => {
  const place = room();
  const ada = await join(place, 'Ada');
  const mine = structuredClone(ada.players[0]);
  const local = { world: ada.world, colony: ada.colony };
  for (let i = 0; i < 40; i++) {
    const input = { move: 1, run: i > 20, yaw: 0.05, jump: i === 10 };
    look(mine, input);
    predict(local, mine, input, 6);
    ada.hold(6, input);
    run(place, 6);
  }
  assert.equal(ada.ack.seq, 40);
  const off = Math.hypot(...mine.p.map((n, i) => n - ada.players[0].p[i])) * ada.world.radius;
  assert.ok(off < 0.001, `${off} m apart`);
});

test('the crew see who is crouching, and who has stood up again', async () => {
  const place = room();
  const ada = await join(place, 'Ada');
  const bo = await join(place, 'Bo');
  const seenByBo = () => JSON.stringify(bo.players.concat(bo.crew ?? [])).includes('"crouching":true');
  assert.equal(seenByBo(), false);
  ada.hold(6, { crouch: true });
  run(place, 12);
  assert.equal(seenByBo(), true);
  ada.hold(6, {});
  run(place, 12);
  assert.equal(seenByBo(), false);
});

test('worlds and everyone’s kit survive the disk, and a lost disk', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'mars-'));
  const copies = new Map();
  // Object storage, as far as the store can tell.
  const bucket = http.createServer(async (req, res) => {
    const { pathname, searchParams } = new URL(req.url, 'http://x');
    const name = pathname.slice('/o/'.length);
    if (req.method === 'PUT') {
      const parts = [];
      for await (const part of req) parts.push(part);
      copies.set(name, Buffer.concat(parts));
      return res.end();
    }
    if (req.method === 'DELETE') return copies.delete(name), res.end();
    if (name) return res.end(copies.get(name));
    const objects = [...copies.keys()].filter(n => n.startsWith(searchParams.get('prefix')));
    res.end(JSON.stringify({ objects: objects.map(name => ({ name })) }));
  });
  await new Promise(done => bucket.listen(0, done));
  t.after(async () => {
    bucket.close();
    await fs.rm(dir, { recursive: true, force: true });
  });
  const backupUrl = `http://localhost:${bucket.address().port}/o/`;

  const place = room();
  const ada = await join(place, 'Ada');
  await join(place, 'Bo');
  ada.hold(60, { move: 1, run: true, yaw: Math.PI });
  run(place, 60);
  ada.hold(60, { move: 1, sweep: true, pitch: -0.8 });
  run(place, 60);
  place.leave([...place.clients.values()][1]);
  const store = await openStore({ dir: path.join(dir, 'a'), serverId: '1', backupUrl });
  const info = { code: '1BCDFGH', name: 'Red plains', owner: 'ada', members: [{ account: 'ada' }] };
  await store.save(info, place.save());

  for (const folder of ['a', 'b']) {
    const again = await openStore({ dir: path.join(dir, folder), serverId: '1', backupUrl });
    assert.equal(again.list('ada').length, 1);
    const { state } = await again.load('1BCDFGH');
    assert.deepEqual(state.world.remaining, place.state.world.remaining);
    assert.deepEqual(state.colony, JSON.parse(JSON.stringify(place.state.colony)));
    assert.deepEqual(state.players.map(p => p.account).sort(), ['ada', 'bo']);
  }
  const other = await openStore({ dir: path.join(dir, 'c'), serverId: '2', backupUrl });
  assert.equal(other.info('1BCDFGH'), null, 'another server leaves these worlds alone');
  await store.remove('1BCDFGH');
  assert.equal(copies.size, 0);
  assert.equal(await store.load('1BCDFGH'), null);
});

test('only a real sign-in is let in', async t => {
  assert.throws(() => createAccounts({}), /SUPABASE_URL/);
  assert.throws(() => createAccounts({ url: 'http://x' }), /SUPABASE_KEY/);
  let asked = 0;
  const supabase = http.createServer((req, res) => {
    asked++;
    const good = req.headers.authorization === 'Bearer good' && req.headers.apikey === 'key';
    res.writeHead(good ? 200 : 401);
    res.end(good ? JSON.stringify({ id: 'u1', user_metadata: { display_name: '<b>Ada</b> ' } }) : '{}');
  });
  await new Promise(done => supabase.listen(0, done));
  t.after(() => supabase.close());
  const identify = createAccounts({ url: `http://localhost:${supabase.address().port}`, key: 'key' });
  assert.deepEqual(await identify('good'), { account: 'u1', name: 'bAdab' });
  await identify('good');
  assert.equal(asked, 1, 'a recent answer is remembered');
  await assert.rejects(identify('bad'), /Sign in again/);
  await assert.rejects(identify('guest:Ada'), /Sign in again/, 'no guests on a real server');
  await assert.rejects(identify(undefined), /Sign in/);
  identify.rename('u1', 'Zed');
  assert.equal((await identify('good')).name, 'Zed', 'a new name shows at once');
});

test('the server makes, lists, opens and restarts worlds over the network', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'mars-'));
  let server = await startCoop({ port: 0, dir, guests: true });
  t.after(async () => {
    await server.stop();
    await fs.rm(dir, { recursive: true, force: true });
  });
  const ask = async (method, route, name, body) => {
    const response = await fetch(`http://localhost:${server.port}${route}`, {
      method,
      headers: name && { Authorization: `Bearer guest:${name}` },
      body: body && JSON.stringify(body),
    });
    return { status: response.status, data: await response.json() };
  };
  const visit = (name, code, protocol = PROTOCOL) =>
    new Promise(resolve => {
      const socket = new WebSocket(`ws://localhost:${server.port}/play`);
      socket.binaryType = 'arraybuffer';
      socket.on('open', () =>
        socket.send(JSON.stringify({ t: 'hello', protocol, token: `guest:${name}`, code })),
      );
      socket.on('message', (data, binary) => {
        if (!binary) {
          const message = JSON.parse(data);
          if (message.t === 'chat') return;
          return resolve({ reason: message.reason });
        }
        resolve({ socket, ...unframe(data).message });
      });
    });

  assert.equal((await ask('GET', '/health')).data.ok, true);
  assert.equal((await ask('GET', '/worlds')).status, 400, 'no list without signing in');
  const { data: world } = await ask('POST', '/worlds', 'Ada', { name: ' Red plains ', size: 0 });
  assert.match(world.code, new RegExp(`^1[${COOP.codeLetters}]{6}$`));
  assert.equal(world.name, 'Red plains');

  assert.match((await visit('Ada', '1ZZZZZZ')).reason, /No world/);
  assert.match((await visit('Ada', world.code, 0)).reason, /Reload/);
  const ada = await visit('Ada', world.code.toLowerCase());
  const bo = await visit('Bo', world.code);
  assert.equal(bo.snapshot.players.length, 2);
  assert.equal((await ask('GET', '/health')).data.players, 2);
  assert.match((await ask('DELETE', `/worlds/${world.code}`, 'Ada')).data.error, /still working/);
  assert.match((await ask('DELETE', `/worlds/${world.code}`, 'Bo')).data.error, /Only the person/);

  const closed = new Promise(done => ada.socket.on('close', done));
  await server.stop();
  assert.equal(await closed, 1012, 'told to come back, not told off');
  server = await startCoop({ port: 0, dir, guests: true });
  assert.equal((await ask('GET', '/worlds', 'Bo')).data[0].code, world.code, 'a visitor can find it again');
  const back = await visit('Bo', world.code);
  assert.equal(back.snapshot.players[0].id, bo.snapshot.players[0].id);
  back.socket.terminate();

  for (let i = 1; i < COOP.worldsPerAccount; i++) await ask('POST', '/worlds', 'Ada', { size: 0 });
  assert.match((await ask('POST', '/worlds', 'Ada', { size: 0 })).data.error, /already have/);
});

test('chat, kick and ban stay with the crew and the host', async () => {
  const place = room();
  place.owner = 'ada';
  const ada = await join(place, 'Ada');
  const bo = await join(place, 'Bo');
  place.receive(ada.client, { t: 'chat', text: '  Bring the hopper.  ' });
  place.receive(bo.client, { t: 'chat', text: 'On my way.' });
  assert.deepEqual(
    ada.chat.filter(line => line.kind === 'talk').map(line => line.text),
    ['Bring the hopper.', 'On my way.'],
  );
  const cy = await join(place, 'Cy');
  assert.equal(
    (cy.chat ?? []).some(line => line.kind === 'talk'),
    false,
    'a late arrival does not hear old chat',
  );
  assert.equal(bo.ask('kick', { id: ada.client.player.id }), 'Only the host can do that.');
  assert.equal(ada.ask('kick', { id: bo.client.player.id }), undefined);
  assert.equal(bo.closed, 'The host asked you to leave.');
  assert.ok(ada.chat.some(line => line.kind === 'kick' && line.name === 'Bo'));
  const again = await join(place, 'Bo');
  assert.equal(ada.ask('ban', { id: again.client.player.id }), undefined);
  await assert.rejects(() => join(place, 'Bo'), /banned/);
  assert.equal(ada.ask('unban', { account: 'bo', name: 'Bo' }), undefined);
  const back = await join(place, 'Bo');
  assert.equal(back.players[0].name, 'Bo');
});

/* Accounts: skins, names and achievements */

test('a skin and a developer tag are worn by the account, not kept by the world', async () => {
  const place = room();
  const ada = await join(place, 'Ada', { skin: 'lapRust' });
  const bo = await join(place, 'Bo', { developer: true });
  place.beat(3);
  const { skin, dev } = ada.players[0];
  assert.deepEqual([skin, dev], ['lapRust', false]);
  assert.deepEqual([ada.players[1].skin, ada.players[1].dev], [PLAIN, true]);
  assert.deepEqual([bo.players[1].skin, bo.players[1].dev], ['lapRust', false]);
  for (const { blob } of place.save().players) {
    const kept = JSON.parse(await blob.text());
    assert.ok(kept.account && !('skin' in kept) && !('dev' in kept));
  }
  place.leave(ada.client);
  const again = await join(place, 'Ada');
  assert.equal(again.players[0].skin, PLAIN);
  assert.equal(again.ask('heard'), undefined);
});

test('a request about an account never holds up the room', async () => {
  let answer;
  const place = room();
  place.desk = () => new Promise((resolve, reject) => (answer = { resolve, reject }));
  const ada = await join(place, 'Ada');
  const send = (n, type, args) => place.receive(ada.client, { t: 'command', n, type, args });
  send(1, 'skin', { key: 'lapRust' });
  place.beat(3);
  assert.deepEqual(ada.replies, []);
  answer.reject(new Error('That skin is still locked.'));
  await new Promise(setImmediate);
  place.beat(3);
  assert.deepEqual(ada.replies, [{ n: 1, error: 'That skin is still locked.' }]);

  // The answer comes back to an empty chair.
  send(2, 'rename', null);
  place.leave(ada.client);
  answer.resolve();
  await new Promise(setImmediate);
  place.beat(3);
  place.dress('ada', { name: 'Zed', skin: PLAIN });
  place.congratulate('ada', [{ key: 'clockedIn', name: 'x' }]);

  place.desk = undefined;
  const bo = await join(place, 'Bo');
  place.receive(bo.client, { t: 'command', n: 3, type: 'skin' });
  await new Promise(setImmediate);
  place.beat(3);
  assert.match(bo.replies[0].error, /doesn’t keep profiles/);
});

// A server with its own folder, and browsers that talk to it over the network.
async function site(t, options) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'mars-'));
  const server = await startCoop({ port: 0, dir, reportEvery: 0.1, ...options });
  t.after(async () => {
    await server.stop();
    await fs.rm(dir, { recursive: true, force: true });
  });
  const pass = name => (options.guests ? `guest:${name}` : name);
  const ask = async (method, route, name, body) => {
    const response = await fetch(`http://localhost:${server.port}${route}`, {
      method,
      headers: { Authorization: `Bearer ${pass(name)}` },
      body: body && JSON.stringify(body),
    });
    return { status: response.status, data: await response.json() };
  };
  async function enter(name, code) {
    const socket = new WebSocket(`ws://localhost:${server.port}/play`);
    socket.binaryType = 'arraybuffer';
    const screen = { socket, events: [], replies: [], players: [], closed: null };
    socket.on('open', () =>
      socket.send(JSON.stringify({ t: 'hello', protocol: PROTOCOL, token: pass(name), code })),
    );
    socket.on('message', (data, binary) => {
      const message = binary ? unframe(data).message : JSON.parse(data);
      if (message.t === 'bye') screen.closed = message.reason;
      if (!binary) return;
      if (message.snapshot.players) screen.players = message.snapshot.players;
      screen.events.push(...(message.events ?? []));
      screen.replies.push(...(message.replies ?? []));
    });
    let n = 0;
    screen.ask = async (type, args) => {
      const id = ++n;
      socket.send(JSON.stringify({ t: 'command', n: id, type, args }));
      await until(() => screen.replies.some(reply => reply.n === id));
      return screen.replies.find(reply => reply.n === id).error;
    };
    screen.deeds = () => screen.events.filter(e => e.kind === 'account').map(e => e.key);
    await until(() => screen.players.length || screen.closed);
    return screen;
  }
  return { server, ask, enter };
}
async function until(check, ms = 8000) {
  for (const end = Date.now() + ms; !(await check()); ) {
    if (Date.now() > end) throw new Error(`Never happened: ${check}`);
    await new Promise(done => setTimeout(done, 20));
  }
}

test('a tester wears the developer skin and a tag, and nothing they have not earned', async t => {
  const row = { ...emptyProfile({ id: 'guest:cy', name: 'Cy' }), is_tester: true, worn_skin: DEVELOPER };
  const profiles = createProfiles({ guests: true, rows: [row] });
  const { server, ask, enter } = await site(t, { guests: true, profiles });
  const { data: world } = await ask('POST', '/worlds', 'Ada', { size: 0 });
  const ada = await enter('Ada', world.code);
  const cy = await enter('Cy', world.code);
  await until(() => ada.players.length === 2);
  const { skin, dev, tester } = ada.players[1];
  assert.deepEqual([skin, dev, tester], [DEVELOPER, false, true]);
  assert.match(await cy.ask('skin', { key: 'largeLegend' }), /locked/);
  assert.match(await cy.ask('view', { developer: true }), /Only developers/);
  assert.equal((await ask('POST', '/profile', 'Ada', { is_tester: true })).status, 400);
  const { room } = [...server.rooms.values()][0].live;
  assert.ok(room.everyone.some(player => player.tester));
  for (const { blob } of room.save().players)
    assert.ok(!('tester' in JSON.parse(await blob.text())), 'the world does not keep the tag');
  ada.socket.close();
  cy.socket.close();
  await until(() => !room.size);
});

test('skins, names and achievements reach the crew and the account', async t => {
  const dev = { ...emptyProfile({ id: 'guest:bo', name: 'Bo' }), is_developer: true, worn_skin: DEVELOPER };
  const profiles = createProfiles({ guests: true, rows: [dev] });
  const { server, ask, enter } = await site(t, { guests: true, profiles });
  const { data: world } = await ask('POST', '/worlds', 'Ada', { size: 0 });
  const ada = await enter('Ada', world.code);
  await until(() => ada.deeds().includes('clockedIn'));
  const bo = await enter('Bo', world.code);
  await until(() => ada.players.length === 2);
  assert.deepEqual([ada.players[1].skin, ada.players[1].dev], [DEVELOPER, true]);
  await until(() => ada.deeds().includes('crewOfTwo') && bo.deeds().includes('crewOfTwo'));
  assert.ok(ada.deeds().includes('newPosting'));
  const [event] = ada.events.filter(e => e.key === 'crewOfTwo');
  assert.deepEqual(event, {
    type: 'achieved',
    kind: 'account',
    key: 'crewOfTwo',
    name: 'Two Brooms, One Planet',
    player: ada.players[0].id,
  });

  // Locked for one of them, open to a developer.
  assert.match(await ada.ask('skin', { key: 'largeLegend' }), /locked/);
  assert.match(await ada.ask('skin', { key: '__proto__' }), /on the list/);
  assert.match(await ada.ask('skin'), /on the list/);
  assert.equal(await bo.ask('skin', { key: 'largeLegend' }), undefined);
  await until(() => ada.players[1].skin === 'largeLegend' && bo.players[0].skin === 'largeLegend');
  assert.equal(ada.players[1].dev, true, 'the tag stays on whatever is worn');

  // The colony's own dust counts for whoever is here.
  const { room } = [...server.rooms.values()][0].live;
  room.state.colony.swept = (room.state.colony.swept || 0) + 5;
  await until(() => ada.deeds().includes('lifetimeKilo'));
  assert.equal(await ada.ask('skin', { key: 'firstBroom' }), undefined);
  await until(() => bo.players[1].skin === 'firstBroom');

  assert.match(await ada.ask('rename', { name: '  <> ' }), /Choose a name/);
  assert.equal(await ada.ask('rename', { name: ' <b>Zed ' }), undefined);
  await until(() => bo.players[1].name === 'bZed' && ada.players[0].name === 'bZed');
  await until(() => ada.deeds().includes('namedBadge'));

  // The same thing asked outside the world shows inside it.
  assert.equal((await ask('POST', '/profile', 'Bo', { skin: 'gone' })).status, 400);
  assert.match((await ask('POST', '/profile', 'Ada', { skin: DEVELOPER })).data.error, /locked/);
  const { data: view } = await ask('POST', '/profile', 'Bo', { skin: 'frostbite' });
  assert.deepEqual([view.worn, view.developer, view.name], ['frostbite', true, 'Bo']);
  await until(() => ada.players[1].skin === 'frostbite');

  // A developer can be seen as any player is, and change back, from inside or outside.
  assert.match(await ada.ask('view', { developer: true }), /Only developers/);
  assert.equal(await bo.ask('view', { developer: false }), undefined);
  await until(() => !ada.players[1].dev && ada.players[1].skin === PLAIN);
  assert.equal((await ask('POST', '/profile', 'Bo', { developerView: true })).data.developer, true);
  await until(() => ada.players[1].dev && ada.players[1].skin === 'frostbite');

  ada.socket.close();
  bo.socket.close();
  await until(() => !room.size);
  await profiles.idle();
  const { data: kept } = await ask('GET', '/profile', 'Ada');
  assert.deepEqual([kept.name, kept.worn, kept.stats.worlds], ['bZed', 'firstBroom', 1]);
  const mine = (await profiles.change({ account: 'guest:ada' })).profile.worlds;
  const [[key, row]] = Object.entries(mine);
  assert.match(key, /^coop:[0-9a-f-]{36}$/);
  assert.deepEqual([row.coop, row.host, row.crew], [true, true, 2]);
  const theirs = Object.values((await profiles.change({ account: 'guest:bo' })).profile.worlds);
  assert.equal(theirs[0].host, false);

  const back = await enter('Ada', world.code);
  assert.deepEqual([back.players[0].name, back.players[0].skin], ['bZed', 'firstBroom']);
  // Stopping hands in what has not been reported yet, however recent.
  const { swept } = room.state.colony;
  room.state.colony.swept = swept + 100;
  await server.stop();
  assert.ok((await profiles.change({ account: 'guest:ada' })).profile.stats.kg >= 105);
});

test('a page can report its own planet, but not a crew', async t => {
  const { ask } = await site(t, { guests: true });
  assert.equal((await ask('GET', '/profile', '')).status, 400);
  const lie = {
    run: 'a',
    size: 0,
    kg: 4,
    earned: ['foundry'],
    coop: true,
    host: true,
    crew: 4,
    regions: 500,
  };
  const { data } = await ask('POST', '/profile/report', 'Ada', { record: lie });
  assert.ok(data.fresh.includes('lifetimeKilo') && data.fresh.includes('foundryAccount'));
  for (const key of ['crewOfTwo', 'fourOnMars', 'hostsBroom', 'sharedShift'])
    assert.ok(!data.view.deeds.find(row => row.key === key).done, key);
  assert.deepEqual((await ask('POST', '/profile/report', 'Ada', { record: lie })).data.fresh, []);
  assert.equal((await ask('POST', '/profile', 'Ada', { skin: 'foundryApron' })).data.worn, 'foundryApron');
  assert.deepEqual((await ask('POST', '/profile', 'Ada', { name: 'Zed' })).data.fresh, ['namedBadge']);
  for (const body of [{}, { record: 5 }, { record: { run: 'a' } }, [], null, 7])
    assert.equal((await ask('POST', '/profile/report', 'Ada', body)).status, 400);
  assert.equal((await ask('POST', '/profile', 'Ada', { is_developer: true })).status, 400);
  assert.equal((await ask('GET', '/profile', 'Ada')).data.developer, false);
  assert.equal((await ask('GET', '/profile/report', 'Ada')).status, 404);
  assert.equal((await ask('DELETE', '/profile', 'Ada')).status, 404);
});

test('without the secret key, or an answer, everyone still plays in white', async t => {
  t.mock.method(console, 'warn', () => {});
  t.mock.method(console, 'error', () => {});
  // Signs people in, and never says a word about their profiles.
  const service = http.createServer((req, res) => {
    if (!req.url.startsWith('/auth/')) return;
    const name = req.headers.authorization.slice(7);
    res.end(JSON.stringify({ id: `id-${name}`, user_metadata: { display_name: name } }));
  });
  await new Promise(done => service.listen(0, done));
  t.after(() => {
    service.closeAllConnections();
    service.close();
  });
  const supabaseUrl = `http://localhost:${service.address().port}`;
  for (const serviceKey of [undefined, 'sb_secret_x']) {
    const { ask, enter } = await site(t, { supabaseUrl, supabaseKey: 'key', serviceKey });
    const { data: world } = await ask('POST', '/worlds', 'Ada', { size: 0 });
    const ada = await enter('Ada', world.code);
    assert.deepEqual([ada.players[0].name, ada.players[0].skin, ada.players[0].dev], ['Ada', PLAIN, false]);
    assert.equal(await ada.ask('brew'), 'Step closer to the station.');
    if (serviceKey) continue;
    assert.match(await ada.ask('skin', { key: PLAIN }), /doesn’t keep profiles/);
    const { status, data } = await ask('GET', '/profile', 'Ada');
    assert.equal(status, 503);
    assert.match(data.error, /doesn’t keep profiles/);
  }
});
