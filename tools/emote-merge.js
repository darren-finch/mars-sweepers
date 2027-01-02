// The sound of Merge Conflict. The song is cut from a real one by emote-songs.js, and what the
// dancers do is put into its track by emote-tracks.js.
//
// Before the clap one hologram has the melody in one ear, and the other has only the drums in the
// other ear, too slow. At the drop they turn out to be the same song.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { MERGED } from '../src/data/emotes.js';

const { beat: Q, split: SPLIT, clap: CLAP, drop: DANCE, merge: MERGE, end: END } = MERGED;

const RATE = 48000;
const { exp, min, max, floor } = Math;
const SONG = fileURLToPath(new URL('../media/music/emotes/nettson-dont-loose.mp3', import.meta.url));
const DROP = 39.748; // Seconds into the song.
const BUILD = DROP - 8 * Q; // The last two bars of the quiet part before it.

// Both sides of a piece of the song, through a filter if there is one.
function piece(from, long, filter = 'anull') {
  const raw = execFileSync(
    'ffmpeg',
    ['-v', 'error', '-i', SONG, '-af', `atrim=${from}:${from + long},${filter}`, '-ar', `${RATE}`, '-ac', '2', '-f', 'f32le', '-'],
    { maxBuffer: 1 << 28 },
  ); // prettier-ignore
  return new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
}
// Lays it down from `when`. `shape` is how loud each side is at a time in the film.
function lay(m, when, sound, shape, speed = 1) {
  const from = Math.round(when * RATE);
  for (let i = max(0, -from); from + i < m.size; i++) {
    const k = floor(i * speed) * 2;
    if (k + 1 >= sound.length) break;
    const loud = shape((from + i) / RATE);
    m.sides[0][from + i] += sound[k] * loud[0];
    m.sides[1][from + i] += sound[k + 1] * loud[1];
  }
}
const ramp = (t, a, b) => min(1, max(0, (t - a) / (b - a)));

const at = n => DANCE + n * Q;

export function mergeTrack(m) {
  /* The split. */
  m.rise(0.3, SPLIT - 0.3, 0.45);
  m.play(0.4, 'emoteStep-2', 0.5);
  m.boom(SPLIT, 0.5);
  m.glitch(SPLIT, 0.3, 0.1, 62);
  m.swoosh(SPLIT, 0.5, 0.6, -0.8);
  m.swoosh(SPLIT, 0.5, 0.6, 0.8);

  m.play(1.75, 'you-confused-1', 0.55, 1, 0, 0.8);

  /* Enough. */
  m.play(CLAP, 'emoteClap-1', 1.6);
  m.play(CLAP, 'emoteClap-3', 1.1, 0.8);
  m.rise(CLAP + 0.25, DANCE - CLAP - 0.25, 0.4);
  m.play(at(-1.15), 'you-adlib-huh', 0.7, 0.88);
  /* What they do. */
  m.swoosh(at(12.2), 0.6, 0.3);
  m.play(at(14), 'emoteLand-2', 0.5);
  m.rise(at(14.3), 1.7 * Q, 0.4);
  m.boom(MERGE, 0.35);
  m.hiss(
    MERGE,
    1.4,
    () => 7000,
    t => exp(-t * 3),
    0.25,
  );
  m.play(at(17), 'emoteLand-1', 0.5);
  m.play(at(22) + 0.1, 'you-adlib-defeatedcheer', 0.6);
}

// The song by itself. Its first beat is the split. `low` is a Mix.
export function mergeSong(low) {
  /* Two halves of one song. */
  const apart = t => ramp(t, 1.4, 1.6) * (1 - ramp(t, CLAP - 0.01, CLAP + 0.03));
  lay(low, 1.4, piece(BUILD, 3), t => [1.9 * apart(t), 0.25 * apart(t)]);
  lay(
    low,
    1.47,
    piece(DROP, 3, 'highpass=f=2200:p=2,highpass=f=2200:p=2'),
    t => [0.2 * apart(t), 1.7 * apart(t)],
    0.83,
  );

  /* A breath, and the song comes up by itself. */
  lay(low, CLAP, piece(DROP - 2 * Q, 2 * Q), t => {
    const k = 1.7 * ramp(t, CLAP + 0.2, DANCE - 0.1);
    return [k, k];
  });

  /* The drop, all the way to the end. */
  lay(low, DANCE, piece(DROP, END - DANCE + 0.1), t => {
    const k = 0.95 * (1 - ramp(t, at(22.6), END - 0.05) ** 0.7);
    return [k, k];
  });
}
