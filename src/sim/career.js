// What each signed-in contractor has done in this world, for the record on their account.
// Only what happens while they are here and signed in counts. Careers are kept on the
// colony, one for each account, and saved with it. They are never sent in a snapshot: a
// page or a server asks for careerReport() instead.
import { ACCOUNT_ACHIEVEMENTS } from '../data/account.js';
import { ACHIEVEMENTS, DEEDS, targetOf } from '../data/achievements.js';
import { KIT, RAW_DUST, TOOLS } from '../data/kit.js';
import { STACK } from '../data/inventory.js';
import { LANDING } from '../data/landing.js';
import { PLAIN, SKINS } from '../data/skins.js';
import { dot } from '../world/surface.js';
import { atNorthPole, beltLap, circle } from './deeds.js';
import { sunDirection } from './power.js';
import { isStack } from './slots.js';
import { tallied } from './tally.js';

const { hz, sol } = LANDING;
const LANDFALL = [0, 0, 1];
const FROSTLINE = 4;
const TIERS = RAW_DUST.map((_, tier) => tier).slice(1);
const TARGETS = Object.fromEntries(
  ACCOUNT_ACHIEVEMENTS.filter(row => row.category === 'mystery').map(row => [row.key, row.n]),
);
const FIREHOSE = ACHIEVEMENTS.find(row => row.key === 'firehose');

// Worlds that earn nothing, for the colony or for an account.
export const offRecord = colony => !!(colony.creative || colony.testing);

const careerOf = ({ colony }, account) =>
  account && Object.hasOwn(colony.careers ?? {}, account) ? colony.careers[account] : null;

export function initCareers(state) {
  state.colony.careers ??= {};
  state.chase = state.colony.localWeather ?? null;
}

/* Signing in and out */

// Totals at one moment. What a career gains is the difference between two of these.
function totals({ colony }, player) {
  return {
    finished: colony.finished,
    kg: tallied(colony, 'swept') + (colony.swept || 0),
    dusts: TIERS.map(tier => tallied(colony, `swept ${RAW_DUST[tier]}`)),
    weather: player.weatherCaught || 0,
    brush: tallied(player, 'toothbrush'),
    memos: colony.memos?.read.length || 0,
    promoted: !!colony.promoted,
    oneCrumb: colony.robots.reduce((n, r) => n + (r.kind === 'crumb' ? 1 : 0), 0) === 1,
    afterHours: colony.level >= FROSTLINE && player.earned?.purist !== undefined,
  };
}

// Things that only count when they are done without a break.
const freshStreaks = ticks => ({ quiet: ticks, night: null, back: null, hose: 0, belt: null, sky: null });

const newCareer = ticks => ({
  ticks: 0,
  kg: 0,
  regions: 0,
  weather: 0,
  dusts: [],
  senior: 0,
  earned: [],
  mystery: {},
  caught: {}, // When each biome's weather was last caught.
  streaks: freshStreaks(ticks),
  at: ticks,
});

/* A world keeps two sets of careers: what was done alone, and what was done with a crew.
   Each is reported to the account by itself, so nothing is ever counted twice. */

// The world moves to a co-op server. Only what happens there counts as co-op. How far
// its owner had come with a mystery carries over, because the account keeps the best one.
export function careersTogether(colony, owner) {
  const mine = Object.hasOwn(colony.careers ?? {}, owner) ? colony.careers[owner] : null;
  colony.careersAlone = colony.careers ?? {};
  colony.careers = {};
  if (mine) colony.careers[owner] = { ...newCareer(colony.ticks), mystery: { ...mine.mystery } };
}

// And back again. The server has already reported what was done together.
export function careersAlone(colony) {
  const crew = colony.careers ?? {};
  colony.careers = colony.careersAlone ?? {};
  delete colony.careersAlone;
  for (const [account, career] of Object.entries(colony.careers))
    for (const [key, n] of Object.entries(crew[account]?.mystery ?? {}))
      career.mystery[key] = Math.max(career.mystery[key] || 0, n);
}

export function startCareer(state, player) {
  const { colony } = state;
  if (!player.account || offRecord(colony)) return;
  const careers = (colony.careers ??= {});
  if (!careerOf(state, player.account)) careers[player.account] = newCareer(colony.ticks);
  const career = careers[player.account];
  // Loading a save is no break. Being away while the world carried on is.
  if (colony.ticks - career.at > hz) career.streaks = freshStreaks(colony.ticks);
  career.at = colony.ticks;
  career.from = totals(state, player);
}

// Alone, the page says who is playing. A co-op server knows already, and never asks here.
export function signIn(state, player, { account, skin, developer, tester } = {}) {
  if ((player.account ?? null) !== (account ?? null)) {
    settle(state, player);
    delete player.account;
    if (account) player.account = String(account);
    startCareer(state, player);
  }
  if (!player.account) {
    delete player.skin;
    delete player.dev;
    delete player.tester;
    return;
  }
  player.skin = Object.hasOwn(SKINS, skin ?? '') ? skin : PLAIN;
  player.dev = !!developer;
  player.tester = !!tester;
}

/* Counting */

// Bring one career up to date. Returns it, or null when nothing is being counted.
function settle(state, player) {
  const { world, colony } = state;
  const career = careerOf(state, player.account);
  if (!career || offRecord(colony)) return null;
  const ticks = colony.ticks - career.at;
  // Nobody was counting for a while, so this is a new start.
  if (ticks > hz) {
    startCareer(state, player);
    return career;
  }
  const was = career.from;
  const now = totals(state, player);
  const regions = Math.max(0, now.finished - was.finished);
  career.ticks += ticks;
  career.at = colony.ticks;
  career.from = now;
  career.kg += Math.max(0, now.kg - was.kg);
  career.regions += regions;
  career.weather += now.weather - was.weather;
  if (now.promoted && !was.promoted) career.senior = 1;
  for (const [i, tier] of TIERS.entries())
    if (now.dusts[i] > was.dusts[i] && !career.dusts.includes(tier)) career.dusts.push(tier);
  if (now.memos > was.memos) career.streaks.quiet = colony.ticks;
  if (was.oneCrumb && now.oneCrumb) add(career, 'oneColleague', regions);
  if (was.afterHours) add(career, 'frostBrush', now.brush - was.brush);
  if (was.finished < world.count && now.finished >= world.count && sunSetting(state, player))
    reach(career, 'lastLight', 1);
  return career;
}

// A promotion is counted at once, in case somebody leaves in the next moment.
export function settleCareers(state) {
  for (const player of state.players) settle(state, player);
}

// Progress never goes down, and stops at what the deed asks for.
function reach(career, key, n) {
  career.mystery[key] = Math.max(career.mystery[key] || 0, Math.min(TARGETS[key], n));
}
function add(career, key, n) {
  if (n > 0) reach(career, key, (career.mystery[key] || 0) + n);
}

// Something that happens in one moment, such as a cup of coffee.
export function noteDeed(state, player, key) {
  const career = settle(state, player);
  if (career) reach(career, key, 1);
}

// Achievements earned while these contractors were here. Ledger has a word for each one.
export function noteEarned(state, players, key) {
  for (const player of players) {
    const career = careerOf(state, player.account);
    if (!career) continue;
    if (!career.earned.includes(key)) career.earned.push(key);
    career.streaks.quiet = state.colony.ticks;
  }
}

// Someone has started talking to Ledger. Only the page knows that.
export function hearLedger(state, player) {
  const career = settle(state, player);
  if (career) career.streaks.quiet = state.colony.ticks;
}

export function tickCareers(state) {
  const { colony, players } = state;
  const chase = state.chase;
  state.chase = colony.localWeather ?? null;
  if (chase && chase !== state.chase) noteChase(state, chase.biome);
  if (colony.ticks % (hz / DEEDS.hz)) return;
  for (const player of players) if (player.account) wayBack(state, player);
  if (colony.ticks % hz) return;
  for (const player of players) {
    if (!player.account) continue;
    const career = settle(state, player);
    if (career) watch(state, player, career);
    else startCareer(state, player);
  }
}

/* The mysteries. The rules are in plan 28, and what the player reads in data/account.js. */

// A local weather event is over. Whoever caught it has one more to their name.
function noteChase(state, biome) {
  const { colony, players } = state;
  for (const player of players) {
    const career = careerOf(state, player.account);
    if (!career || (player.weatherCaught || 0) <= career.from.weather) continue;
    career.caught[biome] = colony.ticks;
    const recent = Object.values(career.caught).filter(at => colony.ticks - at <= sol * hz);
    reach(career, 'fiveWeathers', recent.length);
  }
}

// Low, and on its way down, where this contractor is standing.
function sunSetting({ colony }, { p }) {
  const sun = sunDirection(colony);
  const height = dot(sun, p);
  const rising = sun[2] * p[0] - sun[0] * p[2]; // Which way the height is changing.
  return rising < 0 && height < DEEDS.sunset.high && height > DEEDS.sunset.low;
}

// Once the first lap is done, watch for one that sets off the other way.
function wayBack(state, player) {
  const career = careerOf(state, player.account);
  if (!career || player.lap?.quarter !== 4) return;
  const back = (career.streaks.back ??= { quarter: 0, home: false });
  circle(state.world, player, back);
  if (back.quarter !== 4) return;
  const { out } = player.lap;
  if (out[0] * back.out[0] + out[1] * back.out[1] <= DEEDS.opposite) reach(career, 'otherWay', 1);
  Object.assign(back, { quarter: 0, home: true });
}

// Once a second.
function watch(state, player, career) {
  const { colony } = state;
  const { streaks } = career;
  reach(career, 'quietSol', Math.floor((colony.ticks - streaks.quiet) / hz));
  watchNight(state, player, career);
  if (allFull(colony, player)) reach(career, 'fullTanks', 1);
  if (colony.weather) watchStorm(state, career);
  else {
    if (streaks.sky?.held) reach(career, 'skyShift', 1);
    streaks.sky = null;
    streaks.hose = 0;
  }
  if (colony.promoted) watchBelt(state, career);
}

// The sun leans north on this Mars, so it never sets at the north pole and never rises at
// the south one. The night there is the one on the planet's clock: dusk and dawn at
// Landfall. `night` is null until the contractor has been at the pole in the daytime.
function watchNight({ world, colony }, player, career) {
  const { streaks } = career;
  if (!atNorthPole(world, player)) streaks.night = null;
  else if (dot(sunDirection(colony), LANDFALL) > 0) {
    // Someone sleeping at Landfall skips the night, and a skipped one does not count.
    if (streaks.night >= DEEDS.poleNight * sol) reach(career, 'poleNight', 1);
    streaks.night = 0;
  } else if (streaks.night !== null) streaks.night++;
}

// Every tank the contractor owns, and every slot of the backpack.
function allFull(colony, player) {
  const { owned, tool, tank, tanks, backpack } = player;
  if (!backpack?.every(entry => (isStack(entry) ? entry.n >= STACK : entry !== null))) return false;
  const size = 1 + KIT.tank * (colony.research?.tank || 0);
  return owned.every(id => {
    const load = id === tool ? tank : tanks[id]?.tank || 0;
    return !TOOLS[id].tank || load > TOOLS[id].tank * size - 0.001;
  });
}

function watchStorm(state, career) {
  const { world, colony, watch } = state;
  const { streaks } = career;
  const { start } = colony.weather;
  if (streaks.sky?.start !== start) streaks.sky = { start, held: colony.ticks - start <= hz, still: 0 };
  streaks.sky.still = sweepingFromOrbit(colony) ? 0 : streaks.sky.still + 1;
  if (streaks.sky.still > DEEDS.pause) streaks.sky.held = false;

  streaks.hose = watch.failing ? 0 : streaks.hose + 1;
  const { intake } = watch;
  const seconds = Math.min(streaks.hose, TARGETS.stormHose, intake.length - 1);
  if (seconds < 1) return;
  const rate = (intake.at(-1) - intake.at(-1 - seconds)) / seconds;
  if (rate >= targetOf(FIREHOSE, world.size)) reach(career, 'stormHose', seconds);
}

// An Orbital sweeper only works on a satellite's beam, and each one carries two, so one
// at work means that both of them are.
function sweepingFromOrbit({ robots, satellites }) {
  let beams = 2 * (satellites || 0);
  return robots.some(r => r.kind === 'orbital' && beams-- > 0 && r.job?.type !== 'idle');
}

function watchBelt(state, career) {
  const belt = (career.streaks.belt ??= { seconds: 0, still: 0 });
  if (beltLap(state, isLoaded) >= 100) {
    belt.seconds++;
    belt.still = 0;
    reach(career, 'lateBelt', belt.seconds);
  } else if (++belt.still > DEEDS.pause) career.streaks.belt = null;
}
const isLoaded = belt => belt.segments.some(goods => Object.values(goods).some(kg => kg > 0));

/* The report. Its shape is a WorldRecord, which server/progress.js merges. */

export function careerReport(state, account) {
  const { world, colony, players } = state;
  if (offRecord(colony)) return null;
  const player = players.find(p => p.account === account);
  if (player) settle(state, player);
  const career = careerOf(state, account);
  if (!career) return null;
  const { ticks, kg, regions, weather, dusts, senior, earned, mystery } = career;
  return {
    run: colony.run,
    size: world.size,
    seconds: ticks / hz,
    kg,
    regions,
    weather,
    dusts: [...dusts].sort(),
    senior,
    earned: [...earned],
    mystery: { ...mystery },
  };
}
