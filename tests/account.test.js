import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAccount } from '../src/net/account.js';
import { projectUrl } from '../src/net/address.js';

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
      const call = { url, path: url.split('/auth/v1')[1], method, headers, body: body && JSON.parse(body) };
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
  user: { id: 'u1', email: 'ada@mars.test', user_metadata: { display_name: 'Ada' } },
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

test('the address of the database works as well as the address of the project', async t => {
  for (const end of ['', '/', '/rest/v1', '/rest/v1/', '/auth/v1'])
    assert.equal(projectUrl(`https://x.supabase.co${end}`), 'https://x.supabase.co');
  assert.equal(projectUrl('http://localhost:54321'), 'http://localhost:54321');
  assert.equal(projectUrl(undefined), '');
  const { asked } = browser(t, () => [200, session(1)]);
  await createAccount({ ...config, supabaseUrl: 'https://x.supabase.co/rest/v1/' }).signIn(
    'a@b.c',
    'password',
  );
  assert.equal(asked[0].url, 'https://x.supabase.co/auth/v1/token?grant_type=password');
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

test('an unconfirmed email is remembered, and can be sent again after a wait', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: 1e12 });
  let reply = [200, { id: 'u1', email: 'ada@mars.test' }];
  const { asked } = browser(t, () => reply);
  const account = createAccount({ ...config, site: 'https://live.test' });
  await account.signUp('ada@mars.test', 'password', 'Ada');
  assert.equal(account.unconfirmed, 'ada@mars.test');
  assert.equal(account.resendIn, 60);
  assert.match(asked[0].path, /redirect_to=https%3A%2F%2Flive\.test%2F$/, 'links open the live site');

  t.mock.timers.tick(61_000);
  const later = createAccount(config);
  assert.equal(later.unconfirmed, 'ada@mars.test');
  assert.equal(later.resendIn, 0);
  await later.resend('ada@mars.test');
  assert.match(asked[1].path, /^\/resend\?redirect_to=https%3A%2F%2Fmars\.test%2F$/);
  assert.deepEqual(asked[1].body, { type: 'signup', email: 'ada@mars.test' });
  assert.equal(later.resendIn, 60);

  reply = [400, { error_code: 'email_not_confirmed' }];
  await assert.rejects(later.signIn('bo@mars.test', 'password'), { code: 'email_not_confirmed' });
  assert.equal(later.unconfirmed, 'bo@mars.test');
  assert.equal(later.resendIn, 0, 'nobody has sent this one yet');
  reply = [200, session(1)];
  await later.signIn('ada@mars.test', 'password');
  assert.equal(later.unconfirmed, null);
});

test('everyone has a lasting id, and listeners hear about sign-ins and names', async t => {
  const claims = Buffer.from(JSON.stringify({ sub: 'old-id' })).toString('base64url');
  const { asked, kept } = browser(t, ({ method }) => [200, method === 'PUT' ? {} : session(1)]);
  const until = Date.now() / 1000 + 3600;
  kept.set('ms-account', JSON.stringify({ access: `a.${claims}.c`, refresh: 'r', until, name: 'Ada' }));
  const account = createAccount(config);
  assert.equal(account.id, 'old-id', 'a sign-in from an older version');
  const heard = [];
  const stop = account.onChange(() => heard.push([account.id, account.name]));
  await account.rename('Ada L');
  assert.deepEqual(asked[0].body, { data: { display_name: 'Ada L' } });
  assert.equal(asked[0].method, 'PUT');
  account.signOut();
  await account.signIn('ada@mars.test', 'password');
  stop();
  account.signOut();
  assert.deepEqual(heard, [
    ['old-id', 'Ada L'],
    [null, undefined],
    ['u1', 'Ada'],
  ]);

  const guest = createAccount({ guests: true });
  guest.playAsGuest('Bo');
  await guest.rename('Captain Bo');
  assert.equal(guest.name, 'Captain Bo');
  assert.equal(guest.id, 'guest:bo', 'a new name is not a new person');
  assert.equal(await guest.token(), 'guest:Bo');
});

test('signing out during a refresh stays signed out', async t => {
  browser(t, () => [200, session(1, 0)]);
  const account = createAccount(config);
  await account.signIn('ada@mars.test', 'password');
  const token = account.token();
  account.signOut();
  await assert.rejects(token, /Sign in first/);
  assert.equal(account.signedIn, false);
});
