import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { createProfiles } from '../server/profiles.js';
import {
  emotesOf,
  emptyProfile,
  mayEmote,
  mergeRecord,
  profileView,
  setWheel,
  wheelOf,
} from '../server/progress.js';
import { Room } from '../server/room.js';
import { ACCOUNT_ACHIEVEMENTS } from '../src/data/account.js';
import { ACHIEVEMENTS } from '../src/data/achievements.js';
import { EMOTE_RULES } from '../src/data/emote-rules.js';
import {
  EMOTE_GROUPS,
  EMOTE_KEYS,
  EMOTES,
  FREE_EMOTES,
  REWARD_EMOTES,
  lengthOf,
  momentOf,
  soundsBetween,
  TEMPO,
  WHEEL_SLOTS,
} from '../src/data/emotes.js';
import { LANDING } from '../src/data/landing.js';
import { DEVELOPER, SKINS } from '../src/data/skins.js';
import { LICENCES, SONG_CREDITS } from '../src/data/song-credits.js';
import { snapshotState } from '../src/save/pack.js';
import { act, begin, predict } from '../src/sim/commands.js';
import { canJoin } from '../src/sim/emotes.js';
import { generate } from '../src/world/generate.js';

const { hz } = LANDING;
const world = generate(0, 7);
function colony(names = 1) {
  const state = begin(world, null, {});
  const [first] = state.players;
  for (let id = 2; id <= names; id++) state.players.push({ ...structuredClone(first), id });
  return state;
}
const play = (state, id, key) => act(state, { type: 'emote', id, key });
const join = (state, id, other) => act(state, { type: 'join', id, with: other });
const wait = (state, ticks, input = {}, id = 1) => act(state, { type: 'step', id, ticks, input });
// Puts somebody so many metres in front of the first contractor, and turns them round.
function facing(state, metres, n = 1) {
  const [a] = state.players;
  const b = state.players[n];
  const p = a.p.map((v, i) => v + (a.forward[i] * metres) / world.radius);
  const long = Math.hypot(...p);
  b.p = p.map(v => v / long);
  b.forward = a.forward.map(v => -v);
  b.altitude = a.altitude;
}

/* The list */

test('there are 33 emotes, each in one group and opened by an achievement that exists', () => {
  assert.equal(EMOTE_KEYS.length, 33);
  assert.deepEqual(REWARD_EMOTES, ['closedAsFixed', 'mergeConflict', 'outOfBounds']);
  assert.deepEqual(EMOTE_GROUPS.flatMap(([, keys]) => keys).sort(), [...EMOTE_KEYS].sort());
  for (const [key, { name, about, unlock, long, still, secret }] of Object.entries(EMOTES)) {
    assert.ok(name && about && long > 0 && still >= 0 && still <= long, key);
    for (const [kind, deed] of unlock) {
      // Those are counted on GitHub.
      if (kind === 'reports') continue;
      const list = kind === 'account' ? ACCOUNT_ACHIEVEMENTS : ACHIEVEMENTS;
      assert.ok(
        list.some(row => row.key === deed),
        `${key} asks for ${deed}`,
      );
    }
    const gated = ACCOUNT_ACHIEVEMENTS.find(row => row.key === unlock[0][1])?.gates;
    assert.equal(!!secret, !!(unlock[0][0] === 'account' && gated), `${key} keeps its secret`);
  }
});

test('no achievement opens both an emote and a skin, except the first', () => {
  const skins = new Set(
    Object.entries(SKINS)
      .filter(([key]) => key !== DEVELOPER)
      .map(([, { unlock }]) => `${unlock.kind} ${unlock.key}`),
  );
  const shared = EMOTE_KEYS.filter(key => EMOTES[key].unlock.some(deed => skins.has(deed.join(' '))));
  assert.deepEqual(shared, ['wave']);
});

test('a loop comes back to where it began, and every sound is heard once each time round', () => {
  assert.ok(Math.abs(momentOf('waltz', EMOTES.waltz.long * 3 + 1) - 1) < 1e-9);
  assert.equal(momentOf('wave', 2), 2);
  // Sitting down happens once.
  assert.ok(momentOf('break', 60) >= EMOTES.break.round[0]);
  const emote = { key: 'twoStep', tick: 0 };
  const { long, sounds } = EMOTES.twoStep;
  let heard = 0;
  for (let t = 0; t < long * 4; t += 1 / 50)
    heard += soundsBetween(emote, t, t + 1 / 50).filter(([name]) => name === 'pat').length;
  assert.equal(heard, sounds.length * 4);
  for (const key of EMOTE_KEYS)
    assert.ok(soundsBetween({ key, with: 2 }, -1, 12).length || EMOTES[key].track, `${key} is silent`);
});

test('every dance has its own song, cut to whole bars of its tempo, with its maker named', async () => {
  const folder = new URL('../media/music/emotes/', import.meta.url);
  const songs = JSON.parse(await readFile(new URL('songs.json', folder)));
  const shipped = (await readdir(folder))
    .filter(name => name.endsWith('.ogg'))
    .map(name => name.slice(0, -4));
  assert.deepEqual(shipped.toSorted(), Object.keys(songs).toSorted());
  assert.deepEqual(Object.keys(songs).toSorted(), Object.keys(SONG_CREDITS).toSorted());
  const dances = EMOTE_KEYS.filter(key => EMOTES[key].music);
  assert.deepEqual(dances.toSorted(), Object.keys(TEMPO).toSorted());
  assert.equal(new Set(dances.map(key => EMOTES[key].music.name)).size, dances.length);
  for (const key of dances) {
    const { music, long, loop } = EMOTES[key];
    const whole = (seconds, what) => {
      const count = (seconds * TEMPO[key]) / 60;
      assert.ok(Math.abs(count - Math.round(count)) < 0.01, `${key}: ${what} is ${count} beats`);
    };
    whole(songs[music.name].loop, 'the song');
    if (loop) whole(long, 'the dance');
  }
  for (const [, , licence] of Object.values(SONG_CREDITS)) assert.ok(LICENCES[licence]);
});

/* Playing one */

test('an emote starts, and ends by itself', () => {
  const state = colony();
  const [player] = state.players;
  play(state, 1, 'wave');
  assert.equal(player.emote.key, 'wave');
  wait(state, hz);
  assert.ok(player.emote);
  wait(state, Math.ceil(EMOTES.wave.long * hz));
  assert.equal(player.emote, null);
  play(state, 1, 'waltz');
  wait(state, 60 * hz);
  assert.equal(player.emote.key, 'waltz');
  assert.throws(() => play(state, 1, 'moonwalk'), /Unknown/);
});

test('anything the player does ends it at once', () => {
  for (const input of [{ move: 1 }, { strafe: -1 }, { jump: true }, { sweep: true }, { crouch: true }]) {
    const state = colony();
    play(state, 1, 'waltz');
    wait(state, 1, input);
    assert.equal(state.players[0].emote, null, JSON.stringify(input));
  }
  const state = colony();
  const [player] = state.players;
  play(state, 1, 'waltz');
  act(state, { type: 'select', id: 1, slot: 0 });
  assert.equal(player.emote, null);
  // Looking around, and somebody else's E, do not.
  wait(state, hz);
  play(state, 1, 'waltz');
  wait(state, 5, { yaw: 0.1, pitch: 0.1, interact: true });
  assert.ok(player.emote);
  predict(state, player, { move: 1 }, 1);
  assert.equal(player.emote, null);
});

test('nobody emotes in the air, or twice in half a second', () => {
  const state = colony();
  const [player] = state.players;
  wait(state, 2, { jump: true });
  assert.ok(player.velocity);
  assert.throws(() => play(state, 1, 'wave'), /Land/);
  wait(state, 5 * hz);
  play(state, 1, 'wave');
  play(state, 1, 'waltz');
  assert.equal(player.emote.key, 'wave');
  wait(state, EMOTE_RULES.gap * hz);
  play(state, 1, 'waltz');
  assert.equal(player.emote.key, 'waltz');
});

test('two people near each other share the start of a dance', () => {
  const state = colony(2);
  facing(state, 6);
  play(state, 1, 'twoStep');
  wait(state, 100);
  play(state, 2, 'twoStep');
  assert.equal(state.players[1].emote.tick, state.players[0].emote.tick);
  wait(state, hz);
  facing(state, EMOTE_RULES.together + 5);
  play(state, 2, null);
  play(state, 2, 'twoStep');
  assert.notEqual(state.players[1].emote.tick, state.players[0].emote.tick);
});

/* Two at once */

test('a high five needs somebody near, and then both begin again together', () => {
  const state = colony(2);
  const [a, b] = state.players;
  facing(state, 5);
  play(state, 1, 'highFive');
  wait(state, hz);
  assert.throws(() => join(state, 2, 1), /Too late/);
  facing(state, 2);
  assert.ok(canJoin(world, state.colony.ticks, b, a));
  join(state, 2, 1);
  assert.deepEqual([a.emote.with, b.emote.with], [2, 1]);
  assert.equal(a.emote.tick, b.emote.tick);
  assert.throws(() => join(state, 2, 1), /Too late/);
  wait(state, Math.ceil(EMOTES.highFive.long * hz) + 2);
  assert.equal(a.emote, null);
});

test('playing it back is an answer too, and one who leaves halfway spoils nothing', () => {
  const state = colony(2);
  facing(state, 1.5);
  play(state, 1, 'highFive');
  play(state, 2, 'highFive');
  const [a, b] = state.players;
  assert.equal(b.emote.with, 1);
  state.players.splice(1, 1);
  wait(state, hz);
  assert.equal(a.emote.key, 'highFive');
  wait(state, 5 * hz);
  assert.equal(a.emote, null);
});

test('a hand nobody meets comes down after a while', () => {
  const state = colony(2);
  facing(state, 2);
  play(state, 1, 'highFive');
  wait(state, (EMOTE_RULES.holdUp + 0.2) * hz);
  assert.throws(() => join(state, 2, 1), /Too late/);
  wait(state, Math.ceil(lengthOf({ key: 'highFive' }) * hz));
  assert.equal(state.players[0].emote, null);
});

test('the conga takes three behind its leader, in places that are free, and ends with them', () => {
  const state = colony(4);
  play(state, 1, 'conga');
  for (const n of [1, 2, 3]) facing(state, 1 + n * 0.3, n);
  for (const id of [2, 3, 4]) join(state, id, 1);
  const places = () => state.players.slice(1).map(({ emote }) => emote?.place ?? null);
  assert.deepEqual(places(), [1, 2, 3]);
  play(state, 3, null);
  join(state, 3, 1);
  assert.deepEqual(places(), [1, 2, 3]);
  play(state, 1, null);
  for (const id of [2, 3, 4]) wait(state, 1, {}, id);
  assert.deepEqual(places(), [null, null, null]);
});

/* Saves and accounts */

test('an emote is never saved', async () => {
  const state = colony();
  play(state, 1, 'waltz');
  const { players } = snapshotState(state);
  assert.ok(!(await players[0].blob.text()).includes('waltz'));
});

const record = (earned, more) => ({
  run: 'r1',
  size: 0,
  seconds: 0,
  kg: 0,
  regions: 0,
  weather: 0,
  dusts: [],
  senior: 0,
  earned,
  mystery: {},
  ...more,
});

test('an account plays what it has earned and nothing else', () => {
  const profile = emptyProfile({ id: 'u1', name: 'Ada' });
  assert.deepEqual(emotesOf(profile), FREE_EMOTES);
  mergeRecord(profile, record(['ten', 'halfSmall']));
  assert.ok(mayEmote(profile, 'dustOff') && mayEmote(profile, 'confetti'));
  assert.ok(!mayEmote(profile, 'waltz') && !mayEmote(profile, '__proto__'));
  const seen = Object.fromEntries(profileView(profile).emotes.map(row => [row.key, row]));
  assert.ok(seen.dustOff.earned && !seen.waltz.open);
  assert.ok(seen.asleep.hidden && seen.goodCrumb.hidden && seen.coffee.hidden && !seen.waltz.hidden);
  profile.is_developer = true;
  assert.equal(emotesOf(profile).length, 33);
  assert.ok(!profileView(profile).emotes.some(row => row.hidden));
});

test('testers and developers get the three for playtesters, and nobody else can play them', () => {
  const profile = emptyProfile({ id: 'u1', name: 'Ada' });
  const has = () => REWARD_EMOTES.map(key => mayEmote(profile, key));
  assert.deepEqual(has(), [false, false, false]);
  assert.throws(() => setWheel(profile, [REWARD_EMOTES[0], ...Array(WHEEL_SLOTS - 1).fill(null)]));
  profile.is_tester = true;
  assert.deepEqual(has(), [true, true, true]);
  assert.deepEqual(emotesOf(profile), [...FREE_EMOTES, ...REWARD_EMOTES]);
  profile.is_developer = true;
  assert.deepEqual(has(), [true, true, true]);
  // Looking as a player.
  profile.stats.playerView = true;
  assert.deepEqual(has(), [false, false, false]);
});

test('each of the three has a recording of its own', () => {
  for (const key of REWARD_EMOTES)
    assert.ok(existsSync(new URL(`../media/emotes/${key}.ogg`, import.meta.url)), key);
});

test('the wheel holds eight different emotes the account owns', () => {
  const profile = emptyProfile({ id: 'u1', name: 'Ada' });
  const wheel = (...keys) => Array.from({ length: WHEEL_SLOTS }, (_, n) => keys[n] ?? null);
  assert.deepEqual(wheelOf(profile), wheel(...FREE_EMOTES));
  setWheel(profile, wheel(null, 'approved'));
  assert.deepEqual(wheelOf(profile), wheel(null, 'approved'));
  for (const wrong of [wheel('waltz'), wheel('wave', 'wave'), ['wave'], 'wave', wheel('constructor')])
    assert.throws(() => setWheel(profile, wrong));
  // Settling an account must not lose it.
  assert.deepEqual(profileView(profile).wheel, wheel(null, 'approved'));
});

test('the wheel is stored with the account', async () => {
  const profiles = createProfiles({ guests: true });
  const who = { account: 'guest:ada', name: 'Ada' };
  const keys = ['approved', 'wave', null, null, null, null, null, null];
  await profiles.change(who, profile => setWheel(profile, keys));
  const { profile } = await profiles.change(who, profile => mergeRecord(profile, record(['ten'])));
  assert.deepEqual(wheelOf(profile), keys);
});

/* In a co-op world */

test('the server refuses an emote the account does not own, and shows the others the rest', async () => {
  const state = begin(generate(0, 7), null, { players: [] });
  const room = new Room('1TEST', state, { name: 'Test' });
  const enter = (name, emotes) => room.join({ account: name, name, emotes }, { send() {}, close() {} });
  const ada = await enter('ada');
  const blake = await enter('blake', ['waltz']);
  const ask = (client, type, args) => {
    room.receive(client, { t: 'command', n: 1, type, args });
    return client.replies.at(-1).error;
  };
  assert.match(ask(ada, 'emote', { key: 'waltz' }), /locked/);
  assert.equal(ada.player.emote, null);
  assert.equal(ask(blake, 'emote', { key: 'waltz' }), undefined);
  const snapshot = JSON.parse(room.snapshot(ada, { full: true }));
  assert.equal(snapshot.players[1].emote.key, 'waltz');
  room.dress('ada', { name: 'ada', skin: 'companyWhite', emotes: ['wave', 'waltz'] });
  assert.equal(ask(ada, 'emote', { key: 'waltz' }), undefined);
  const saved = room.save();
  for (const { blob } of saved.players) assert.ok(!(await blob.text()).includes('waltz'));
});
