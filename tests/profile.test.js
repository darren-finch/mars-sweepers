import assert from 'node:assert/strict';
import http from 'node:http';
import { test } from 'node:test';
import { createProfiles, isSecretKey, keyHeaders } from '../server/profiles.js';
import {
  cleanRecord,
  emptyProfile,
  mayEmote,
  mayWear,
  setDeveloperView,
  measure,
  mergeRecord,
  profileView,
  settle,
  wornBy,
  wheelOf,
} from '../server/progress.js';
import { ACCOUNT, ACCOUNT_ACHIEVEMENTS } from '../src/data/account.js';
import { ACHIEVEMENTS } from '../src/data/achievements.js';
import { PROFILES } from '../src/data/coop.js';
import { PERCENT } from '../src/data/percent.js';
import { PLANETS } from '../src/data/planet.js';
import { EMOTE_KEYS, REWARD_EMOTES } from '../src/data/emotes.js';
import { DEVELOPER, PLAIN, SKINS } from '../src/data/skins.js';

const deed = key => ACCOUNT_ACHIEVEMENTS.find(row => row.key === key);
const badgesFor = size =>
  ACHIEVEMENTS.filter(row => row.size === undefined || row.size === size).map(row => row.key);
let runs = 0;
const record = (more = {}) => ({
  run: `run-${++runs}`,
  size: 0,
  seconds: 0,
  kg: 0,
  regions: 0,
  weather: 0,
  dusts: [],
  senior: 0,
  earned: [],
  mystery: {},
  ...more,
});
function account(...reports) {
  const profile = emptyProfile({ id: 'u1', name: 'Ada' });
  for (const [report, extras] of reports) mergeRecord(profile, report, extras);
  return profile;
}
const shown = (profile, key) => profileView(profile).deeds.find(row => row.key === key);
const skin = (profile, key) => profileView(profile).skins.find(row => row.key === key);

test('each question about an account counts the right thing', () => {
  const profile = account(
    [
      record({
        kg: 5,
        seconds: 60,
        regions: 3,
        weather: 2,
        dusts: [1, 2],
        earned: ['foundry', 'westOnline'],
      }),
    ],
    [record({ size: 1, kg: 7, senior: 1, dusts: [2, 5], earned: ['foundry', 'eastOnline', 'vaultOnline'] })],
    [record({ size: 1, senior: 1, regions: 40, mystery: { oneColleague: 12 } }), { coop: true, crew: 3 }],
    [record({ regions: 2, earned: ['foundry'], mystery: { oneColleague: 30 } }), { coop: true, host: true }],
  );
  const answers = [
    [['signedIn'], 1],
    [['worlds'], 4],
    [['renamed'], 0],
    [['crew'], 3],
    [['total', 'kg'], 12],
    [['total', 'seconds'], 60],
    [['total', 'regions'], 45],
    [['total', 'weather'], 2],
    [['earned', 'foundry'], 1],
    [['earned', 'quarry'], 0],
    [['senior', 0], 0],
    [['senior', 1], 1],
    [['seniorSizes'], 1],
    [['badges'], 4],
    [['dusts'], 3],
    [['earnedTogether', ['westOnline', 'eastOnline', 'vaultOnline']], 2],
    [['coopRegions'], 42],
    [['hosted', 'foundry'], 1],
    [['crewClean'], 0],
    [['mystery', 'oneColleague'], 30],
  ];
  for (const [ask, expected] of answers) assert.equal(measure(profile, ask), expected, `${ask}`);
  const kinds = new Set(ACCOUNT_ACHIEVEMENTS.map(row => row.ask[0]));
  assert.deepEqual(
    [...kinds].filter(kind => !answers.some(([ask]) => ask[0] === kind)),
    [],
  );
  assert.throws(() => measure(profile, ['constructor']), /can ask/);
  mergeRecord(profile, record({ size: 2, earned: ['spotlessLarge'] }));
  assert.equal(measure(profile, ['crewClean']), 0, 'a planet cleaned alone');
  mergeRecord(profile, record({ size: 2, earned: ['spotlessLarge'] }), { coop: true });
  assert.equal(measure(profile, ['crewClean']), 1);
});

test('every account achievement can be earned, and only once', () => {
  const mystery = Object.fromEntries(ACCOUNT_ACHIEVEMENTS.filter(r => r.gates).map(r => [r.key, r.n]));
  const everything = PLANETS.map((_, size) =>
    record({
      size,
      seconds: 4e5,
      kg: 5e6,
      regions: 20_000,
      weather: 60,
      dusts: [1, 2, 3, 4, 5],
      senior: 1,
      earned: badgesFor(size),
      mystery,
    }),
  );
  const profile = account(...everything.map(row => [row, { coop: true, host: true, crew: 4 }]));
  profile.stats.renamed = 1;
  const fresh = settle(profile, 5);
  assert.deepEqual(fresh.toSorted(), ACCOUNT_ACHIEVEMENTS.map(row => row.key).toSorted());
  assert.equal(profile.earned.fullCabinet, 5);
  assert.deepEqual(settle(profile, 9), []);
  assert.equal(profile.stats.deeds, ACCOUNT_ACHIEVEMENTS.length);
  assert.equal(profile.stats.renamed, 1, 'settling keeps what only the account knows');
  assert.ok(profileView(profile).skins.every(row => row.open === (row.key !== DEVELOPER)));

  profile.worlds = Object.fromEntries(Object.entries(profile.worlds).slice(0, 2));
  profile.earned = {};
  assert.ok(!settle(profile, 5).includes('fullCabinet'), 'the full cabinet needs all three sizes');
});

test('a new account has a badge, white cloth and nothing else', () => {
  const profile = account();
  assert.deepEqual(settle(profile, 1), ['clockedIn']);
  assert.deepEqual(settle(profile, 2), []);
  assert.deepEqual(profile.earned, { clockedIn: 1 });
  assert.equal(wornBy(profile), PLAIN);
});

test('mysteries stay secret until their gates open, and the deed may come first', () => {
  const profile = account([record({ run: 'a', mystery: { oneColleague: 50, coldCoffee: 1 } })]);
  assert.ok(!settle(profile, 1).includes('oneColleague'));
  assert.deepEqual(shown(profile, 'oneColleague'), {
    key: 'oneColleague',
    now: 0,
    n: 50,
    done: false,
    hidden: true,
  });
  mergeRecord(profile, record({ run: 'a', earned: ['crumb'] }));
  assert.equal(shown(profile, 'oneColleague').hidden, false);
  assert.equal(shown(profile, 'oneColleague').now, 50);
  assert.deepEqual(settle(profile, 2), ['oneColleague']);

  // Two gates, one of which is any of three.
  const late = account([record({ run: 'b', earned: ['beltPlanet'], mystery: { lateBelt: 100 } })]);
  settle(late, 1);
  assert.equal(shown(late, 'lateBelt').hidden, true);
  assert.deepEqual([skin(late, 'beltPlanet').hidden, skin(late, 'beltPlanet').open], [true, false]);
  mergeRecord(late, record({ size: 1, senior: 1 }));
  assert.ok(settle(late, 2).includes('seniorMedium'), 'an account achievement opens the gate');
  assert.equal(shown(late, 'lateBelt').now, 100);
  assert.deepEqual([skin(late, 'beltPlanet').hidden, skin(late, 'beltPlanet').open], [false, false]);
  mergeRecord(late, record({ run: 'b', mystery: { lateBelt: 1e9 } }));
  assert.deepEqual(settle(late, 3), ['lateBelt']);
  assert.ok(mayWear(late, 'beltPlanet'));
});

test('an award that opens a gate is followed at once', () => {
  const profile = account([
    record({ size: 2, senior: 1, earned: ['beltPlanet'], mystery: { lateBelt: deed('lateBelt').n } }),
  ]);
  const fresh = settle(profile, 1);
  assert.ok(fresh.includes('seniorLarge') && fresh.includes('lateBelt'));
});

test('skins follow their achievements, and developers may try them all', () => {
  const profile = account([record({ kg: 2, earned: ['lap', 'spotlessSmall'] })]);
  settle(profile, 1);
  for (const key of ['firstBroom', 'lapRust', 'smallWarden']) assert.ok(mayWear(profile, key), key);
  for (const key of ['mediumWarden', 'quarryGrit', DEVELOPER, 'nothing', '__proto__', null, undefined, {}])
    assert.equal(mayWear(profile, key), false, String(key));

  profile.worn_skin = 'largeLegend';
  assert.equal(wornBy(profile), PLAIN);
  profile.is_developer = true;
  const before = structuredClone(profile.earned);
  assert.equal(wornBy(profile), 'largeLegend');
  assert.ok(Object.keys(SKINS).every(key => mayWear(profile, key)));
  const view = profileView(profile);
  assert.ok(view.developer);
  assert.ok(view.skins.every(row => row.open && !row.hidden));
  assert.ok(view.deeds.every(row => !row.hidden));
  assert.equal(skin(profile, 'largeLegend').earned, false, 'trying is not earning');
  assert.equal(skin(profile, DEVELOPER).earned, false);
  settle(profile, 2);
  assert.deepEqual(profile.earned, before);
  profile.is_developer = false;
  assert.equal(wornBy(profile), PLAIN);
  profile.worn_skin = 'gone';
  assert.equal(wornBy(profile), PLAIN);
});

test('a developer can look at the game as a player, and go back', () => {
  const profile = account([record({ kg: 2 })]);
  settle(profile, 1);
  const plain = profileView(profile);
  assert.throws(() => setDeveloperView(profile, true), /Only developers/);
  assert.throws(() => setDeveloperView(profile, false), /Only developers/);

  profile.is_developer = true;
  profile.worn_skin = DEVELOPER;
  const full = profileView(profile);
  assert.ok(full.developer && full.mayDevelop);
  setDeveloperView(profile, false);
  // Exactly what the same account would be told if it were not a developer's.
  assert.deepEqual(profileView(profile), { ...plain, mayDevelop: true });
  assert.equal(mayWear(profile, DEVELOPER), false);
  assert.ok(!EMOTE_KEYS.every(key => mayEmote(profile, key)));
  // What was worn comes back too.
  setDeveloperView(profile, true);
  assert.deepEqual(profileView(profile), full);
});

test('a tester gets the developer skin and a tag, and earns the rest', () => {
  const profile = account([record({ kg: 2 })]);
  settle(profile, 1);
  const plain = profileView(profile);
  profile.is_tester = true;
  const view = profileView(profile);
  assert.deepEqual([view.tester, view.developer, view.mayDevelop], [true, false, false]);
  assert.ok(mayWear(profile, DEVELOPER));
  // Nothing else is any different, down to the secrets.
  const skins = plain.skins.map(row => (row.key === DEVELOPER ? { ...row, open: true } : row));
  const emotes = plain.emotes.map(row =>
    REWARD_EMOTES.includes(row.key) ? { ...row, open: true, earned: true } : row,
  );
  assert.deepEqual(view, { ...plain, tester: true, skins, emotes, wheel: wheelOf(profile) });
  assert.throws(() => setDeveloperView(profile, true), /Only developers/);

  // A developer with both flags is a developer, and as a player is only a player.
  profile.is_developer = true;
  assert.deepEqual([profileView(profile).developer, profileView(profile).tester], [true, false]);
  setDeveloperView(profile, false);
  assert.deepEqual(profileView(profile), { ...plain, mayDevelop: true });

  profile.is_developer = profile.is_tester = false;
  profile.worn_skin = DEVELOPER;
  assert.equal(wornBy(profile), PLAIN, 'taken away again');
});

test('sending a report twice, or late, changes nothing', () => {
  const early = record({ run: 'a', kg: 5, dusts: [1], earned: ['lap'], mystery: { quietSol: 10 } });
  const late = record({ run: 'a', kg: 9, seconds: 4, dusts: [2], earned: ['crumb'], senior: 1 });
  const profile = emptyProfile({ id: 'u1' });
  assert.ok(mergeRecord(profile, early));
  assert.ok(mergeRecord(profile, late));
  const once = structuredClone(profile);
  assert.equal(mergeRecord(profile, late), false);
  assert.equal(mergeRecord(profile, early), false);
  assert.deepEqual(profile, once);
  assert.deepEqual(Object.keys(profile.worlds), ['solo:a']);
  assert.equal(profile.worlds['solo:a'].kg, 9);
  assert.equal(mergeRecord(profile, record({ run: 'a', size: 1, kg: 1e6 })), false, 'planets do not grow');
  mergeRecord(profile, early, { coop: true, crew: 2 });
  mergeRecord(profile, early, { coop: true, host: true, crew: 1 });
  assert.deepEqual(
    { ...profile.worlds['coop:a'], mystery: 0, earned: 0, dusts: 0 },
    { ...cleanRecord(early), mystery: 0, earned: 0, dusts: 0, coop: true, host: true, crew: 2 },
  );
});

test('nonsense and lies are cut down to size', () => {
  const bad = [null, 7, 'x', [], {}, { run: 'a' }, { run: 'a', size: 3 }, { run: 'a', size: '0' }];
  bad.push(
    { run: '', size: 0 },
    { run: 'a b', size: 0 },
    { run: 'x'.repeat(65), size: 0 },
    { run: 5, size: 0 },
  );
  for (const raw of bad) assert.equal(cleanRecord(raw), null, JSON.stringify(raw));

  const raw = JSON.parse(`{"run":"__proto__","size":0,"seconds":1e300,"kg":1e300,"regions":1e300,"weather":-4,
    "dusts":[1,1,0,6,"2",null],"senior":"yes","earned":["lap","lap","spotlessLarge","__proto__",{"a":1},"clockedIn"],
    "mystery":{"quietSol":1e9,"coldCoffee":-1,"lap":1,"__proto__":{"x":1},"constructor":5},
    "coop":true,"host":true,"crew":4,"extra":{"a":1}}`);
  const clean = cleanRecord(raw);
  assert.equal(clean.regions, 10 * PLANETS[0].F ** 2 + 2);
  assert.ok(clean.kg < 2e7 && clean.seconds < 1e8);
  assert.equal(clean.weather, 0);
  assert.deepEqual(clean.dusts, [1]);
  assert.equal(clean.senior, 0);
  assert.deepEqual(clean.earned, ['lap']);
  assert.deepEqual(clean.mystery, { quietSol: deed('quietSol').n });
  for (const key of ['coop', 'host', 'crew', 'extra']) assert.ok(!(key in clean), key);
  assert.deepEqual(cleanRecord(clean), clean, 'cleaning twice is the same');
  const odd = cleanRecord({ run: 'a', size: 1, kg: NaN, seconds: '5', dusts: 'x', earned: 4, mystery: [] });
  assert.deepEqual([odd.kg, odd.seconds, odd.dusts, odd.earned, odd.mystery], [0, 0, [], [], {}]);

  const profile = account([raw]);
  settle(profile, 1);
  assert.equal({}.x, undefined);
  assert.ok(!('crewOfTwo' in profile.earned) && !('hostsBroom' in profile.earned));
});

test('an account remembers only so many worlds', () => {
  const profile = emptyProfile({ id: 'u1' });
  for (let i = 0; i < ACCOUNT.worlds; i++) assert.ok(mergeRecord(profile, record({ run: `w${i}` })));
  assert.equal(mergeRecord(profile, record({ run: 'more' })), false);
  assert.ok(mergeRecord(profile, record({ run: 'w3', kg: 4 })), 'the known ones still count');
  assert.equal(Object.keys(profile.worlds).length, ACCOUNT.worlds);
});

test('the page gets the whole account in one shape', () => {
  const profile = account([
    record({ kg: 40, seconds: 5, regions: 2, senior: 1, earned: ['oneSmall', 'lap'] }),
  ]);
  settle(profile, 1);
  const view = profileView(profile);
  assert.deepEqual(Object.keys(view), [
    'id',
    'name',
    'developer',
    'mayDevelop',
    'tester',
    'worn',
    'stats',
    'deeds',
    'badges',
    'skins',
    'emotes',
    'wheel',
  ]);
  assert.deepEqual(view.stats, {
    seconds: 5,
    kg: 40,
    regions: 2,
    worlds: 1,
    seniorSmall: 1,
    seniorMedium: 0,
    seniorLarge: 0,
    badges: 2,
    deeds: 5,
  });
  assert.deepEqual(view.badges.toSorted(), ['lap', 'oneSmall']);
  assert.deepEqual(
    view.deeds.map(row => row.key),
    ACCOUNT_ACHIEVEMENTS.map(row => row.key),
  );
  assert.equal(view.skins.length, 26);
  assert.equal(shown(profile, 'fullCabinet').n, ACHIEVEMENTS.length);
  assert.deepEqual(shown(profile, 'tenTonnes'), {
    key: 'tenTonnes',
    now: 40,
    n: 10_000,
    done: false,
    hidden: false,
  });
  assert.deepEqual(JSON.parse(JSON.stringify(view)), view);
  assert.equal(PERCENT.length, 18);
});

/* The store */

const SECRET = 'sb_secret_test';
const jwt = role => `x.${Buffer.from(JSON.stringify({ role })).toString('base64url')}.y`;
// The table service, as far as the store can tell. Like the real one it gives back
// the keys of a JSON column in its own order.
async function tableService(t) {
  const rows = new Map();
  const seen = [];
  const sorted = value =>
    value && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(
          Object.keys(value)
            .sort()
            .map(key => [key, sorted(value[key])]),
        )
      : value;
  const service = { rows, seen, before: null, broken: false };
  const server = http.createServer(async (req, res) => {
    let text = '';
    for await (const part of req) text += part;
    const body = text ? JSON.parse(text) : null;
    const { pathname, searchParams } = new URL(req.url, 'http://x');
    const { apikey, authorization, prefer = '' } = req.headers;
    seen.push({ method: req.method, body, apikey, authorization });
    const reply = (status, value) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(sorted(value)));
    };
    if (service.broken) return reply(500, { message: 'Ada@example.com fell over' });
    if (pathname !== '/rest/v1/profiles' || (apikey !== SECRET && authorization !== `Bearer ${apikey}`))
      return reply(401, { code: 'PGRST301' });
    service.before?.(req.method);
    const wanted = name => searchParams.get(name)?.replace(/^eq\./, '');
    if (req.method === 'POST') {
      assert.match(prefer, /resolution=ignore-duplicates/);
      if (rows.has(body.id)) return reply(200, []);
      rows.set(body.id, { is_developer: false, steam_id: null, created_at: 'now', ...body });
      return reply(201, [rows.get(body.id)]);
    }
    const row = rows.get(wanted('id'));
    if (req.method === 'GET') return reply(200, row ? [row] : []);
    if (!row || (wanted('version') !== undefined && +wanted('version') !== row.version))
      return reply(200, []);
    assert.match(prefer, /return=representation/);
    Object.assign(row, body);
    reply(200, [row]);
  });
  await new Promise(done => server.listen(0, done));
  t.after(() => server.close());
  service.url = `http://localhost:${server.address().port}`;
  return service;
}
const ada = { account: 'u1', name: 'Ada' };

test('a profile is opened once and written only when something changed', async t => {
  const service = await tableService(t);
  const store = createProfiles({ url: `${service.url}/`, serviceKey: SECRET });
  const first = await store.change(ada);
  assert.deepEqual(first.fresh, ['clockedIn']);
  assert.equal(first.profile.display_name, 'Ada');
  assert.equal(service.rows.size, 1);
  await store.change(ada, profile => mergeRecord(profile, record({ run: 'a', kg: 3, earned: ['lap'] })));
  const row = service.rows.get('u1');
  assert.equal(row.version, 1);
  assert.equal(row.worlds['solo:a'].kg, 3);
  const writes = () => service.seen.filter(({ method }) => method !== 'GET').length;
  const before = writes();
  await store.change(ada, profile => mergeRecord(profile, record({ run: 'a', kg: 2 })));
  assert.deepEqual((await store.change(ada)).fresh, []);
  assert.equal(writes(), before, 'nothing new, nothing written');

  // The owner ticks the box by hand. No write from here may ever untick it.
  row.is_developer = row.is_tester = true;
  const { profile } = await store.change(ada, profile => (profile.worn_skin = 'largeLegend'));
  assert.ok(profile.is_developer && profile.is_tester);
  for (const { body } of service.seen)
    assert.ok(!body || !['is_developer', 'is_tester', 'steam_id'].some(key => key in body));
});

test('two servers changing one profile both get their way', async t => {
  const service = await tableService(t);
  const [one, two] = [0, 1].map(() => createProfiles({ url: service.url, serviceKey: SECRET }));
  // Both open the same new account at once.
  await Promise.all([one.change(ada), two.change(ada)]);
  await Promise.all([
    one.change(ada, profile => mergeRecord(profile, record({ run: 'a', kg: 1 }))),
    two.change(ada, profile => mergeRecord(profile, record({ run: 'b', kg: 1 }))),
    one.change(ada, profile => mergeRecord(profile, record({ run: 'c', kg: 1 }))),
  ]);
  assert.deepEqual(Object.keys(service.rows.get('u1').worlds).toSorted(), ['solo:a', 'solo:b', 'solo:c']);

  // A write that is always beaten to it gives up with a sentence.
  service.before = method => method === 'PATCH' && service.rows.get('u1').version++;
  await assert.rejects(
    one.change(ada, profile => mergeRecord(profile, record())),
    error => error.status === 503 && error.constructor === Error,
  );
  // Beaten once, it reads again and keeps both changes.
  let beaten = false;
  service.before = method => {
    if (method !== 'PATCH' || beaten) return;
    beaten = true;
    Object.assign(service.rows.get('u1'), { version: 99, display_name: 'Zed' });
  };
  const { profile } = await one.change(ada, profile => mergeRecord(profile, record({ run: 'd', kg: 1 })));
  assert.equal(profile.display_name, 'Zed');
  assert.equal(profile.version, 100);
  assert.ok(profile.worlds['solo:d']);
});

test('each kind of key goes where it belongs', async t => {
  assert.deepEqual(keyHeaders(SECRET), { apikey: SECRET });
  const old = jwt('service_role');
  assert.deepEqual(keyHeaders(old), { apikey: old, Authorization: `Bearer ${old}` });
  assert.ok(isSecretKey(SECRET) && isSecretKey(old));
  for (const key of ['sb_publishable_x', jwt('anon'), 'nonsense', '']) assert.ok(!isSecretKey(key), key);
  const service = await tableService(t);
  for (const serviceKey of [SECRET, old]) await createProfiles({ url: service.url, serviceKey }).change(ada);
  assert.equal(service.seen[0].authorization, undefined);
  assert.equal(service.seen.at(-1).authorization, `Bearer ${old}`);
});

test('a silent table is a sentence for the player and a nameless line in the log', async t => {
  const service = await tableService(t);
  service.broken = true;
  const lines = [];
  t.mock.method(console, 'error', (...args) => lines.push(args.join(' ')));
  t.mock.method(console, 'warn', () => {});
  const store = createProfiles({ url: service.url, serviceKey: SECRET });
  for (let i = 0; i < 3; i++) await assert.rejects(store.change(ada), /isn’t answering/);
  assert.equal(lines.length, 1);
  assert.doesNotMatch(lines[0], /Ada|example|u1/);

  for (const serviceKey of ['', 'sb_publishable_x']) {
    const none = createProfiles({ url: service.url, serviceKey });
    assert.equal(none.ready, false);
    await assert.rejects(none.change(ada), error => error.status === 503);
  }
});

test('guests get the same store, in memory', async () => {
  const boss = { ...emptyProfile({ id: 'guest:bo', name: 'Bo' }), is_developer: true, worn_skin: DEVELOPER };
  const store = createProfiles({ guests: true, rows: [boss] });
  assert.equal(wornBy((await store.change({ account: 'guest:bo', name: 'Bo' })).profile), DEVELOPER);
  const asked = Array.from({ length: PROFILES.waiting + 1 }, (_, i) =>
    store.change(ada, profile => mergeRecord(profile, record({ run: `r${i}` }))),
  );
  const done = await Promise.allSettled(asked);
  assert.equal(done.filter(({ status }) => status === 'rejected').length, 1, 'one too many at once');
  await store.idle();
  assert.equal(store.busy('u1'), false);
  const { profile } = await store.change(ada);
  assert.equal(Object.keys(profile.worlds).length, PROFILES.waiting);
  await assert.rejects(
    store.change(ada, profile => {
      profile.display_name = 'Nobody';
      throw new Error('No.');
    }),
    /No\./,
  );
  assert.equal((await store.change(ada)).profile.display_name, 'Ada');
});
