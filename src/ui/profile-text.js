// What the Profile page says, and in what order. No drawing here, so the wording can be
// tested. A hidden mystery leaves these functions with no name, no rule and no key. Other
// mysteries have no name either, but do say what earns them.
import { ACHIEVEMENTS, CATEGORIES, DEEDS } from '../data/achievements.js';
import { ACCOUNT_ACHIEVEMENTS, ACCOUNT_CATEGORIES, LIFETIME } from '../data/account.js';
import { EMOTE_GROUPS, EMOTE_KEYS, EMOTES, REWARD_EMOTES } from '../data/emotes.js';
import { REPORTS } from '../data/reports.js';
import { DEVELOPER, SKINS } from '../data/skins.js';
import { num } from './goal.js';

export const SECRET = '???';
export const SKIN_KEYS = Object.keys(SKINS);

export function timeText(seconds) {
  const s = Math.floor(seconds || 0);
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor(s / 60) % 60;
  if (hours) return `${num(hours)} h${minutes ? ` ${minutes} min` : ''}`;
  return minutes || !s ? `${minutes} min` : `${s} s`;
}

// Some counts grow with the planet, and an account has all three sizes.
const bySize = n => (Array.isArray(n) ? `${n.slice(0, -1).map(num).join(', ')} or ${num(n.at(-1))}` : num(n));
export function worldRule({ text, n }) {
  const rule = text.replace('{n}', bySize(n)).replace('{minutes}', bySize(DEEDS.early));
  const varies = text.includes('{minutes}') || (Array.isArray(n) && text.includes('{n}'));
  return varies ? `${rule} The number depends on the planet.` : rule;
}

// "Every one of them" is counted from the world list itself.
const targetOf = (row, n) => (typeof n === 'number' ? n : row.n === 'all' ? ACHIEVEMENTS.length : row.n);
const accountRule = row => row.text.replace('{n}', num(targetOf(row)));

function progressText(row, now, n) {
  // A yes or no needs no count.
  if (n <= 1) return '';
  const have = Math.min(now, n);
  if (row.unit === 'time') return `${timeText(have)} of ${timeText(n)}`;
  return `${num(have)} of ${num(n)}${row.unit ?? ''}`;
}

/* Skins */

// Is this something nobody is shown until they have earned it? `entry` is the account's own
// record of it. Developers see everything.
export const unseen = (row, entry, view) =>
  !!(row.mystery || row.secret) && !entry?.earned && !view.developer;

// An achievement: its name, and what to do for it. `link` says that it is done on GitHub.
function deedText(kind, deed) {
  if (kind === 'reports')
    return {
      name: REPORTS.name,
      rule: `Have ${REPORTS.needed} bug reports confirmed or suggestions accepted on GitHub, added together.`,
      link: true,
    };
  if (kind === 'world') {
    const row = ACHIEVEMENTS.find(entry => entry.key === deed);
    return { name: row.name, rule: worldRule(row) };
  }
  const row = ACCOUNT_ACHIEVEMENTS.find(entry => entry.key === deed);
  return { name: row.name, rule: accountRule(row) };
}
// The one that opens a skin.
export function unlockOf(key) {
  const { kind, key: deed } = SKINS[key].unlock;
  return deedText(kind === 'developer' ? 'reports' : kind, deed);
}

// One card for each skin this account is told about. `index` is its place in SKIN_KEYS.
// `worn` can run ahead of the profile while a change is on its way.
export function skinCards(view, worn = view.worn) {
  const known = new Map((view.skins ?? []).map(entry => [entry.key, entry]));
  const cards = SKIN_KEYS.map((key, index) => {
    const { name, about = '', mystery, unlock } = SKINS[key];
    // Until the server answers, a secret achievement keeps its secret.
    const {
      open = false,
      earned = false,
      hidden = !!mystery && gated(unlock.kind, unlock.key),
    } = known.get(key) ?? {};
    const secret = hidden && !view.developer;
    if (secret) return { index, name: SECRET, about: '', hidden: true, mystery: true, open: false };
    if (unseen(SKINS[key], known.get(key), view))
      return {
        index,
        name: SECRET,
        about: '',
        hidden: false,
        mystery: true,
        open: false,
        unlock: unlockOf(key),
      };
    return {
      index,
      name,
      about,
      hidden: false,
      open,
      worn: key === worn,
      // A developer may try on what the account has not earned.
      trying: open && !earned && key !== DEVELOPER,
      // Its name is no secret, but what it looks like is part of the reward.
      outline: key === DEVELOPER && !open,
      unlock: earned || (key === DEVELOPER && open) ? null : unlockOf(key),
    };
  });
  // The one for playtesters comes first for those who have it, and last for everyone else.
  const reward = cards.filter(({ index }) => SKIN_KEYS[index] === DEVELOPER);
  const rest = cards.filter(({ index }) => SKIN_KEYS[index] !== DEVELOPER);
  return reward[0].open ? [...reward, ...rest] : [...rest, ...reward];
}

/* Emotes */

// Is this an achievement nobody is told about until they have earned another?
function gated(kind, deed) {
  return kind === 'account' && !!ACCOUNT_ACHIEVEMENTS.find(row => row.key === deed)?.gates;
}

// What opens an emote. Some have one achievement for each size of planet, and any will do.
export function emoteUnlock(key) {
  const [first, ...more] = EMOTES[key].unlock.map(([kind, deed]) => deedText(kind, deed));
  return more.length ? { ...first, rule: `${first.rule} A larger planet also counts.` } : first;
}

// The groups on the Emotes page. `index` is an emote's place in EMOTE_KEYS, and `slot` its
// place on the wheel, or -1. A secret leaves here without a name or a key.
export function emoteGroups(view, wheel = view.wheel ?? []) {
  const known = new Map((view.emotes ?? []).map(entry => [entry.key, entry]));
  return EMOTE_GROUPS.map(([name, keys]) => ({
    name,
    cards: keys.map(key => {
      const index = EMOTE_KEYS.indexOf(key);
      const { open = false, earned = false, hidden = !!EMOTES[key].secret } = known.get(key) ?? {};
      if (hidden && !open) return { index, name: SECRET, hidden: true, open: false, slot: -1 };
      if (!open && unseen(EMOTES[key], known.get(key), view))
        return {
          index,
          name: SECRET,
          hidden: false,
          mystery: true,
          open: false,
          slot: -1,
          unlock: emoteUnlock(key),
        };
      return {
        index,
        name: EMOTES[key].name,
        about: EMOTES[key].about,
        hidden: false,
        open,
        trying: open && !earned,
        slot: wheel.indexOf(key),
        // Shown in full to everybody, but on a contractor with no colours.
        gray: !open && REWARD_EMOTES.includes(key),
        unlock: open ? null : emoteUnlock(key),
      };
    }),
  }));
}

/* Achievements */

// What is still to do comes first, nearest to done at the top. Secrets go last.
const place = row => (row.hidden ? -2 : row.done ? -1 : row.share);
const inOrder = rows => rows.sort((a, b) => place(b) - place(a));
const group = (key, name, rows) => ({
  key,
  name,
  done: rows.filter(row => row.done).length,
  total: rows.length,
  rows: inOrder(rows),
});

function deedRow(row, { now = 0, n, done = false, hidden = !!row.gates } = {}, developer) {
  if (hidden && !developer && !done)
    return { title: SECRET, text: '', progress: '', share: 0, done: false, hidden: true };
  const target = targetOf(row, n);
  return {
    title: row.name,
    text: done ? row.line : accountRule(row),
    progress: done ? '' : progressText(row, now, target),
    share: done ? 1 : Math.min(1, now / target),
    done,
    hidden: false,
  };
}

export function accountGroups(view) {
  const known = new Map((view.deeds ?? []).map(entry => [entry.key, entry]));
  return Object.entries(ACCOUNT_CATEGORIES).map(([key, name]) =>
    group(
      key,
      name,
      ACCOUNT_ACHIEVEMENTS.filter(row => row.category === key).map(row =>
        deedRow(row, known.get(row.key), view.developer),
      ),
    ),
  );
}

// Every world achievement, whichever world it was earned in.
export function worldGroups(view) {
  const badges = new Set(view.badges ?? []);
  return Object.entries(CATEGORIES).map(([key, name]) =>
    group(
      key,
      name,
      ACHIEVEMENTS.filter(row => row.category === key).map(row => {
        const done = badges.has(row.key);
        return { title: row.name, text: done ? row.line : worldRule(row), share: 0, done, hidden: false };
      }),
    ),
  );
}

export const tally = groups => ({
  done: groups.reduce((n, entry) => n + entry.done, 0),
  total: groups.reduce((n, entry) => n + entry.total, 0),
});

/* Lifetime figures */

export function lifetimeRows({ stats = {} }) {
  const outOf = { badges: ACHIEVEMENTS.length, deeds: ACCOUNT_ACHIEVEMENTS.length };
  return LIFETIME.map(({ key, name, unit }) => {
    const n = stats[key] || 0;
    if (unit === 'time') return [name, timeText(n)];
    return [name, `${num(n)}${unit ? ` ${unit}` : ''}${outOf[key] ? ` of ${outOf[key]}` : ''}`];
  });
}
