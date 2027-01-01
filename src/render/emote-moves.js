// How each emote in data/emotes.js moves. A move is a function of time, in seconds, that
// says where the body should be. emotes.js bends the contractor to fit.
//
//   root   [x, y, z, yaw]      the whole contractor, from where they stand
//   hips   [x, y, z]           moved from standing, and `hipsTurn` [x, y, z]
//   torso, head [x, y, z]      turns
//   L, R   [x, y, z]           palms, from the waist, turning with the chest
//   Lw, Rw [x, y, z]           the same from the ground, for props and the floor
//   palmL, palmR, elbowL, elbowR  directions
//   aimL, aimR                 where the fingers point, bent at the wrist. `bendL` and `bendR`
//                              say how much of it, from 0 to 1
//   handL, handR               'open', 'flat', 'point', 'fist', 'thumb', 'grip' or 'rest'
//   footL, footR [x, y, z]     soles on the ground. `legL`, `legR` [x, z, knee] bend by hand
//   props                      where each thing they hold is
//
// The left is +x, up is +y and ahead is +z. Beside `pose`, a move may list its props, `puffs`
// of dust as [when, x, y, z], a `swirl` of dust, or the kind of paper `slips` that fly.
import * as T from 'three';
import { EMOTE_RULES } from '../data/emote-rules.js';

const { PI, sin, cos, abs, min, max, floor, atan2, hypot } = Math;
const v3 = (...a) => new T.Vector3(...a);
export const mix = (a, b, k) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * k) : a + (b - a) * k);
export const clamp = (v, a = 0, b = 1) => min(b, max(a, v));
export const ease = (t, a, b) => {
  const k = clamp((t - a) / (b - a));
  return k * k * (3 - 2 * k);
};
const bump = (t, a, b, c, d) => ease(t, a, b) - ease(t, c, d);
// Values at moments, eased between: keys(t, [0, a], [1, b], ...).
function keys(t, ...list) {
  let i = list.length - 1;
  while (i > 0 && list[i][0] > t) i--;
  const next = list[min(i + 1, list.length - 1)];
  return next === list[i] ? list[i][1] : mix(list[i][1], next[1], ease(t, list[i][0], next[0]));
}
const pulse = (t, at, width) => Math.exp(-(((t - at) / width) ** 2));

// Palms beside the hips.
export const REST = { L: [0.37, -0.235, 0.05], R: [-0.37, -0.235, 0.05] };

const at = (position, turn = [0, 0, 0]) => ({ position, turn });
// A broom by its handle: where the head is and which way the handle runs.
const broomAt = (head, way, more) => ({ head, way, ...more });
const along = ({ head, way }, d) => {
  const n = v3(...way).normalize();
  return head.map((v, i) => v + n.getComponent(i) * d);
};
// Closes a hand around a handle, `d` metres up from the head. `palm` faces the handle.
const grip = (side, broom, d, palm, aim) => {
  const p = v3(...palm).normalize();
  return {
    [broom.chest ? side : `${side}w`]: along(broom, d).map((v, i) => v - p.getComponent(i) * 0.034),
    [`palm${side}`]: palm,
    [`aim${side}`]: aim,
    [`hand${side}`]: 'grip',
  };
};
// A raised right forearm that rocks over an elbow that stays still, as in a wave. `elbow` is
// which way the upper arm points, and `lean` how far over the forearm is, in radians. Moving
// the palm by itself would make the elbow swing the other way. `up` lifts the arm from the
// side, with the forearm coming up in front.
const SHOULDER = [-0.29, 0.31, 0];
function rock(up, elbow, lean, flick = 0) {
  const upper = v3(...mix([-0.15, -1, -0.1], elbow, up))
    .normalize()
    .multiplyScalar(0.27);
  const lift = 0.25 + (PI - 0.4) * up;
  const way = angle =>
    v3(-0.4 * sin(lift) * (1 - up) - sin(angle), -cos(lift) * cos(angle), sin(lift)).normalize();
  const hand = way(lean + flick);
  const palm = v3(...SHOULDER)
    .add(upper)
    .addScaledVector(way(lean), 0.215)
    .addScaledVector(hand, 0.085);
  return {
    R: mix(REST.R, palm.toArray(), ease(up, 0, 0.3)),
    elbowR: upper.toArray(),
    aimR: hand.toArray(),
    bendR: ease(up, 0, 0.3),
  };
}
/* ---------- The emotes ---------- */

const UP = [0, 0, 1];
const walk = (t, rate, stride, lift) => s => {
  const a = t * rate + (s > 0 ? 0 : PI);
  return [s * 0.12, max(0, sin(a)) * lift, -cos(a) * stride];
};
const jit = (t, f, k) => sin(t * f) * k;

// When each of the Slow Clap's claps lands, and how much heart is in it.
const CLAPS = [
  [0.9, 1],
  [1.9, 1],
  [2.9, 0.9],
  [3.5, 0.6],
  [3.95, 0.35],
];

// A hand held up for somebody, who is looked for on both sides. When nobody comes it turns
// out to have been on its way to scratch a helmet.
function lonelyHand(t) {
  const { holdUp, scratch } = EMOTE_RULES;
  const end = holdUp + scratch;
  const up = bump(t, 0.1, 0.45, end - 0.45, end - 0.05);
  const give = ease(t, holdUp - 0.15, holdUp + 0.3);
  const wait = up * (1 - give);
  const itch = give * sin(t * 15) * bump(t, holdUp + 0.3, holdUp + 0.45, end - 0.6, end - 0.45);
  const toes = wait * abs(sin(t * 4.5));
  return {
    hips: [-0.02 * up, 0.015 * toes - 0.015 * give * up, 0],
    torso: [0, 0.06 * wait, 0.06 * up],
    head: [0.14 * give * up, wait * 0.55 * sin(t * 1.5) * ease(t, 0.8, 1.6), 0.14 * give * up],
    R: mix(REST.R, mix([-0.4, 0.68, 0.24], [-0.26 - 0.015 * itch, 0.71, -0.03 + 0.05 * itch], give), up),
    palmR: mix([1, 0, 0], mix([0, 0, 1], [1, -0.3, 0], give), up),
    elbowR: [-1, mix(-0.6, 0.1, give), 0],
    handR: up < 0.3 ? 'rest' : give > 0.5 ? 'rest' : 'open',
  };
}

export const MOVES = {
  wave: {
    pose(t) {
      const up = bump(t, 0.1, 0.5, 2, 2.35);
      // The hand trails a little behind the forearm.
      const go = bump(t, 0.35, 0.6, 1.9, 2.1);
      const lean = 0.08 * up + 0.36 * sin(t * 11) * go;
      return {
        hips: [-0.03 * up, 0, 0],
        torso: [0, 0.05, 0.07 * up],
        head: [0.02, 0, -0.14 * up],
        ...rock(up, [-0.82, -0.5, 0.28], lean, 0.2 * sin(t * 11 - 0.9) * go),
        palmR: mix([1, 0, 0], UP, up),
        handR: up > 0.3 ? 'open' : 'rest',
      };
    },
  },
  approved: {
    pose(t) {
      const up = bump(t, 0.35, 0.6, 2.2, 2.6);
      const wind = bump(t, 0.05, 0.3, 0.35, 0.5);
      const nod = pulse(t, 0.95, 0.12) + pulse(t, 1.35, 0.12);
      return {
        hips: [0.02 * up, -0.03 * wind, 0.02 * up],
        torso: [0.06 * wind - 0.05 * up, 0.12 * up - 0.15 * wind, 0],
        head: [0.28 * nod, -0.28 * up, 0.08 * up],
        R: keys(
          t,
          [0, REST.R],
          [0.3, [-0.34, 0, -0.02]],
          [0.6, [-0.47, 0.37, 0.44]],
          [0.72, [-0.46, 0.35, 0.38]],
          [2.2, [-0.46, 0.36, 0.38]],
          [2.6, REST.R],
        ),
        palmR: mix([1, 0, 0], [1, 0, 0.2], up),
        L: mix(REST.L, [0.27, -0.03, 0.06], up),
        elbowL: [1, 0, -0.5],
        handR: t > 0.15 && t < 2.45 ? 'thumb' : 'rest',
        handL: up > 0.4 ? 'fist' : 'rest',
      };
    },
  },
  missedSpot: {
    pose(t) {
      const down = bump(t, 0.2, 0.6, 2, 2.3);
      const wag = bump(t, 2.1, 2.45, 3.5, 3.85);
      const jab = abs(sin(t * 7)) * down;
      return {
        hips: [0, -0.04 * down, -0.05 * down],
        torso: [0.34 * down, -0.15 * down, 0],
        head: [0.32 * down - 0.02, -0.1 * down, 0.1 * wag * sin(t * 9) * 0.6],
        R: keys(
          t,
          [0, REST.R],
          [0.6, [-0.24, 0.02, 0.44]],
          [2, [-0.24, 0.02, 0.44]],
          [2.45, [-0.46, 0.45, 0.2]],
          [3.5, [-0.46, 0.45, 0.2]],
          [3.9, REST.R],
        ).map((v, i) => v + (i === 1 ? -0.07 * jab : i === 0 ? 0.07 * wag * sin(t * 9) : 0)),
        palmR: mix([1, 0, 0], UP, wag),
        elbowR: mix([-0.3, -0.3, -1], [-0.5, -1, 0.1], wag),
        L: mix(REST.L, [0.26, -0.03, 0.05], max(down, wag)),
        elbowL: [1, 0, -0.5],
        handL: 'fist',
        handR: t > 0.3 && t < 3.7 ? 'point' : 'rest',
      };
    },
  },
  notMine: {
    pose(t) {
      const up = bump(t, 0.2, 0.55, 1.9, 2.4);
      const shake = sin(t * 8) * bump(t, 0.7, 0.9, 1.7, 1.9);
      return {
        hips: [0.03 * up, -0.02 * up, 0],
        torso: [-0.05 * up, 0, -0.05 * up],
        head: [-0.04 * up, 0.2 * shake, 0.24 * up],
        R: mix(REST.R, [-0.5, 0.2, 0.24], up),
        L: mix(REST.L, [0.5, 0.2, 0.24], up),
        palmR: mix([1, 0, 0], [0.2, 1, 0.3], up),
        palmL: mix([-1, 0, 0], [-0.2, 1, 0.3], up),
        elbowR: [-0.3, -1, -0.3],
        elbowL: [0.3, -1, -0.3],
        handR: up > 0.4 ? 'open' : 'rest',
        handL: up > 0.4 ? 'open' : 'rest',
      };
    },
  },
  fiveYet: {
    pose(t) {
      const look = bump(t, 0.15, 0.6, 2.3, 2.7);
      const sky = bump(t, 2.5, 2.9, 3.4, 3.8);
      const tap = 1 - abs(sin((t - 0.87) * 8.98)) * bump(t, 0.5, 0.7, 2.05, 2.2);
      const toe = max(0, sin(t * 9)) * look;
      return {
        hips: [0.035, 0, 0],
        torso: [0.06 * look - 0.1 * sky, 0, 0],
        head: [0.42 * look - 0.5 * sky, 0.12 * look, 0.05 * sky],
        L: mix(REST.L, [0, 0.16, 0.38], look),
        palmL: mix([-1, 0, 0], [0, -1, -0.5], look),
        elbowL: mix([0.3, -0.3, -1], [1, -0.7, 0.1], look),
        R: mix(REST.R, [0, 0.33 - 0.045 * tap, 0.39], look),
        elbowR: mix([-0.3, -0.3, -1], [-1, -0.3, 0], look),
        palmR: mix([1, 0, 0], [-0.1, -0.5, -1], look),
        aimR: [0.7, -0.6, 0],
        bendR: look,
        handR: look > 0.4 ? 'point' : 'rest',
        handL: look > 0.4 ? 'fist' : 'rest',
        footR: [-0.16, 0.03 * toe, 0.1],
      };
    },
  },
  dustOff: {
    puffs: [
      [0.55, 0.2, 1.3, 0.2],
      [0.9, -0.2, 1.3, 0.2],
      [1.3, 0.2, 1.0, 0.25],
      [1.65, -0.2, 1.0, 0.25],
      [2.1, 0.15, 0.6, 0.2],
      [2.4, -0.15, 0.6, 0.2],
    ],
    pose(t) {
      const pat = (...times) => times.reduce((n, a) => n + pulse(t, a, 0.09), 0);
      const low = bump(t, 1.75, 2.05, 2.5, 2.8);
      const proud = bump(t, 2.8, 3.1, 3.6, 3.9);
      const on = bump(t, 0.1, 0.4, 2.5, 2.85);
      const a = pat(0.55, 1.3, 2.1);
      const b = pat(0.9, 1.65, 2.4);
      const side = y => [
        [0.1, y, 0.24],
        [-0.1, y, 0.24],
      ];
      const [l0, r0] = side(keys(t, [0, 0.25], [0.95, 0.25], [1.25, 0.03], [1.7, 0.03], [2.05, -0.2]));
      return {
        hips: [0, -0.1 * low, -0.1 * low],
        torso: [0.1 * on + 0.55 * low - 0.1 * proud, 0.18 * (a - b), 0],
        head: [0.35 * on - 0.2 * proud, 0.15 * (b - a), 0],
        L: mix(REST.L, mix([0.33, 0.1, 0.36], l0, a), on).map(
          (v, i) => v + proud * ([0.26, -0.03, 0.05][i] - REST.L[i]),
        ),
        R: mix(REST.R, mix([-0.33, 0.1, 0.36], r0, b), on).map(
          (v, i) => v + proud * ([-0.26, -0.03, 0.05][i] - REST.R[i]),
        ),
        palmL: [-0.5, 0, -1],
        palmR: [0.5, 0, -1],
        elbowL: [1, 0, -0.3],
        elbowR: [-1, 0, -0.3],
        handL: proud > 0.3 ? 'fist' : 'flat',
        handR: proud > 0.3 ? 'fist' : 'flat',
      };
    },
  },
  slowClap: {
    pose(t) {
      const on = bump(t, 0.1, 0.5, 4.4, 4.9);
      // Each clap draws back slowly, lands fast, stays a moment, then drifts open. The last two are tired.
      let apart = 0.075;
      let hit = 0;
      for (const [at, strength] of CLAPS) {
        const since = t - at;
        if (since < -0.42 || since > 0.5) continue;
        const wide = 0.075 + 0.085 * strength;
        if (since < -0.12) apart = 0.075 + (wide - 0.075) * ease(since, -0.42, -0.12);
        else if (since < 0) apart = wide * (1 - ((since + 0.12) / 0.12) ** 2);
        else apart = 0.075 * ease(since, 0.07, 0.5);
        hit = strength * pulse(t, at, 0.12);
      }
      // The palms tip open as they part, and meet square.
      const tip = apart * 3;
      const touch = 0.019;
      return {
        hips: [0.03 * sin(t), -0.008 * hit, 0],
        torso: [-0.03 + 0.03 * hit, 0.12, 0],
        head: [0.1 * hit - 0.06, -0.12, 0.1 * sin(t * 1.3)],
        L: mix(REST.L, [0.01 + touch + apart * 0.7, 0.17, 0.33], on),
        R: mix(REST.R, [0.01 - touch - apart, 0.18 + 0.25 * apart, 0.34], on),
        palmL: [-1, 0.3 * tip, 0.4 * tip],
        palmR: [1, 0, 0.5 * tip],
        aimL: [0, 0.5, 0.85],
        aimR: [0, 0.85, 0.5],
        bendL: on,
        bendR: on,
        elbowL: [0.9, -0.8, -0.2],
        elbowR: [-0.9, -0.8, -0.2],
        handL: 'flat',
        handR: 'flat',
      };
    },
  },
  visorPalm: {
    pose(t) {
      const up = bump(t, 0.25, 0.5, 3, 3.5);
      const hit = pulse(t, 0.55, 0.08);
      const no = sin(t * 5) * bump(t, 1, 1.3, 2.5, 2.9);
      return {
        hips: [0, -0.03 * up, 0],
        torso: [0.26 * up, 0.05 * no, 0],
        head: [0.34 * up - 0.3 * hit, 0.2 * no, 0],
        R: mix(REST.R, [-0.05 + 0.05 * no, 0.58 - 0.03 * up, 0.37], up),
        palmR: mix([1, 0, 0], [0.1, 0, -1], up),
        elbowR: [-0.6, -0.8, 0.5],
        handR: up > 0.3 ? 'open' : 'rest',
        L: mix(REST.L, [0.1, 0.06, 0.28], up),
        elbowL: [1, -0.3, 0],
      };
    },
  },
  break: {
    props: ['bucket'],
    pose(t) {
      const sit = ease(t, 0.1, 0.8);
      const sigh = bump(t, 1.6, 2.1, 2.3, 3.2);
      const look = sin(t * 1.4) * sit;
      return {
        props: { bucket: at([0, 0, -0.34]) },
        hips: [0, -0.31 * sit, -0.33 * sit],
        torso: [0.42 * sit - 0.2 * sigh, 0, 0],
        head: [-0.12 * sit + 0.25 * (1 - sigh) * sit, 0.35 * look, 0],
        footL: mix([0.13, 0, 0], [0.2, 0, 0.16], sit),
        footR: mix([-0.13, 0, 0], [-0.2, 0, 0.1], sit),
        Lw: mix([0.36, 0.75, 0.07], [0.1, 0.62, 0.3], sit),
        Rw: mix([-0.36, 0.75, 0.07], [-0.1, 0.6, 0.3], sit),
        elbowL: [1, -0.6, -0.2],
        elbowR: [-1, -0.6, -0.2],
      };
    },
  },
  waltz: {
    props: ['broom'],
    pose(t) {
      const beat = (t * 138) / 60;
      const turn = (beat / 18) * 2 * PI;
      const rise = 0.5 - 0.5 * cos((beat / 3) * 2 * PI);
      const side = sin((beat / 6) * 2 * PI);
      const broom = broomAt([0.02, 0.05, 0.47], [0.07 * side, 1, 0]);
      const lift = phase => 0.08 * max(0, sin(beat * PI + phase)) ** 2;
      return {
        root: [0.35 * cos(turn) - 0.35, 0, 0.3 * sin(turn), -turn],
        props: { broom },
        hips: [0.05 * side, -0.06 + 0.05 * rise, 0],
        torso: [-0.03, 0.1 * side, 0.06 * side],
        head: [-0.05, -0.2, -0.14 * side],
        ...grip('L', broom, 1.16, [-1, 0, 0.2], [-0.15, 0.3, 1]),
        ...grip('R', broom, 0.9, [1, 0, 0.2], [0.15, 0.1, 1]),
        elbowL: [1, -0.25, 0],
        elbowR: [-1, -0.35, 0],
        footL: [0.13 + 0.06 * side, lift(0), 0.1 * side],
        footR: [-0.13 + 0.06 * side, lift(PI), -0.1 * side],
      };
    },
  },
  highFive: {
    // `beside` is where the other one stands, from here: [x, y, z]. Both meet halfway.
    pose(t, { beside }) {
      if (!beside) return lonelyHand(t);
      const [px, py, pz] = beside;
      const gap = max(0.01, hypot(px, pz));
      const [ux, uz] = [px / gap, pz / gap];
      const there = ease(t, 0, 0.9);
      const back = ease(t, 3.35, 3.9);
      const x = keys(t, [0.9, 0.62], [1.24, 0.455], [1.6, 0.6], [2.3, 0.72]);
      // Both use their right hand, so they stand a little to the left of the line between.
      const spot = [ux * (gap / 2 - x) + uz * 0.35, py / 2, uz * (gap / 2 - x) - ux * 0.35];
      const near = there * (1 - back);
      const turned = ease(t, 0, 0.3) * (1 - ease(t, 3.5, 3.95));
      const hop = max(0, sin(clamp((t - 0.95) / 0.62) * PI));
      const up = bump(t, 0.75, 1.15, 1.35, 1.9);
      const cheer = bump(t, 2.3, 2.6, 3.2, 3.5);
      const pump = cheer * (0.5 + 0.5 * sin(t * 13));
      // Short steps for a short way, and the same again going home.
      const stride = 0.06 + 0.2 * clamp((gap / 2 - 0.5) / 0.75);
      const way = t < 0.9 ? 1 : t > 3.35 && t < 3.9 ? -1 : 0;
      const step = walk(t, 11, stride * way, 0.11);
      return {
        root: [spot[0] * near, spot[1] * near + 0.26 * hop, spot[2] * near, atan2(px, pz) * turned],
        hips: [0, -0.06 * pulse(t, 0.95, 0.1) - 0.08 * pulse(t, 1.62, 0.1) - 0.03 * pump, 0],
        torso: [0.1 * (1 - ease(t, 0.75, 0.95)), 0, 0],
        head: [-0.12 * up, 0.2 * up, 0],
        footL: way ? step(1) : undefined,
        footR: way ? step(-1) : [-0.13, 0.08 * hop, -0.16 * hop],
        R: mix(mix(REST.R, [-0.35, 0.6, 0.4], up), [-0.42, 0.22 - 0.1 * pump, 0.24], cheer),
        L: mix(REST.L, [0.42, 0.22 - 0.1 * pump, 0.24], cheer),
        palmR: mix([1, 0, 0], [0, 0, 1], up),
        elbowR: mix([-0.3, -0.3, -1], [-0.5, -1, 0], up),
        aimR: [0, 1, 0.1],
        bendR: up,
        handR: cheer > 0.3 ? 'fist' : up > 0.2 ? 'flat' : 'rest',
        handL: cheer > 0.3 ? 'fist' : 'rest',
      };
    },
  },
  crumbDance: {
    pose(t) {
      const beat = 60 / 135;
      const n = floor(t / beat);
      const k = clamp(((t % beat) / beat) * 2.6);
      const POSES = [
        { R: [-0.33, 0.06, 0.4], L: [0.33, 0.06, 0.4], y: 0, h: 0, z: 0 },
        { R: [-0.33, 0.58, 0.1], L: [0.33, 0.06, 0.4], y: 0.35, h: -0.35, z: 0 },
        { R: [-0.33, 0.58, 0.1], L: [0.33, 0.58, 0.1], y: 0.35, h: 0.5, z: 0.1 },
        { R: [-0.6, 0.3, 0.05], L: [0.33, 0.06, 0.4], y: -0.35, h: 0.3, z: 0 },
        { R: [-0.6, 0.3, 0.05], L: [0.6, 0.3, 0.05], y: -0.35, h: -0.5, z: -0.1 },
        { R: [-0.33, 0.06, 0.4], L: [0.33, 0.58, 0.1], y: 0, h: 0, z: 0 },
      ];
      const a = POSES[n % 6];
      const b = POSES[(n + 1) % 6];
      const g = key => mix(a[key], b[key], k);
      const shake = 0.012 * Math.exp(-k * 3) * sin(t * 60);
      return {
        root: [0, 0, 0, 0.25 * g('y')],
        hips: [0, -0.06 + shake, 0],
        torso: [0, g('y') * 1.3, g('z')],
        head: [0, g('h'), 0],
        R: g('R'),
        L: g('L'),
        elbowR: [-1, 0, 0],
        elbowL: [1, 0, 0],
        palmR: [0.3, -1, 0],
        palmL: [-0.3, -1, 0],
        handR: 'flat',
        handL: 'flat',
      };
    },
  },
  movingFloor: {
    pose(t) {
      const c = ((t * 105) / 60) % 2;
      // One foot slides back flat while the other waits on its toe.
      const foot = phase => {
        const k = (c + phase) % 2;
        return k < 1 ? [0.28 - 0.56 * k, 0] : [-0.28 + 0.56 * (k - 1), 0.055 * sin((k - 1) * PI)];
      };
      const [lz, ly] = foot(0);
      const [rz, ry] = foot(1);
      // Backwards round a small ring, so that it never has to start again.
      const ring = ((t * 105) / 60 / 16) * 2 * PI;
      return {
        root: [0.55 * sin(ring), 0, 0.55 * cos(ring), ring - PI / 2],
        hips: [0, -0.055, 0],
        torso: [0.1, 0.07 * sin(t * 3.3), 0],
        head: [0.1 + 0.07 * sin(t * 6.6), 0.15, 0],
        footL: [0.11, ly, lz],
        footR: [-0.11, ry, rz],
        L: [0.34, -0.14, 0.02 - 0.5 * lz],
        R: [-0.34, -0.14, 0.02 - 0.5 * rz],
      };
    },
  },
  sneeze: {
    puffs: [
      [1.82, 0.32, 1.15, 0.6],
      [1.86, 0.42, 1.05, 0.7],
      [1.9, 0.3, 1.0, 0.8],
    ],
    pose(t) {
      const inn = pulse(t, 0.6, 0.16) * 0.5 + pulse(t, 1.1, 0.16) * 0.8 + bump(t, 1.35, 1.68, 1.7, 1.8) * 1.3;
      const out = ease(t, 1.7, 1.92) - ease(t, 2.1, 2.5);
      const wipe = bump(t, 2.6, 2.9, 3.7, 4.1);
      const rub = sin(t * 11) * wipe;
      return {
        root: [0, 0.1 * pulse(t, 1.86, 0.08), -0.16 * ease(t, 1.8, 1.95), 0.45],
        hips: [0, -0.08 * out, -0.1 * out],
        torso: [-0.2 * inn + 0.75 * out, 0, 0],
        head: [-0.35 * inn + 0.4 * out, 0.1 * rub, 0],
        R: mix(mix(REST.R, [-0.16, 0.52, 0.36], clamp(inn)), [-0.02 + 0.1 * rub, 0.62, 0.33], wipe).map(
          (v, i) => v + out * [-0.1, -0.05, -0.4][i],
        ),
        L: mix(REST.L, [0.45, -0.05, -0.3], out),
        palmR: [0, 0, -1],
        elbowR: [-0.5, -1, 0.1],
        handR: wipe > 0.2 || inn > 0.2 ? 'open' : 'rest',
      };
    },
  },
  shiver: {
    pose(t) {
      const on = ease(t, 0.1, 0.5);
      const s = jit(t, 58, 0.012) * on;
      const step = t * 13;
      return {
        hips: [s, -0.05 * on + 0.01 * sin(step * 2), 0],
        torso: [0.2 * on, s * 3, s * 2],
        head: [0.16 * on + s, s * 5, 0],
        L: mix(REST.L, [-0.15 + s, 0.17, 0.25], on),
        R: mix(REST.R, [0.15 + s, 0.24, 0.27], on),
        palmL: [0, 0, -1],
        palmR: [0, 0, -1],
        elbowL: [1, -0.7, 0.5],
        elbowR: [-1, -0.7, 0.5],
        footL: [0.08, 0.07 * max(0, sin(step)) * on, 0],
        footR: [-0.08, 0.07 * max(0, -sin(step)) * on, 0],
      };
    },
  },
  solo: {
    props: ['broom'],
    pose(t) {
      const beat = (t * 124) / 60;
      const lean = bump(t, 3.5, 4, 6.9, 7.4);
      // Held against the chest, so it goes wherever the chest goes.
      const broom = broomAt([-0.86, -0.2, 0.29], [1, 0.32, 0.03], { chest: true, roll: PI / 2 });
      const nod = (0.5 + 0.5 * cos(beat * 2 * PI)) * (1 - lean);
      const strum = sin(beat * 2 * PI * (lean > 0.5 ? 2 : 1));
      return {
        props: { broom },
        root: [0, 0, 0, 0.1],
        hips: [0.03 * sin(beat * PI), -0.12 - 0.05 * lean, 0.1 * lean],
        torso: [0.1 * nod - 0.34 * lean, 0, 0],
        head: [0.26 * nod - 0.22 * lean, 0.1, 0],
        ...grip('L', broom, 1.32 + 0.06 * sin(beat * PI * 0.5), [-0.3, 0.2, -1], [0.2, 1, 0.1]),
        R: [-0.1, 0.08 + 0.07 * strum, 0.425],
        palmR: [0, 0, -1],
        elbowL: [0.9, -1, 0],
        elbowR: [-1, 0.25, 0.45],
        handR: 'rest',
        footL: [0.3, 0, 0.08],
        footR: [-0.3, 0.05 * max(0, sin(beat * 2 * PI)) * (1 - lean), 0.02],
      };
    },
  },
  bow: {
    pose(t) {
      const a = bump(t, 0.5, 1.1, 1.6, 2.1);
      const b = bump(t, 2.9, 3.4, 3.8, 4.3);
      const look = bump(t, 2, 2.3, 2.7, 2.95);
      const down = a + b;
      return {
        root: [0, 0, 0, 0.5 * ease(t, 2.2, 2.9) - 0.5 * ease(t, 4.3, 4.8)],
        hips: [0, -0.07 * down, -0.14 * down],
        torso: [0.95 * down, 0, 0],
        head: [0.3 * down, 0.6 * look * sin(t * 6), 0],
        R: keys(
          t,
          [0, REST.R],
          [0.5, [-0.5, 0.5, 0.25]],
          [1.1, [0.08, 0.06, 0.28]],
          [1.6, [0.08, 0.06, 0.28]],
          [2.1, REST.R],
          [2.9, [-0.5, 0.5, 0.25]],
          [3.4, [0.08, 0.06, 0.28]],
          [3.8, [0.08, 0.06, 0.28]],
          [4.3, REST.R],
        ),
        L: mix(REST.L, [0.5, 0.2, -0.28], down),
        palmR: mix([0.6, -1, 0], [0.3, 0, -1], ease(down, 0.3, 0.8)),
        palmL: [0, -1, 0],
        elbowR: [-1, -0.2, 0.2],
        handR: 'open',
        handL: down > 0.3 ? 'open' : 'rest',
        footR: [-0.13, 0, -0.2 * down],
      };
    },
  },
  tickBox: {
    props: ['board', 'pen'],
    pose(t) {
      const on = bump(t, 0.1, 0.5, 4.5, 4.9);
      const row = keys(t, [0, 0], [1.3, 0], [1.6, 1], [2.1, 1], [2.4, 2], [3, 2]);
      const tick = pulse(t, 1, 0.1) + pulse(t, 1.9, 0.1) + pulse(t, 2.7, 0.1);
      const show = bump(t, 3.2, 3.5, 4.2, 4.5);
      const board = mix([0.1, 1.17, 0.42], [0.14, 1.38, 0.5], show);
      const pen = [
        board[0] - 0.07 + 0.03 * tick,
        board[1] + 0.06 - 0.06 * row - 0.02 * tick,
        board[2] + 0.03,
      ];
      const right = mix([pen[0] - 0.05, pen[1] - 0.02, pen[2] + 0.05], [-0.27, 0.95, 0.06], show);
      const k = on;
      return {
        props: {
          board: at(mix([0.36, 0.8, 0.1], board, k), mix([-2.1, 0, 0], [0.05, 0, 0], show)),
          pen: at(mix([-0.36, 0.8, 0.1], mix(pen, [-0.27, 0.98, 0.1], show), k), [0.5, 0, 0.5]),
        },
        torso: [0.1 * on - 0.1 * show, 0.1 * show, 0],
        head: [0.45 * (on - show) + 0.12 * tick, 0.15 * (on - show), 0.14 * show],
        Lw: mix([0.36, 0.75, 0.07], [board[0] + 0.12, board[1] - 0.08, board[2] - 0.02], k),
        Rw: mix([-0.36, 0.75, 0.07], right, k),
        palmL: [-0.6, 0.6, 0.3],
        palmR: [0.4, -0.5, -0.5],
        elbowR: [-1, -0.5, 0],
      };
    },
  },
  handstand: {
    puffs: [
      [2, 0.2, 0.5, 0.2],
      [2.4, -0.2, 0.5, 0.2],
      [2.9, 0.1, 0.5, 0.2],
      [4.95, 0, 0.1, 0.1],
    ],
    pose(t) {
      const over = keys(t, [0, 0], [0.7, 0], [1.5, 1], [3.9, 1], [4.7, 2]);
      const upside = over === 1 || (over > 0.25 && over < 1.75);
      const sway = over > 0.95 && over < 1.05 ? sin(t * 4) : 0;
      // The hips go up and over the hands, which stay on the ground.
      const a = (over - 1) * (PI / 2);
      const crouch = bump(t, 0.2, 0.65, 0.75, 1) + bump(t, 4.55, 4.75, 4.9, 5.3);
      const hipY = upside ? 0.15 + 0.84 * cos(a * 0.92) : 0.852 - 0.4 * crouch;
      const hipZ = upside
        ? -0.55 + 0.55 * (over - 0.25) * 1.33
        : keys(t, [0, -0.55], [4.3, -0.55], [4.5, 0.55]);
      const flip = clamp(over, 0, 2) * PI;
      const walkL = sin(t * 7) * (sway ? 1 : 0);
      const arms = bump(t, 4.9, 5.2, 5.6, 5.9);
      const press = bump(t, 0.8, 1.15, 3.95, 4.25);
      const plant = bump(t, 0.3, 0.85, 4.4, 5.05);
      const pose = {
        root: [0, 0, 0, 1.05],
        hips: [0.03 * sway, hipY - 0.852, hipZ],
        hipsTurn: [flip, 0, 0.06 * sway],
        torso: [0.4 * crouch, 0, 0],
        head: [upside ? -0.35 : 0, 0, 0],
        // Up before the body tips, so the hands are already where the ground will be.
        L: mix(mix(REST.L, [0.27, 0.84, 0.05], plant), [0.5, 0.66, 0], arms),
        R: mix(mix(REST.R, [-0.27, 0.84 + 0.04 * sway, 0.05], plant), [-0.5, 0.66, 0], arms),
        palmL: mix([-1, 0, 0], [0, 1, 0.6], press),
        palmR: mix([1, 0, 0], [0, 1, 0.6], press),
        aimL: [0, 0.6, -1],
        aimR: [0, 0.6, -1],
        bendL: press,
        bendR: press,
        handL: 'flat',
        handR: 'flat',
        footL: [0.13, 0, hipZ],
        footR: [-0.13, 0, hipZ],
      };
      if (!upside) return pose;
      const tuck = 1 - bump(over, 0.3, 0.9, 1.15, 1.7);
      return {
        ...pose,
        legL: [-1.1 * tuck + 0.25 * walkL, 0.08, 0.2 + 1.2 * tuck + 0.35 * abs(walkL)],
        legR: [-1.1 * tuck - 0.25 * walkL, -0.08, 0.2 + 1.2 * tuck + 0.35 * abs(walkL)],
      };
    },
  },
  whiteGlove: {
    pose(t) {
      const low = bump(t, 0.2, 0.9, 1.9, 2.5);
      const look = bump(t, 2, 2.7, 4.6, 5.2);
      const no = sin(t * 6) * bump(t, 3.5, 3.7, 4.5, 4.7);
      const swipe = ease(t, 1, 1.7);
      const floorAt = [-0.34 + 0.36 * swipe, 0.15, 0.5];
      return {
        root: [0, 0, 0, 0.35],
        hips: [0, -0.4 * low, -0.12 * low],
        torso: [0.75 * low, 0, 0],
        head: [0.1 * low + 0.12 * look, -0.16 * look + 0.22 * no, 0.08 * look],
        footL: [0.15, 0, 0.2 * low],
        footR: [-0.14, 0, -0.12 * low],
        ...(t < 2.1
          ? { Rw: mix([-0.37, 0.71, 0.05], floorAt, low) }
          : { R: mix(mix(REST.R, [-0.3, 0.05, 0.42], low), [-0.25, 0.4, 0.43], look) }),
        palmR: mix([1, 0, 0], [0.25, 0, -1], max(look, low)),
        aimR: look > low ? [0.05, 1, 0] : [0.1, -1, 0.3],
        bendR: look > low ? look : low,
        elbowR: mix([-0.3, -0.3, -1], [-0.6, -1, 0.1], look),
        handR: t > 0.5 && t < 5 ? 'point' : 'rest',
        ...(low > 0.02
          ? { Lw: mix([0.37, 0.71, 0.05], [0.19, 0.55, 0.3], low) }
          : { L: mix(REST.L, [0.27, -0.03, 0.06], look) }),
        palmL: mix([-1, 0, 0], [0, -1, 0], low),
        elbowL: [1, 0, -0.5],
        handL: low > 0.3 ? 'rest' : 'fist',
      };
    },
  },
  whirl: {
    swirl: true,
    pose(t) {
      const power = bump(t, 0.2, 2.2, 3.3, 3.9);
      // The turn is the sum of a speed that grows and then stops.
      const spin =
        keys(t, [0, 0], [0.4, 0.3]) +
        (t < 2.2 ? 2.9 * max(0, t - 0.3) ** 2 : 10.47 + 11 * (min(t, 3.6) - 2.2));
      const dizzy = bump(t, 3.5, 3.8, 5.4, 5.9);
      const wob = t * 4.2;
      return {
        root: [0.1 * dizzy * sin(wob), 0.05 * power, 0.08 * dizzy * cos(wob), spin],
        hips: [0.07 * dizzy * sin(wob), -0.08 * dizzy, 0],
        torso: [0.15 * dizzy * cos(wob), 0, 0.2 * dizzy * sin(wob)],
        head: [-0.15 * power + 0.3 * dizzy * sin(wob + 1), 0, 0.35 * dizzy * cos(wob)],
        L: mix(mix(REST.L, [0.34, 0.78, 0], power), [0.55, 0.1 + 0.2 * sin(wob), 0.1], dizzy),
        R: mix(mix(REST.R, [-0.6, 0.38, 0], power), [-0.55, 0.1 - 0.2 * sin(wob), 0.1], dizzy),
        elbowL: [1, 0, -0.2],
        elbowR: [-1, -0.4, -0.2],
        handL: 'open',
        handR: 'open',
        legL: power > 0.3 ? [-0.9 * power, 0.35 * power, 1.5 * power] : undefined,
        footR: [-0.13 * (1 - power) - 0.03 * power, 0, 0],
        footL: [0.13 + 0.14 * dizzy, 0, 0.1 * dizzy * sin(wob)],
      };
    },
  },
  raise: {
    props: ['letter'],
    puffs: [[3.1, 0, 0.1, 0.2]],
    pose(t) {
      // The letter goes straight up from being read, and straight back. By way of the hips, the
      // elbows would snap round.
      const held = bump(t, 0.1, 0.5, 1.7, 1.9) + bump(t, 4.2, 4.45, 7.5, 7.9);
      const party = bump(t, 1.35, 1.65, 4.5, 4.9);
      const read = held * (1 - party);
      const slump = bump(t, 6, 6.8, 7.5, 7.9);
      const beat = (t - 1.4) * 2 * PI;
      const pump = sin(beat);
      const leap = max(0, sin(clamp((t - 2.5) / 0.6) * PI));
      const spin = ease(t, 3.3, 4.1) * 2 * PI;
      const letter = mix(
        mix([-0.36, 0.75, 0.12], [0, 1.28, 0.44], held),
        [-0.42, 1.68 + 0.1 * pump, 0.1],
        party,
      );
      const drop = mix(letter, [-0.3, 0.72, 0.2], slump);
      return {
        root: [0, 0.34 * leap, 0, spin],
        props: {
          letter: at(
            drop,
            mix([-0.35, PI, 0], [0, 0, 0.3 * pump], party).map((v, i) => (i === 1 ? PI : v)),
          ),
        },
        hips: [0.06 * party * pump, -0.07 * party * abs(cos(beat)) - 0.05 * slump, 0],
        torso: [0.05 * read + 0.45 * slump, 0.14 * party * pump, 0.08 * party * pump],
        head: [0.25 * read - 0.2 * party + 0.35 * slump, 0.06 * read * sin(t * 7) * (1 - slump), 0],
        Rw: [drop[0] - 0.08, drop[1] - 0.06, drop[2] - 0.03],
        Lw: mix(mix([0.36, 0.75, 0.07], [0.1, 1.22, 0.42], held), [0.42, 1.62 - 0.12 * pump, 0.1], party).map(
          (v, i) => v + slump * ([0.3, 0.62, 0.3][i] - [0.1, 1.22, 0.42][i]),
        ),
        palmL: [-1, 0, 0.3],
        palmR: [1, 0, 0.3],
        elbowL: [1, -0.3, 0],
        elbowR: [-1, -0.3, 0],
        handL: party > 0.4 ? 'fist' : 'rest',
        footL: [0.16, 0.13 * party * max(0, pump) * (leap ? 0 : 1), 0],
        footR: [-0.16, 0.13 * party * max(0, -pump) * (leap ? 0 : 1), 0],
      };
    },
  },
  asleep: {
    props: ['broom'],
    pose(t) {
      const nod = keys(t, [0, 0.1], [2.7, 1], [3, 1]) * (1 - ease(t, 3.12, 3.28));
      const slip = bump(t, 2.95, 3.12, 3.16, 3.5);
      const wake = bump(t, 3.15, 3.3, 4, 4.7);
      const droop = nod + ease(t, 4.7, 6) * 0.1;
      const look = sin((t - 3.3) * 6) * wake;
      // It stands at his side. He leans on it with one arm, and his helmet hangs over it.
      const broom = broomAt([-0.5 - 0.1 * slip, 0.05, 0.3], [0.02 - 0.06 * slip, 1, 0]);
      return {
        props: { broom },
        hips: [-0.05 * droop - 0.02, -0.03 * droop - 0.1 * slip, 0],
        torso: [0.1 + 0.16 * droop, -0.12, 0.1 * droop + 0.08 * slip],
        head: [0.08 + 0.5 * droop - 0.2 * wake, 0.5 * look, 0.14 * droop],
        ...grip('R', broom, 1.08 - 0.22 * slip, [1, 0, 0.2], [-0.2, 0.15, 1]),
        elbowR: [-0.7, -1, -0.4],
        L: mix(
          mix(REST.L, [0.33, -0.245, 0.12], droop),
          [0.5, 0.05, 0.2],
          slip + 0.5 * wake * (t < 3.6 ? 1 : 1 - ease(t, 3.6, 4)),
        ),
        handL: slip > 0.3 ? 'open' : 'rest',
        footL: [0.16 + 0.06 * slip, 0, 0.03],
      };
    },
  },
  goodCrumb: {
    props: ['crumb'],
    pose(t) {
      const low = bump(t, 0.3, 0.9, 4, 4.6);
      const pat = abs(sin(t * 7)) * bump(t, 1, 1.2, 3.3, 3.5);
      const thumb = bump(t, 3.45, 3.65, 4.2, 4.5);
      const happy = bump(t, 1.2, 1.5, 3.9, 4.2);
      return {
        root: [-0.25, 0, -0.1, 0.35],
        props: {
          crumb: at([-0.14, 0.02 * happy * abs(sin(t * 14)), 0.78], [0, 0.5 + 0.2 * happy * sin(t * 14), 0]),
        },
        hips: [0, -0.38 * low, -0.16 * low],
        torso: [0.52 * low, -0.1 * low, 0],
        head: [0.02 * low, -0.1, 0.16 * low * sin(t * 2)],
        footL: [0.16, 0, 0.16 * low],
        footR: [-0.14, 0, -0.1 * low],
        Rw: mix([-0.36, 0.75, 0.07], mix([-0.16, 0.5 + 0.1 * pat, 0.5], [-0.2, 0.72, 0.5], thumb), low),
        palmR: mix([0, -1, 0], [1, 0, 0], thumb),
        handR: thumb > 0.4 ? 'thumb' : 'flat',
        Lw: mix([0.36, 0.75, 0.07], [0.19, 0.55, 0.22], low),
      };
    },
  },
  coffee: {
    props: ['mug'],
    pose(t) {
      const sip = bump(t, 0.9, 1.2, 1.5, 1.8) + bump(t, 2.9, 3.2, 3.4, 3.7);
      const on = bump(t, 0.1, 0.5, 5.5, 5.9);
      const stare = bump(t, 1.8, 2.1, 2.7, 2.95);
      const cheers = bump(t, 4, 4.4, 5.2, 5.6);
      const clink = pulse(t, 1.22, 0.05) + pulse(t, 3.22, 0.05);
      const hold = mix([-0.24, 1.18, 0.34], [-0.07, 1.49, 0.37], sip);
      const mug = mix([-0.36, 0.78, 0.15], mix(hold, [-0.3, 1.58, 0.42], cheers), on);
      return {
        root: [0, 0, 0, 0.35],
        props: { mug: at(mug, [-0.9 * sip, PI, 0]) },
        hips: [0.03, 0, 0],
        torso: [-0.06 * sip, 0, 0],
        head: [-0.12 * sip + 0.35 * stare - 0.12 * clink, -0.2 * stare, 0.2 * stare + 0.08 * cheers],
        Rw: [mug[0] - 0.06, mug[1] - 0.01, mug[2] - 0.02],
        palmR: [1, 0, 0.2],
        elbowR: [-1, -0.7, 0],
        L: mix(REST.L, [0.27, -0.03, 0.03], on),
        elbowL: [1, 0, -0.5],
        handL: 'fist',
      };
    },
  },
  twoStep: {
    pose(t) {
      // One step to the side each slow beat, and the other foot follows.
      const beat = (t * 70) / 60;
      const n = floor(beat);
      const k = ease(beat % 1, 0, 0.55);
      const way = n % 2 ? -1 : 1;
      const x = way * (k * 0.44 - 0.22);
      const close = ease(beat % 1, 0.35, 0.85);
      const lead = way * (ease(beat % 1, 0, 0.4) * 0.44 - 0.22);
      const late = way * (close * 0.44 - 0.22);
      const [lx, rx] = way > 0 ? [lead, late] : [late, lead];
      const bounce = 0.5 - 0.5 * cos(beat * 4 * PI);
      const brush = floor(beat / 4) % 2 ? bump(beat % 4, 1.9, 2.2, 3.6, 3.9) : 0;
      const flick = sin(beat * 4 * PI) * brush;
      const swing = -way * (2 * k - 1);
      return {
        root: [0, 0, 0, 0.15 * swing],
        hips: [x, -0.06 - 0.045 * bounce, 0],
        torso: [0.1, -0.18 * swing, 0.07 * way * (1 - 2 * k)],
        head: [0.1 * bounce, 0.2 * swing, 0],
        L: [0.3 - 0.08 * swing, 0.06 - 0.03 * bounce, 0.34 + 0.08 * swing],
        R: mix(
          [-0.3 - 0.08 * swing, 0.06 - 0.03 * bounce, 0.34 - 0.08 * swing],
          [0.2 + 0.07 * flick, 0.36, 0.29],
          brush,
        ),
        palmR: mix([1, 0, 0], [0.2, -0.5, -1], brush),
        elbowL: [0.8, -1, -0.5],
        elbowR: mix([-0.8, -1, -0.5], [-1, -0.2, 0.2], brush),
        handL: 'fist',
        handR: brush > 0.4 ? 'flat' : 'fist',
        footL: [
          0.14 + lx,
          0.07 * sin(PI * clamp(way > 0 ? (beat % 1) / 0.4 : ((beat % 1) - 0.35) / 0.5)),
          0.03,
        ],
        footR: [
          -0.14 + rx,
          0.07 * sin(PI * clamp(way < 0 ? (beat % 1) / 0.4 : ((beat % 1) - 0.35) / 0.5)),
          0.03,
        ],
      };
    },
  },
  mopDrop: {
    pose(t) {
      // Mops the floor side to side with no mop, drops low, and comes up pointing.
      const beat = (t * 70) / 60;
      const low = bump(beat, 3.6, 4.05, 5.3, 6);
      const rise = bump(beat, 5.6, 6.2, 7.6, 7.95);
      const sway = sin(beat * PI) * (1 - rise);
      const bounce = 0.5 - 0.5 * cos(beat * 4 * PI);
      const mop = 1 - rise;
      return {
        root: [0, 0, 0, 0.1],
        hips: [-0.07 * sway, -0.12 - 0.04 * bounce - 0.24 * low + 0.06 * rise, -0.05 - 0.1 * low],
        torso: [0.2 + 0.18 * low - 0.18 * rise, 0.3 * sway, 0],
        head: [0.1 * bounce - 0.12 * low - 0.1 * rise, -0.2 * sway, 0],
        L: mix([0.17 + 0.17 * sway, 0.05 - 0.03 * bounce, 0.4], [0.27, -0.03, 0.06], rise),
        R: mix([-0.17 + 0.17 * sway, -0.02 - 0.03 * bounce, 0.4], [-0.44, 0.74 + 0.03 * bounce, 0.14], rise),
        palmL: mix([-1, 0, 0], [0, -1, 0], 0.2 * mop),
        palmR: mix([1, 0, 0], [0, 0, 1], rise),
        elbowL: [1, -0.5, -0.4],
        elbowR: mix([-1, -0.5, -0.4], [-1, -0.3, 0], rise),
        handL: 'fist',
        handR: rise > 0.4 ? 'point' : 'fist',
        footL: [0.24, 0, 0.04],
        footR: [-0.24, 0, 0],
      };
    },
  },
  memoRain: {
    slips: 'memos',
    pose(t) {
      // Deals memos off a flat palm, two to each slow beat, until there are none left.
      const beat = (t * 70) / 60;
      const deal = bump(t, 0.05, 0.35, 4.7, 5);
      const empty = bump(t, 5, 5.35, 6.3, 6.7);
      const flick = max(0, sin(beat * 4 * PI - 0.6)) * deal;
      const bounce = 0.5 - 0.5 * cos(beat * 4 * PI);
      const sway = sin(beat * PI);
      const on = max(deal, empty);
      return {
        root: [0, 0, 0, -0.15],
        hips: [0.05 * sway * deal, -0.05 - 0.04 * bounce * deal, 0.04 * deal],
        torso: [-0.1 * deal + 0.12 * empty, 0.12 * sway * deal, 0.05 * sway * deal],
        head: [0.07 * bounce * deal + 0.28 * empty, -0.18 * on, 0.16 * empty],
        L: mix(REST.L, [0.16, 0.17, 0.4], on),
        palmL: mix([-1, 0, 0], [-0.1, 1, 0.1], on),
        elbowL: [0.2, -1, -0.2],
        R: mix(REST.R, mix([0.07, 0.25, 0.4], [-0.14, 0.27, 0.5], flick), deal),
        palmR: mix([1, 0, 0], [0, -1, 0], deal),
        elbowR: mix([-0.3, -0.3, -1], [-1, -0.4, 0], deal),
        handL: on > 0.3 ? 'flat' : 'rest',
        handR: deal > 0.3 ? 'flat' : 'rest',
        footL: [0.2, 0, 0.06],
        footR: [-0.2, 0, 0],
      };
    },
  },
  confetti: {
    slips: 'confetti',
    pose(t) {
      // Kicks to each side, then a jump that throws confetti, every four beats.
      const beat = (t * 128) / 60;
      const four = beat % 4;
      const leap = beat > 3.9 ? max(0, sin(clamp((four < 2 ? four : 0) / 1.05) * PI)) : 0;
      const wind = bump(four, 2.6, 3.25, 3.6, 4);
      const since = (beat + 0.4) % 4;
      const thrown = beat > 3.5 ? bump(since, 0, 0.5, 1.5, 2.3) : 0;
      const free = 1 - max(thrown, wind);
      const side = sin(beat * PI);
      const bounce = abs(sin(beat * PI));
      const kick = s => free * max(0, s * side);
      const hand = s =>
        mix(
          mix([s * 0.44, 0.16 + 0.12 * bounce, 0.25], [s * 0.2, -0.05, 0.36], wind),
          [s * 0.44, 0.74, 0.12],
          thrown,
        );
      return {
        root: [0, 0.3 * leap, 0, 0.12 * side],
        hips: [0.05 * side * free, -0.05 - 0.05 * bounce * free - 0.18 * wind, 0],
        torso: [0.2 * wind - 0.08 * thrown, 0.12 * side * free, 0],
        head: [-0.22 * thrown + 0.15 * wind, 0, 0.1 * side * free],
        L: hand(1),
        R: hand(-1),
        palmL: mix([-1, 0, 0], [-0.8, 0.5, 0.3], wind),
        palmR: mix([1, 0, 0], [0.8, 0.5, 0.3], wind),
        elbowL: [1, -0.6, -0.1],
        elbowR: [-1, -0.6, -0.1],
        handL: thrown > 0.2 ? 'open' : 'fist',
        handR: thrown > 0.2 ? 'open' : 'fist',
        footL: [0.15 + 0.16 * kick(-1), 0.16 * kick(-1), 0.14 * kick(-1)],
        footR: [-0.15 - 0.16 * kick(1), 0.16 * kick(1), 0.14 * kick(1)],
      };
    },
  },
  conga: {
    // Round in a ring about whoever started it, three steps and a kick at a time. Whoever
    // joins holds on behind. `heading` is which way the leader was facing, from here.
    pose(t, { beside = [0, 0, 0], heading = 0, place: i = 0 }) {
      const beat = (t * 114) / 60;
      const four = beat % 4;
      const side = floor(beat / 4) % 2 ? -1 : 1;
      const kick = bump(four, 2.7, 3.1, 3.5, 3.95);
      const ring = (beat / 16) * 2 * PI - i * 0.72 - PI / 2 + heading;
      const R = 0.98;
      const step = s => max(0, sin(beat * PI + (s > 0 ? 0 : PI))) * (1 - kick);
      const foot = s => [
        s * (0.13 + (s === side ? 0.3 * kick : 0)),
        0.07 * step(s) + (s === side ? 0.13 * kick : 0),
        0.13 * cos(beat * PI + (s > 0 ? 0 : PI)) * (1 - kick),
      ];
      const sway = sin(beat * PI);
      const pose = {
        root: [beside[0] + R * sin(ring), beside[1], beside[2] + R * cos(ring), ring + PI / 2],
        hips: [0.05 * sway - 0.05 * side * kick, -0.05 - 0.02 * abs(sway), 0],
        torso: [0.03, 0.1 * sway, 0.05 * sway - 0.07 * side * kick],
        head: [-0.05, 0.1 * sway, 0.08 * sway],
        footL: foot(1),
        footR: foot(-1),
      };
      if (!i) {
        const pump = 0.06 * abs(sin(beat * PI));
        return {
          ...pose,
          L: [0.34, 0.1 + pump, 0.34],
          R: [-0.34, 0.16 - pump, 0.34],
          elbowL: [0.8, -1, -0.4],
          elbowR: [-0.8, -1, -0.4],
          handL: 'fist',
          handR: 'fist',
        };
      }
      return {
        ...pose,
        L: [0.2, 0.3, 0.45],
        R: [-0.2, 0.3, 0.45],
        palmL: [0, -1, 0],
        palmR: [0, -1, 0],
        elbowL: [1, -0.6, 0],
        elbowR: [-1, -0.6, 0],
        handL: 'flat',
        handR: 'flat',
      };
    },
  },
};
