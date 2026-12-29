// A ratchet catching, then a short rising motor, distinct from the placement thump.
export const BELT_START = [
  ['noise', 3600, 1800, 0.045, 0.45],
  ['noise', 4100, 2200, 0.045, 0.35, 0.065],
  ['triangle', 125, 495, 0.33, 0.32, 0.07],
  ['sine', 495, 550, 0.18, 0.15, 0.21],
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
  unloader: voice('triangle', 192, 0.037, 1600, 0.14, 4.3, 0.75, 28),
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
