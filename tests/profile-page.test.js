// What the Profile page says and in what order. The drawing is checked by eye.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ACHIEVEMENTS } from '../src/data/achievements.js';
import { ACCOUNT_ACHIEVEMENTS } from '../src/data/account.js';
import { EMOTE_KEYS, EMOTES } from '../src/data/emotes.js';
import { SKINS } from '../src/data/skins.js';
import { emptyProfile, mergeRecord, profileView, settle } from '../server/progress.js';
import {
  accountGroups,
  emoteGroups,
  emoteUnlock,
  lifetimeRows,
  SECRET,
  SKIN_KEYS,
  skinCards,
  tally,
  timeText,
  unlockOf,
  worldGroups,
  worldRule,
} from '../src/ui/profile-text.js';
import { milestoneText } from '../src/ui/goal.js';
import { mayTest } from '../src/ui/testing-panel.js';

const record = more => ({
  run: 'first',
  size: 0,
  seconds: 3700,
  kg: 12345.6,
  regions: 12,
  weather: 0,
  dusts: [1],
  senior: 0,
  earned: ['firstSweep', 'cleanSlate'],
  mystery: { fiveWeathers: 2 },
  ...more,
});
function viewOf(more, { developer = false, tester = false } = {}) {
  const profile = { ...emptyProfile({ id: 'a', name: 'Finch' }), is_developer: developer, is_tester: tester };
  mergeRecord(profile, record(more));
  settle(profile, 1);
  return profileView(profile);
}
const mysteries = ACCOUNT_ACHIEVEMENTS.filter(row => row.gates);
const rowsOf = groups => groups.flatMap(group => group.rows);

test('everyone sees 26 skins, and the one for playtesters last until they have it', () => {
  const cards = skinCards(viewOf());
  assert.equal(cards.length, 26);
  assert.deepEqual(
    cards.map(card => SKIN_KEYS[card.index]),
    [...SKIN_KEYS.filter(key => key !== 'developer'), 'developer'],
  );
  const reward = cards.at(-1);
  assert.ok(reward.outline && !reward.open);
  assert.ok(reward.unlock.link);
  assert.match(reward.unlock.rule, /\b25\b/);
  const own = skinCards(viewOf({}, { developer: true }));
  assert.equal(own.length, 26);
  assert.equal(own[0].name, SKINS.developer.name);
  assert.ok(own.every(card => card.open && !card.hidden));
});

test('a tester sees the developer skin first, and the rest as any player does', () => {
  const cards = skinCards(viewOf({}, { tester: true }));
  assert.equal(cards[0].name, SKINS.developer.name);
  assert.ok(cards[0].open && !cards[0].trying);
  assert.equal(cards[0].unlock, null);
  assert.ok(!cards[0].outline);
  assert.deepEqual(cards.slice(1), skinCards(viewOf()).slice(0, -1));
});

test('everyone is shown the emotes for playtesters, in gray until they have them', () => {
  const cardsOf = view => emoteGroups(view).at(-1).cards;
  const locked = cardsOf(viewOf());
  assert.deepEqual(
    locked.map(({ name }) => name),
    ['Closed as Fixed', 'Merge Conflict', 'Out of Bounds'],
  );
  assert.ok(locked.every(({ gray, open, unlock, about }) => gray && !open && unlock.link && about));
  const mine = cardsOf(viewOf({}, { tester: true }));
  assert.ok(mine.every(({ gray, open, unlock }) => !gray && open && !unlock));
});

test('testing worlds are for testers, and for developers until they look as a player', t => {
  const before = Object.getOwnPropertyDescriptor(globalThis, 'location');
  t.after(() =>
    before
      ? Object.defineProperty(globalThis, 'location', before)
      : Reflect.deleteProperty(globalThis, 'location'),
  );
  const at = (hostname, search = '') =>
    Object.defineProperty(globalThis, 'location', { configurable: true, value: { hostname, search } });
  const developer = { developer: true, mayDevelop: true };
  const asPlayer = { developer: false, mayDevelop: true };
  const player = { developer: false, mayDevelop: false };
  const tester = { ...player, tester: true };
  at('example.com', '?testing');
  assert.deepEqual([developer, tester, asPlayer, player, null].map(mayTest), [
    true,
    true,
    false,
    false,
    false,
  ]);
  at('localhost');
  assert.deepEqual([player, null].map(mayTest), [false, false]);
  at('localhost', '?testing');
  assert.deepEqual([asPlayer, player, null].map(mayTest), [false, true, true]);
});

test('every skin says how it is unlocked, with nothing left to fill in', () => {
  for (const key of SKIN_KEYS) {
    const { name, rule } = unlockOf(key);
    assert.ok(name, key);
    assert.match(rule, /\.$/, key);
    assert.doesNotMatch(`${name} ${rule}`, /[{}]|undefined|NaN/, key);
  }
});

test('only skins that are not earned say what they need', () => {
  const cards = skinCards(viewOf());
  const card = key => cards.find(entry => SKIN_KEYS[entry.index] === key);
  assert.equal(card('companyWhite').worn, true);
  assert.equal(card('companyWhite').unlock, null);
  assert.equal(card('firstBroom').open, true);
  assert.equal(card('lapRust').open, false);
  assert.ok(card('lapRust').unlock.rule);
  assert.equal(card('firstBroom').trying, false);
});

test('a developer trying a skin is told so, and still sees how it is earned', () => {
  const cards = skinCards(viewOf({}, { developer: true }));
  const card = key => cards.find(entry => SKIN_KEYS[entry.index] === key);
  assert.equal(card('largeLegend').trying, true);
  assert.ok(card('largeLegend').unlock.name);
  assert.equal(card('firstBroom').trying, false);
  assert.equal(card('developer').trying, false);
});

test('a hidden mystery gives away no name, rule or line', () => {
  const view = viewOf();
  const shown = JSON.stringify([skinCards(view), accountGroups(view)]);
  for (const row of mysteries)
    for (const secret of [row.key, row.name, row.text, row.line])
      assert.ok(!shown.includes(secret), `${row.key} leaks "${secret}"`);
  for (const key of SKIN_KEYS.filter(key => SKINS[key].mystery)) {
    // The whole name, because an achievement may use the same words.
    assert.ok(!shown.includes(`"${key}"`), key);
    assert.ok(!shown.includes(`"${SKINS[key].name}"`), key);
  }
  const rows = rowsOf(accountGroups(view)).filter(row => row.hidden);
  assert.equal(rows.length, 12);
  assert.ok(rows.every(row => row.title === SECRET && !row.text && !row.progress && !row.share));
});

test('a mystery stays secret when the server says nothing about it', () => {
  const view = { ...viewOf(), deeds: [], skins: [] };
  assert.equal(rowsOf(accountGroups(view)).filter(row => row.hidden).length, 12);
  assert.equal(skinCards(view).filter(card => card.hidden).length, 5);
});

test('a mystery skin or emote has no name or line until it is earned, but says what earns it', () => {
  const view = viewOf({ earned: ['chaser', 'tourist'] });
  const skins = skinCards(view);
  const emotes = emoteGroups(view).flatMap(({ cards }) => cards);
  const shown = JSON.stringify([skins, emotes]);
  const check = (row, card, unlock) => {
    assert.ok(!shown.includes(`"${row.name}"`) && !shown.includes(row.about), row.name);
    assert.ok(card.mystery && !card.hidden && !card.open);
    assert.equal(card.name, SECRET);
    assert.deepEqual(card.unlock, unlock);
  };
  for (const key of [
    'diaryClerk',
    'smallWarden',
    'mediumWarden',
    'largeLegend',
    'superSenior',
    'stormSlicker',
  ])
    check(
      SKINS[key],
      skins.find(card => SKIN_KEYS[card.index] === key),
      unlockOf(key),
    );
  const party = ['twoStep', 'memoRain', 'confetti', 'tickBox', 'raise'];
  for (const key of party)
    check(
      EMOTES[key],
      emotes.find(card => EMOTE_KEYS[card.index] === key),
      emoteUnlock(key),
    );
  assert.equal(emotes.filter(card => card.hidden).length, 3);
  // Earned, or seen by a developer, it is like any other.
  const earned = emoteGroups(viewOf({ earned: ['ticked'] })).flatMap(({ cards }) => cards);
  assert.ok(earned.some(({ name }) => name === EMOTES.tickBox.name));
  const all = viewOf({}, { developer: true });
  assert.ok(
    ![...skinCards(all), ...emoteGroups(all).flatMap(({ cards }) => cards)].some(card => card.mystery),
  );
});

test('a mystery shows its name and progress once its gates are earned', () => {
  const view = viewOf({ earned: ['chaser', 'tourist'] });
  const mystery = accountGroups(view).find(group => group.key === 'mystery');
  const [first] = mystery.rows;
  assert.equal(first.title, ACCOUNT_ACHIEVEMENTS.find(row => row.key === 'fiveWeathers').name);
  assert.equal(first.progress, '2 of 5');
  const card = skinCards(view).find(entry => SKIN_KEYS[entry.index] === 'stormSlicker');
  assert.equal(card.name, SECRET);
  assert.equal(card.hidden, false);
  assert.ok(card.unlock.rule);
  assert.equal(card.open, false);
});

test('all account achievements are listed, nearest first and earned last', () => {
  const groups = accountGroups(viewOf());
  assert.equal(rowsOf(groups).length, 67);
  assert.equal(tally(groups).total, ACCOUNT_ACHIEVEMENTS.length);
  for (const { rows } of groups) {
    const shares = rows.filter(row => !row.hidden).map(row => (row.done ? -1 : row.share));
    assert.deepEqual(
      shares,
      [...shares].sort((a, b) => b - a),
    );
  }
  const life = groups.find(group => group.key === 'lifetime');
  assert.equal(life.rows[0].progress, '12,345 of 100,000 kg');
  assert.equal(life.rows.at(-1).done, true);
  const time = groups.find(group => group.key === 'time');
  assert.equal(time.rows[0].progress, '1 of 2');
  assert.equal(time.rows[1].progress, '1 h 1 min of 10 h');
});

test('an earned row shows what Ledger said, and the whole cabinet counts the real list', () => {
  const rows = rowsOf(accountGroups(viewOf()));
  const clocked = ACCOUNT_ACHIEVEMENTS.find(row => row.key === 'clockedIn');
  assert.equal(rows.find(row => row.title === clocked.name).text, clocked.line);
  const cabinet = ACCOUNT_ACHIEVEMENTS.find(row => row.key === 'fullCabinet');
  assert.equal(rows.find(row => row.title === cabinet.name).progress, `2 of ${ACHIEVEMENTS.length}`);
});

test('the world summary lists every achievement of every size once', () => {
  const groups = worldGroups(viewOf());
  assert.deepEqual(tally(groups), { done: 2, total: ACHIEVEMENTS.length });
  for (const row of ACHIEVEMENTS) assert.doesNotMatch(worldRule(row), /[{}]|undefined|NaN/, row.key);
  const plots = ACHIEVEMENTS.find(row => row.key === 'plots');
  assert.equal(worldRule(plots), 'Finish 100, 400 or 1,400 regions. The number depends on the planet.');
});

test('times and lifetime figures read like a person wrote them', () => {
  assert.equal(timeText(0), '0 min');
  assert.equal(timeText(45), '45 s');
  assert.equal(timeText(60), '1 min');
  assert.equal(timeText(3600), '1 h');
  assert.equal(timeText(1000 * 3600 + 61), '1,000 h 1 min');
  const figures = Object.fromEntries(lifetimeRows(viewOf()));
  assert.equal(figures['Time played'], '1 h 1 min');
  assert.equal(figures['Dust swept'], '12,345 kg');
  assert.equal(figures['Regions finished'], '12');
  assert.equal(figures['World achievements earned'], `2 of ${ACHIEVEMENTS.length}`);
  assert.equal(lifetimeRows({}).length, 9);
});

test('an account achievement has its own banner, and names the skin it opens', () => {
  const event = { type: 'achieved', kind: 'account', key: 'lifetimeKilo', name: 'One Kilo on the Record' };
  assert.deepEqual(milestoneText(event), {
    title: 'Account achievement: One Kilo on the Record',
    text: 'Done: sweep 1 kg of dust while signed in. The First broom skin is yours. It is on your Profile page.',
    cue: 'award',
  });
  assert.equal(
    milestoneText({ ...event, key: 'tenTonnes' }).text,
    'Done: sweep 10,000 kg in your lifetime. The Broom Waltz emote is yours. It is on your Profile page.',
  );
  assert.equal(
    milestoneText({ ...event, key: 'namedBadge' }).text,
    'Done: change your crew name once. It is on your Profile page.',
  );
});
