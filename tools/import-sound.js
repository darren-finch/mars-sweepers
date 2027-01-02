// Trims, levels and compresses the recordings in sound-manifest.js into media/sound/.
// This is an authoring tool: its output is committed, so only someone changing the
// list needs ffmpeg and the packs in assets/. PowerShell: npm run import-sound
//
// The original recordings may be used in the game but not passed on, so they are
// never copied, and nothing here keeps their names.
import { execFileSync } from 'node:child_process';
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SOUNDS } from './sound-manifest.js';

const RATE = 48000;
const PEAK = 0.84;
const root = fileURLToPath(new URL('..', import.meta.url));
const out = path.join(root, 'media/sound');
const packs = ['assets/sonnis-game-audio', 'assets/kenney_impact-sounds'];

const files = [];
for (const pack of packs)
  for (const file of await readdir(path.join(root, pack), { recursive: true }))
    if (/\.(wav|ogg)$/i.test(file)) files.push(path.join(root, pack, file));

function find(part) {
  const matches = files.filter(file => path.basename(file).includes(part));
  if (matches.length !== 1) throw new Error(`"${part}" matches ${matches.length} recordings`);
  return matches[0];
}

function decode(file, { start = 0, length, loop = 0, low, high, rate = 1 }) {
  const filters = [
    rate !== 1 && `asetrate=${RATE * rate},aresample=${RATE}`,
    low && `highpass=f=${low}`,
    high && `lowpass=f=${high}`,
  ].filter(Boolean);
  const args = ['-v', 'error', '-ss', String(start), '-i', file, '-ac', '1', '-ar', String(RATE)];
  // Resample first, so changing the rate always starts from the same clock.
  if (filters.length) args.push('-af', [`aresample=${RATE}`, ...filters].join(','));
  if (length) args.push('-t', String(length + loop));
  const bytes = execFileSync('ffmpeg', [...args, '-f', 'f32le', '-'], { maxBuffer: 1 << 28 });
  return new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
}

// Lead the end back into the beginning at equal power, so the join cannot be heard.
function join(samples, seconds) {
  const fade = Math.round(seconds * RATE);
  const body = samples.slice(0, samples.length - fade);
  for (let i = 0; i < fade; i++) {
    const t = ((i + 0.5) / fade) * (Math.PI / 2);
    body[i] = body[i] * Math.sin(t) + samples[body.length + i] * Math.cos(t);
  }
  return body;
}

// Drop silence around a single hit, and round off its ends.
function trim(samples) {
  const top = samples.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  let first = samples.findIndex(v => Math.abs(v) > top * 0.02);
  let last = samples.length - 1;
  while (last > first && Math.abs(samples[last]) < top * 0.004) last--;
  first = Math.max(0, first - RATE * 0.002);
  const body = samples.slice(first, last + 1);
  const [attack, release] = [Math.round(RATE * 0.0015), Math.min(body.length >> 1, Math.round(RATE * 0.06))];
  for (let i = 0; i < attack; i++) body[i] *= i / attack;
  for (let i = 0; i < release; i++) body[body.length - 1 - i] *= i / release;
  return body;
}

// Bring the louder parts to a common average, easing any peaks over the limit.
function settle(samples, { level, peak = PEAK }) {
  const window = RATE / 20;
  const power = [];
  for (let i = 0; i < samples.length; i += window) {
    const part = samples.subarray(i, i + window);
    power.push(part.reduce((sum, v) => sum + v * v, 0) / part.length);
  }
  power.sort((a, b) => b - a);
  const loud = power.slice(0, Math.max(1, Math.ceil(power.length * 0.6)));
  const average = Math.sqrt(loud.reduce((sum, v) => sum + v, 0) / loud.length);
  const gain = 10 ** (level / 20) / average;
  const knee = peak * 0.7;
  return samples.map(v => {
    const x = v * gain;
    const over = Math.abs(x) - knee;
    return over <= 0 ? x : Math.sign(x) * (knee + (peak - knee) * Math.tanh(over / (peak - knee)));
  });
}

function encode(samples, file, loop) {
  const input = Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength);
  const args = ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', '-'];
  args.push('-c:a', 'libopus', '-b:a', loop ? '56k' : '64k', '-map_metadata', '-1');
  // The same recording always makes the same file, so Git only sees real changes.
  args.push('-fflags', '+bitexact', '-flags:a', '+bitexact', file);
  execFileSync('ffmpeg', args, { input });
}

// Adds up the parts of a built sound. See dust-sounds.js.
function build(parts) {
  const ends = parts.map(([, , long, , speed = 1, when = 0]) => when + long / speed);
  const mix = new Float32Array(Math.round((Math.max(...ends) + 0.01) * RATE));
  for (const [name, start, length, loudness, speed = 1, when = 0, low, rise = 0, high] of parts) {
    const samples = decode(find(name), { start, length, low, high });
    const top = samples.reduce((m, v) => Math.max(m, Math.abs(v)), 1e-6);
    // The ends of a part fade, so they do not click.
    const [lead, tail] = [Math.max(48, rise * RATE), samples.length * 0.3];
    for (let i = 0; i < samples.length / speed - 1; i++) {
      const at = Math.floor(i * speed);
      const fade = Math.min(1, at / lead, (samples.length - at) / tail);
      mix[i + Math.round(when * RATE)] += (samples[at] * fade * loudness) / top;
    }
  }
  return mix;
}

// A record scratch is a song pushed forward and dragged back by hand.
function scratch(song) {
  let at = 0.35 * RATE;
  return Float32Array.from({ length: 0.42 * RATE }, (_, i) => {
    const t = i / RATE;
    at += 2.6 * Math.sin(t * 30) * (1 - t) + 0.2;
    return (song[Math.round(at)] ?? 0) * Math.min(1, (0.42 - t) / 0.05);
  });
}

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
const list = {};
let decoded = 0;
for (const [name, options] of Object.entries(SOUNDS)) {
  const sources = options.built ?? [options.from].flat();
  let seconds = 0;
  sources.forEach((source, i) => {
    let samples = options.built ? build(source) : decode(find(source), options);
    if (options.scratch) samples = scratch(samples);
    if (options.length && samples.length < options.length * RATE * 0.5) throw new Error(`${name}: too short`);
    // Without a level, a built sound has had its loudness chosen part by part.
    if (options.built && !options.level) samples = trim(samples).map(v => PEAK * Math.tanh(v / PEAK));
    else samples = settle(options.loop ? join(samples, options.loop) : trim(samples), options);
    seconds = samples.length / RATE;
    decoded += samples.length * 4;
    encode(
      samples,
      path.join(out, sources.length > 1 ? `${name}-${i + 1}.ogg` : `${name}.ogg`),
      options.loop,
    );
  });
  list[name] = { takes: sources.length };
  if (options.loop) list[name].loop = +seconds.toFixed(4);
  if (options.group) list[name].group = options.group;
}
await writeFile(path.join(out, 'sounds.json'), `${JSON.stringify(list)}\n`);
console.log(
  `${Object.keys(list).length} sounds, ${(decoded / 2 ** 20).toFixed(1)} MB once decoded, in media/sound/`,
);
