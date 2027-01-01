import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createProfileStore } from '../src/net/profile.js';
import { createServers, loadConfig } from '../src/net/servers.js';

function stub(t, name, value) {
  const before = Object.getOwnPropertyDescriptor(globalThis, name);
  Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
  t.after(() =>
    before ? Object.defineProperty(globalThis, name, before) : Reflect.deleteProperty(globalThis, name),
  );
}
function storage(t, { blocked = false } = {}) {
  const kept = new Map();
  const refuse = () => {
    throw new Error('blocked');
  };
  stub(t, 'localStorage', {
    getItem: blocked ? refuse : key => kept.get(key) ?? null,
    setItem: blocked ? refuse : (key, value) => kept.set(key, value),
    removeItem: key => kept.delete(key),
  });
  return kept;
}

function person(id) {
  const listeners = [];
  const account = {
    id,
    names: [],
    get signedIn() {
      return !!account.id;
    },
    token: async () => `token-${account.id}`,
    rename: async name => account.names.push(name),
    onChange: fn => listeners.push(fn),
    become(next) {
      account.id = next;
      for (const listener of listeners) listener();
    },
  };
  return account;
}
const lapRust = { key: 'lapRust', open: false, earned: false, hidden: false };
const view = (more = {}) => ({
  worn: 'companyWhite',
  developer: false,
  deeds: [],
  skins: [lapRust],
  ...more,
});

// Servers that keep a log and can be switched off.
function office() {
  const log = [];
  const answer = async (what, detail, { token }) => {
    log.push([what, detail, token]);
    if (servers.down) throw new Error('The co-op server isn’t answering.');
    if (servers.refuse?.(detail)) throw Object.assign(new Error('No.'), { refused: true });
    return what === 'report' ? { view: view(servers.view), fresh: servers.fresh ?? [] } : view(servers.view);
  };
  const servers = {
    log,
    down: false,
    profile: pass => answer('profile', null, pass),
    changeProfile: (change, pass) => answer('change', change, pass),
    report: (record, pass) => answer('report', record, pass),
    reports: () =>
      log.filter(([what]) => what === 'report').map(([, { run, kg }, token]) => [run, kg, token]),
  };
  return servers;
}
const settle = async () => {
  for (let i = 0; i < 30; i++) await Promise.resolve();
};
const record = (run, kg) => ({ run, kg });

test('a report goes out, and its fresh deeds are announced once', async t => {
  storage(t);
  const servers = office();
  const heard = [];
  const store = createProfileStore({ account: person('ada'), servers, onFresh: e => heard.push(...e) });
  await settle();
  assert.equal(store.view.worn, 'companyWhite');
  servers.fresh = ['lifetimeKilo', 'aKeyFromTheFuture'];
  assert.deepEqual(await store.report(record('w1', 1)), ['lifetimeKilo']);
  assert.deepEqual(await store.report(record('w1', 2)), []);
  await store.heard('lifetimeKilo');
  assert.equal(heard.length, 1);
  assert.equal(heard[0].kind, 'account');
  assert.equal(heard[0].name, 'One Kilo on the Record');
  assert.deepEqual(await store.report(null), []);
});

test('reports wait while the server is away, the latest one for each world', async t => {
  const kept = storage(t);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const servers = office();
  servers.down = true;
  const store = createProfileStore({ account: person('ada'), servers });
  await settle();
  assert.match(store.problem, /answering/);
  assert.equal(store.signedIn, true);
  await store.report(record('w1', 1));
  await store.report(record('w1', 5));
  await store.report(record('w2', 3));
  assert.equal(servers.reports().length, 0, 'it is waiting before trying again');
  assert.match(kept.get('ms-profile'), /"kg":5/);

  // Each wait is twice as long as the last: 5, 10, 20 seconds.
  const tries = [];
  for (let s = 1; s <= 36; s++) {
    const before = servers.log.length;
    t.mock.timers.tick(1000);
    await settle();
    if (servers.log.length > before) tries.push(s);
  }
  assert.deepEqual(tries, [5, 15, 35]);

  servers.down = false;
  t.mock.timers.tick(40_000);
  await settle();
  assert.deepEqual(servers.reports().slice(-2), [
    ['w1', 5, 'token-ada'],
    ['w2', 3, 'token-ada'],
  ]);
  assert.equal(store.problem, '');
  assert.deepEqual(JSON.parse(kept.get('ms-profile')).ada.reports, {});
});

test('one refused report does not hold up the rest', async t => {
  storage(t);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const servers = office();
  servers.down = true;
  const store = createProfileStore({ account: person('ada'), servers });
  await settle();
  store.report(record('bad', 1));
  store.report(record('good', 1));
  servers.down = false;
  servers.refuse = detail => detail?.run === 'bad';
  t.mock.timers.tick(5000);
  await settle();
  assert.deepEqual(
    servers.reports().map(([run]) => run),
    ['bad', 'good'],
  );
});

test('accounts are never mixed up', async t => {
  storage(t);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const servers = office();
  servers.down = true;
  servers.view = { worn: 'lapRust', developer: true };
  const account = person('ada');
  const store = createProfileStore({ account, servers });
  await settle();
  await store.report(record('w1', 9));
  servers.down = false;
  account.become('bo');
  await settle();
  assert.equal(servers.reports().length, 0, 'Ada’s work waits for Ada');
  assert.equal(store.skin, 'lapRust');

  account.become(null);
  assert.equal(store.signedIn, false);
  assert.equal(store.view, null);
  assert.equal(store.skin, null);
  // The world was still counting for Ada when this was asked for.
  await store.report(record('w2', 4), 'ada');
  assert.equal(servers.reports().length, 0);

  account.become('ada');
  await settle();
  assert.deepEqual(servers.reports(), [
    ['w1', 9, 'token-ada'],
    ['w2', 4, 'token-ada'],
  ]);

  // Somebody else signs in while an answer is on its way.
  const late = store.refresh();
  account.become('cy');
  servers.view = { worn: 'companyWhite' };
  await late;
  await settle();
  assert.equal(store.skin, 'companyWhite');
  assert.deepEqual([store.developer, store.tester], [false, false]);
});

test('the last known skin is worn while offline, even after a restart', async t => {
  storage(t);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const servers = office();
  servers.view = { worn: 'lapRust', developer: true, tester: true };
  createProfileStore({ account: person('ada'), servers });
  await settle();
  servers.down = true;
  const store = createProfileStore({ account: person('ada'), servers });
  await settle();
  assert.equal(store.view, null);
  assert.equal(store.skin, 'lapRust');
  assert.deepEqual([store.developer, store.tester], [true, true]);
});

test('a developer switches to a player’s view and back, alone and in a co-op world', async t => {
  storage(t);
  const servers = office();
  servers.view = { developer: true, mayDevelop: true };
  let world = null;
  const store = createProfileStore({ account: person('ada'), servers, session: () => world });
  await settle();
  assert.deepEqual([store.developer, store.mayDevelop], [true, true]);

  servers.view = { developer: false, mayDevelop: true };
  await store.seeAs(false);
  assert.deepEqual(servers.log.at(-1).slice(0, 2), ['change', { developerView: false }]);
  assert.deepEqual([store.developer, store.mayDevelop], [false, true]);

  const sent = [];
  world = {
    code: 'ABC',
    send: async (...message) => {
      sent.push(message);
      servers.view = { developer: true, mayDevelop: true };
    },
  };
  await store.seeAs(true);
  assert.deepEqual(sent, [['view', { developer: true }]]);
  assert.deepEqual([store.developer, store.mayDevelop], [true, true]);
});

test('blocked storage only loses what outlives the page', async t => {
  storage(t, { blocked: true });
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const servers = office();
  servers.down = true;
  const store = createProfileStore({ account: person('ada'), servers });
  await settle();
  await store.report(record('w1', 1));
  servers.down = false;
  t.mock.timers.tick(5000);
  await settle();
  assert.equal(servers.reports().length, 1);
});

test('skins and names go through the world being played, or straight to the account', async t => {
  storage(t);
  const servers = office();
  const account = person('ada');
  let world = null;
  const store = createProfileStore({ account, servers, session: () => world });
  await settle();
  let changes = 0;
  const stop = store.onChange(() => changes++);
  servers.view = { worn: 'lapRust', name: 'Ada L' };
  await store.wear('lapRust');
  assert.equal(store.view.worn, 'lapRust');
  assert.ok(changes);
  await store.rename('  Ada L ');
  assert.deepEqual(
    servers.log.filter(([what]) => what === 'change').map(([, wish]) => wish),
    [{ skin: 'lapRust' }, { name: 'Ada L' }],
  );
  assert.deepEqual(account.names, ['Ada L']);
  await assert.rejects(store.rename('  '), /Choose a name/);

  const orders = [];
  world = { code: '1ABC', send: async (...order) => orders.push(order) };
  const asked = servers.log.length;
  await store.wear('companyWhite');
  assert.equal(store.skin, 'companyWhite');
  assert.equal(servers.log.length, asked, 'the world’s server passes it on');
  await store.rename('Bo');
  assert.deepEqual(orders, [
    ['skin', { key: 'companyWhite' }],
    ['rename', { name: 'Bo' }],
  ]);
  world.send = async () => {
    throw new Error('That skin is still locked.');
  };
  await assert.rejects(store.wear('lapRust'), /locked/);
  assert.match(store.problem, /locked/);
  stop();
  const seen = changes;
  account.become(null);
  assert.equal(changes, seen);
  await assert.rejects(store.wear('lapRust'), /Sign in first/);
});

test('a world achievement names the skin it opens, until the account has it', async t => {
  storage(t);
  const servers = office();
  const store = createProfileStore({ account: person('ada'), servers });
  assert.equal(store.opens('lap'), '', 'nobody knows yet');
  await settle();
  assert.equal(store.opens('lap'), 'Lap rust');
  assert.equal(store.opens('firstSweep'), '');
  servers.view = { skins: [{ ...lapRust, earned: true }] };
  await store.refresh();
  assert.equal(store.opens('lap'), '');
});

/* Finding the servers */

const reply = (data, status = 200) => ({ ok: status < 400, status, json: async () => data });
const packed = { site: 'https://mars.test', servers: [{ id: '1', url: '/s1' }], supabaseUrl: 'packed' };
function page(t, href, answer) {
  const asked = [];
  stub(t, 'location', new URL(href));
  stub(t, 'fetch', async (url, options = {}) => {
    asked.push({ url: String(url), ...options });
    return answer(String(url), options);
  });
  return asked;
}

test('the Windows app takes its config from the live site, with addresses that work there', async t => {
  page(t, 'http://tauri.localhost/', url =>
    reply(
      url === 'config.json'
        ? packed
        : {
            servers: [
              { id: '1', url: '/s1' },
              { id: '2', url: '/s2' },
            ],
            supabaseUrl: 'live',
          },
    ),
  );
  const config = await loadConfig();
  assert.equal(config.site, 'https://mars.test');
  assert.equal(config.supabaseUrl, 'live');
  assert.deepEqual(
    config.servers.map(({ url }) => url),
    ['https://mars.test/s1', 'https://mars.test/s2'],
  );
  assert.equal(createServers(config.servers, {}).socketFor('2ABCDE'), 'wss://mars.test/s2/play');
});

test('offline, the Windows app goes by its own copy, or plays alone', async t => {
  let own = packed;
  const asked = page(t, 'http://tauri.localhost/', url => {
    if (url === 'config.json') return reply(own);
    throw new TypeError('fetch failed');
  });
  const config = await loadConfig();
  assert.equal(config.supabaseUrl, 'packed');
  assert.equal(config.servers[0].url, 'https://mars.test/s1');
  assert.ok(asked[1].signal, 'it does not wait for ever');
  own = { site: 'https://mars.test' };
  assert.equal(await loadConfig(), null);
});

test('the website asks nobody else, and keeps its short addresses', async t => {
  const asked = page(t, 'https://mars.test/', () => reply(packed));
  const config = await loadConfig();
  assert.equal(asked.length, 1);
  assert.equal(config.servers[0].url, '/s1');
  assert.equal(createServers(config.servers, {}).socketFor('1ABCDE'), 'wss://mars.test/s1/play');
});

test('a profile request tries the next server when one is down, but takes no for an answer', async t => {
  let first = () => reply({}, 502);
  const asked = page(t, 'https://mars.test/', url =>
    url.includes('/s1/') ? first() : reply({ worn: 'companyWhite' }),
  );
  const servers = createServers(
    [
      { id: '1', url: '/s1' },
      { id: '2', url: '/s2' },
    ],
    { token: async () => 'not this one' },
  );
  assert.equal((await servers.profile({ token: 'mine' })).worn, 'companyWhite');
  assert.deepEqual(
    asked.map(({ url }) => url),
    ['https://mars.test/s1/profile', 'https://mars.test/s2/profile'],
  );
  assert.equal(asked[1].headers.Authorization, 'Bearer mine');

  asked.length = 0;
  await servers.report({ run: 'w1' }, { token: 'mine', near: '2ABCDE' });
  assert.equal(asked[0].url, 'https://mars.test/s2/profile/report');
  assert.deepEqual(JSON.parse(asked[0].body), { record: { run: 'w1' } });

  asked.length = 0;
  first = () => reply({ error: 'That skin is still locked.' }, 400);
  await assert.rejects(servers.changeProfile({ skin: 'lapRust' }, { token: 'mine' }), {
    message: 'That skin is still locked.',
    refused: true,
  });
  assert.equal(asked.length, 1);
});
