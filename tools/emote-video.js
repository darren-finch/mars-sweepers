// One film of every emote with its sound and songs.
//   npm run emote-video
//   npm run emote-video -- --only=tickBox,memoRain    just these, into its own film
// Needs Chrome and ffmpeg.
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { EMOTES, soundsBetween } from '../src/data/emotes.js';
import { recordingOf } from '../src/ui/emote-sound.js';
import { Mix } from './emote-tracks.js';

const { values: options } = parseArgs({ options: { only: { type: 'string', default: '' } } });
const at = place => fileURLToPath(new URL(`../${place}`, import.meta.url));
const FPS = 30;
const AT_ONCE = 3; // Browsers filming side by side.
const work = at('tools/autopilot/out/emotes/');
const films = at('plan/style-refs/dev-emotes/');
for (const folder of [work, films]) mkdirSync(folder, { recursive: true });
const asked = options.only.split(',').filter(Boolean);
for (const key of asked) if (!EMOTES[key]) throw new Error(`There is no emote called ${key}`);
const keys = asked.length ? asked : Object.keys(EMOTES);
const out = `${films}${asked.length ? 'some-emotes' : 'every-emote'}.mp4`;

async function run(...args) {
  const child = spawn(process.execPath, args, { stdio: ['ignore', 'ignore', 'inherit'] });
  const [code] = await once(child, 'close');
  if (code) throw new Error(`${args[0]} stopped with ${code}`);
}

// Parts of about the same length, in order.
const rows = keys.map(key => ({
  key,
  row: EMOTES[key],
  long: Math.round(EMOTES[key].long * FPS) / FPS,
}));
const whole = rows.reduce((sum, { long }) => sum + long, 0);
const parts = Array.from({ length: Math.min(AT_ONCE, rows.length) }, () => []);
let passed = 0;
for (const row of rows) {
  parts[Math.min(parts.length - 1, Math.floor(((passed + row.long / 2) / whole) * parts.length))].push(row);
  passed += row.long;
}
const filled = parts.filter(part => part.length);
console.log(`Filming ${rows.length} emotes, ${Math.round(whole)} seconds of them…`);
let before = 0;
await Promise.all(
  filled.map((part, i) => {
    const only = part.map(({ key }) => key).join(',');
    const place = [`--before=${before}`, `--of=${rows.length}`];
    before += part.length;
    return run(at('tools/emotes.js'), '--film', `--out=part-${i}`, `--only=${only}`, ...place);
  }),
);

/* Sound, from the same list the game plays it from */

const songs = JSON.parse(readFileSync(at('media/music/emotes/songs.json'), 'utf8'));
const files = readdirSync(at('media/sound'));
const takes = name =>
  files.filter(f => f === `${name}.ogg` || f.startsWith(`${name}-`)).map(f => f.slice(0, -4));
const mix = new Mix(whole);
let start = 0;
const list = (at, name) =>
  console.log(`${Math.floor(at / 60)}:${String(Math.floor(at % 60)).padStart(2, '0')}  ${name}`);
let turn = 0;
for (const { key, row, long } of rows) {
  list(start, row.name);
  for (let t = 0; t < long; t += 0.01)
    for (const [name, loud, speed] of soundsBetween({ key, with: 'somebody' }, t - 0.01, t)) {
      const all = takes(recordingOf(name));
      const take = all.length ? all[turn++ % all.length] : recordingOf(name);
      mix.play(start + t, take, loud * 0.8, speed, 0, long - t);
    }
  if (row.track) mix.play(start, key, row.track, 1, 0, long);
  if (row.music) {
    const { name, from = 0, to = long } = row.music;
    const end = Math.min(to, long);
    for (let t = from; t < end - 0.01; t += songs[name].loop)
      mix.play(start + t, name, 0.7, 1, 0, Math.min(songs[name].loop, end - t));
  }
  start += long;
}
const wav = `${work}all.wav`;
writeFileSync(wav, new Mix(mix.size / 48000).wav({ low: mix, music: new Mix(mix.size / 48000) }));

/* All in one */

const silent = filled.map((_, i) => `${work}part-${i}.mp4`);
const inputs = [...silent, wav];
const same = 'scale=1280:720,setsar=1,fps=30,format=yuv420p';
const stereo = 'aresample=48000,aformat=channel_layouts=stereo';
const n = silent.length;
const graph = `${silent.map((_, i) => `[${i}:v]`).join('')}concat=n=${n}:v=1:a=0,${same}[v];[${n}:a]${stereo}[a]`;
const how = '-map [v] -map [a] -c:v libx264 -crf 23 -preset veryfast -c:a aac -b:a 192k';
execFileSync(
  'ffmpeg',
  ['-y', '-loglevel', 'error', ...inputs.flatMap(file => ['-i', file]), '-filter_complex', graph]
    .concat(how.split(' '))
    .concat(['-movflags', '+faststart', out]),
  { stdio: 'inherit' },
);
console.log(`The film is ${out}`);
