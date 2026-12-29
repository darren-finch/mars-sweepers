import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAccount } from '../src/net/account.js';

// Supabase's sign-in service, as far as the page can tell, and a browser to ask it.
function browser(t, answer, hash = '') {
  const kept = new Map();
  const asked = [];
  const stand = {
    localStorage: {
      getItem: key => kept.get(key) ?? null,
      setItem: (key, value) => kept.set(key, value),
      removeItem: key => kept.delete(key),
    },
    location: { origin: 'https://mars.test', pathname: '/', search: '', hash },
    history: { replaceState: () => (stand.location.hash = '') },
    async fetch(url, { method, headers, body }) {
      const call = { path: url.split('/auth/v1')[1], method, headers, body: body && JSON.parse(body) };
      asked.push(call);
      const [status, data] = answer(call);
      return { ok: status < 400, status, json: async () => data };
    },
  };
  for (const [name, value] of Object.entries(stand)) {
    const before = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
    t.after(() =>
      before ? Object.defineProperty(globalThis, name, before) : Reflect.deleteProperty(globalThis, name),
    );
  }
  return { asked, kept };
}
const config = { supabaseUrl: 'https://x.supabase.co/', supabaseKey: 'public' };
const session = (n, expires_in = 3600) => ({
  access_token: `access${n}`,
  refresh_token: `refresh${n}`,
  expires_in,
  user: { email: 'ada@mars.test', user_metadata: { display_name: 'Ada' } },
});

test('signing in lasts across visits and refreshes once when it runs low', async t => {
  let n = 0;
  const { asked, kept } = browser(t, () => [200, session(++n, n === 1 ? 30 : 3600)]);
  const account = createAccount(config);
  assert.equal(account.signedIn, false);
  await account.signIn('ada@mars.test', 'password');
  assert.equal(asked[0].path, '/token?grant_type=password');
  assert.equal(asked[0].headers.apikey, 'public');
  assert.equal(account.name, 'Ada');

  const again = createAccount(config);
  assert.equal(again.signedIn, true);
  assert.deepEqual(await Promise.all([again.token(), again.token()]), ['access2', 'access2']);
  assert.equal(asked.length, 2, 'a refresh code works only once');
  assert.equal(asked[1].body.refresh_token, 'refresh1');
  again.signOut();
  assert.equal(kept.size, 0);
  await assert.rejects(again.token(), /Sign in first/);
});

test('problems read as sentences, and a lost network does not sign anyone out', async t => {
  let reply = [400, { error_code: 'invalid_credentials', msg: 'Invalid login credentials' }];
  browser(t, () => {
    if (!reply) throw new TypeError('fetch failed');
    return reply;
  });
  const account = createAccount(config);
  await assert.rejects(account.signIn('a@b.c', 'nope'), /don’t match/);
  reply = [200, session(1, 0)];
  await account.signIn('a@b.c', 'password');
  reply = null;
  await assert.rejects(account.token(), /can’t be reached/);
  assert.equal(account.signedIn, true);
  reply = [400, { error_code: 'refresh_token_not_found' }];
  await assert.rejects(account.token(), /Sign in again/);
  assert.equal(account.signedIn, false);
});

test('a new account waits for its email, and the link signs it in', async t => {
  const { asked } = browser(t, ({ path }) =>
    path === '/user' ? [200, session(1).user] : [200, { id: 'u1', email: 'ada@mars.test' }],
  );
  const account = createAccount(config);
  assert.equal(await account.signUp('ada@mars.test', 'password', 'Ada'), false);
  assert.equal(asked[0].body.data.display_name, 'Ada');
  assert.match(asked[0].path, /redirect_to=https%3A%2F%2Fmars\.test%2F/);
  assert.equal(await account.returnFromEmail(), null);
  globalThis.location.hash = '#access_token=a&refresh_token=r&expires_in=3600&type=recovery';
  assert.equal(await account.returnFromEmail(), 'recovery');
  assert.equal(globalThis.location.hash, '', 'the sign-in is taken out of the address bar');
  assert.equal(account.name, 'Ada');
  assert.equal(await account.token(), 'a');
});

test('guests and accounts are never mistaken for each other', async t => {
  browser(t, () => [200, {}]);
  const guest = createAccount({ guests: true });
  guest.playAsGuest('Bo');
  assert.equal(await guest.token(), 'guest:Bo');
  assert.equal(createAccount(config).signedIn, false);
});
