// Ledger's voice, made entirely in code: one or two words of nonsense, with the feeling in
// the tune. A buzz goes through the shapes of a mouth, then through a small metal body.
// PowerShell:
//   node tools/ledger-voice.js                  every style, in media/dialogue/auditions
//   node tools/ledger-voice.js --style=droid    every take, in media/dialogue/finished
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RATE = 48000;
const root = fileURLToPath(new URL('../media/dialogue', import.meta.url));

// hz: his resting note. mouth: above 1 is a smaller head. stairs: seconds each note is held,
// for a voice that moves in steps. ring, body, whistle and crush are how much of a robot he is.
const STYLES = {
  toy: { hz: 235, mouth: 1.2, stairs: 0, ring: 0.1, body: 0.25, whistle: 0.04, crush: 1, life: 0 },
  robot: { hz: 205, mouth: 1.12, stairs: 0.05, ring: 0.35, body: 0.5, whistle: 0.05, crush: 2, life: 0 },
  // The owner's choice: high, lively and teasing.
  droid: {
    hz: 330,
    mouth: 1.36,
    stairs: 0.022,
    ring: 0.1,
    body: 0.38,
    whistle: 0.45,
    crush: 2,
    life: 1,
    whimsy: 1,
  },
};
// What one unit of `life` adds to the acting.
const LIFE = {
  swing: 0.45, // How much further the tune strays from its own middle.
  scoop: 2.5, // Semitones below the note that a word starts.
  wobble: 0.8, // Semitones of shake on a long note, and how fast.
  rate: 6.5,
  long: 0.19, // Seconds before a note counts as long,
  hold: 0.3, // and how much longer it is then held.
  punch: 0.045, // Extra loudness for each semitone above the middle.
};
const FLAT = 'deadpan'; // The one mood with no life in it, ever.

// Whimsy: he teases. Every note lands on a playground scale, where 7 then 4 is “nyah-nyah”,
// words hop, and something inside him snickers. Chirps are [seconds after the word ends,
// semitones, loudness].
const SCALE = [0, 2, 4, 7, 9];
const CHIME = 0.5; // How loud the chirps are beside his voice.
const HOP = 3; // Semitones a word overshoots before it settles.
const SNICKER = [
  [0.05, 21, 0.45],
  [0.11, 16, 0.4],
  [0.18, 21, 0.45],
  [0.24, 16, 0.4],
];
const WINK = [
  [0.05, 16, 0.45],
  [0.11, 24, 0.55],
];
const CHIRPS = {
  'helpful-1': WINK,
  'helpful-5': WINK,
  'insult-3': SNICKER,
  'insult-5': SNICKER,
  'smug-1': WINK,
  'smug-4': SNICKER,
  'deadpan-1': [[0.38, 0, 0.45]], // A long wait, then one tired note.
  'proud-3': WINK,
};
const onScale = note => {
  const octave = Math.floor(note / 12) * 12;
  const all = [...SCALE, 12].map(one => one + octave);
  return all.reduce((a, b) => (Math.abs(b - note) < Math.abs(a - note) ? b : a));
};

// Each vowel is three tones of a mouth, in Hz.
const VOWELS = {
  i: [300, 2250, 3000],
  I: [400, 1950, 2600],
  e: [560, 1800, 2500],
  a: [760, 1250, 2500],
  A: [820, 1750, 2600], // The flat, pinched one in “nyah”.
  u: [640, 1150, 2400],
  o: [480, 880, 2400],
  U: [320, 850, 2250],
};
// at: where the mouth starts. hold: seconds it stays there. voice: how much buzz gets out.
// puff: a burst of air, as [loudness, Hz]. breath: air over the whole of it.
const CONSONANTS = {
  b: { at: [200, 850, 2200], hold: 0.045, voice: 0.12, puff: [0.25, 900] },
  d: { at: [200, 1750, 2700], hold: 0.04, voice: 0.12, puff: [0.35, 3800] },
  g: { at: [200, 2000, 2300], hold: 0.045, voice: 0.1, puff: [0.35, 1900] },
  p: { at: [220, 850, 2200], hold: 0.055, voice: 0, puff: [0.55, 1100] },
  t: { at: [220, 1750, 2700], hold: 0.05, voice: 0, puff: [0.7, 4500] },
  k: { at: [220, 2000, 2300], hold: 0.055, voice: 0, puff: [0.65, 2000] },
  w: { at: [300, 620, 2200], hold: 0.04, voice: 0.55 },
  l: { at: [350, 1050, 2850], hold: 0.045, voice: 0.55 },
  y: { at: [280, 2300, 3000], hold: 0.035, voice: 0.55 },
  m: { at: [250, 1000, 2200], hold: 0.075, voice: 0.4 },
  n: { at: [250, 1500, 2500], hold: 0.07, voice: 0.4 },
  h: { at: null, hold: 0.06, voice: 0, breath: [0.3, 1600] },
  s: { at: null, hold: 0.08, voice: 0, breath: [0.4, 6500] },
};

// A syllable is its sounds, the seconds its vowel lasts, and the notes it slides through in
// semitones from his resting note. A number on its own is a pause.
const HEH = [0.07, ['h e', 0.05, 9, 7], ['h e', 0.05, 7, 4], ['h e', 0.07, 4, 2]];
const TAKES = {
  // Far too keen, and already finding you funny.
  'helpful-1': ['Bip-ba!', ['b I p', 0.07, 4, 5], ['b a', 0.2, 7, 12, 10]],
  'helpful-2': ['Hebba, heh-heh!', ['h e', 0.09, 2, 4], ['b a', 0.18, 9, 11, 7], ...HEH],
  'helpful-3': ['Yabba-bip!', ['y a', 0.09, 0, 3], ['b a', 0.08, 4, 5], 0.09, ['b I p', 0.1, 9, 13]],
  'helpful-4': ['Woo-hoo!', ['w U', 0.14, 2, 7], ['h U', 0.24, 8, 13, 9]],
  'helpful-5': ['Gleebo!', ['g l i', 0.15, 5, 9], ['b o', 0.19, 4, 9]],
  // A compliment, a wait to let you enjoy it, and then the truth.
  'insult-1': ['Yay... nub! Heh-heh.', ['y e', 0.24, 7, 12, 11], 0.24, ['n u b', 0.12, 2, -2], ...HEH],
  'insult-2': ['Nyah-nyah!', ['n y A', 0.15, 7, 7], ['n y A', 0.22, 4, 4, 2]],
  'insult-3': ['Wooow... bub.', ['w a', 0.3, 4, 11, 5], 0.22, ['b u b', 0.13, 2, 0]],
  'insult-4': ['Heh-heh, goob!', ['h e', 0.05, 9, 7], ['h e', 0.06, 7, 5], 0.14, ['g U b', 0.24, 4, 8, 0]],
  'insult-5': ['Awwww, dubba!', ['a', 0.36, 5, 10, 2], 0.12, ['d u', 0.08, 7, 7], ['b a', 0.15, 4, 4]],
  // He knew. He let you find out.
  'smug-1': ['Mmm-hmm!', ['m U m', 0.12, 4, 2], ['h U m', 0.24, 2, 5, 10]],
  'smug-2': ['Ah-ah, bub!', ['a', 0.07, 7, 7], 0.05, ['h a', 0.07, 7, 7], 0.1, ['b u b', 0.17, 4, 2]],
  'smug-3': ['Nobe-nobe!', ['n o b', 0.14, 7, 7], ['n o b', 0.22, 4, 4]],
  'smug-4': ['Gob... beck!', ['g o b', 0.12, 2, 4], 0.16, ['b e k', 0.13, 9, 12]],
  'smug-5': ['Weeeebly?', ['w i', 0.3, 7, 2, 5], ['b l i', 0.2, 4, 12]],
  // One note, and no interest in another. The teasing is in how long he waits.
  'deadpan-1': ['Nub.', ['n u b', 0.14, -4, -4]],
  'deadpan-2': ['Bub.', ['b u b', 0.12, -3, -4]],
  'deadpan-3': ['Oh-kib.', ['o', 0.12, -3, -3], ['k I b', 0.12, -4, -4]],
  'deadpan-4': ['Meb.', ['m e b', 0.18, -4, -5]],
  'deadpan-5': ['Nub. Heh.', ['n u b', 0.13, -4, -4], 0.34, ['h e', 0.07, -3, -4]],
  // Soft and slow, until he catches himself being nice.
  'proud-1': ['Awww, bib.', ['o', 0.4, 2, 6, 3], ['b I b', 0.13, 4, 3]],
  'proud-2': ['Mmm, gleeb.', ['m U m', 0.2, 0, 2], ['g l i b', 0.28, 5, 7, 4]],
  'proud-3': ['Ohh!', ['o', 0.42, 1, 8, 6]],
  'proud-4': ['Goob wob.', ['g U b', 0.17, 2, 4], ['w o b', 0.26, 5, 6, 1]],
  'proud-5': ['Yoob... heh-heh.', ['y U b', 0.38, 3, 6, 0], 0.16, ...HEH.slice(1)],
  // Noises on their own.
  'adlib-bip': ['Bip!', ['b I p', 0.08, 9, 13]],
  'adlib-sadboop': ['Booop.', ['b U p', 0.5, 3, 0, -8]],
  'adlib-giggle': [
    'Hee-hee-hee-hee',
    ['h i', 0.05, 12, 9],
    ['h i', 0.05, 14, 12],
    ['h i', 0.05, 12, 9],
    ['h i', 0.05, 9, 7],
    ['h i', 0.09, 7, 2],
  ],
  'adlib-taunt': [
    'Nyah-nyah, nyah-nyah!',
    ['n y A', 0.12, 7, 7],
    ['n y A', 0.12, 4, 4],
    ['n y A', 0.1, 9, 9],
    ['n y A', 0.12, 7, 7],
    ['n y A', 0.2, 4, 4],
  ],
  'adlib-processing': ['Bip-bip-bip', ['b I', 0.05, 2, 2], ['b I', 0.05, 7, 7], ['b I', 0.05, 4, 4]],
  'adlib-cough': ['Uh-hum.', ['h u', 0.06, -2, -5], 0.05, ['h u m', 0.12, 0, -4]],
  'adlib-gasp': ['Hah!', ['h a', 0.16, 6, 16]],
  'adlib-tsk': ['Tuh-tuh-tuh.', ['t u', 0.035, 4, 2], 0.09, ['t u', 0.035, 4, 2], 0.09, ['t u', 0.04, 2, 0]],
  'adlib-tune': ['Dee-da-doo', ['d i', 0.1, 5, 5], ['d a', 0.1, 9, 9], ['d U', 0.24, 12, 12, 11]],
};

const mix = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t);
const along = (list, t) => {
  const x = Math.min(0.9999, Math.max(0, t)) * (list.length - 1);
  return mix(list[Math.floor(x)], list[Math.floor(x) + 1], ease(x % 1));
};

// The same take always sounds the same.
function noise(seed) {
  let state = seed >>> 0 || 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 31 - 1;
  };
}

// What the mouth does and when, as a list of moments to move between.
function score(syllables, life, whimsy) {
  const sung = syllables.filter(Array.isArray).flatMap(([, , ...tune]) => tune);
  const middle = sung.reduce((sum, one) => sum + one, 0) / sung.length;
  const swing = note => {
    const wide = middle + (note - middle) * (1 + LIFE.swing * life);
    return whimsy ? onScale(wide) : wide;
  };
  const punch = note => Math.max(0.6, 1 + LIFE.punch * life * (note - middle));
  const moments = [];
  const puffs = [];
  let time = 0.01;
  const add = (seconds, mouth, voice, note, breath = [0, 2000]) => {
    time += seconds;
    moments.push({ time, mouth, voice, note, breath });
  };
  add(0, null, 0, 0);
  for (const one of syllables) {
    if (typeof one === 'number') {
      add(one, null, 0, moments.at(-1).note);
      continue;
    }
    const [sounds, written, ...tune] = one;
    const long = written >= LIFE.long;
    const seconds = written * (long ? 1 + LIFE.hold * life : 1);
    const notes = (tune.length > 1 ? tune : [tune[0], tune[0]]).map(swing);
    const letters = sounds.split(' ');
    const centre = letters.findIndex(letter => VOWELS[letter]);
    const vowel = VOWELS[letters[centre]];
    const close = (letter, note) => {
      const { at, hold, voice, puff, breath } = CONSONANTS[letter];
      add(0.018, at ?? vowel, voice, note, breath);
      add(hold, at ?? vowel, voice, note, breath);
      if (puff) puffs.push({ time, level: puff[0], hz: puff[1] });
    };
    for (const letter of letters.slice(0, centre)) close(letter, notes[0] - LIFE.scoop * life);
    add(0.022, vowel, punch(notes[0]), notes[0] - LIFE.scoop * life * 0.6);
    const steps = Math.max(8, Math.round(seconds / 0.012));
    for (let k = 1; k <= steps; k++) {
      const t = k / steps;
      const shake = long ? LIFE.wobble * life * t * Math.sin(2 * Math.PI * LIFE.rate * seconds * t) : 0;
      const scoop = LIFE.scoop * life * 0.6 * Math.max(0, 1 - (seconds * t) / 0.045);
      const note = along(notes, t);
      const into = (seconds * t) / 0.11; // Up over the note and back, in a tenth of a second.
      const hop = into < 1 ? HOP * whimsy * Math.sin(Math.PI * into) : 0;
      add(seconds / steps, vowel, punch(note) * (1 - 0.24 * t), note + shake + hop - scoop);
    }
    for (const letter of letters.slice(centre + 1)) close(letter, notes.at(-1));
    add(0.03, null, 0, notes.at(-1));
  }
  const spoken = time;
  add(0.02, null, 0, moments.at(-1).note);
  // A closed mouth keeps the shape of whatever is next to it.
  let shape = moments.find(one => one.mouth).mouth;
  for (const one of moments) shape = one.mouth ??= shape;
  return { moments, puffs, spoken, seconds: time + 0.12 };
}

// A tone the mouth lets through. Its pitch can move on every sample.
function resonator(width) {
  const fall = Math.exp((-Math.PI * width) / RATE);
  let a = 0;
  let b = 0;
  return (input, hz) => {
    const turn = 2 * fall * Math.cos((2 * Math.PI * Math.min(hz, RATE * 0.45)) / RATE);
    const out = (1 - turn + fall * fall) * input + turn * a - fall * fall * b;
    b = a;
    a = out;
    return out;
  };
}

// Air, loudest around one tone.
function hiss(width) {
  const tone = resonator(width);
  let last = 0;
  return (input, hz) => {
    const out = tone(input, hz);
    const clear = out - last; // Takes out the rumble.
    last = out;
    return clear * (RATE / (2 * Math.PI * hz));
  };
}

function speak(name, style) {
  const [, ...syllables] = TAKES[name];
  const flat = name.startsWith(FLAT);
  const { whimsy = 0, life } = style;
  const { moments, puffs, spoken, seconds } = score(syllables, flat ? 0 : life, flat ? 0 : whimsy);
  const chirps = whimsy ? (CHIRPS[name] ?? []) : [];
  const ring = chirps.length ? chirps.at(-1)[0] + 0.3 : 0;
  const out = new Float32Array(Math.ceil((seconds + ring) * RATE));
  const dice = noise([...name].reduce((sum, letter) => sum * 31 + letter.charCodeAt(0), 7));
  const mouth = [80, 110, 160, 220, 280].map(resonator);
  const air = hiss(900);
  const burst = hiss(1200);
  const body = new Float32Array(Math.round(0.0062 * RATE));
  let [phase, second, high, held, note, stairAt, soft] = [0, 0.3, 0, 0, 0, -1, 0];
  let now = 0;
  for (let i = 0; i < out.length; i++) {
    const time = i / RATE;
    while (now < moments.length - 2 && moments[now + 1].time <= time) now++;
    const a = moments[now];
    const b = moments[now + 1];
    const t = ease(Math.min(1, Math.max(0, (time - a.time) / Math.max(1e-4, b.time - a.time))));
    const exact = mix(a.note, b.note, t);
    if (!style.stairs) note = exact;
    else if (time - stairAt >= style.stairs) {
      note = Math.round(exact * 2) / 2;
      stairAt = time;
    }
    const voice = mix(a.voice, b.voice, t);
    const hz = style.hz * 2 ** (note / 12);
    phase = (phase + hz / RATE) % 1;
    second = (second + (hz * 1.006) / RATE) % 1;
    high = (high + (hz * 4) / RATE) % 1;
    // Two soft-edged buzzes slightly out of tune with each other.
    const pulse = p => Math.exp(-9 * p) - 0.111 + (p > 0.96 ? (p - 0.96) * 25 : 0);
    const buzz = pulse(phase) + 0.6 * pulse(second);
    const breath = (mix(a.breath[0], b.breath[0], t) + 0.012 * voice) * dice();
    let sound = buzz * voice + breath * 0.5;
    const shape = [0, 1, 2].map(k => mix(a.mouth[k], b.mouth[k], t) * style.mouth);
    shape.push(3600 * style.mouth, 4600 * style.mouth);
    for (let k = 0; k < mouth.length; k++) sound = mouth[k](sound, shape[k]);
    sound += air(breath, mix(a.breath[1], b.breath[1], t)) * 0.5;
    let pop = 0;
    let popHz = 2000;
    for (const one of puffs) {
      const since = time - one.time;
      if (since < 0 || since > 0.06) continue;
      pop += one.level * Math.exp(-since / 0.009) * Math.min(1, since / 0.001);
      popHz = one.hz;
    }
    sound += burst(pop * dice(), popHz) * 0.5;
    sound += style.whistle * voice * 0.35 * Math.sin(2 * Math.PI * high);
    sound *= 1 - style.ring + style.ring * Math.sin(2 * Math.PI * 70 * time) * 1.4;
    for (const [after, step, level] of chirps) {
      const since = time - spoken - after;
      if (since < 0) continue;
      const turn = 2 * Math.PI * style.hz * 2 ** (step / 12) * since;
      const bell = Math.sin(turn) + 0.25 * Math.exp(-since / 0.03) * Math.sin(2.76 * turn);
      sound += CHIME * level * bell * Math.min(1, since / 0.003) * Math.exp(-since / 0.075);
    }
    // The echo inside a small metal box.
    const echo = body[i % body.length];
    soft += 0.5 * (echo - soft);
    sound += style.body * soft;
    body[i % body.length] = sound;
    if (i % style.crush === 0) held = sound;
    out[i] = held;
  }
  return finish(out);
}

// Trims the ends, then sets the level as tools/voice-dialogue.js does for the others.
function finish(samples) {
  // Takes out anything too low to be him.
  let [low, before] = [0, 0];
  const keep = Math.exp((-2 * Math.PI * 130) / RATE);
  for (let i = 0; i < samples.length; i++) {
    low = keep * (low + samples[i] - before);
    before = samples[i];
    samples[i] = low;
  }
  // And lifts the top, so he is clear on small speakers.
  for (let i = samples.length - 1; i > 0; i--) samples[i] -= 0.85 * samples[i - 1];
  const size = RATE / 100;
  const power = [];
  for (let i = 0; i + size <= samples.length; i += size)
    power.push(samples.subarray(i, i + size).reduce((sum, one) => sum + one * one, 0) / size);
  const top = Math.max(...power);
  const voiced = power.filter(one => one > top / 100);
  const by = 10 ** (-20 / 20) / Math.sqrt(voiced.reduce((sum, one) => sum + one, 0) / voiced.length);
  const end = (power.findLastIndex(one => one > top / 10000) + 2) * size;
  const out = samples.slice(0, Math.min(samples.length, end));
  const fade = 0.02 * RATE;
  return out.map((one, i) => 0.84 * Math.tanh((one * by) / 0.84) * Math.min(1, (out.length - i) / fade));
}

async function save(samples, file) {
  const out = Buffer.alloc(44 + samples.length * 2);
  out.write('RIFF', 0);
  out.writeUInt32LE(out.length - 8, 4);
  out.write('WAVEfmt ', 8);
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20);
  out.writeUInt16LE(1, 22);
  out.writeUInt32LE(RATE, 24);
  out.writeUInt32LE(RATE * 2, 28);
  out.writeUInt16LE(2, 32);
  out.writeUInt16LE(16, 34);
  out.write('data', 36);
  out.writeUInt32LE(out.length - 44, 40);
  samples.forEach((one, i) => out.writeInt16LE(Math.round(one * 32767), 44 + i * 2));
  await writeFile(file, out);
}

const wanted = process.argv.find(one => one.startsWith('--style='))?.slice(8);
if (wanted) {
  if (!STYLES[wanted]) throw new Error(`Styles are ${Object.keys(STYLES).join(', ')}`);
  const out = path.join(root, 'finished');
  await mkdir(out, { recursive: true });
  for (const name of Object.keys(TAKES))
    await save(speak(name, STYLES[wanted]), path.join(out, `ledger-${name}.wav`));
  console.log(`Wrote ${Object.keys(TAKES).length} takes. Put them in the game with: npm run import-voices`);
} else {
  const out = path.join(root, 'auditions');
  await mkdir(out, { recursive: true });
  for (const [style, settings] of Object.entries(STYLES)) {
    const joined = [];
    let mood = '';
    for (const name of Object.keys(TAKES)) {
      // A longer wait between moods than between takes.
      const gap = mood && mood !== name.split('-')[0] ? 1.1 : 0.4;
      mood = name.split('-')[0];
      for (let i = 0; i < gap * RATE; i++) joined.push(0);
      for (const one of speak(name, settings)) joined.push(one);
    }
    await save(Float32Array.from(joined), path.join(out, `ledger-${style}.wav`));
    console.log(`ledger-${style}.wav: ${(joined.length / RATE).toFixed(1)} s`);
  }
}
