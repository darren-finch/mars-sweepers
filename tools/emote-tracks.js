// Makes the sound of the three emotes for playtesters, each as one recording that stops when
// the emote does. Boots, gloves, voices and hits are the game's own recordings. Anything
// digital is made here from plain waves, so it is ours.
//   node tools/emote-tracks.js
// They are in media/emotes/, and the song of Merge Conflict is cut by emote-songs.js.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EMOTES } from '../src/data/emotes.js';
import { DROP, LANDS, SLAM } from '../src/render/emote-dev-moves.js';
import { mergeTrack } from './emote-merge.js';

const RATE = 48000;
const TAU = 2 * Math.PI;
const { sin, exp, max, min, floor, tanh, abs } = Math;
const MEDIA = fileURLToPath(new URL('../media/', import.meta.url));

const heard = new Map();
function recording(name) {
  if (!heard.has(name)) {
    const file = ['sound', 'voice', 'music/emotes', 'emotes']
      .map(folder => path.join(MEDIA, folder, `${name}.ogg`))
      .find(existsSync);
    if (!file) throw new Error(`There is no recording called ${name}`);
    const raw = execFileSync(
      'ffmpeg',
      ['-v', 'error', '-i', file, '-ac', '1', '-ar', `${RATE}`, '-f', 'f32le', '-'],
      { maxBuffer: 1 << 28 },
    );
    heard.set(name, new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)));
  }
  return heard.get(name);
}

export class Mix {
  constructor(long) {
    this.size = Math.round(long * RATE);
    this.sides = [new Float32Array(this.size), new Float32Array(this.size)];
    let seed = 7;
    this.noise = () => (seed = (seed * 16807) % 2147483647) / 1073741823.5 - 1;
  }
  // `make` gives the height of the wave `t` seconds in. `pan` runs from -1, left, to 1.
  add(when, long, make, loud = 1, pan = 0) {
    const from = Math.round(when * RATE);
    const [l, r] = [loud * min(1, 1 - pan), loud * min(1, 1 + pan)];
    for (let i = 0, n = Math.round(long * RATE); i < n; i++) {
      const at = from + i;
      if (at < 0) continue;
      if (at >= this.size) break;
      const v = make(i / RATE, i) * min(1, (n - i) / 200);
      this.sides[0][at] += v * l;
      this.sides[1][at] += v * r;
    }
  }
  play(when, name, loud = 1, speed = 1, pan = 0, most = 9) {
    const wave = recording(name);
    const long = min(most, wave.length / RATE / speed);
    this.add(
      when,
      long,
      (t, i) => {
        const at = i * speed;
        const k = floor(at);
        return ((wave[k] ?? 0) * (1 - at + k) + (wave[k + 1] ?? 0) * (at - k)) * min(1, (long - t) * 12);
      },
      loud,
      pan,
    );
  }
  tone(when, note, long, loud = 0.2, { shape = 'saw', decay = 3, pan = 0, to = note, bright = 6 } = {}) {
    let phase = 0;
    this.add(
      when,
      long,
      t => {
        const hz = 440 * 2 ** ((note + (to - note) * min(1, t / long) - 69) / 12);
        phase += hz / RATE;
        let v = 0;
        if (shape === 'sine') v = sin(TAU * phase);
        else if (shape === 'square') v = (phase % 1 < 0.5 ? 1 : -1) * 0.6;
        // A few harmonics that fade from the top down, as a filter would do.
        else
          for (let k = 1; k <= 12 && k * hz < 16000; k++)
            v += (sin(TAU * phase * k) / k) * exp((-k / bright) * (1 + t * 5));
        return v * exp(-t * decay) * min(1, t * 400);
      },
      loud,
      pan,
    );
  }
  kick(when, loud = 0.8) {
    let phase = 0;
    this.add(
      when,
      0.35,
      t => ((phase += (48 + 130 * exp(-t * 32)) / RATE), tanh(1.6 * sin(TAU * phase)) * exp(-t * 9)),
      loud,
    );
  }
  // Something very heavy, with its weight in the chest.
  boom(when, loud = 1) {
    let phase = 0;
    this.add(
      when,
      1.8,
      t => ((phase += (31 + 75 * exp(-t * 9)) / RATE), tanh(2.2 * sin(TAU * phase)) * exp(-t * 2.6)),
      loud,
    );
    this.hiss(
      when,
      0.9,
      t => 1400 * exp(-t * 5) + 90,
      t => exp(-t * 6),
      loud * 0.9,
    );
  }
  // Noise through a filter that opens and closes.
  hiss(when, long, cut, shape, loud = 0.4, pan = 0) {
    let low = 0;
    let band = 0;
    this.add(
      when,
      long,
      t => {
        const f = 2 * sin((Math.PI * min(9000, cut(t))) / RATE);
        low += f * band;
        band += f * (this.noise() - low - 0.6 * band);
        return band * shape(t);
      },
      loud,
      pan,
    );
  }
  rise(when, long, loud = 0.35) {
    this.hiss(
      when,
      long,
      t => 200 + 5200 * (t / long) ** 2,
      t => (t / long) ** 2,
      loud,
    );
  }
  swoosh(when, long, loud = 0.5, pan = 0) {
    this.hiss(
      when,
      long,
      t => 300 + 2600 * sin((Math.PI * t) / long),
      t => sin((Math.PI * t) / long) ** 2,
      loud,
      pan,
    );
  }
  hat(when, loud = 0.1) {
    let was = 0;
    this.add(
      when,
      0.06,
      t => {
        const n = this.noise();
        const v = n - was;
        was = n;
        return v * exp(-t * 70);
      },
      loud,
    );
  }
  // A picture that tears: a few short notes, chosen by nobody.
  glitch(when, long, loud = 0.16, low = 50) {
    for (let t = 0, n = 0; t < long; n++) {
      const step = 0.018 + 0.03 * abs(sin(n * 91.7));
      this.tone(when + t, low + floor(44 * abs(sin(n * 12.9 + when))), step, loud, {
        shape: 'square',
        decay: 2,
        pan: 0.5 * sin(n * 5),
      });
      t += step;
    }
  }
  chime(when, notes, gap = 0.07, loud = 0.16) {
    notes.forEach((note, i) => {
      this.tone(when + i * gap, note, 1.3, loud, { shape: 'sine', decay: 3.5 });
      this.tone(when + i * gap, note + 12, 0.7, loud * 0.4, { shape: 'sine', decay: 7 });
    });
  }
  // A little room around it all.
  room() {
    return this.sides.map((side, s) => {
      const out = Float32Array.from(side);
      for (const [delay, back] of [
        [0.0437 + s * 0.003, 0.3],
        [0.0711 - s * 0.004, 0.24],
        [0.1073, 0.16],
      ]) {
        const d = Math.round(delay * RATE);
        const line = new Float32Array(side.length);
        for (let i = d; i < side.length; i++) {
          line[i] = side[i - d] + line[i - d] * 0.45;
          out[i] += line[i] * back * 0.35;
        }
      }
      return out;
    });
  }
  // `low` has no room around it, so that drums stay hard. `duck` turns `music` down at times.
  wav({ low, music, duck, dry }) {
    const wet = dry ? [0, 1].map(() => new Float32Array(this.size)) : this.room();
    const back = music.room();
    for (let i = 0; i < this.size; i++) {
      const k = duck ? duck(i / RATE) : 1;
      for (let s = 0; s < 2; s++) wet[s][i] += low.sides[s][i] + back[s][i] * k;
    }
    const data = Buffer.alloc(44 + this.size * 4);
    data.write('RIFF', 0);
    data.writeUInt32LE(36 + this.size * 4, 4);
    data.write('WAVEfmt ', 8);
    data.writeUInt32LE(16, 16);
    data.writeUInt16LE(1, 20);
    data.writeUInt16LE(2, 22);
    data.writeUInt32LE(RATE, 24);
    data.writeUInt32LE(RATE * 4, 28);
    data.writeUInt16LE(4, 32);
    data.writeUInt16LE(16, 34);
    data.write('data', 36);
    data.writeUInt32LE(this.size * 4, 40);
    for (let i = 0; i < this.size; i++)
      for (let s = 0; s < 2; s++)
        data.writeInt16LE(Math.round(tanh(wet[s][i] * 0.9) * 23500), 44 + i * 4 + s * 2);
    return data;
  }
}

const TRACKS = {
  closedAsFixed(m) {
    m.play(0.34, 'emoteShell-2', 0.6, 1.5);
    m.swoosh(0.36, 0.45, 0.25, 0.3);
    m.play(0.84, 'emoteLand-1', 0.5, 1.5, 0.4);
    m.glitch(0.86, 0.26, 0.15, 36);
    m.tone(0.9, 38, 0.5, 0.4, { to: 26, decay: 4, pan: 0.3 });
    m.play(1.0, 'you-alarmed-2', 0.85, 1, -0.2, 0.9);
    m.play(1.06, 'emoteStep-1', 0.7);
    // Six small feet.
    for (let t = 1.25, n = 0; t < 2.85; t += 0.083, n++)
      m.play(t, `emoteTick`, 0.22, 1.7 + 0.3 * (n % 3), 0.45, 0.06);
    for (const t of [1.5, 2.25]) m.play(t, 'chirp', 0.35, 0.55, 0.45);
    m.rise(1.3, 0.72, 0.3);
    for (let i = 0; i < 12; i++)
      m.tone(1.34 + i * 0.05, 52 + [0, 3, 7, 10][i % 4] + 12 * floor(i / 4), 0.16, 0.1, {
        shape: 'square',
        decay: 12,
        pan: -0.2,
      });
    m.play(2.0, 'slam', 0.45, 1.5, -0.1, 0.7);
    m.chime(2.02, [76, 83], 0.03, 0.12);
    m.play(2.24, 'emoteFist', 0.9);
    m.swoosh(2.3, 0.5, 0.4, -0.3);
    m.play(2.9, 'emoteStep-3', 0.9, 0.8);
    m.swoosh(2.92, 0.4, 0.4);
    // It hangs there. The bug has time to think about it.
    m.tone(3.1, 69, 0.42, 0.13, { shape: 'sine', to: 81, decay: 0 });
    m.play(3.22, 'chirp', 0.5, 0.8, 0.45, 0.35);
    m.swoosh(3.42, 0.24, 1.1, 0.1);
    m.boom(SLAM, 0.85);
    m.play(SLAM, 'slam', 0.9, 0.9, 0.3);
    m.play(SLAM + 0.01, 'blast', 0.5, 1.2, 0.3, 1.4);
    m.glitch(SLAM + 0.05, 0.3, 0.12, 60);
    for (let i = 0; i < 22; i++)
      m.play(
        4.0 + 0.5 * abs(sin(i * 7.7)),
        `emoteShell-${1 + (i % 5)}`,
        0.13,
        1.6 + 0.9 * abs(sin(i * 3)),
        sin(i * 5) * 0.7,
        0.15,
      );
    for (let i = 0; i < 18; i++)
      m.tone(4.4 + i * 0.046, 64 + [0, 4, 7, 11][i % 4] + 3 * floor(i / 4), 0.12, 0.05, {
        shape: 'sine',
        decay: 14,
        pan: 0.4,
      });
    m.rise(4.35, 0.9, 0.18);
    m.chime(5.27, [76, 80, 83, 88], 0.055, 0.2);
    m.play(4.95, 'emoteStep-2', 0.5);
    m.play(5.2, 'emotePat-3', 0.7, 0.8, -0.3);
    m.play(5.96, 'emoteFist', 1);
    m.play(6.05, 'you-adlib-huh', 0.7);
    m.glitch(7.0, 0.14, 0.07, 72);
    m.hiss(
      6.9,
      0.5,
      t => 2500 + 5000 * t,
      t => sin(TAU * t) ** 2,
      0.12,
      0.3,
    );
  },

  mergeConflict: mergeTrack,

  outOfBounds(m) {
    m.play(0.12, 'emotePat-2', 0.35);
    for (const t of [0.66, 0.8]) m.glitch(t, 0.06, 0.2, 58);
    // One note, held, because something has stopped.
    m.tone(0.92, 57, 1.25, 0.16, { shape: 'square', decay: 0.4 });
    m.play(0.92, 'deny', 0.5);
    for (let i = 0; i < 9; i++)
      m.tone(1.1 + i * 0.045, 40 + ((i * 7) % 13), 0.05, 0.14, { shape: 'square', decay: 5 });
    m.play(1.85, 'you-adlib-huh', 0.9);
    m.tone(DROP, 64, 0.42, 0.2, { shape: 'sine', to: 46, decay: 0.5 });
    m.hiss(
      DROP,
      0.45,
      t => 900 - 1200 * t,
      t => 1 - t * 2,
      0.22,
    );
    // A small wave, and its small sound.
    for (let i = 0; i < 3; i++) m.play(2.72 + i * 0.13, 'emoteSqueak', 0.4, 1.3 + (i % 2) * 0.2, -0.2);
    m.play(3.12, 'you-alarmed-3', 0.9, 1, 0, 0.55);
    m.tone(3.15, 76, 0.87, 0.2, { shape: 'sine', to: 28, decay: 0.8 });
    for (let t = 3.2, n = 0; t < 4.02; n++) {
      m.tone(t, 88 - n, 0.03, 0.08, { shape: 'square', decay: 20, pan: 0.5 });
      t += max(0.022, 0.09 - n * 0.006);
    }
    // The number comes round the other side.
    m.chime(4.03, [88, 95], 0.06, 0.18);
    m.glitch(4.22, 0.2, 0.13, 52);
    m.rise(4.25, 0.72, 0.5);
    m.tone(4.5, 90, 0.48, 0.15, { shape: 'sine', to: 62, decay: 0 });
    m.boom(LANDS, 1);
    m.play(LANDS, 'slam', 0.9, 0.75);
    m.play(LANDS, 'emoteLand-3', 1, 0.8);
    m.play(LANDS + 0.02, 'blast', 0.45, 0.9, 0, 1.6);
    for (let i = 0; i < 16; i++)
      m.play(
        5.2 + 0.7 * abs(sin(i * 9.1)),
        'emoteGrit',
        0.3,
        0.9 + 0.5 * abs(sin(i * 4)),
        sin(i * 3) * 0.8,
        0.25,
      );
    // Quiet, until the head comes up.
    m.tone(5.86, 33, 1.2, 0.4, { decay: 1.6, bright: 3 });
    for (const note of [57, 64, 69]) m.tone(5.86, note, 1.2, 0.1, { decay: 1.8 });
    m.play(6.4, 'emoteStep-4', 0.6);
    m.play(6.8, 'emoteStep-2', 0.6);
    m.play(7.16, 'emoteFist', 1);
    m.chime(7.19, [81, 88], 0.05, 0.17);
    m.play(7.3, 'you-adlib-nervouslaugh', 0.6);
  },
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const folder = path.join(MEDIA, 'emotes');
  mkdirSync(folder, { recursive: true });
  for (const [key, make] of Object.entries(TRACKS)) {
    const { long } = EMOTES[key];
    const mix = new Mix(long);
    make(mix, long);
    const wav = path.join(folder, `${key}.wav`);
    writeFileSync(wav, mix.wav({ low: new Mix(long), music: new Mix(long) }));
    const how = '-c:a libvorbis -q:a 4 -fflags +bitexact -flags:a +bitexact'.split(' ');
    execFileSync('ffmpeg', [
      ...['-y', '-v', 'error', '-i', wav, '-map_metadata', '-1', ...how],
      path.join(folder, `${key}.ogg`),
    ]);
    rmSync(wav);
    console.log(`${key.padEnd(14)}${long.toFixed(2)} s`);
  }
}
