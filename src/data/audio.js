// A ratchet catching, then a short rising motor, distinct from the placement thump.
export const BELT_START = [
  ['noise', 3600, 1800, 0.045, 0.45],
  ['noise', 4100, 2200, 0.045, 0.35, 0.065],
  ['triangle', 125, 495, 0.33, 0.32, 0.07],
  ['sine', 495, 550, 0.18, 0.15, 0.21],
];

// Talking without words, while a line types itself out. `type` is letters a second, and
// `letters` is how many go into one syllable. Each vowel is the two tones of a mouth.
export const SPEECH = {
  type: 42,
  letters: 4.4,
  gap: 0.088, // The shortest time between two syllables.
  longest: 0.15,
  lips: 0.022,
  level: 0.5,
  tones: [
    { q: 5, level: 1 },
    { q: 8, level: 0.55 },
  ],
  body: { hz: 420, level: 0.22 },
  // Most of it is “blub”, so the round vowels come first.
  vowels: [
    [330, 800],
    [430, 980],
    [600, 1150],
    [720, 1300],
    [500, 1700],
    [320, 2100],
  ],
  voices: {
    you: { hz: 178, tune: 0.2, fall: 0.12, mouth: 1.12 },
    boss: { hz: 102, tune: 0.16, fall: 0.18, mouth: 0.9 },
  },
};

// One short chirp when Ledger starts a line, wherever he says it.
export const LEDGER_CHIRP = [
  ['square', 1180, 1760, 0.055, 0.034],
  ['sine', 1760, 1420, 0.085, 0.06, 0.05],
];

// Handheld blower: a small motor, a fan whine and a rush of air.
export const BLOWER = {
  motorHz: 124,
  motor: 0.065,
  whineHz: 710,
  whine: 0.032,
  hissHz: 2550,
  hiss: 0.17,
  hissQ: 0.65,
};

export const FACTORY_AUDIO = {
  limit: 4,
  range: 24, // metres
  hold: 0.65, // seconds the rollers coast after the last load
  fade: 0.065,
  hissQ: 1.2,
  // Cables and panels are everywhere, so machines are always picked before them.
  hum: { solar: 0.3, array: 0.35, battery: 0.45, pylon: 0.25, tower: 0.4 },
};

// A motor, band-limited noise and a mechanical cycle. Depth controls how
// pronounced the strokes are, from a steady fan to a pulsing hydraulic press.
function voice(wave, hz, motor, hissHz, hiss, cycles, depth, bend) {
  return { wave, hz, motor, hissHz, hiss, cycles, depth, bend };
}

export const VOICES = {
  kiln: voice('triangle', 93, 0.095, 410, 0.42, 0.56, 0.28, 2),
  smelter: voice('sawtooth', 64, 0.067, 1750, 0.27, 1.7, 0.49, 3),
  press: voice('triangle', 115, 0.14, 900, 0.4, 1.25, 0.98, 47),
  recycler: voice('sawtooth', 112, 0.064, 2500, 0.21, 9, 0.57, 16),
  trap: voice('sine', 240, 0.034, 1050, 0.41, 0.35, 0.39, 24),
  reclaimer: voice('triangle', 142, 0.085, 1900, 0.26, 4.7, 0.8, 41),
  spinner: voice('sine', 326, 0.053, 3200, 0.12, 13, 0.22, 9),
  assembler: voice('triangle', 285, 0.09, 2300, 0.29, 3.4, 0.93, 90),
  refinery: voice('triangle', 172, 0.073, 570, 0.38, 0.76, 0.32, 11),
  melter: voice('sine', 122, 0.068, 3550, 0.18, 0.27, 0.44, 6),
  electrolyzer: voice('sine', 410, 0.052, 1500, 0.18, 19, 0.53, 38),
  mixer: voice('triangle', 75, 0.111, 630, 0.44, 2.3, 0.67, 9),
  fabricator: voice('sine', 515, 0.054, 2850, 0.17, 2.8, 0.7, 112),
  rocket: voice('sawtooth', 48, 0.09, 305, 0.68, 6, 0.19, 2),
  // Quieter logistics: soft rollers, sorting gates and storage lifts.
  hopper: voice('triangle', 83, 0.042, 760, 0.19, 3, 0.39, 2),
  splitter: voice('triangle', 218, 0.049, 2850, 0.13, 5.5, 0.93, 21),
  merger: voice('triangle', 164, 0.045, 1340, 0.15, 3.8, 0.67, 12),
  filter: voice('sine', 378, 0.029, 3300, 0.1, 7, 0.8, 64),
  priority: voice('sine', 270, 0.036, 2050, 0.1, 2.2, 0.85, 29),
  crate: voice('triangle', 132, 0.041, 960, 0.15, 1.6, 0.93, 9),
  silo: voice('sine', 102, 0.037, 420, 0.16, 0.47, 0.29, 3),
  dock: voice('triangle', 148, 0.044, 1250, 0.16, 2.7, 0.52, 7),
  beacon: voice('sine', 620, 0.018, 2600, 0.05, 0.8, 0.97, 5),
  fence: voice('sawtooth', 100, 0.021, 900, 0.09, 14, 0.24, 3),
  // Power hums, launchers tick over and a receiver's net creaks.
  solar: voice('sine', 100, 0.012, 1800, 0.012, 0.3, 0.2, 1),
  array: voice('sine', 100, 0.017, 2100, 0.018, 0.22, 0.26, 1),
  battery: voice('triangle', 50, 0.04, 600, 0.05, 0.5, 0.3, 1),
  pylon: voice('sawtooth', 100, 0.009, 2900, 0.035, 25, 0.18, 0),
  tower: voice('sawtooth', 50, 0.016, 2400, 0.055, 25, 0.22, 0),
  launcher: voice('triangle', 88, 0.05, 1450, 0.12, 1.1, 0.6, 26),
  receiver: voice('triangle', 126, 0.035, 700, 0.17, 1.9, 0.85, 12),
  unloader: voice('triangle', 192, 0.037, 1600, 0.14, 4.3, 0.75, 28),
  pad: voice('sine', 146, 0.038, 1150, 0.08, 0.6, 0.55, 18),
};

// Slowly overlapping chords over a low D. Each phrase has one far-off
// answering tone and a softer echo. Frequencies in Hz, times in seconds.
export const MUSIC = {
  fade: 0.18,
  phrase: 16,
  overlap: 5,
  drone: 73.42,
  droneLevel: 0.051,
  padLevel: 0.028,
  detune: 0.42,
  toneLevel: 0.032,
  toneAttack: 0.42,
  toneLength: 5,
  echoDelay: 1.25,
  echoLevel: 0.32,
  // [pad frequencies, tone frequency, tone delay]
  score: [
    [[110, 146.83, 220, 329.63], 440, 3],
    [[116.54, 174.61, 220, 293.66], 523.25, 9],
    [[98, 146.83, 233.08, 293.66], 392, 5],
    [[110, 164.81, 196, 261.63], 329.63, 8],
    [[87.31, 130.81, 220, 293.66], 587.33, 4],
    [[98, 146.83, 220, 329.63], 493.88, 10],
  ],
};

// Streamed tracks in media/music/. The menu piece loops. In a world, one of the
// others plays, then silence, then another at random, never the same twice running.
export const PLAYLIST = {
  menu: 'menu',
  tracks: [
    'red-dust-run',
    'sweep-line',
    'belt-parade',
    'low-orbit',
    'glass-dunes',
    'night-shift',
    'hopper-hop',
    'frost-cap',
    'long-haul',
    'clean-horizon',
  ],
  firstMin: 8,
  firstMax: 18,
  gapMin: 45,
  gapMax: 120,
};

// Recorded sounds, mixed with the code-made ones above. Names match media/sound/.
export const SAMPLES = {
  wander: 0.045, // How far pitch may drift from one play to the next.
  ease: 0.09, // Seconds for a running sound to follow its level.
  later: 2500, // Milliseconds before fetching the rarer hits.
};

// Recordings played with each cue: [sound, volume, delay, rate]. `keep` is how much
// of the code-made cue stays underneath once they are loaded.
export const RECORDED = {
  press: { keep: 0, play: [['press', 0.22]] },
  menuHover: { keep: 0, play: [['menuHover', 0.16]] },
  menuPress: { keep: 0, play: [['menuPress', 0.28]] },
  menuBack: { keep: 0, play: [['menuBack', 0.26]] },
  bag: { keep: 0, play: [['bag', 0.5]] },
  place: {
    keep: 0.5,
    play: [
      ['latch', 0.55],
      ['metal', 0.32, 0.03],
    ],
  },
  rotate: { keep: 0.35, play: [['ratchet', 0.4]] },
  demolish: {
    keep: 0.45,
    play: [
      ['collapse', 0.6],
      ['plate', 0.35, 0.05],
    ],
  },
  upgrade: { keep: 0.8, play: [['servo', 0.38]] },
  beltStart: { keep: 0.8, play: [['ratchet', 0.4]] },
  deposit: { keep: 0.75, play: [['box', 0.55]] },
  load: { keep: 0.75, play: [['box', 0.4]] },
  pack: {
    keep: 0.7,
    play: [
      ['box', 0.35],
      ['latch', 0.25, 0.1],
    ],
  },
  packing: { keep: 0.6, play: [['cloth', 0.3]] },
  drop: { keep: 0.6, play: [['box', 0.45]] },
  pickup: { keep: 0.8, play: [['cloth', 0.3]] },
  deny: { keep: 0, play: [['deny', 0.4]] },
  region: { keep: 0.7, play: [['region', 0.5]] },
  achieved: { keep: 0.7, play: [['achieved', 0.45]] },
  // A certificate: the same chord, stamped and filed.
  award: {
    keep: 0.7,
    play: [
      ['achieved', 0.4],
      ['latch', 0.35, 0.55],
      ['typing', 0.3, 0.8],
    ],
  },
  // Ledger types the new goal out.
  assigned: {
    keep: 0.6,
    play: [
      ['assigned', 0.4],
      ['typing', 0.3, 0.05],
      ['typing', 0.3, 0.17],
      ['typing', 0.32, 0.26],
    ],
  },
  celebrate: {
    keep: 0.9,
    play: [
      ['popper', 0.55],
      ['popper', 0.45, 1.1],
      ['fanfare', 0.5, 1.05],
    ],
  },
  bomb: { keep: 0, play: [['blast', 0.6]] },
  pulse: { keep: 0, play: [['pulse', 0.55]] },
  grapple: {
    keep: 0,
    play: [
      ['cut', 0.45],
      ['ratchet', 0.4, 0.12],
    ],
  },
  // A wall of dust giving way.
  cave: {
    keep: 0.8,
    play: [
      ['collapse', 0.75, 0, 0.8],
      ['dustStep', 0.5, 0.12, 0.6],
      ['slam', 0.35, 0.2, 0.8],
    ],
  },
  // A tank of dust leaving for the nearest hopper by itself.
  posted: {
    keep: 0.6,
    play: [
      ['popper', 0.35, 0, 0.8],
      ['recall', 0.3, 0.06, 1.2],
    ],
  },
  // The pin coming out of a Vacuum bomb, and then the throw.
  throw: {
    keep: 0.6,
    play: [
      ['latch', 0.5, 0, 1.3],
      ['cut', 0.3, 0.1, 0.8],
    ],
  },
  cord: { keep: 0.7, play: [['ratchet', 0.5, 0, 1.4]] },
  pound: {
    keep: 0,
    play: [
      ['slam', 0.8],
      ['landing', 0.5],
    ],
  },
  landing: {
    keep: 0,
    play: [
      ['landing', 0.45],
      ['cloth', 0.25],
    ],
  },
  groundStep: { keep: 0, play: [['groundStep', 0.2]] },
  dustStep: { keep: 0, play: [['dustStep', 0.3]] },
  iceStep: { keep: 0, play: [['iceStep', 0.28]] },
  chips: { keep: 0, play: [['chips', 0.35]] },
  shards: { keep: 0, play: [['shards', 0.3]] },
  crackle: { keep: 0, play: [['crackle', 0.3]] },
  chirp: { keep: 0, play: [['chirp', 0.3, 0, 1.25]] },
  chug: { keep: 0, play: [['chirp', 0.4, 0, 0.6]] },
  fire: { keep: 0.8, play: [['popper', 0.35, 0, 0.7]] },
  // A coil discharging, then the capsule cutting the air.
  launch: {
    keep: 0.5,
    play: [
      ['pulse', 0.4, 0, 1.35],
      ['cut', 0.45, 0.05, 0.9],
    ],
  },
  link: { keep: 0.4, play: [['servo', 0.45]] },
  // The bases: a door found, a door opened, and pods between them.
  found: { keep: 0.8, play: [['fanfare', 0.35, 0.1, 0.8]] },
  online: {
    keep: 0.8,
    play: [
      ['servo', 0.5],
      ['pulse', 0.4, 0.5, 0.7],
      ['fanfare', 0.4, 1],
    ],
  },
  ride: {
    keep: 0.7,
    play: [
      ['servo', 0.4],
      ['cut', 0.5, 0.7, 0.7],
    ],
  },
  memo: {
    keep: 0.7,
    play: [
      ['typing', 0.3],
      ['typing', 0.28, 0.11],
      ['typing', 0.32, 0.24],
    ],
  },
  log: { keep: 0.8, play: [['press', 0.3]] },
  liftoff: {
    keep: 0.9,
    play: [
      ['blast', 0.7, 0, 0.45],
      ['slam', 0.6, 0.2, 0.6],
      ['cut', 0.4, 1.2, 0.5],
    ],
  },
  strike: {
    keep: 0.8,
    play: [
      ['cut', 0.5, 0, 0.6],
      ['blast', 0.6, 0.55, 0.8],
      ['slam', 0.5, 0.6],
    ],
  },
  founding: {
    keep: 0.9,
    play: [
      ['region', 0.5],
      ['fanfare', 0.5, 0.9],
      ['popper', 0.4, 2.2],
    ],
  },
};

const sweep = (loop, volume, rate, hit, every, hitVolume = 1) => ({
  loop,
  volume,
  rate,
  hit,
  every,
  hitVolume,
});

// By tool id. Vacs hum, breakers chip, sonics ring and thermals burn.
export const SWEEP_SOUND = {
  0: sweep('bristles', 0.6, 1.12),
  1: sweep('bristles', 0.65, 0.9),
  2: sweep('broom', 0.6, 1),
  3: sweep('broom', 0.7, 0.88),
  4: sweep('broom', 0.35, 1.2),
  5: sweep('broom', 0.45, 1.05),
  6: sweep('broom', 0.5, 0.92),
  7: sweep('vacuum', 0.5, 0.95),
  8: sweep(null, 0, 1, 'chips', 0.34),
  9: sweep('broom', 0.3, 0.8, 'chips', 0.2, 0.7),
  10: sweep('broom', 0.5, 0.8, 'chips', 0.3, 0.7),
  11: sweep('vacuum', 0.55, 0.8, 'chips', 0.4, 0.5),
  12: sweep(null, 0, 1, 'shards', 0.3),
  13: sweep('broom', 0.35, 1.1, 'shards', 0.3, 0.8),
  14: sweep('vacuum', 0.5, 1.1, 'shards', 0.5, 0.6),
  15: sweep('vacuum', 0.5, 1.25, 'shards', 0.6, 0.5),
  16: sweep('vacuum', 0.4, 1.35, 'crackle', 1.1, 0.7),
  17: sweep('flame', 0.6, 1.2, 'crackle', 0.9, 0.8),
  18: sweep('flame', 0.55, 0.95, 'crackle', 0.8, 0.7),
  19: sweep('vacuum', 0.55, 0.7, 'crackle', 0.9, 0.6),
  20: sweep('vacuum', 0.4, 1.15),
};

export const ENGINES = {
  scuttle: { rate: 1.45, volume: 0.32, top: 9 },
  dash: { rate: 1.6, volume: 0.36, top: 20 },
  quad: { rate: 1.2, volume: 0.38, top: 11 },
  roller: { rate: 0.95, volume: 0.45, top: 11 },
  plow: { rate: 0.86, volume: 0.46, top: 14 },
  hauler: { rate: 0.78, volume: 0.5, top: 13 },
  crab: { rate: 1.05, volume: 0.34, top: 12 },
  // It hovers, so nothing crunches underneath.
  skimmer: { rate: 1.9, volume: 0.3, top: 26, gravel: 0 },
  titan: { rate: 0.55, volume: 0.62, top: 12, gravel: 1.6 },
};

// A recorded layer under each machine's own voice: [sound, volume, rate].
export const MACHINE_LAYERS = {
  kiln: ['flame', 0.5, 0.78],
  smelter: ['flame', 0.5, 1.02],
  press: ['works', 0.32, 0.8],
  recycler: ['works', 0.4, 1.22],
  dock: ['fan', 0.25, 0.7],
  trap: ['fan', 0.4, 1],
  reclaimer: ['fan', 0.45, 0.8],
  spinner: ['fan', 0.35, 1.3],
  assembler: ['crane', 0.38, 1.3],
  refinery: ['reactor', 0.4, 0.86],
  melter: ['iceDrift', 0.4, 0.9],
  electrolyzer: ['reactor', 0.36, 1.25],
  mixer: ['works', 0.36, 0.64],
  fabricator: ['reactor', 0.34, 1.08],
  rocket: ['crane', 0.6, 0.85],
};

// Loops by the biome of a passing dust whirl, squall or grit storm.
export const LOCAL_SOUND = [
  null,
  [['storm', 0.6, 1.25]],
  [['storm', 0.65, 1.05]],
  [
    ['storm', 0.5, 0.95],
    ['static', 0.35, 1],
  ],
  [['storm', 0.45, 1.45]],
  [
    ['storm', 0.45, 1.1],
    ['iceDrift', 0.5, 1.1],
  ],
];

export const SOUNDSCAPE = {
  shallow: 0.09, // Metres of dust that still sound like bare ground.
  stride: 1.25, // Metres between steps, plus `reach` seconds' worth of speed.
  reach: 0.11,
  jump: 4, // A move further than this in one frame is not walking.
  settle: 5,
  drop: 0.35, // Metres of fall before a landing is worth hearing.
  gravel: 0.42,
  vehicleBrush: 0.4,
  drone: 0.09,
  skates: 0.3,
  jets: 0.75, // Climbing, and holding a height.
  hover: 0.4,
  room: 0.24,
  breeze: 0.3,
  storm: 0.95,
  muffled: 0.3,
  weatherRange: 60,
  robotRange: 26, // Metres at which a robot's brushes can no longer be heard.
  robotBrush: 0.2,
  chirpRange: 15,
  chirpEvery: 6, // Seconds between remarks, from any of them.
  fireRange: 260,
  works: 0.16, // The hum of a busy yard, at its fullest.
  brushKept: 0.45, // Code-made brush noise left under a recording.
  gustsKept: 0.6,
};
