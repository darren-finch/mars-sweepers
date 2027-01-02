// How the three emotes for playtesters and developers move. Poses use the same words as
// emote-moves.js. What flies about is in emote-dev-effects.js, and what is heard is made by
// tools/emote-tracks.js from the same times.
import * as T from 'three';
import { MERGED, TEMPO } from '../data/emotes.js';
import { clamp, ease, mix, MOVES, REST } from './emote-moves.js';

const { PI, sin, cos, abs, max } = Math;
const v3 = a => new T.Vector3(...a);

const STAND = {
  root: [0, 0, 0, 0],
  hips: [0, 0, 0],
  hipsTurn: [0, 0, 0],
  torso: [0, 0, 0],
  head: [0, 0, 0],
  L: REST.L,
  R: REST.R,
  palmL: [-1, 0, 0],
  palmR: [1, 0, 0],
  elbowL: [0.3, -0.3, -1],
  elbowR: [-0.3, -0.3, -1],
  aimL: [0, -1, 0],
  aimR: [0, -1, 0],
  bendL: 0,
  bendR: 0,
  footL: [0.13, 0, 0],
  footR: [-0.13, 0, 0],
  handL: 'rest',
  handR: 'rest',
};
const HOW = {
  ease: k => k * k * (3 - 2 * k),
  in: k => k ** 3,
  out: k => 1 - (1 - k) ** 3,
  // A little past the mark and back, for a hit on the beat.
  hit: k => 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2,
  cut: k => (k < 1 ? 0 : 1),
};
function between(a, b, k) {
  const pose = {};
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const [from, to] = [a[key] ?? STAND[key] ?? b[key], b[key] ?? STAND[key] ?? a[key]];
    pose[key] = typeof from === 'string' ? (k > 0.35 ? to : from) : mix(from, to, k);
  }
  return pose;
}
// Poses at moments: [when, what changes, how it gets there]. Each keeps what it does not say.
function score(...rows) {
  let last = STAND;
  const list = rows.map(([when, change, how = 'ease']) => [when, (last = { ...last, ...change }), HOW[how]]);
  return t => {
    let i = list.length - 1;
    while (i > 0 && list[i][0] > t) i--;
    const next = list[i + 1];
    if (!next || t <= list[0][0]) return { ...list[i][1] };
    return between(list[i][1], next[1], next[2](clamp((t - list[i][0]) / (next[0] - list[i][0]))));
  };
}
const bump = (t, a, b, c, d) => ease(t, a, b) - ease(t, c, d);

/* ---------- 1. Closed as Fixed ---------- */

export const SLAM = 3.62;
export const BUG_YAW = 1.0;
export const BUG_FAR = 1.85;

// The hammer: where its butt is, and which way the handle runs. Both hands close round it.
const SWING = [
  [1.25, [-0.47, 0.84, 0.33], [-0.05, 1, 0.05]],
  [1.95, [-0.47, 0.9, 0.33], [-0.05, 1, 0.05]],
  [2.3, [-0.05, 0.86, 0.4], [-0.2, 1, 0.05]],
  [2.75, [-0.1, 1.36, 0.37], [-0.5, 0.45, -0.74]],
  [3.44, [-0.1, 1.4, 0.36], [-0.5, 0.36, -0.79], 'ease'],
  [3.54, [-0.05, 1.28, 0.42], [-0.12, 1, 0.3], 'in'],
  [SLAM, [0, 0.74, 0.2], [0, -0.33, 0.94], 'ease'],
  [4.35, [0, 0.74, 0.2], [0, -0.33, 0.94]],
  [4.75, [-0.15, 0.86, 0.42], [-0.15, 1, 0.1]],
  [5.2, [-0.31, 1.06, 0.6], [-0.12, 0.5, -0.86]],
];
export function hammerAt(t) {
  let i = SWING.length - 1;
  while (i > 0 && SWING[i][0] > t) i--;
  const [a, b] = [SWING[i], SWING[i + 1] ?? SWING[i]];
  const k = a === b ? 0 : HOW[b[3] ?? 'ease'](clamp((t - a[0]) / (b[0] - a[0])));
  const shake = t > SLAM && t < 4.1 ? 0.012 * sin(t * 90) * (1 - ease(t, SLAM, 4.1)) : 0;
  return {
    butt: mix(a[1], b[1], k).map((v, n) => v + (n === 1 ? shake : 0)),
    way: v3(mix(a[2], b[2], k)).normalize(),
  };
}
const SIDEWAYS = new T.Vector3(1, 0, 0);
function holdHammer(side, t, far) {
  const { butt, way } = hammerAt(t);
  const palm = SIDEWAYS.clone().multiplyScalar(side === 'L' ? -1 : 1);
  palm.addScaledVector(way, -palm.dot(way)).normalize();
  const at = v3(butt).addScaledVector(way, far).addScaledVector(palm, -0.034);
  return {
    [`${side}w`]: at.toArray(),
    [`palm${side}`]: palm.toArray(),
    [`aim${side}`]: SIDEWAYS.clone().cross(way).toArray(),
    [`bend${side}`]: 1,
    [`hand${side}`]: 'grip',
  };
}
const step = far => [sin(BUG_YAW) * far, 0, cos(BUG_YAW) * far];
const fixed = score(
  [0, {}],
  [0.3, {}],
  [0.55, { head: [-0.3, 0.25, 0.1] }],
  [0.85, { root: [0, 0, 0, 0.55], head: [0.35, 0.25, 0] }],
  // It is bigger than the report said.
  [
    1.08,
    {
      root: [...step(-0.1), BUG_YAW],
      hips: [0, -0.07, -0.08],
      torso: [-0.2, 0, 0],
      head: [0.1, 0, 0],
      L: [0.36, 0.38, 0.28],
      R: [-0.36, 0.38, 0.28],
      palmL: [0, 0, 1],
      palmR: [0, 0, 1],
      handL: 'open',
      handR: 'open',
      footL: [0.17, 0, 0.1],
      footR: [-0.17, 0, -0.16],
    },
    'out',
  ],
  [1.4, { R: [-0.45, 0.3, 0.3] }],
  [
    1.8,
    {
      hips: [0, 0, 0],
      torso: [-0.06, -0.15, 0],
      head: [0.05, 0.1, 0.1],
      L: [0.27, -0.03, 0.06],
      elbowL: [1, 0, -0.5],
      palmL: [-1, 0, 0],
      handL: 'fist',
    },
  ],
  [2.3, { torso: [0, 0, 0], head: [0.1, 0, 0], hips: [0, -0.04, 0] }],
  [
    2.75,
    {
      root: [...step(-0.16), BUG_YAW],
      torso: [-0.12, -0.4, 0.04],
      head: [0.12, 0.35, 0],
      hips: [0, -0.2, -0.04],
      footL: [0.17, 0, 0.2],
      footR: [-0.2, 0, -0.24],
    },
  ],
  [2.92, { hips: [0, -0.26, -0.02] }],
  [
    3.22,
    {
      root: [...step(0.16).map((v, i) => (i === 1 ? 0.86 : v)), BUG_YAW],
      hips: [0, 0, 0],
      torso: [-0.28, -0.35, 0],
      head: [0.3, 0.3, 0],
      footL: [0.18, 0.3, 0.16],
      footR: [-0.18, 0.34, -0.38],
    },
    'out',
  ],
  [3.44, { root: [...step(0.22).map((v, i) => (i === 1 ? 0.84 : v)), BUG_YAW], torso: [-0.32, -0.4, 0] }],
  [
    SLAM,
    {
      root: [...step(0.34), BUG_YAW],
      torso: [0.62, 0.02, 0],
      head: [-0.12, 0, 0],
      hips: [0, -0.34, -0.14],
      footL: [0.22, 0, 0.16],
      footR: [-0.24, 0, -0.34],
    },
    'in',
  ],
  [3.74, { hips: [0, -0.4, -0.16], torso: [0.7, 0.02, 0] }, 'out'],
  [4.35, { head: [-0.3, 0, 0] }],
  [
    4.75,
    {
      root: [...step(0.2), 0.7],
      hips: [0, -0.05, 0],
      torso: [0.05, 0, 0],
      head: [-0.15, 0.3, 0],
      footL: [0.15, 0, 0.05],
      footR: [-0.16, 0, -0.06],
    },
  ],
  [
    5.25,
    {
      root: [0, 0, 0, 0.12],
      head: [-0.12, 0.45, 0.05],
      torso: [-0.05, 0.08, 0],
      hips: [0.04, 0, 0],
      L: [0.27, -0.03, 0.06],
    },
  ],
  [5.7, { head: [-0.02, -0.2, 0.1] }],
  [
    5.98,
    {
      L: [0.46, 0.38, 0.42],
      palmL: [-1, 0, 0.2],
      handL: 'thumb',
      elbowL: [0.3, -1, -0.4],
      torso: [-0.06, -0.12, 0],
    },
    'hit',
  ],
  [6.75, {}],
  [7.2, { ...STAND, root: [0, 0, 0, 0] }],
);

/* ---------- 2. Merge Conflict ---------- */

// The song feels half as fast as its tempo.
const { beat: Q, split: SPLIT, clap: CLAP, drop: DANCE, merge: MERGE } = MERGED;
const on = n => DANCE + n * Q; // The nth beat of the dance.
export const WIDE = 1.68;

const LOW = {
  hips: [0, -0.3, -0.08],
  torso: [0.42, 0, 0],
  head: [0.1, 0, 0],
  L: [0.07, 0.12, 0.34],
  R: [-0.07, 0.12, 0.34],
  elbowL: [1, -0.4, 0],
  elbowR: [-1, -0.4, 0],
  handL: 'fist',
  handR: 'fist',
  footL: [0.22, 0, 0.05],
  footR: [-0.22, 0, -0.05],
};
const BURST = {
  hips: [0, -0.06, 0],
  torso: [-0.18, 0, 0],
  head: [-0.15, 0, 0],
  L: [0.8, 0.42, 0.05],
  R: [-0.8, 0.42, 0.05],
  palmL: [0, 0, 1],
  palmR: [0, 0, 1],
  elbowL: [0.3, -1, 0],
  elbowR: [-0.3, -1, 0],
  handL: 'open',
  handR: 'open',
  footL: [0.24, 0, 0],
  footR: [-0.24, 0, 0],
};
const upRight = {
  hips: [-0.1, -0.1, 0],
  torso: [-0.05, -0.28, 0.14],
  head: [-0.1, -0.35, 0],
  R: [-0.66, 0.68, 0.14],
  L: [0.28, -0.02, 0.08],
  palmR: [0, 0, 1],
  elbowR: [-0.5, -0.6, -0.3],
  elbowL: [1, 0, -0.5],
  handR: 'point',
  handL: 'fist',
  footL: [0.36, 0, 0],
  footR: [-0.2, 0, 0.05],
};
const flip = p => ({
  hips: [-p.hips[0], p.hips[1], p.hips[2]],
  torso: [p.torso[0], -p.torso[1], -p.torso[2]],
  head: [p.head[0], -p.head[1], -p.head[2]],
  L: [-p.R[0], p.R[1], p.R[2]],
  R: [-p.L[0], p.L[1], p.L[2]],
  palmL: [-p.palmR[0], p.palmR[1], p.palmR[2]],
  palmR: [1, 0, 0],
  elbowL: [-p.elbowR[0], p.elbowR[1], p.elbowR[2]],
  elbowR: [-p.elbowL[0], p.elbowL[1], p.elbowL[2]],
  handL: p.handR,
  handR: p.handL,
  footL: [-p.footR[0], p.footR[1], p.footR[2]],
  footR: [-p.footL[0], p.footL[1], p.footL[2]],
});
const ARMS_OUT = {
  hips: [0, -0.06, 0],
  torso: [0, 0, 0],
  head: [0, 0, 0],
  L: [0.84, 0.3, 0.06],
  R: [-0.84, 0.3, 0.06],
  palmL: [0, -1, 0],
  palmR: [0, -1, 0],
  elbowL: [0, -0.4, -1],
  elbowR: [0, -0.4, -1],
  handL: 'flat',
  handR: 'flat',
  footL: [0.28, 0, 0],
  footR: [-0.28, 0, 0],
};
const CROSS = {
  hips: [0, -0.16, 0],
  torso: [0.12, 0, 0],
  head: [0.2, 0, 0],
  L: [-0.13, 0.3, 0.27],
  R: [0.13, 0.24, 0.33],
  palmL: [0, 0, -1],
  palmR: [0, 0, -1],
  elbowL: [1, -0.6, 0.2],
  elbowR: [-1, -0.6, 0.2],
  handL: 'fist',
  handR: 'fist',
  footL: [0.27, 0, 0],
  footR: [-0.27, 0, 0],
};
// Both fists in front, one up and one down, with the weight on that side.
const PUMP = {
  hips: [0.11, -0.12, 0],
  torso: [0.08, 0.24, -0.1],
  head: [0.08, -0.12, 0.1],
  L: [0.3, 0.5, 0.32],
  R: [-0.27, 0.06, 0.38],
  palmL: [-1, 0, 0],
  palmR: [1, 0, 0],
  elbowL: [1, -0.7, 0],
  elbowR: [-1, -0.5, -0.3],
  handL: 'fist',
  handR: 'fist',
  footL: [0.27, 0, 0.03],
  footR: [-0.27, 0, 0],
};
// Leaning back from it, with a hand out low to wave it away.
const LEAN = {
  hips: [-0.1, -0.17, 0.08],
  torso: [-0.24, -0.2, 0.1],
  head: [0.16, 0.1, -0.12],
  L: [0.56, 0.1, 0.3],
  R: [-0.14, 0.24, 0.32],
  palmL: [0, -1, 0],
  palmR: [0, 0, -1],
  elbowL: [0.3, -0.6, -1],
  elbowR: [-1, -0.5, 0.1],
  handL: 'flat',
  handR: 'fist',
  footL: [0.34, 0, 0.1],
  footR: [-0.2, 0, -0.04],
};
const together = score(
  [3.05, {}],
  [
    CLAP - 0.2,
    {
      L: [0.5, 0.62, 0.25],
      R: [-0.5, 0.62, 0.25],
      elbowL: [1, -0.3, 0],
      elbowR: [-1, -0.3, 0],
      handL: 'flat',
      handR: 'flat',
      torso: [-0.08, 0, 0],
      head: [-0.05, 0, 0],
    },
  ],
  // Enough. He claps, and both of them stop.
  [
    CLAP,
    {
      L: [0.022, 0.55, 0.42],
      R: [-0.022, 0.55, 0.42],
      palmL: [-1, 0, 0],
      palmR: [1, 0, 0],
      aimL: [0, 1, 0.3],
      aimR: [0, 1, 0.3],
      bendL: 1,
      bendR: 1,
      torso: [0.1, 0, 0],
      head: [0.12, 0, 0],
      hips: [0, -0.06, 0],
    },
    'in',
  ],
  [CLAP + 0.25, {}],
  [on(-0.45), { ...CROSS, bendL: 0, bendR: 0 }],
  // The first bar.
  [on(0), upRight, 'hit'],
  [on(1.4), {}],
  [on(2), flip(upRight), 'hit'],
  [on(3.5), {}],
  [on(4), PUMP, 'hit'],
  [on(4.55), {}],
  [on(5), flip(PUMP), 'hit'],
  [on(5.5), {}],
  [on(6), LEAN, 'hit'],
  [on(6.5), { L: [0.66, 0.22, 0.2] }],
  [on(7), { L: [0.5, 0.06, 0.34] }, 'hit'],
  [on(7.5), { L: [0.66, 0.22, 0.2] }],
  // The second.
  [on(8), ARMS_OUT, 'hit'],
  [on(9.6), {}],
  [on(10), PUMP, 'hit'],
  [on(10.5), flip(PUMP), 'hit'],
  [on(11), PUMP, 'hit'],
  [on(11.3), {}],
  [on(12.2), { ...LOW, hips: [0, -0.36, -0.1] }],
  [
    on(12.6),
    { hips: [0, 0.02, 0], torso: [0, 0, 0], head: [0, 0, 0], L: [0.1, 0.2, 0.3], R: [-0.1, 0.14, 0.3] },
    'out',
  ],
  [on(13.6), { footL: [0.1, 0, 0], footR: [-0.1, 0, 0] }],
  [on(14), { ...CROSS, hips: [0, -0.24, 0] }, 'out'],
  [on(14.5), {}],
  [on(15), BURST, 'hit'],
  [on(15.25), {}],
  [on(15.9), { ...LOW, hips: [0, -0.4, -0.1] }],
  [on(16.1), {}],
  // One of him, and more of him than before.
  [
    on(16.6),
    {
      hips: [0, 0, 0],
      torso: [-0.22, 0, 0],
      head: [-0.3, 0, 0],
      L: [0.4, 0.76, 0.02],
      R: [-0.4, 0.76, 0.02],
      palmL: [-1, 0, 0.4],
      palmR: [1, 0, 0.4],
      elbowL: [1, -0.4, 0],
      elbowR: [-1, -0.4, 0],
      footL: [0.2, 0.34, -0.12],
      footR: [-0.16, 0.1, 0.06],
    },
    'out',
  ],
  [
    on(17.2),
    {
      hips: [0, -0.22, 0],
      torso: [0.14, 0, 0],
      head: [0.1, 0, 0],
      footL: [0.27, 0, 0.04],
      footR: [-0.27, 0, 0],
    },
    'in',
  ],
  [on(17.5), {}],
  [on(18), PUMP, 'hit'],
  [on(18.5), flip(PUMP), 'hit'],
  [on(19), PUMP, 'hit'],
  [on(19.3), {}],
  [on(20), LEAN, 'hit'],
  [on(20.5), {}],
  [on(21), flip(LEAN), 'hit'],
  [on(21.4), { ...CROSS }],
  [
    on(22),
    {
      ...STAND,
      hips: [0.05, -0.05, 0],
      torso: [-0.08, 0.14, 0.04],
      head: [-0.16, -0.05, 0.05],
      R: [-0.3, 0.82, 0.1],
      L: [0.28, -0.02, 0.08],
      palmR: [1, 0, 0.3],
      elbowR: [-1, -0.3, 0],
      elbowL: [1, 0, -0.5],
      handL: 'fist',
      handR: 'fist',
      footL: [0.27, 0, 0.04],
      footR: [-0.27, 0, 0],
    },
    'hit',
  ],
  [on(23.7), {}],
  [on(24.6), STAND],
);
const start = score(
  [0, {}],
  [0.25, {}],
  [0.85, LOW],
  [SPLIT - 0.04, { hips: [0, -0.34, -0.1] }],
  [SPLIT + 0.14, BURST, 'out'],
  [1.5, { L: [0.76, 0.36, 0.1], R: [-0.76, 0.36, 0.1] }],
  [1.8, { ...STAND, head: [0.05, 0.85, 0.05], torso: [0, 0.2, 0], hips: [0.03, 0, 0] }],
  [2.15, {}],
  [2.4, { head: [0.05, -0.85, -0.05], torso: [0, -0.2, 0], hips: [-0.03, 0, 0] }],
  [2.68, {}],
  [
    2.88,
    {
      head: [0.04, 0, 0.2],
      torso: [-0.05, 0, -0.04],
      hips: [0, -0.02, 0],
      L: [0.5, 0.18, 0.24],
      R: [-0.5, 0.18, 0.24],
      palmL: [-0.2, 1, 0.3],
      palmR: [0.2, 1, 0.3],
      elbowL: [0.3, -1, -0.3],
      elbowR: [-0.3, -1, -0.3],
      handL: 'open',
      handR: 'open',
    },
    'hit',
  ],
  [3.05, {}],
);
// The wave that goes along all three, from one hand to the next.
function ripple(pose, t, place) {
  const wave = bump(t, on(7.9), on(8.1), on(9.3), on(9.6));
  if (!wave) return pose;
  const middle = [0, 1, -1][place] * WIDE;
  const crest = x => {
    const k = (t - on(8.1)) * 10.5 - 2.6 - (x + middle);
    return wave * 0.2 * Math.exp(-((k / 0.42) ** 2));
  };
  const lift = (at, x) => [at[0], at[1] + 1.7 * crest(x), at[2]];
  return {
    ...pose,
    L: lift(pose.L, 0.8),
    R: lift(pose.R, -0.8),
    hips: [0, pose.hips[1] + 0.35 * crest(0), 0],
    torso: [0, 0, 0.9 * (crest(0.3) - crest(-0.3))],
  };
}
function merged(t, place) {
  const x =
    [0, 1, -1][place] *
    WIDE *
    (HOW.out(clamp((t - SPLIT) / 0.45)) - HOW.in(clamp((t - on(15.1)) / (0.9 * Q))));
  let pose;
  if (!place) pose = t < 3.05 ? start(t) : together(t);
  else {
    // Each has its own idea of what comes next.
    const own =
      place === 1
        ? MOVES.crumbDance.pose(t + 0.1)
        : MOVES.mopDrop.pose((t * TEMPO.mergeConflict) / TEMPO.mopDrop);
    const arrive = ease(t, 1.3, 1.6);
    pose = between(start(Math.min(t, 1.5)), { ...own, root: own.root ?? STAND.root }, arrive);
    // The clap reaches them, and they freeze before they fall in.
    if (t > CLAP)
      pose = between(
        place === 1
          ? MOVES.crumbDance.pose(CLAP + 0.1)
          : MOVES.mopDrop.pose((CLAP * TEMPO.mergeConflict) / TEMPO.mopDrop),
        together(t),
        ease(t, CLAP + 0.2, CLAP + 0.45),
      );
    pose = { ...STAND, ...pose };
  }
  pose = ripple(pose, t, place);
  // Knees and head keep the beat under everything else.
  const groove = bump(t, on(0), on(0.3), on(11.2), on(11.6)) + bump(t, on(17.4), on(17.8), on(23), on(23.8));
  const dip = groove * (0.5 + 0.5 * cos(((t - DANCE) / Q) * 2 * PI));
  pose.hips = [pose.hips[0], pose.hips[1] - 0.05 * dip, pose.hips[2]];
  pose.head = [(pose.head?.[0] ?? 0) + 0.15 * dip, pose.head?.[1] ?? 0, pose.head?.[2] ?? 0];
  const leap = 0.5 * max(0, sin(clamp((t - on(12.5)) / (1.4 * Q)) * PI));
  const rise = place ? 0 : 0.42 * max(0, sin(clamp((t - on(16.15)) / Q) * PI));
  const spin = (place === 2 ? -1 : 1) * 2 * PI * ease(t, on(12.5), on(13.9));
  const root = pose.root ?? STAND.root;
  return { ...pose, root: [root[0] + x, root[1] + leap + rise, root[2], root[3] + spin] };
}

/* ---------- 3. Out of Bounds ---------- */

export const DROP = 2.2;
export const LANDS = 5.0;
export const HOLE = 3.75; // Metres up that the sky opens.

const TEE = {
  hips: [0, 0, 0],
  torso: [0, 0, 0],
  head: [0, 0, 0],
  L: [0.86, 0.31, 0],
  R: [-0.86, 0.31, 0],
  palmL: [0, -1, 0],
  palmR: [0, -1, 0],
  elbowL: [0, 0, -1],
  elbowR: [0, 0, -1],
  aimL: [1, 0, 0],
  aimR: [-1, 0, 0],
  bendL: 1,
  bendR: 1,
  handL: 'flat',
  handR: 'flat',
  footL: [0.1, 0, 0],
  footR: [-0.1, 0, 0],
};
const KNEEL = {
  hips: [0, -0.47, -0.06],
  hipsTurn: [0, 0.1, 0],
  torso: [0.86, -0.1, 0],
  head: [0.12, 0, 0],
  footL: [0.24, 0, 0.3],
  footR: [-0.2, 0.03, -0.42],
  elbowL: [0.4, 0.3, -1],
  elbowR: [-1, 0.2, 0],
};
const bounds = score(
  [0, {}],
  [0.3, { L: [0.42, 0.02, 0.2], R: [-0.42, 0.02, 0.2], head: [0, 0.2, 0] }],
  [0.62, { head: [0, -0.2, 0] }],
  [0.9, { L: REST.L, R: REST.R, head: [0, 0, 0] }],
  // Something has stopped loading.
  [0.92, TEE, 'cut'],
  [1.62, {}],
  [1.9, { head: [0.55, 0, 0] }],
  [2.1, {}],
  [2.55, { head: [0.05, 0, 0] }],
  // Waist deep. It seemed rude not to wave.
  [
    2.72,
    {
      R: [-0.55, 0.72, 0.16],
      palmR: [0, 0, 1],
      aimR: [-0.1, 1, 0],
      elbowR: [-0.8, -0.6, 0.1],
      handR: 'open',
      head: [0, 0, -0.12],
    },
  ],
  [3.12, {}],
  [
    3.3,
    {
      L: [0.42, 0.78, 0],
      R: [-0.42, 0.78, 0],
      head: [-0.2, 0, 0],
      palmL: [0, 0, 1],
      handL: 'open',
      elbowL: [1, -0.4, 0],
    },
  ],
  [
    4.5,
    {
      ...STAND,
      hips: [0, 0, 0],
      torso: [0.2, 0, 0],
      L: [0.6, 0.6, -0.1],
      R: [-0.6, 0.6, -0.1],
      head: [0.3, 0, 0],
      footL: [0.16, 0.3, 0.1],
      footR: [-0.16, 0.16, -0.25],
      handL: 'open',
      handR: 'fist',
    },
  ],
  [LANDS - 0.05, {}],
  [
    LANDS + 0.03,
    { ...KNEEL, Rk: 1, L: [0.62, 0.34, -0.38], palmL: [0, -1, 0], handL: 'flat', handR: 'fist' },
    'in',
  ],
  [LANDS + 0.16, { hips: [0, -0.52, -0.06], torso: [0.96, -0.1, 0] }, 'out'],
  [5.62, {}],
  // Only the head comes up.
  [5.86, { head: [-0.72, 0, 0] }],
  [6.3, {}],
  [
    6.85,
    {
      ...STAND,
      Rk: 0,
      root: [0, 0, 0, 0],
      torso: [-0.06, 0, 0],
      head: [-0.06, 0, 0],
      L: [0.27, -0.03, 0.06],
      elbowL: [1, 0, -0.5],
      handL: 'fist',
      footL: [0.18, 0, 0.03],
      footR: [-0.18, 0, 0],
    },
  ],
  [
    7.05,
    {
      R: [-0.24, 0.4, 0.4],
      elbowR: [-0.8, -1, 0],
      palmR: [1, 0, 0],
      aimR: [0.1, 1, 0.3],
      bendR: 1,
      handR: 'fist',
    },
  ],
  [
    7.2,
    {
      R: [-0.4, 0.46, 0.5],
      aimR: [-0.1, 0.5, 1],
      handR: 'point',
      head: [0, -0.1, 0.12],
      torso: [-0.03, 0.14, 0],
    },
    'hit',
  ],
  [7.75, {}],
  [8.2, STAND],
);
export function fallAt(t) {
  if (t < 0.92) return 0;
  if (t < DROP) return 0.14 * ease(t, 0.95, 1.5) + 0.015 * sin(t * 5);
  if (t < 3.12) return 0.14 - 1.1 * HOW.out(clamp((t - DROP) / 0.42));
  if (t < 4.3) return Math.max(-4, -0.96 - 9 * (t - 3.12) ** 2);
  const top = HOLE + 0.4;
  return max(0, top * (1 - clamp((t - 4.5) / (LANDS - 4.5)) ** 2));
}

// `effects` are in emote-dev-effects.js. `copies` is how many more of them there are for a
// while: each is posed as another `place`.
export const DEV_MOVES = {
  closedAsFixed: {
    effects: true,
    pose(t) {
      const pose = fixed(t);
      const right = bump(t, 1.35, 1.5, 7.05, 7.2);
      if (right > 0.5) Object.assign(pose, holdHammer('R', t, 0.42));
      if (t > 2.22 && t < 4.72) Object.assign(pose, holdHammer('L', t, 0.1));
      return pose;
    },
  },
  mergeConflict: { effects: true, copies: 2, pose: (t, { place = 0 }) => merged(t, place ?? 0) },
  outOfBounds: {
    effects: true,
    pose(t) {
      const { Rk = 0, ...pose } = bounds(t);
      // For two moments the picture tears before he stops loading.
      const tear = (t > 0.66 && t < 0.72) || (t > 0.8 && t < 0.84) ? 0.16 : 0;
      const wave = bump(t, 2.68, 2.76, 3.05, 3.15);
      if (wave) pose.R = pose.R.map((v, i) => v + (i === 0 ? 0.09 * wave * sin(t * 26) : 0));
      if (Rk > 0.01 && t > LANDS - 0.02) pose.Rw = mix([-0.36, 0.75, 0.07], [-0.2, 0.075, 0.42], Rk);
      pose.root = [tear * (t < 0.75 ? 1 : -1), fallAt(t), 0, t > 4.3 ? 0.35 * (1 - ease(t, 6.3, 6.85)) : 0];
      return pose;
    },
  },
};
