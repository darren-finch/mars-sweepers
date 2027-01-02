// Cuts the songs the emotes dance to. The whole songs are in media/music/emotes/ as MP3s, which
// Git ignores and the game never loads: only the short loops made here are shipped. Who made
// each song, and under which licence, is in src/data/song-credits.js.
//
//   npm run emote-songs
//
// `at` is the moment the first bar starts, in seconds, and `bars` how many of them repeat. To
// change a song, put its tempo in src/data/emotes.js too: the moves are timed from there.
import { execFileSync } from 'node:child_process';
import { readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MERGED } from '../src/data/emotes.js';
import { mergeSong } from './emote-merge.js';
import { Mix } from './emote-tracks.js';

const folder = fileURLToPath(new URL('../media/music/emotes/', import.meta.url));
const LEAD = 0.05; // Kept before the first bar, so that no beat starts on a hard cut.
const TAIL = 0.15;
const LOUD = -21; // LUFS. Every song is equally loud.
const PEAK = -1.5; // dB. And none of them is distorted.

const SONGS = {
  waltz: { file: 'Starting Out Waltz Allegretto', at: 31.57, bpm: 97, beats: 3, bars: 8 },
  electro: { file: 'kv-crux', at: 46.49, bpm: 124, bars: 8 },
  funk: { file: 'fsm-team-escp-autumn-dance', at: 37.455, bpm: 106, bars: 8 },
  rock: { file: 'Hotrock', at: 120.319, bpm: 128, bars: 8 },
  raise: { file: 'Meatball Parade', at: 51.216, bpm: 150, bars: 4 },
  // The eight bars with the open hi-hat in them.
  twoStep: {
    file: 'alex-productions-trap-sport-gaming-music-play-this-game',
    at: 27.486,
    bpm: 140,
    bars: 8,
  },
  hype: { file: 'alex-productions-hype', at: 57.622, bpm: 150, bars: 8 },
  luxury: { file: 'alex-productions-sport-trap-music-luxury', at: 12.928, bpm: 150, bars: 8 },
  pop: { file: 'peyruis-party', at: 53.152, bpm: 127, bars: 8 },
  conga: { file: 'Street Party', at: 16.85, bpm: 114, bars: 8 },
  // Played once, from the split to the end. It is silent after the last beat of the dance.
  merge: { file: 'nettson-dont-loose', made: mergeSong, at: MERGED.split, bpm: 145, beats: 33, bars: 1 },
};

const run = args =>
  execFileSync('ffmpeg', ['-v', 'info', '-hide_banner', '-nostats', ...args], { stdio: 'pipe' });
// How loud a stretch of a song is. ffmpeg writes that to its log.
function loudness(file, from, long) {
  const report = execFileSync(
    'ffmpeg',
    ['-v', 'error', '-ss', `${from}`, '-t', `${long}`, '-i', file]
      .concat(['-af', 'ebur128=metadata=1:peak=true,ametadata=print:file=-', '-f', 'null', '-'])
      .map(String),
    { maxBuffer: 1 << 28 },
  ).toString();
  const last = name => Number([...report.matchAll(new RegExp(`${name}=(-?[\\d.]+)`, 'g'))].at(-1)?.[1]);
  const peaks = [...report.matchAll(/true_peaks_ch\d=([\d.]+)/g)].map(row => Number(row[1]));
  return { loud: last('lavfi.r128.I'), peak: 20 * Math.log10(Math.max(1e-6, ...peaks)) };
}

const names = await readdir(folder);
const rows = {};
for (const [name, { file, made, at, bpm, beats = 4, bars }] of Object.entries(SONGS)) {
  const found = names.find(entry => entry.replaceAll('%20', ' ') === `${file}.mp3`);
  if (!found) throw new Error(`Put ${file}.mp3 in media/music/emotes first.`);
  const loop = (bars * beats * 60) / bpm;
  const [from, long] = [at - LEAD, loop + LEAD + TAIL];
  let source = path.join(folder, found);
  if (made) {
    const song = new Mix(at + long);
    made(song);
    source = path.join(tmpdir(), `${name}.wav`);
    await writeFile(source, song.wav({ low: song, music: new Mix(at + long), dry: true }));
  }
  const { loud, peak } = loudness(source, from, long);
  const gain = Math.min(LOUD - loud, PEAK - peak);
  run([
    ...['-y', '-ss', `${from}`, '-t', `${long}`, '-i', source, '-map', '0:a', '-map_metadata', '-1'],
    ...['-af', `volume=${gain.toFixed(2)}dB`, '-ar', '48000', '-c:a', 'libvorbis', '-q:a', '4'],
    ...['-fflags', '+bitexact', '-flags:a', '+bitexact', path.join(folder, `${name}.ogg`)],
  ]);
  rows[name] = { from: LEAD, loop: +loop.toFixed(4) };
  console.log(
    `${name.padEnd(8)} ${loop.toFixed(2)} s, ${(loud + gain).toFixed(1)} LUFS, peak ${(peak + gain).toFixed(1)} dB`,
  );
}
for (const entry of names)
  if (entry.endsWith('.ogg') && !SONGS[entry.slice(0, -4)]) await rm(path.join(folder, entry));
await writeFile(path.join(folder, 'songs.json'), `${JSON.stringify(rows, null, 2)}\n`);
