// Makes the guide beats the dances play until real songs are chosen. Every beat here was
// written for this file. PowerShell: node tools/emote-beats.js
//
// To use a real song, put it in media/music/emotes/ under the same name and change its line in
// songs.json: `loop` is how many seconds repeat, and `from` is where in the file they start.
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RATE = 48000;
const { PI, sin, exp, abs, floor, min, round } = Math;
const out = fileURLToPath(new URL('../media/music/emotes/', import.meta.url));
const midi = n => 440 * 2 ** ((n - 69) / 12);

let seed = 7;
const noise = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 31 - 1;
const make = (long, f) => Float32Array.from({ length: round(long * RATE) }, (_, i) => f(i / RATE));
// Noise with its low or high part taken away, shaped over time.
function hiss(long, low, high, shape) {
  let a = 0,
    b = 0;
  return make(long, t => {
    const white = noise();
    a += high * (white - a);
    b += low * (a - b);
    return (a - b) * shape(t);
  });
}
let clapped;
// The game's own clap. Run npm run import-sound first.
function clap() {
  if (clapped) return clapped;
  const file = fileURLToPath(new URL('../media/sound/emoteClap-1.ogg', import.meta.url));
  const raw = execFileSync('ffmpeg', [
    '-v',
    'error',
    '-i',
    file,
    '-f',
    'f32le',
    '-ac',
    '1',
    '-ar',
    `${RATE}`,
    '-',
  ]);
  return (clapped = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)));
}

const wave = {
  sine: p => sin(2 * PI * p),
  tri: p => 1 - 4 * abs((p % 1) - 0.5),
  saw: p => 2 * (p % 1) - 1,
  square: p => (p % 1 < 0.5 ? 1 : -1),
};
const pluck = (kind, note, long, gain, { fall = 5, slide = 0 } = {}) =>
  make(
    long,
    t =>
      gain *
      wave[kind](midi(note) * (t + slide * t * t)) *
      min(1, t / 0.006) *
      exp(-t * fall) *
      min(1, (long - t) / 0.02),
  );
const kick = (gain = 0.8) =>
  make(0.3, t => gain * sin(2 * PI * (48 * t + 5 * (1 - exp(-t * 32)))) * exp(-t * 11));
const snare = (gain = 0.5) => hiss(0.2, 0.08, 0.6, t => gain * 1.7 * exp(-t * 20));
const hat = (gain = 0.16, long = 0.05) => hiss(long, 0.55, 0.98, t => gain * 2.4 * exp((-t * 4) / long));
const drum = (note, gain) =>
  make(0.2, t => gain * sin(2 * PI * midi(note) * t * (1 - t * 0.4)) * exp(-t * 17));

// Each fills `put(beat, sound)` for one bar. `bar` counts from nothing.
const GUIDES = {
  // Beats here are at the full tempo, so the clap lands once in every four.
  trap: {
    beats: 4,
    bar(put, bar) {
      const root = [33, 33, 29, 31][floor(bar / 2) % 4];
      const second = bar % 2;
      put(0, kick());
      if (second) put(1.5, kick(0.6));
      else put(2.75, kick(0.6));
      put(2, snare(0.55));
      put(
        2,
        clap().map(v => v * 0.35),
      );
      for (let b = 0; b < 4; b += 0.5) put(b, hat(b % 1 ? 0.1 : 0.15));
      if (second) for (let i = 1; i < 6; i++) put(3 + i / 6, hat(0.06 + i * 0.018));
      put(0, pluck('sine', root, 0.95, 0.5, { fall: 1.6 }));
      put(
        second ? 1.5 : 2.75,
        pluck('sine', root + (second ? 7 : 0), 0.5, 0.42, { fall: 2, slide: second ? 0 : 0.2 }),
      );
      const tune = second
        ? [
            [0, 76],
            [0.75, 72],
            [1.5, 74],
            [3, 69],
          ]
        : [
            [0, 72],
            [0.75, 76],
            [1.5, 79],
            [2.5, 76],
            [3.25, 74],
          ];
      for (const [b, n] of tune) put(b, pluck('tri', n + 12, 0.5, 0.13, { fall: 7 }));
    },
  },
  pop: {
    beats: 4,
    bar(put, bar) {
      const chord = [
        [60, 64, 67],
        [55, 59, 62],
        [57, 60, 64],
        [53, 57, 60],
      ][bar % 4];
      for (let b = 0; b < 4; b++) {
        put(b, kick(0.75));
        put(b + 0.5, hat(0.17, 0.09));
        put(b + 0.5, pluck('saw', chord[0] - 24, 0.2, 0.2, { fall: 6 }));
        if (b % 2)
          put(
            b,
            clap().map(v => v * 0.6),
          );
      }
      for (const b of [0, 0.75, 1.5, 2.5, 3.25])
        for (const n of chord) put(b, pluck('saw', n + 12, 0.18, 0.055, { fall: 9 }));
      [0, 2, 1, 2].forEach((k, i) =>
        put(i + (i % 2) / 2, pluck('square', chord[k] + 24, 0.25, 0.05, { fall: 6 })),
      );
    },
  },
  waltz: {
    beats: 3,
    bar(put, bar) {
      const [root, ...chord] = [
        [48, 64, 67, 72],
        [43, 62, 65, 71],
        [43, 62, 65, 71],
        [48, 64, 67, 72],
        [45, 64, 69, 72],
        [41, 65, 69, 72],
      ][bar % 6];
      put(0, pluck('tri', root, 0.5, 0.42, { fall: 4 }));
      for (const b of [1, 2]) for (const n of chord) put(b, pluck('tri', n, 0.2, 0.09, { fall: 11 }));
      const tune = [
        [
          [0, 79],
          [2, 76],
        ],
        [
          [0, 77],
          [1, 74],
        ],
        [
          [0, 74],
          [1, 77],
          [2, 79],
        ],
        [[0, 76]],
        [
          [0, 81],
          [2, 79],
        ],
        [
          [0, 77],
          [1, 76],
          [2, 74],
        ],
      ][bar % 6];
      for (const [b, n] of tune)
        put(
          b,
          make(
            0.6,
            t => 0.12 * sin(2 * PI * midi(n) * t + 0.1 * sin(t * 34)) * min(1, t / 0.03) * exp(-t * 2.4),
          ),
        );
    },
  },
  funk: {
    beats: 4,
    bar(put, bar) {
      const root = bar % 4 === 3 ? 43 : 40;
      for (const b of [0, 1.5, 2.5]) put(b, kick(0.75));
      for (const b of [1, 3]) put(b, snare(0.5));
      for (let b = 0; b < 4; b += 0.25) put(b, hat(b % 1 === 0.5 ? 0.15 : 0.07));
      for (const [b, n] of [
        [0, 0],
        [0.75, 0],
        [1.25, 10],
        [1.5, 12],
        [2.5, 7],
        [3, 10],
        [3.5, 5],
      ])
        put(b, pluck('saw', root + n - 12, 0.22, 0.27, { fall: 7 }));
      for (const b of [0.5, 1.25, 2.25, 3.25, 3.75])
        for (const n of [64, 67, 74]) put(b, pluck('square', n + root - 40, 0.07, 0.05, { fall: 18 }));
    },
  },
  electro: {
    beats: 4,
    bar(put, bar) {
      const root = [45, 45, 41, 43][bar % 4];
      for (let b = 0; b < 4; b++) put(b, kick(0.7));
      for (const b of [1, 3]) put(b, snare(0.35));
      for (let b = 0.5; b < 4; b++) put(b, hat(0.13));
      for (let i = 0; i < 16; i++)
        put(
          i / 4,
          pluck('square', root + [0, 12, 7, 12, 3, 12, 7, 15][i % 8] + (i % 3 ? 12 : 0), 0.1, 0.085, {
            fall: 12,
          }),
        );
      put(0, pluck('saw', root - 12, 0.35, 0.22, { fall: 4 }));
      put(2.5, pluck('saw', root - 12, 0.25, 0.2, { fall: 5 }));
    },
  },
  rock: {
    beats: 4,
    bar(put, bar) {
      const root = [40, 43, 45, 38][bar % 4];
      for (const b of [0, 2, 2.5]) put(b, kick(0.8));
      for (const b of [1, 3]) put(b, snare(0.6));
      for (let b = 0; b < 4; b += 0.5) put(b, hat(0.12));
      const power = long =>
        make(
          long,
          t =>
            0.17 *
            Math.tanh(
              3 *
                (wave.saw(midi(root) * t) +
                  wave.saw(midi(root + 7) * t) +
                  0.6 * wave.saw(midi(root + 12) * t)),
            ) *
            min(1, t / 0.005) *
            min(1, (long - t) / 0.03),
        );
      for (const [b, long] of [
        [0, 0.42],
        [1, 0.16],
        [1.5, 0.16],
        [2, 0.42],
        [3, 0.16],
        [3.5, 0.2],
      ])
        put(b, power(long));
      if (bar >= 2)
        [0, 3, 5, 7, 10, 7, 5, 3].forEach((n, i) =>
          put(
            i / 2,
            make(
              0.24,
              t => 0.1 * Math.tanh(2 * wave.saw(midi(64 + n) * t + 0.05 * sin(t * 36))) * exp(-t * 4),
            ),
          ),
        );
    },
  },
  conga: {
    beats: 4,
    bar(put, bar) {
      const chord = bar % 4 < 2 ? [60, 64, 67] : bar % 4 === 2 ? [55, 59, 65] : [60, 64, 67];
      for (const b of [0, 1, 2]) put(b, kick(0.65));
      for (const [b, n] of [
        [0, 55],
        [0.5, 60],
        [1, 55],
        [1.5, 60],
        [2, 55],
        [2.75, 62],
        [3.25, 50],
      ])
        put(b, drum(n, 0.38));
      put(3, snare(0.5));
      for (let b = 0; b < 4; b += 0.5) put(b, hat(0.1, 0.07));
      for (const [b, n] of [
        [0, 0],
        [1, 7],
        [2, 0],
        [3, 7],
      ])
        put(b, pluck('tri', chord[0] - 24 + n, 0.3, 0.32, { fall: 5 }));
      for (const b of [0.5, 1.5, 2.5, 3])
        for (const n of chord)
          put(b, pluck('saw', n + 12, b === 3 ? 0.3 : 0.12, 0.06, { fall: b === 3 ? 4 : 10 }));
    },
  },
};

// The tempo has to match the moves in src/render/emote-moves.js.
const SONGS = {
  waltz: ['waltz', 138, 6],
  electro: ['electro', 135, 4],
  funk: ['funk', 105, 4],
  rock: ['rock', 124, 4],
  raise: ['pop', 120, 4],
  trap: ['trap', 140, 8],
  pop: ['pop', 128, 4],
  conga: ['conga', 114, 4],
};

await mkdir(out, { recursive: true });
const list = JSON.parse(await readFile(path.join(out, 'songs.json'), 'utf8').catch(() => '{}'));
for (const [name, [kind, bpm, bars]] of Object.entries(SONGS)) {
  // A song somebody chose is never written over.
  if (list[name] && !list[name].guide) continue;
  const { beats, bar } = GUIDES[kind];
  const beat = 60 / bpm;
  const mix = new Float32Array(round(bars * beats * beat * RATE));
  for (let n = 0; n < bars; n++)
    bar((b, data) => {
      const start = round((n * beats + b) * beat * RATE);
      // What rings on past the end is heard at the start, so the join cannot be.
      data.forEach((v, i) => (mix[(start + i) % mix.length] += v * 0.55));
    }, n);
  const sound = mix.map(v => 0.9 * Math.tanh(v));
  const args = ['-v', 'error', '-y', '-f', 'f32le', '-ar', `${RATE}`, '-ac', '1', '-i', '-'];
  args.push('-c:a', 'libopus', '-b:a', '80k', '-map_metadata', '-1');
  args.push('-fflags', '+bitexact', '-flags:a', '+bitexact', path.join(out, `${name}.ogg`));
  execFileSync('ffmpeg', args, { input: Buffer.from(sound.buffer) });
  list[name] = { from: 0, loop: +(mix.length / RATE).toFixed(4), guide: true };
}
await writeFile(path.join(out, 'songs.json'), `${JSON.stringify(list, null, 2)}\n`);
console.log(`${Object.keys(list).length} songs in media/music/emotes/`);
