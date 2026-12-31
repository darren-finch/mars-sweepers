// Original menu and in-game music for I Want A Promotion. The tracks are written here
// and rendered to media/music/, so a clone can play them without this script.
// PowerShell: node tools/compose-music.js
import { execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RATE = 48000;
const root = fileURLToPath(new URL('..', import.meta.url));
const out = path.join(root, 'media/music');

const midi = n => 440 * 2 ** ((n - 69) / 12);
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

function env(t, attack, decay, sustain, release, hold) {
  if (t < 0) return 0;
  if (t < attack) return t / attack;
  if (t < attack + decay) return 1 - (1 - sustain) * ((t - attack) / decay);
  if (t < hold) return sustain;
  if (t < hold + release) return sustain * (1 - (t - hold) / release);
  return 0;
}

function osc(kind, phase) {
  const p = phase - Math.floor(phase);
  if (kind === 'sine') return Math.sin(p * Math.PI * 2);
  if (kind === 'tri') return 1 - 4 * Math.abs(p - 0.5);
  if (kind === 'saw') return 2 * p - 1;
  return p < 0.5 ? 1 : -1;
}

class Mix {
  constructor(seconds) {
    this.n = Math.ceil(seconds * RATE);
    this.L = new Float32Array(this.n);
    this.R = new Float32Array(this.n);
  }
  add(i, left, right) {
    if (i < 0 || i >= this.n) return;
    this.L[i] += left;
    this.R[i] += right;
  }
}

function tone(
  mix,
  {
    start,
    dur,
    hz,
    kind = 'sine',
    gain = 0.1,
    pan = 0,
    attack = 0.01,
    decay = 0.08,
    sustain = 0.7,
    release = 0.12,
    vibrato = 0,
    slide = 0,
  },
) {
  const i0 = Math.floor(start * RATE);
  const n = Math.ceil((dur + release) * RATE);
  const left = Math.cos(((pan + 1) * Math.PI) / 4);
  const right = Math.sin(((pan + 1) * Math.PI) / 4);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    const f = hz * (1 + slide * t) * (1 + vibrato * Math.sin(t * 11));
    phase += f / RATE;
    const a = env(t, attack, decay, sustain, release, dur) * gain;
    const s = osc(kind, phase) * a;
    mix.add(i0 + i, s * left, s * right);
  }
}

function noiseHit(mix, { start, dur, gain, pan = 0, hp = 0.2, random }) {
  const i0 = Math.floor(start * RATE);
  const n = Math.ceil(dur * RATE);
  const left = Math.cos(((pan + 1) * Math.PI) / 4);
  const right = Math.sin(((pan + 1) * Math.PI) / 4);
  let prev = 0;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const white = random() * 2 - 1;
    prev += hp * (white - prev);
    const s = (white - prev) * gain * (1 - t) ** 2;
    mix.add(i0 + i, s * left, s * right);
  }
}

function kick(mix, start, gain = 0.55) {
  tone(mix, {
    start,
    dur: 0.16,
    hz: 148,
    kind: 'sine',
    gain,
    attack: 0.002,
    decay: 0.05,
    sustain: 0.25,
    release: 0.12,
    slide: -4.2,
  });
}

function hat(mix, start, gain, random, open = false) {
  noiseHit(mix, { start, dur: open ? 0.18 : 0.045, gain, pan: 0.15, hp: 0.65, random });
}

function snare(mix, start, gain, random) {
  noiseHit(mix, { start, dur: 0.14, gain: gain * 0.7, pan: -0.08, hp: 0.35, random });
  tone(mix, {
    start,
    dur: 0.08,
    hz: 196,
    kind: 'tri',
    gain: gain * 0.35,
    attack: 0.001,
    decay: 0.04,
    sustain: 0.2,
    release: 0.08,
  });
}

function pad(mix, start, dur, notes, gain) {
  for (const [note, pan] of notes.map((n, i) => [n, (i - 1.5) * 0.28])) {
    tone(mix, {
      start,
      dur,
      hz: midi(note),
      kind: 'tri',
      gain: gain * 0.2,
      pan,
      attack: 1.15,
      decay: 0.6,
      sustain: 0.78,
      release: 1.1,
    });
    tone(mix, {
      start,
      dur,
      hz: midi(note) * 1.003,
      kind: 'sine',
      gain: gain * 0.18,
      pan: -pan,
      attack: 1.3,
      decay: 0.5,
      sustain: 0.74,
      release: 1.2,
    });
    tone(mix, {
      start,
      dur,
      hz: midi(note + 12),
      kind: 'sine',
      gain: gain * 0.1,
      pan: pan * 0.5,
      attack: 1.5,
      decay: 0.4,
      sustain: 0.62,
      release: 1.3,
    });
  }
}

function bass(mix, start, dur, note, gain) {
  tone(mix, {
    start,
    dur,
    hz: midi(note),
    kind: 'tri',
    gain,
    attack: 0.008,
    decay: 0.08,
    sustain: 0.55,
    release: 0.08,
  });
  tone(mix, {
    start,
    dur,
    hz: midi(note) * 0.5,
    kind: 'sine',
    gain: gain * 0.7,
    attack: 0.01,
    decay: 0.1,
    sustain: 0.5,
    release: 0.1,
  });
}

function pluck(mix, start, note, gain, pan = 0) {
  tone(mix, {
    start,
    dur: 0.18,
    hz: midi(note),
    kind: 'tri',
    gain: gain * 0.35,
    pan,
    attack: 0.004,
    decay: 0.08,
    sustain: 0.15,
    release: 0.12,
  });
  tone(mix, {
    start,
    dur: 0.22,
    hz: midi(note),
    kind: 'sine',
    gain,
    pan,
    attack: 0.004,
    decay: 0.1,
    sustain: 0.2,
    release: 0.16,
  });
}

function lead(mix, start, dur, note, gain, pan = 0) {
  tone(mix, {
    start,
    dur,
    hz: midi(note),
    kind: 'tri',
    gain,
    pan,
    attack: 0.02,
    decay: 0.08,
    sustain: 0.7,
    release: 0.18,
    vibrato: 0.006,
  });
  tone(mix, {
    start,
    dur,
    hz: midi(note) * 2,
    kind: 'sine',
    gain: gain * 0.18,
    pan: -pan,
    attack: 0.03,
    decay: 0.1,
    sustain: 0.4,
    release: 0.2,
  });
}

function delay(mix, seconds, feedback, wet) {
  const d = Math.round(seconds * RATE);
  for (let i = d; i < mix.n; i++) {
    mix.L[i] += mix.R[i - d] * feedback * wet;
    mix.R[i] += mix.L[i - d] * feedback * wet;
  }
}

function reverb(mix, wet = 0.18) {
  const taps = [0.029, 0.037, 0.043, 0.053].map(s => Math.round(s * RATE));
  const accL = new Float32Array(mix.n);
  const accR = new Float32Array(mix.n);
  for (const tap of taps) {
    for (let i = tap; i < mix.n; i++) {
      accL[i] += mix.L[i - tap] * 0.42;
      accR[i] += mix.R[i - tap] * 0.42;
    }
  }
  for (let i = 0; i < mix.n; i++) {
    mix.L[i] += accR[i] * wet;
    mix.R[i] += accL[i] * wet;
  }
}

function finish(mix, fadeIn, fadeOut) {
  let peak = 0;
  const fadeInN = Math.round(fadeIn * RATE);
  const fadeOutN = Math.round(fadeOut * RATE);
  for (let i = 0; i < mix.n; i++) {
    let g = 1;
    if (i < fadeInN) g *= i / fadeInN;
    if (i > mix.n - fadeOutN) g *= (mix.n - i) / fadeOutN;
    mix.L[i] = Math.tanh(mix.L[i] * g * 1.15);
    mix.R[i] = Math.tanh(mix.R[i] * g * 1.15);
    peak = Math.max(peak, Math.abs(mix.L[i]), Math.abs(mix.R[i]));
  }
  const gain = peak > 0 ? 0.72 / peak : 1;
  const pcm = Buffer.alloc(mix.n * 8);
  for (let i = 0; i < mix.n; i++) {
    pcm.writeFloatLE(mix.L[i] * gain, i * 8);
    pcm.writeFloatLE(mix.R[i] * gain, i * 8 + 4);
  }
  return pcm;
}

function sectionGain(bar, form) {
  for (const [from, to, gain] of form) if (bar >= from && bar < to) return gain;
  return 0.7;
}

function render(track) {
  const random = rng(track.seed);
  const beat = 60 / track.bpm;
  const bar = beat * 4;
  const bars = Math.round(track.seconds / bar);
  const mix = new Mix(bars * bar + 1.2);
  const chords = track.chords;
  const motif = track.motif;

  for (let b = 0; b < bars; b++) {
    const t = b * bar;
    const chord = chords[b % chords.length];
    const energy = sectionGain(b, track.form);
    const root = chord[0];
    pad(mix, t, bar * 1.05, chord, 0.13 * energy);
    for (let q = 0; q < 4; q++) {
      const at = t + q * beat;
      if (q % 2 === 0) bass(mix, at, beat * 1.6, root - 12, 0.11 * energy);
      if (energy > 0.72 && q === 0) kick(mix, at, 0.22 * energy);
      if (energy > 0.8 && q === 2) snare(mix, at, 0.12 * energy, random);
      if (energy > 0.7) hat(mix, at + beat * 0.5, 0.028 * energy, random, q === 3);
    }
    if (energy > 0.58) {
      const arp = [...chord, chord[0] + 12];
      for (let s = 0; s < 4; s++) {
        pluck(mix, t + s * beat, arp[s % arp.length] + 12, 0.038 * energy, s % 2 ? 0.4 : -0.4);
      }
    }
    if (energy > 0.74) {
      motif.forEach((step, i) => {
        if (step == null || i % 2) return;
        const at = t + i * (beat / 2);
        if (at >= t + bar) return;
        lead(mix, at, beat * 0.7, root + step, 0.055 * energy, 0.1);
      });
    }
  }

  delay(mix, beat * 1.1, 0.38, 0.34);
  reverb(mix, track.space ?? 0.34);
  return { pcm: finish(mix, 0.04, track.loop ? 0.04 : 1.6), seconds: mix.n / RATE, bars };
}

const TRACKS = [
  {
    id: 'menu',
    title: 'Contract Call',
    bpm: 92,
    seconds: 96,
    loop: true,
    seed: 11,
    space: 0.32,
    chords: [
      [60, 64, 67, 71],
      [55, 59, 62, 67],
      [57, 60, 64, 69],
      [53, 57, 60, 65],
    ],
    motif: [7, 9, 12, 9, 7, 4, 7, null, 5, 7, 9, 7, 4, 0, 4, 7],
    form: [
      [0, 4, 0.55],
      [4, 12, 0.85],
      [12, 28, 1],
      [28, 36, 0.75],
      [36, 48, 1],
    ],
  },
  {
    id: 'red-dust-run',
    title: 'Red Dust Run',
    bpm: 86,
    seconds: 150,
    seed: 21,
    chords: [
      [62, 65, 69, 72],
      [58, 62, 65, 69],
      [60, 64, 67, 70],
      [57, 60, 64, 69],
    ],
    motif: [0, 3, 7, 10, 7, 3, 5, 7, 12, 10, 7, 5, 3, 0, 3, 7],
    form: [
      [0, 8, 0.5],
      [8, 24, 0.85],
      [24, 40, 1],
      [40, 48, 0.7],
      [48, 64, 1],
      [64, 72, 0.55],
    ],
  },
  {
    id: 'sweep-line',
    title: 'Sweep Line',
    bpm: 82,
    seconds: 156,
    seed: 34,
    space: 0.36,
    chords: [
      [65, 69, 72, 76],
      [60, 64, 67, 72],
      [62, 65, 69, 74],
      [57, 60, 64, 69],
    ],
    motif: [12, 11, 9, 7, 9, 12, 14, 12, 7, 9, 11, 9, 4, 7, 9, null],
    form: [
      [0, 8, 0.48],
      [8, 20, 0.8],
      [20, 36, 1],
      [36, 44, 0.68],
      [44, 60, 1],
      [60, 66, 0.5],
    ],
  },
  {
    id: 'belt-parade',
    title: 'Belt Parade',
    bpm: 84,
    seconds: 148,
    seed: 47,
    chords: [
      [59, 62, 66, 69],
      [54, 57, 61, 66],
      [56, 59, 62, 66],
      [52, 56, 59, 64],
    ],
    motif: [0, 0, 7, 5, 3, 5, 7, 10, 7, 5, 3, 0, 3, 7, 12, 10],
    form: [
      [0, 8, 0.6],
      [8, 24, 0.9],
      [24, 40, 1],
      [40, 48, 0.72],
      [48, 64, 1],
      [64, 70, 0.58],
    ],
  },
  {
    id: 'low-orbit',
    title: 'Low Orbit',
    bpm: 78,
    seconds: 162,
    seed: 58,
    space: 0.4,
    chords: [
      [57, 60, 64, 67],
      [53, 57, 60, 64],
      [55, 59, 62, 67],
      [52, 55, 59, 64],
    ],
    motif: [7, null, 12, 10, 7, 5, 3, null, 5, 7, 10, 12, 10, 7, 3, 0],
    form: [
      [0, 8, 0.42],
      [8, 20, 0.75],
      [20, 36, 0.95],
      [36, 44, 0.62],
      [44, 58, 0.95],
      [58, 64, 0.48],
    ],
  },
  {
    id: 'glass-dunes',
    title: 'Glass Dunes',
    bpm: 84,
    seconds: 152,
    seed: 69,
    space: 0.38,
    chords: [
      [64, 68, 71, 76],
      [59, 63, 66, 71],
      [61, 64, 68, 73],
      [56, 59, 63, 68],
    ],
    motif: [12, 14, 16, 14, 12, 9, 7, 9, 12, 16, 19, 16, 14, 12, 9, 7],
    form: [
      [0, 8, 0.5],
      [8, 22, 0.82],
      [22, 38, 1],
      [38, 46, 0.7],
      [46, 60, 1],
      [60, 66, 0.52],
    ],
  },
  {
    id: 'night-shift',
    title: 'Night Shift',
    bpm: 80,
    seconds: 158,
    seed: 73,
    space: 0.37,
    chords: [
      [55, 58, 62, 65],
      [51, 55, 58, 62],
      [53, 56, 60, 65],
      [48, 51, 55, 60],
    ],
    motif: [3, 5, 7, 5, 3, 0, 3, 7, 10, 7, 5, 3, 0, 3, 5, null],
    form: [
      [0, 8, 0.46],
      [8, 22, 0.78],
      [22, 38, 0.98],
      [38, 46, 0.66],
      [46, 60, 0.98],
      [60, 64, 0.5],
    ],
  },
  {
    id: 'hopper-hop',
    title: 'Hopper Hop',
    bpm: 88,
    seconds: 146,
    seed: 86,
    chords: [
      [62, 66, 69, 74],
      [57, 61, 64, 69],
      [59, 62, 66, 71],
      [54, 57, 61, 66],
    ],
    motif: [0, 4, 7, 4, 9, 7, 4, 0, 2, 4, 7, 11, 9, 7, 4, 2],
    form: [
      [0, 8, 0.62],
      [8, 24, 0.92],
      [24, 40, 1],
      [40, 48, 0.74],
      [48, 64, 1],
      [64, 70, 0.6],
    ],
  },
  {
    id: 'frost-cap',
    title: 'Frost Cap',
    bpm: 76,
    seconds: 164,
    seed: 97,
    space: 0.42,
    chords: [
      [67, 71, 74, 78],
      [62, 66, 69, 74],
      [64, 67, 71, 76],
      [59, 62, 66, 71],
    ],
    motif: [12, null, 14, 16, 14, 12, 9, null, 7, 9, 12, 14, 12, 9, 7, 4],
    form: [
      [0, 8, 0.4],
      [8, 20, 0.72],
      [20, 36, 0.94],
      [36, 44, 0.6],
      [44, 58, 0.94],
      [58, 62, 0.46],
    ],
  },
  {
    id: 'long-haul',
    title: 'Long Haul',
    bpm: 84,
    seconds: 154,
    seed: 108,
    chords: [
      [60, 63, 67, 70],
      [56, 60, 63, 67],
      [58, 62, 65, 68],
      [53, 56, 60, 65],
    ],
    motif: [7, 7, 10, 12, 10, 7, 5, 3, 5, 7, 8, 7, 3, 0, 3, 5],
    form: [
      [0, 8, 0.52],
      [8, 22, 0.84],
      [22, 38, 1],
      [38, 46, 0.7],
      [46, 60, 1],
      [60, 66, 0.54],
    ],
  },
  {
    id: 'clean-horizon',
    title: 'Clean Horizon',
    bpm: 82,
    seconds: 150,
    seed: 119,
    space: 0.33,
    chords: [
      [65, 69, 72, 77],
      [60, 64, 67, 72],
      [62, 65, 69, 74],
      [58, 62, 65, 70],
    ],
    motif: [4, 7, 9, 12, 9, 7, 4, 2, 4, 7, 12, 14, 12, 9, 7, 4],
    form: [
      [0, 8, 0.5],
      [8, 22, 0.86],
      [22, 38, 1],
      [38, 46, 0.72],
      [46, 60, 1],
      [60, 66, 0.55],
    ],
  },
];

await mkdir(out, { recursive: true });
const list = { menu: null, tracks: [] };
for (const track of TRACKS) {
  const { pcm, seconds } = render(track);
  const file = path.join(out, `${track.id}.ogg`);
  execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-y',
      '-f',
      'f32le',
      '-ar',
      String(RATE),
      '-ac',
      '2',
      '-i',
      '-',
      '-c:a',
      'libopus',
      '-b:a',
      '80k',
      '-map_metadata',
      '-1',
      '-fflags',
      '+bitexact',
      '-flags:a',
      '+bitexact',
      file,
    ],
    { input: pcm, maxBuffer: 1 << 28 },
  );
  const row = { id: track.id, title: track.title, seconds: +seconds.toFixed(2), loop: !!track.loop };
  if (track.id === 'menu') list.menu = row;
  else list.tracks.push(row);
  console.log(`${track.title}: ${seconds.toFixed(1)} s`);
}
await writeFile(path.join(out, 'tracks.json'), `${JSON.stringify(list, null, 2)}\n`);
console.log(`Wrote ${TRACKS.length} tracks to media/music/`);
