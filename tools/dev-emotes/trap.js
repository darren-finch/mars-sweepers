// The song for Merge Conflict, written for this game and made from plain waves: 140 beats a
// minute in half time, in F minor. Nothing in it is a sample of, or copied from, another song.
// Only the clap and the voice are recordings, and both are the game's own.
//
// Before the clap one hologram has the melody and the other has the drums, each at its own
// speed. Put together, they turn out to be the same song.
import { CLAP, DANCE, MERGE, Q, SPLIT } from './moves.js';

const TAU = 2 * Math.PI;
const RATE = 48000;
const { sin, exp, tanh, min, max, floor, abs } = Math;
const hz = note => 440 * 2 ** ((note - 69) / 12);

/* ---------- Instruments ---------- */

// Sine bass with enough dirt on it to be heard on a laptop. It can slide to another note.
function bass(m, when, note, long, loud = 0.8, to = note) {
  let phase = 0;
  m.add(
    when,
    long,
    t => {
      const slide = min(1, max(0, (t - long * 0.35) / (long * 0.3)));
      phase += (hz(note + (to - note) * slide * slide * (3 - 2 * slide)) * (1 + 3.2 * exp(-t * 55))) / RATE;
      const body = tanh(2.4 * sin(TAU * phase) + 0.35 * sin(TAU * 2 * phase));
      return body * min(1, t * 500) * exp(-t * 0.9) * min(1, (long - t) * 30);
    },
    loud,
  );
}
function thump(m, when, loud = 0.9) {
  let phase = 0;
  m.add(
    when,
    0.22,
    t => {
      phase += (50 + 190 * exp(-t * 48)) / RATE;
      return (tanh(2 * sin(TAU * phase)) + 0.5 * m.noise() * exp(-t * 500)) * exp(-t * 15);
    },
    loud,
  );
}
function snare(m, when, loud = 0.6) {
  let phase = 0;
  m.add(
    when,
    0.2,
    t => ((phase += (175 + 90 * exp(-t * 60)) / RATE), sin(TAU * phase) * exp(-t * 24)),
    loud * 0.7,
  );
  m.hiss(
    when,
    0.26,
    () => 3400,
    t => exp(-t * 17),
    loud * 1.5,
  );
  // Several hands, never quite together.
  for (const late of [0, 0.011, 0.023])
    m.hiss(
      when + late,
      0.05,
      () => 1900,
      t => exp(-t * 90),
      loud * 1.3,
    );
  m.play(when, 'emoteClap-2', loud * 0.8, 1.05);
}
function hat(m, when, loud = 0.16, pan = 0, open = false) {
  let [a, b] = [0, 0];
  m.add(
    when,
    open ? 0.3 : 0.05,
    t => {
      const n = m.noise();
      const v = n - 2 * a + b; // Only the very top is left.
      [b, a] = [a, n];
      return v * 0.5 * exp(-t * (open ? 11 : 85));
    },
    loud,
    pan,
  );
}
function bell(m, when, note, long, loud = 0.2, pan = 0) {
  const f = hz(note) * TAU;
  m.add(
    when,
    long,
    t => {
      const hit = sin(f * t + 2.1 * exp(-t * 7) * sin(f * 3 * t));
      return (hit + 0.45 * sin(f * 0.5 * t) + 0.12 * sin(f * 2 * t)) * exp(-t * 3.6) * min(1, t * 900);
    },
    loud,
    pan,
  );
}
// The bell of the loop, exactly in tune. It pulses softly in loudness, from one ear to the other.
function darkBell(m, when, note, long, loud = 0.2, pan = 0) {
  for (const side of [-1, 1]) {
    let phase = 0;
    m.add(
      when,
      long,
      t => {
        phase += (TAU * hz(note)) / RATE;
        const ring = sin(phase + 1.7 * exp(-t * 9) * sin(phase * 3) + 0.5 * exp(-t * 4) * sin(phase * 2));
        const pulse = 1 + 0.3 * side * sin((TAU * (when + t)) / (2 * Q));
        return (
          pulse * (ring + 0.55 * sin(phase * 0.5)) * exp(-t * 4.6) * min(1, t * 700) * min(1, (long - t) * 30)
        );
      },
      loud * 0.6,
      pan + side * 0.35,
    );
  }
}
// A hard, dirty lead. It opens with a bite and closes again.
function lead(m, when, note, long, loud = 0.1, pan = 0, bite = 1) {
  const phases = [0, 0.37, 0.71];
  let [a, b] = [0, 0];
  m.add(
    when,
    long,
    t => {
      let saw = 0;
      for (let i = 0; i < 3; i++) {
        phases[i] = (phases[i] + hz(note + (i === 2 ? 12 : 0)) / RATE) % 1;
        saw += 2 * phases[i] - 1;
      }
      const open = min(0.5, (TAU * (1700 + 7500 * bite * exp(-t * 13))) / RATE);
      a += open * (tanh(1.3 * saw) - a);
      b += open * (a - b);
      return tanh(2.6 * b + 1.1 * (a - b)) * min(1, t * 400) * exp(-t * 2.5) * min(1, (long - t) * 40);
    },
    loud,
    pan,
  );
}
// Low brass, all at once.
function stab(m, when, notes, long, loud = 0.1) {
  notes.forEach((note, i) => lead(m, when + i * 0.004, note, long, loud, (i - 1) * 0.45, 0.7));
}
// Dark voices a long way behind it all.
function choir(m, when, notes, long, loud = 0.05) {
  notes.forEach((note, i) => {
    for (const off of [-0.09, 0.08]) {
      const f = hz(note);
      m.add(
        when,
        long,
        t => {
          let v = 0;
          for (let k = 1; k < 8; k++) v += (sin(TAU * f * k * t) / k) * exp(-k * 0.55) * (k === 2 ? 1.8 : 1);
          return v * min(1, t * 9) * min(1, (long - t) * 7);
        },
        loud,
        off * 8,
      );
    }
  });
}
// The contractor, in the gaps, with an echo.
function shout(m, when, name, { loud = 0.8, speed = 1, pan = 0, most = 0.5 } = {}) {
  for (let n = 0; n < 3; n++)
    m.play(when + n * Q * 0.75, name, loud * 0.33 ** n, speed, n % 2 ? -pan : pan, most);
}

/* ---------- The song ---------- */

// The loop, in half beats. 0 is a rest. It climbs to the minor third and falls back, and the second
// time it drops from D flat to C, the darkest step in F minor. The chords under it are all minor or
// bare: F minor, B flat minor, then an empty C.
const LOOP = [65, 0, 68, 67, 0, 65, 60, 0, 65, 0, 68, 67, 0, 61, 60, 0];
// Where the lead doubles it, and where the brass hits.
const ACCENTS = [0, 3, 6, 8, 11, 13, 14];
const STABS = [
  [0, [41, 53, 56]],
  [1.5, [41, 53, 60]],
  [5, [41, 53, 56]],
  [8, [34, 53, 61]],
  [9.5, [34, 53, 58]],
  [12, [36, 55, 60]],
  [13.5, [36, 55, 60]],
];
const LOW = [
  // [which eighth, note, how long, slides to]
  [0, 29, 1.45], [1.5, 29, 0.45], [3, 29, 1.4], [4.5, 36, 0.5], [5, 41, 1.8, 29], [7, 36, 0.5], [7.5, 29, 0.5],
  [8, 34, 1.45], [9.5, 34, 0.45], [11, 34, 0.9], [12, 36, 1.4], [13.5, 36, 0.4], [14, 48, 1.2, 36],
]; // prettier-ignore
const KICKS = [0, 1.5, 3, 4.5, 5, 7.5, 8, 9.5, 11, 12, 13.5];
// Eighths that are cut up finer than the rest: [which, how long, how many, pitch rises].
const ROLLS = [[3, 0.5, 4], [5.5, 0.5, 3], [7, 1, 6], [9.5, 0.5, 4], [11, 1, 8], [13, 0.5, 3], [13.5, 0.5, 6]]; // prettier-ignore

export function mergeSong(m) {
  const { low, music } = m;
  const at = n => DANCE + n * Q;

  /* The split. */
  m.rise(0.3, SPLIT - 0.3, 0.45);
  m.play(0.4, 'emoteStep-2', 0.5);
  for (let i = 0; i < 9; i++)
    bell(music, 0.45 + i * 0.06, 65 + [0, 3, 7][i % 3] + 12 * floor(i / 3), 0.4, 0.07, (i % 2) - 0.5);
  m.boom(SPLIT, 0.5);
  m.glitch(SPLIT, 0.3, 0.1, 62);
  m.swoosh(SPLIT, 0.5, 0.6, -0.8);
  m.swoosh(SPLIT, 0.5, 0.6, 0.8);

  /* One has the melody, too fast and a little sharp. The other has the drums, too slow. */
  const fast = Q / 2 / 1.22;
  for (let t = 1.5, n = 0; t < CLAP - 0.05; t += fast, n++) {
    const note = LOOP[n % 16];
    if (note) darkBell(m, t, note + 12, 0.5, 0.22, -0.9);
  }
  const slow = Q * 1.24;
  for (let t = 1.55, n = 0; t < CLAP - 0.05; t += slow / 2, n++) {
    hat(m, t, 0.26, 0.9);
    if (n % 3 === 0) m.tone(t, 41, 0.3, 0.3, { decay: 6, pan: 0.85, bright: 3 });
    if (n % 4 === 2)
      m.hiss(
        t,
        0.14,
        () => 2600,
        v => exp(-v * 26),
        0.55,
        0.85,
      );
  }
  m.play(1.75, 'you-confused-1', 0.55, 1, 0, 0.8);
  m.play(2.9, 'you-adlib-huh', 0.8);

  /* Enough. Everything winds down, and there is a breath before the drop. */
  m.play(CLAP, 'emoteClap-1', 1.6);
  m.play(CLAP, 'emoteClap-3', 1.1, 0.8);
  m.tone(CLAP + 0.03, 65, 0.42, 0.2, { to: 29, decay: 2 });
  m.rise(CLAP + 0.25, DANCE - CLAP - 0.25, 0.5);
  for (const n of [-0.5, -0.333, -0.167]) snare(m, at(n), 0.3 + n * 0.3);
  shout(music, at(-1.15), 'you-adlib-huh', { loud: 0.7, speed: 0.88, pan: 0 });

  /* Two bars together, then the drop again with everything in it. */
  const beat = from => n => at(from + n);
  const last = 20; // The eighth that ends it.
  for (const from of [0, 16]) {
    const q = beat(from);
    const on = n => from + n < last;
    for (const n of KICKS) if (on(n)) thump(low, q(n), 0.8);
    for (const [n, note, long, to] of LOW)
      if (on(n)) bass(low, q(n), note, min(long, last - from - n) * Q, 0.5, to);
    for (const n of [2, 6, 10, 14]) if (on(n)) snare(low, q(n), 0.5);
    for (let n = 0; n < 15; n += 0.5) {
      if (!on(n) || ROLLS.some(([a, long]) => n >= a && n < a + long)) continue;
      hat(low, q(n), n % 1 ? 0.2 : 0.3, 0.15);
    }
    for (const [n, long, many] of ROLLS)
      if (on(n))
        for (let i = 0; i < many; i++)
          hat(low, q(n + (i / many) * long), 0.16 + (0.14 * i) / many, -0.5 + i / many);
    for (const n of [4.5, 12.5]) if (on(n)) hat(low, q(n), 0.16, 0.3, true);
    for (let step = 0; step < 32; step++) {
      const note = LOOP[step % 16];
      const n = step / 2;
      if (!note || !on(n)) continue;
      const loud = ACCENTS.includes(step % 16) ? 0.33 : 0.24;
      darkBell(music, q(n), note, 0.9, loud);
      darkBell(music, q(n), note + 12, 0.6, loud * 0.45);
      // The echo lands between the notes, and fills the rests.
      darkBell(music, q(n + 1), note + 12, 0.6, loud * 0.2, 0.6);
      darkBell(music, q(n + 2), note + 12, 0.5, loud * 0.09, -0.6);
      if (ACCENTS.includes(step % 16))
        lead(music, q(n), note - 12, 0.42 * Q, from ? 0.3 : 0.22, step % 2 ? 0.25 : -0.25);
      // A second, higher line that only comes in once they have merged.
      if (from) lead(music, q(n + 0.25), note + 12, 0.2 * Q, 0.13, step % 4 ? -0.7 : 0.7, 1.3);
    }
    for (const [n, notes] of STABS) if (on(n)) stab(music, q(n), notes, 0.6 * Q, from ? 0.2 : 0.15);
    const chords = [[0, [53, 60, 68]], [8, [46, 58, 61]], [12, [48, 55, 60]]]; // prettier-ignore
    for (const [n, notes] of chords)
      if (on(n))
        choir(
          music,
          q(n),
          from ? [...notes, notes[0] + 24] : notes,
          (n ? 4 : from ? 4 : 8) * Q,
          from ? 0.08 : 0.062,
        );
  }
  // Ad-libs, where the melody leaves room.
  shout(music, at(3.5), 'you-adlib-huh', { loud: 0.85, pan: 0.6 });
  shout(music, at(7), 'you-alarmed-1', { loud: 0.7, pan: -0.6, most: 0.35 });
  shout(music, at(9), 'you-adlib-huh', { loud: 0.7, speed: 1.15, pan: -0.5 });
  shout(music, at(14.6), 'you-adlib-huh', { loud: 0.9, speed: 0.85, pan: 0.3 });
  shout(music, at(18.5), 'you-adlib-huh', { loud: 0.85, speed: 1.05, pan: -0.6 });

  /* What they do. */
  for (let i = 0; i < 9; i++)
    bell(
      music,
      at(8.1) + i * 0.055,
      77 + [0, 3, 7][i % 3] + 12 * floor(i / 3) - 12,
      0.4,
      0.08,
      -0.9 + i * 0.22,
    );
  m.swoosh(at(12.2), 0.6, 0.35);
  m.play(at(14), 'emoteLand-2', 0.7);
  m.rise(at(14.3), 1.7 * Q, 0.55);
  m.boom(MERGE, 0.6);
  m.hiss(
    MERGE,
    1.6,
    () => 7000,
    t => exp(-t * 2.6),
    0.4,
  );
  m.play(at(17), 'emoteLand-1', 0.6);
  // One last note, left to ring.
  thump(low, at(last), 0.9);
  bass(low, at(last), 29, 1.05, 0.62);
  snare(low, at(last), 0.4);
  for (const [i, note] of [65, 72, 77, 80, 84].entries())
    bell(music, at(last) + i * 0.03, note, 1.3, 0.15, i * 0.35 - 0.7);
  m.play(at(last) + 0.1, 'you-adlib-defeatedcheer', 0.6);

  // The melody steps back for a moment each time the kick lands.
  const hits = [...KICKS, ...KICKS.filter(n => n < 4).map(n => n + 16), last].map(at);
  return t => 1 - 0.5 * max(0, ...hits.map(hit => (t >= hit && t < hit + 0.3 ? exp(-(t - hit) * 11) : 0)));
}
