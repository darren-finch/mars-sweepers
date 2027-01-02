// The emotes: what opens each one, how long it runs, and when it makes a sound. How each one
// moves is in render/emote-moves.js. Keys are saved on the account. Never change one.
//
//   unlock   achievements that open it. Any one of them is enough
//   long     seconds. A loop starts again after this long
//   loop     carries on until the player does something else
//   round    [from, to] in seconds: a loop that only repeats this part
//   still    the clearest moment, which reduced motion holds
//   sounds   [when, name, volume, speed]. Names are in tools/emote-sounds.js, or a recorded voice
//   steps    boots a minute, for the ones that keep time
//   track    how loud its track is: one recording of everything heard in it, which stops when
//            it does. They are in media/emotes/, and tools/emote-tracks.js makes them
//   music    { name, from, to }. Its tempo is in TEMPO, which the moves are timed from
//   mystery  nobody sees what it is until they have earned it, only how to
//   wide     how much further out the camera stands
//   across   metres from side to side that have to fit in the locker, where that is more than one person
//   secret   nobody is told about it until the achievement's own gates are met
import { EMOTE_RULES } from './emote-rules.js';

const account = key => ['account', key];
const world = key => ['world', key];
// For playtesters and developers. See data/reports.js.
const REPORTED = ['reports', 'tester'];

// Beats a minute of the song each one dances to. Measured from the recordings, because the
// pages they come from are not always right. tools/emote-songs.js cuts the songs.
export const TEMPO = {
  waltz: 97,
  crumbDance: 124,
  movingFloor: 106,
  solo: 128,
  raise: 150,
  twoStep: 140,
  mopDrop: 150,
  memoRain: 150,
  confetti: 127,
  conga: 114,
  mergeConflict: 145,
};
const beat = (key, n) => (n * 60) / TEMPO[key];
// The same sound on each of these beats.
const onBeats = (key, list, ...sound) => list.map(n => [beat(key, n), ...sound]);
const every = (count, gap = 1, from = 0) => Array.from({ length: count }, (_, n) => from + n * gap);

// The biggest moment of any emote: three boxes, then what a finished form deserves.
export const TICKED = {
  boxes: [1, 1.55, 2.1],
  show: 2.5, // The form is turned round for everyone to read.
  rise: [3.3, 3.65, 4], // A tick leaves the paper.
  glory: 4.5, // All three become one, and the work is recognised at last.
  down: 6.9,
  end: 8,
};

// Seconds into Merge Conflict. The moves, the holograms and the cut of the song share these.
const beats = n => 1 + beat('mergeConflict', n);
export const MERGED = {
  beat: beat('mergeConflict', 1),
  split: beats(0), // Two more of them.
  clap: beats(6), // Enough.
  drop: beats(8), // The song, all at once.
  merge: beats(24), // One of them again.
  end: beats(32.8),
};

export const EMOTES = {
  /* First shift */
  wave: {
    name: 'Wave, Briefly',
    about: 'One friendly wave. Any more would count as a break.',
    unlock: [account('clockedIn')],
    long: 3,
    still: 1.2,
    sounds: [
      [0.55, 'you-adlib-hello', 0.9],
      [2.33, 'pat', 0.5],
    ],
  },
  approved: {
    name: 'Approved',
    about: 'A thumbs up. It has no legal weight.',
    unlock: [world('approved')],
    long: 3,
    still: 1.2,
    sounds: [
      [0.6, 'fist', 1],
      [0.95, 'you-adlib-huh', 0.6],
    ],
  },
  missedSpot: {
    name: 'You Missed a Spot',
    about: 'There is always a spot.',
    unlock: [world('cleanSlate')],
    long: 4,
    still: 1.1,
    sounds: [
      [0.64, 'fist', 0.8],
      [1.09, 'fist', 0.8],
      [1.54, 'fist', 0.8],
      [2.3, 'you-adlib-tut-tut', 0.9],
    ],
  },
  notMine: {
    name: 'Not My Department',
    about: 'The most useful move in the building.',
    unlock: [world('bottleneck')],
    long: 3,
    still: 1.2,
    sounds: [
      [0.6, 'you-confused-3', 0.8],
      [2.35, 'pat', 0.7],
    ],
  },
  fiveYet: {
    name: 'Is It Five Yet',
    about: 'You have no watch. The wrist knows anyway.',
    unlock: [account('firstSol')],
    long: 4,
    still: 1.05,
    sounds: [
      [0, 'clock', 1],
      [0.87, 'watch', 1],
      [1.22, 'watch', 1],
      [1.57, 'watch', 1],
      [1.92, 'watch', 1],
      [2.9, 'you-adlib-sigh', 0.8],
    ],
  },
  dustOff: {
    name: 'Dust Yourself Off',
    about: 'Moves the dust from you to the floor. That is also your job.',
    unlock: [world('ten')],
    long: 4,
    still: 3.3,
    sounds: [
      [0.55, 'pat', 0.9],
      [0.9, 'pat', 0.9],
      [1.3, 'pat', 0.9],
      [1.65, 'pat', 0.9],
      [2.1, 'pat', 0.9],
      [2.4, 'pat', 0.9],
      [3, 'you-adlib-sigh', 0.5],
    ],
  },

  /* Settling in */
  slowClap: {
    name: 'Slow Clap',
    about: 'Five claps. The gaps say everything.',
    unlock: [world('sector')],
    long: 5,
    still: 0.9,
    sounds: [
      [0.9, 'clap', 1],
      [1.9, 'clap', 1],
      [2.9, 'clap', 1],
      [3.5, 'clap', 0.8],
      [3.95, 'clap', 0.5],
    ],
  },
  visorPalm: {
    name: 'Visor Palm',
    about: 'The glass takes most of it.',
    unlock: [world('longShot')],
    long: 4,
    still: 1,
    sounds: [
      [0.54, 'glass', 1],
      [1, 'you-adlib-defeatedgroan', 0.9],
    ],
  },
  break: {
    name: 'Unpaid Break',
    about: 'The bucket is company property. So is the sitting.',
    unlock: [account('weekOfDust')],
    long: 10.18,
    loop: true,
    round: [1.2, 10.18],
    still: 1.3,
    sounds: [
      [0.05, 'bucket', 0.8],
      [0.75, 'seat', 0.9],
      [1.7, 'you-adlib-sigh', 0.9],
    ],
  },
  waltz: {
    name: 'Broom Waltz',
    about: 'It lets you lead.',
    unlock: [account('tenTonnes')],
    long: beat('waltz', 18),
    loop: true,
    still: 0,
    sounds: onBeats('waltz', every(6, 3), 'sweep', 0.5),
    steps: TEMPO.waltz,
    music: { name: 'waltz' },
  },
  highFive: {
    name: 'High Five',
    about: 'Needs two people. One will do, if you have no pride.',
    unlock: [account('crewOfTwo')],
    long: 4,
    still: 1.24,
    sounds: [
      [0.15, 'step', 0.9],
      [0.43, 'step', 0.9],
      [0.72, 'step', 0.9],
      [1.25, 'clap', 1.2],
      [1.6, 'land', 0.8],
      [2.4, 'you-adlib-defeatedcheer', 0.7],
    ],
    // What is heard when nobody comes.
    alone: [[EMOTE_RULES.holdUp + 0.35, 'squeak', 0.7]],
  },
  crumbDance: {
    name: 'The Crumb',
    about: 'You have spent enough time with them.',
    unlock: [world('squad')],
    long: beat('crumbDance', 12),
    loop: true,
    still: 1.3,
    sounds: onBeats('crumbDance', every(12), 'motor', 0.7),
    music: { name: 'electro' },
  },
  movingFloor: {
    name: 'Moving Floor',
    about: 'You walk forward. The results go the other way.',
    unlock: [world('mile')],
    long: beat('movingFloor', 16),
    loop: true,
    still: 2,
    sounds: onBeats('movingFloor', every(16), 'glide', 0.9),
    music: { name: 'funk' },
  },
  sneeze: {
    name: 'Do Not Inhale',
    about: 'The visor wipes clean from the outside. This came from the inside.',
    unlock: [world('glass')],
    long: 4.5,
    still: 1.69,
    sounds: [
      [0.5, 'breath', 0.5],
      [1, 'breath', 0.7],
      [1.4, 'breath', 1],
      [1.78, 'sneeze', 1],
      [1.95, 'step', 0.8],
      [2.7, 'squeak', 0.8],
      [3.2, 'squeak', 0.8],
    ],
  },
  shiver: {
    name: 'Second Pair of Socks',
    about: 'They issued one pair.',
    unlock: [world('frostline')],
    long: 6.3998,
    loop: true,
    round: [0.6, 6.3998],
    still: 1,
    sounds: [
      ...Array.from({ length: 24 }, (_, n) => [0.6 + n * 0.24166, 'stamp', 0.7]),
      [2.5, 'you-adlib-nervouslaugh', 0.7],
    ],
  },

  /* Long service */
  solo: {
    name: 'Broom Solo',
    about: 'It has one note, and you found it.',
    unlock: [account('hundredTonnes')],
    long: beat('solo', 16),
    loop: true,
    still: 4.5,
    sounds: onBeats('solo', [8], 'land', 0.8),
    steps: TEMPO.solo,
    music: { name: 'rock' },
  },
  bow: {
    name: 'A Bow for Nobody',
    about: 'Hold for applause. Keep holding.',
    unlock: [account('badgeCollector')],
    long: 5,
    still: 1.3,
    sounds: [
      [1.3, 'lonely', 1],
      [2.1, 'you-adlib-huh', 0.6],
    ],
  },
  tickBox: {
    name: 'Ticked Every Box',
    about: 'Nobody asked to see the form. You show them anyway.',
    unlock: [world('ticked')],
    mystery: true,
    long: TICKED.end,
    wide: 1.7,
    still: 3.2,
    sounds: [
      [0.3, 'board', 1],
      ...TICKED.boxes.map(when => [when, 'tick', 1]),
      [TICKED.show, 'board', 0.8],
      // Each one a little higher than the last.
      ...TICKED.rise.map((when, n) => [when, 'chime', 0.8, 2 ** ([0, 4, 7][n] / 12)]),
      [TICKED.glory, 'glory', 1],
      [TICKED.down, 'land', 0.9],
      [TICKED.down + 0.35, 'you-adlib-huh', 0.6],
    ],
  },
  handstand: {
    name: 'The Other Way Up',
    about: 'Your pockets were fuller than you thought.',
    unlock: [world('plots')],
    long: 6,
    still: 2.7,
    sounds: [
      [1.3, 'palms', 1],
      [2, 'grit', 0.8],
      [2.4, 'grit', 0.6],
      [2.9, 'grit', 0.7],
      [4.72, 'land', 1],
      [5.2, 'you-adlib-defeatedcheer', 0.7],
    ],
  },
  whiteGlove: {
    name: 'White Glove',
    about: 'You cleaned it. You are still not happy.',
    unlock: [account('regionRegular')],
    long: 5.5,
    still: 3.2,
    sounds: [
      [1, 'wipe', 1],
      [3.5, 'you-adlib-tut-tut', 0.8],
    ],
  },
  whirl: {
    name: 'Whirlwind, Indoors',
    about: 'You have chased fifty. Now they know how it feels.',
    unlock: [account('stormRegular')],
    long: 6,
    still: 4.4,
    sounds: [
      [0.1, 'whirl', 1],
      [3.6, 'step', 0.9],
      [3.9, 'you-alarmed-2', 0.7],
      [4, 'step', 0.9],
      [4.4, 'step', 0.9],
    ],
  },
  raise: {
    name: 'The Raise',
    about: 'Read the second paragraph first next time.',
    unlock: [account('seniorSmall'), account('seniorMedium'), account('seniorLarge')],
    mystery: true,
    long: 8,
    still: 1.9,
    sounds: [
      [0.2, 'paper', 1],
      [1.5, 'you-adlib-defeatedcheer', 0.8],
      [2.5, 'bang', 0.7],
      [3.1, 'land', 0.8],
      [5, 'scratch', 0.9],
      [5.3, 'paper', 1],
      [6.3, 'you-adlib-defeatedgroan', 1],
    ],
    music: { name: 'raise', from: 1.4, to: 5 },
  },

  /* Secret */
  asleep: {
    name: 'Resting My Visor',
    about: 'Your eyes were open. Nobody can prove otherwise.',
    unlock: [account('poleNight')],
    secret: true,
    long: 6,
    loop: true,
    still: 2.8,
    sounds: [
      [0.5, 'you-adlib-yawn', 0.8],
      [3.1, 'slip', 1],
      [3.3, 'you-adlib-huh', 0.9],
      [3.4, 'step', 0.7],
    ],
  },
  goodCrumb: {
    name: 'Good Crumb',
    about: 'It has never been praised before. Neither have you.',
    unlock: [account('oneColleague')],
    secret: true,
    long: 5,
    still: 1.8,
    sounds: [
      [1.1, 'chirp', 0.7, 1.25],
      [1.35, 'shell', 0.8],
      [1.8, 'shell', 0.8],
      [2.24, 'shell', 0.8],
      [2.69, 'shell', 0.8],
      [3, 'chirp', 0.7, 1.5],
      [3.6, 'fist', 0.9],
    ],
  },
  coffee: {
    name: 'Coffee, Through Glass',
    about: 'The smell would be nice, if you could smell it.',
    unlock: [account('coldCoffee')],
    secret: true,
    long: 6,
    still: 4.8,
    sounds: [
      [1.2, 'mug', 1],
      [1.9, 'you-adlib-huh', 0.8],
      [3.2, 'mug', 1],
      [4.3, 'you-adlib-sigh', 0.6],
    ],
  },

  /* Party */
  twoStep: {
    name: 'Two-Step Verification',
    about: 'One step to each side, to prove it is you.',
    unlock: [account('careerJanitor')],
    mystery: true,
    long: beat('twoStep', 16),
    loop: true,
    still: 5.3,
    sounds: [
      [5.1, 'pat', 0.7],
      [5.53, 'pat', 0.7],
      [5.96, 'pat', 0.7],
    ],
    steps: TEMPO.twoStep / 2,
    music: { name: 'twoStep' },
  },
  mopDrop: {
    name: 'Mop Drop',
    about: 'The mop is not included.',
    unlock: [world('kit1')],
    long: beat('mopDrop', 16),
    loop: true,
    still: 5.6,
    sounds: [...onBeats('mopDrop', [0, 2, 4, 6], 'sweep', 0.8), ...onBeats('mopDrop', [8], 'land', 0.8)],
    steps: TEMPO.mopDrop / 2,
    music: { name: 'hype' },
  },
  memoRain: {
    name: 'Paid in Recognition',
    about: 'A certificate for every raise you did not get.',
    unlock: [world('memos')],
    mystery: true,
    long: beat('memoRain', 32),
    loop: true,
    still: 2.3,
    sounds: [
      // Eight off the top, a fan, two brushes of the shoulder, eight more, then a handful.
      ...onBeats('memoRain', [...every(8, 1, 0.5), ...every(8, 1, 16.5)], 'memo', 0.9),
      ...onBeats('memoRain', [8.5, 9.5, 10.5], 'paper', 0.35, 1.5),
      ...onBeats('memoRain', [12.5, 13.5, 14.5], 'pat', 0.8),
      ...onBeats('memoRain', [25], 'you-adlib-huh', 0.8),
      ...onBeats('memoRain', [29.5], 'bang', 0.6),
    ],
    steps: TEMPO.memoRain / 2,
    music: { name: 'luxury' },
  },
  confetti: {
    name: 'Confetti Budget',
    about: 'The whole year of it. You will be sweeping this up too.',
    unlock: [world('halfSmall'), world('halfMedium'), world('halfLarge')],
    mystery: true,
    long: beat('confetti', 16),
    loop: true,
    still: 2.4,
    sounds: [
      ...onBeats('confetti', every(4, 4, 3.97), 'bang', 0.8),
      ...onBeats('confetti', every(4, 4, 5.05), 'land', 0.8),
    ],
    steps: TEMPO.confetti / 2,
    music: { name: 'pop' },
  },
  conga: {
    name: 'Conga, Party of One',
    about: 'The line starts behind you. In theory.',
    unlock: [account('sharedShift')],
    long: beat('conga', 16),
    loop: true,
    still: 0.4,
    wide: 1.35,
    sounds: [[0.3, 'you-adlib-nervouslaugh', 0.6]],
    steps: TEMPO.conga,
    music: { name: 'conga' },
  },

  /* For playtesters and developers */
  closedAsFixed: {
    name: 'Closed as Fixed',
    about: 'The bug was larger than reported. So was the hammer.',
    unlock: [REPORTED],
    long: 7.5,
    still: 3.3,
    wide: 1.5,
    across: 5.6,
    track: 0.8,
  },
  mergeConflict: {
    name: 'Merge Conflict',
    about: 'Three versions of you disagree, until the song starts.',
    unlock: [REPORTED],
    long: MERGED.end,
    still: beats(30.5),
    wide: 1.5,
    across: 4.7,
    track: 0.45,
    music: { name: 'merge', from: MERGED.split },
  },
  outOfBounds: {
    name: 'Out of Bounds',
    about: 'You fell through the planet. Nobody had tested that part.',
    unlock: [REPORTED],
    long: 8.4,
    still: 7.6,
    wide: 1.7,
    track: 0.8,
  },
};

export const EMOTE_KEYS = Object.keys(EMOTES);
// Everyone has these, signed in or not.
export const FREE_EMOTES = ['wave', 'approved', 'missedSpot', 'notMine'];
// Earned by helping with the game, and not by playing it. Everybody may watch these.
export const REWARD_EMOTES = EMOTE_KEYS.filter(key => EMOTES[key].unlock.includes(REPORTED));
export const WHEEL_SLOTS = 8;
const PARTY = ['twoStep', 'mopDrop', 'memoRain', 'confetti', 'conga'];
export const EMOTE_GROUPS = [
  ['First shift', ['wave', 'approved', 'missedSpot', 'notMine', 'fiveYet', 'dustOff']],
  [
    'Settling in',
    ['slowClap', 'visorPalm', 'break', 'waltz', 'highFive', 'crumbDance', 'movingFloor', 'sneeze', 'shiver'],
  ],
  ['Long service', ['solo', 'bow', 'tickBox', 'handstand', 'whiteGlove', 'whirl', 'raise']],
  ['Party', PARTY],
  ['Secret', ['asleep', 'goodCrumb', 'coffee']],
  ['Playtesters', REWARD_EMOTES],
];

const wrap = (n, size) => ((n % size) + size) % size;

// Where a loop has got to, `t` seconds after it began. Others simply run on.
export function momentOf(key, t) {
  const { loop, long, round } = EMOTES[key];
  if (!loop) return t;
  if (!round) return wrap(t, long);
  return t < round[1] ? t : round[0] + wrap(t - round[0], round[1] - round[0]);
}

// Is somebody holding a hand up, waiting for another one?
export const waiting = emote => emote.key === 'highFive' && emote.with == null;
// Seconds until it ends by itself.
export function lengthOf(emote) {
  if (waiting(emote)) return EMOTE_RULES.holdUp + EMOTE_RULES.scratch;
  return EMOTES[emote.key].loop ? Infinity : EMOTES[emote.key].long;
}

// The sounds due after `from` and up to `to`, as [name, volume, speed].
export function soundsBetween(emote, from, to) {
  const row = EMOTES[emote.key];
  const due = [];
  const add = ([when, name, volume = 1, speed = 1]) => {
    const [start, end] = row.loop ? (row.round ?? [0, row.long]) : [0, 0];
    const every = end - start;
    if (!every || when < start) {
      if (when > from && when <= to) due.push([name, volume, speed]);
      return;
    }
    for (let n = max0(ceil((from - when) / every)); when + n * every <= to; n++)
      if (when + n * every > from) due.push([name, volume, speed]);
  };
  for (const sound of (waiting(emote) ? row.alone : row.sounds) ?? []) add(sound);
  if (row.steps)
    for (let n = 0; (n * 60) / row.steps < row.long - 0.01; n++) add([(n * 60) / row.steps, 'step', 0.5]);
  return due;
}
const { ceil } = Math;
const max0 = n => Math.max(0, n);
