// One signed-in player's account: what they have done, what that has earned, and what
// they may wear. The co-op server decides with this and the Profile page only reads the
// result. A profile is one table row, so everything here is plain data.
import { ACCOUNT, ACCOUNT_ACHIEVEMENTS } from '../src/data/account.js';
import { ACHIEVEMENTS } from '../src/data/achievements.js';
import { BELIEVABLE } from '../src/data/coop.js';
import { LANDING } from '../src/data/landing.js';
import { EMOTES, EMOTE_KEYS, FREE_EMOTES, WHEEL_SLOTS } from '../src/data/emotes.js';
import { PERCENT } from '../src/data/percent.js';
import { BIOMES, PLANETS } from '../src/data/planet.js';
import { DEVELOPER, PLAIN, SKINS } from '../src/data/skins.js';

const RUN = /^[\w-]{1,64}$/;
const has = (map, key) => Object.hasOwn(map, key);
const list = value => (Array.isArray(value) ? value.slice(0, BELIEVABLE.listLength) : []);
const recordsOf = profile => Object.values(profile.worlds);
// The same records, gathered by the planet they are about.
function planetsOf(profile) {
  const planets = new Map();
  for (const record of recordsOf(profile))
    planets.set(record.run, [...(planets.get(record.run) ?? []), record]);
  return [...planets.values()];
}
const mostOf = numbers => numbers.reduce((most, n) => Math.max(most, n), 0);

const deedOf = new Map(ACCOUNT_ACHIEVEMENTS.map(row => [row.key, row]));
const mysteries = ACCOUNT_ACHIEVEMENTS.filter(row => row.gates);
const spotlessKey = PLANETS.map(
  (_, size) => PERCENT.find(r => r.size === size && r.share === 'spotless').key,
);
// World achievements each planet size can earn.
const badgesOfSize = PLANETS.map((_, size) =>
  ACHIEVEMENTS.filter(row => row.size === undefined || row.size === size).map(row => row.key),
);
const goalOf = row => (row.n === 'all' ? ACHIEVEMENTS.length : row.n);

export function emptyProfile({ id, name = '' }) {
  return {
    id,
    display_name: name,
    is_developer: false,
    is_tester: false,
    worn_skin: PLAIN,
    steam_id: null,
    stats: {},
    earned: {},
    worlds: {},
    version: 0,
  };
}

// The owner decides who is a developer. A developer may still choose to get the game that
// every player gets, and then nothing here treats them differently.
export const developing = profile => !!profile.is_developer && !profile.stats.playerView;
export function setDeveloperView(profile, on) {
  if (!profile.is_developer) throw new Error('Only developers can change that.');
  if (on) delete profile.stats.playerView;
  else profile.stats.playerView = true;
}
// Playtesters who have earned it. They get a tag, the developer skin, three emotes and testing
// worlds, and earn everything else as any player does. Anything that runs the game must ask
// `developing`, never this. A developer's account is never a tester's as well, so a
// player's view stays a player's.
export const testing = profile => !!profile.is_tester && !profile.is_developer;

/* World records */

// The most of each number a planet of this size could ever have produced.
function limitsOf(size) {
  const regions = 10 * PLANETS[size].F ** 2 + 2;
  return {
    seconds: BELIEVABLE.seconds,
    kg: regions * LANDING.kg * BELIEVABLE.dustShare,
    regions,
    weather: BELIEVABLE.weather,
  };
}

// Records come from browsers, so nothing is kept that was not asked for by name.
export function cleanRecord(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const { run, size } = raw;
  if (typeof run !== 'string' || !RUN.test(run) || !Number.isInteger(size) || !PLANETS[size]) return null;
  const amount = (value, most) => (Number.isFinite(value) ? Math.min(most, Math.max(0, value)) : 0);
  const record = { run, size };
  for (const [key, most] of Object.entries(limitsOf(size))) record[key] = amount(raw[key], most);
  record.regions = Math.floor(record.regions);
  record.weather = Math.floor(record.weather);

  const dusts = new Set(list(raw.dusts));
  record.dusts = [...BIOMES.keys()].filter(tier => tier && dusts.has(tier));
  record.senior = raw.senior === 1 || raw.senior === true ? 1 : 0;
  const earned = new Set(list(raw.earned));
  record.earned = badgesOfSize[size].filter(key => earned.has(key));
  record.mystery = {};
  const progress = raw.mystery && typeof raw.mystery === 'object' ? raw.mystery : {};
  for (const { key, n } of mysteries) {
    const now = has(progress, key) ? amount(progress[key], n) : 0;
    if (now) record.mystery[key] = now;
  }
  return record;
}

// Every number only grows, so the same report twice, or an old one late, changes nothing.
// Returns whether anything did change. `place` is the code of a world that somebody opened
// for co-op after playing it alone: each time it is opened, the count there starts again.
export function mergeRecord(profile, raw, { coop = false, host = false, crew = 0, place } = {}) {
  const record = cleanRecord(raw);
  if (!record) return false;
  const key = coop ? `coop:${place ?? record.run}` : `solo:${record.run}`;
  const known = has(profile.worlds, key) ? profile.worlds[key] : null;
  if (!known) {
    if (Object.keys(profile.worlds).length >= ACCOUNT.worlds) return false;
    profile.worlds[key] = { ...record, coop, host, crew };
    return true;
  }
  // A world never changes size. Something is wrong, so keep what was there first.
  if (known.size !== record.size) return false;

  let changed = false;
  const raise = (target, name, value) => {
    if (!(value > (target[name] ?? 0))) return;
    target[name] = value;
    changed = true;
  };
  for (const name of ['seconds', 'kg', 'regions', 'weather', 'senior']) raise(known, name, record[name]);
  for (const name of ['dusts', 'earned'])
    for (const value of record[name])
      if (!known[name].includes(value)) {
        known[name].push(value);
        changed = true;
      }
  for (const [name, value] of Object.entries(record.mystery)) raise(known.mystery, name, value);
  if (coop) raise(known, 'crew', crew);
  if (host && !known.host) known.host = changed = true;
  return changed;
}

/* Questions the achievements ask */

const ASKS = {
  signedIn: () => 1,
  // One planet can have a record for its time alone and one for its time in co-op.
  worlds: profile => planetsOf(profile).length,
  renamed: ({ stats }) => stats.renamed ?? 0,
  crew: profile => mostOf(recordsOf(profile).map(record => record.crew ?? 0)),
  total: (profile, field) => recordsOf(profile).reduce((sum, record) => sum + record[field], 0),
  earned: (profile, key) => +recordsOf(profile).some(record => record.earned.includes(key)),
  senior: (profile, size) => +recordsOf(profile).some(record => record.senior && record.size === size),
  seniorSizes: profile =>
    new Set(
      recordsOf(profile)
        .filter(record => record.senior)
        .map(record => record.size),
    ).size,
  badges: profile => badgesOf(profile).length,
  dusts: profile => new Set(recordsOf(profile).flatMap(record => record.dusts)).size,
  // The most of these earned in any single world.
  earnedTogether: (profile, keys) =>
    mostOf(
      planetsOf(profile).map(
        records => keys.filter(key => records.some(record => record.earned.includes(key))).length,
      ),
    ),
  coopRegions: profile =>
    recordsOf(profile).reduce((sum, record) => sum + (record.coop ? record.regions : 0), 0),
  hosted: (profile, key) => +recordsOf(profile).some(record => record.host && record.earned.includes(key)),
  crewClean: profile =>
    +recordsOf(profile).some(record => record.coop && record.earned.includes(spotlessKey[record.size])),
  mystery: (profile, key) => mostOf(recordsOf(profile).map(record => record.mystery[key] ?? 0)),
};

export function measure(profile, [kind, detail]) {
  if (!has(ASKS, kind)) throw new Error(`No account achievement can ask for ${kind}`);
  return ASKS[kind](profile, detail);
}

// World achievements earned on this account, in the order they are listed.
function badgesOf(profile) {
  const earned = new Set(recordsOf(profile).flatMap(record => record.earned));
  return ACHIEVEMENTS.filter(row => earned.has(row.key)).map(row => row.key);
}

// A gate is met by a world achievement or by an account one.
const revealed = (profile, row) =>
  !row.gates ||
  row.gates.every(gate =>
    [gate].flat().some(key => has(profile.earned, key) || measure(profile, ['earned', key])),
  );

// Awards everything that is due and returns the new keys. One award can open the gate of
// another, so this looks again until a whole pass finds nothing.
export function settle(profile, at) {
  const fresh = [];
  for (let found = true; found; ) {
    found = false;
    for (const row of ACCOUNT_ACHIEVEMENTS) {
      if (has(profile.earned, row.key) || !revealed(profile, row)) continue;
      if (measure(profile, row.ask) < goalOf(row)) continue;
      profile.earned[row.key] = at;
      fresh.push(row.key);
      found = true;
    }
  }
  Object.assign(profile.stats, totalsOf(profile));
  return fresh;
}

function totalsOf(profile) {
  const total = field => measure(profile, ['total', field]);
  const seniors = size => recordsOf(profile).filter(r => r.senior && r.size === size).length;
  return {
    seconds: total('seconds'),
    kg: total('kg'),
    regions: total('regions'),
    worlds: measure(profile, ['worlds']),
    seniorSmall: seniors(0),
    seniorMedium: seniors(1),
    seniorLarge: seniors(2),
    badges: measure(profile, ['badges']),
    deeds: Object.keys(profile.earned).filter(key => deedOf.has(key)).length,
  };
}

/* Emotes */

const metBy = (profile, [kind, deed]) => {
  // Earned on GitHub, and given out by hand. See Playtesters in the README.
  if (kind === 'reports') return testing(profile) || developing(profile);
  return kind === 'account' ? has(profile.earned, deed) : !!measure(profile, ['earned', deed]);
};
const ownsEmote = (profile, key) =>
  FREE_EMOTES.includes(key) || EMOTES[key].unlock.some(deed => metBy(profile, deed));

export const mayEmote = (profile, key) =>
  typeof key === 'string' && has(EMOTES, key) && (developing(profile) || ownsEmote(profile, key));
export const emotesOf = profile => EMOTE_KEYS.filter(key => mayEmote(profile, key));

// Eight places, each with the key of an emote or null. Until somebody fills the wheel
// themselves, it holds the first ones they own. It is kept with the numbers in `stats`.
export function wheelOf(profile) {
  const { wheel } = profile.stats;
  const keys = Array.isArray(wheel) ? wheel : emotesOf(profile);
  return Array.from({ length: WHEEL_SLOTS }, (_, n) => (mayEmote(profile, keys[n]) ? keys[n] : null));
}
export function setWheel(profile, keys) {
  if (!Array.isArray(keys) || keys.length !== WHEEL_SLOTS) throw new Error('A wheel has eight places.');
  const chosen = keys.filter(key => key !== null);
  if (!chosen.every(key => mayEmote(profile, key))) throw new Error('That emote is still locked.');
  if (new Set(chosen).size < chosen.length) throw new Error('That emote is already on the wheel.');
  profile.stats.wheel = [...keys];
}

/* The locker */

// Really earned, whatever a developer may try on.
function unlocked(profile, key) {
  if (key === PLAIN) return true;
  const { kind, key: deed } = SKINS[key].unlock;
  if (kind === 'account') return has(profile.earned, deed);
  return kind === 'world' && !!measure(profile, ['earned', deed]);
}

export const mayWear = (profile, key) =>
  typeof key === 'string' &&
  has(SKINS, key) &&
  (developing(profile) || unlocked(profile, key) || (key === DEVELOPER && testing(profile)));

export const wornBy = profile => (mayWear(profile, profile.worn_skin) ? profile.worn_skin : PLAIN);

/* What the Profile page is told */

export function profileView(profile) {
  const secret = row => !developing(profile) && !revealed(profile, row);
  return {
    id: profile.id,
    name: profile.display_name,
    developer: developing(profile),
    // Whether there is a developer's view to go back to.
    mayDevelop: !!profile.is_developer,
    tester: testing(profile),
    worn: wornBy(profile),
    stats: totalsOf(profile),
    deeds: ACCOUNT_ACHIEVEMENTS.map(row => {
      const n = goalOf(row);
      const done = has(profile.earned, row.key);
      const hidden = !done && secret(row);
      const now = done ? n : hidden ? 0 : Math.min(n, measure(profile, row.ask));
      return { key: row.key, now, n, done, hidden };
    }),
    badges: badgesOf(profile),
    skins: Object.entries(SKINS).map(([key, { unlock, mystery }]) => {
      const earned = unlocked(profile, key);
      const hidden = !!mystery && !earned && secret(deedOf.get(unlock.key));
      return { key, open: mayWear(profile, key), earned, hidden };
    }),
    emotes: EMOTE_KEYS.map(key => {
      const earned = ownsEmote(profile, key);
      const hidden = !!EMOTES[key].secret && !earned && secret(deedOf.get(EMOTES[key].unlock[0][1]));
      return { key, open: mayEmote(profile, key), earned, hidden };
    }),
    wheel: wheelOf(profile),
  };
}
