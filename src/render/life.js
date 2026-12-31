// The small movements that make a held pose look alive: springs that give every move a
// start and a finish, breath, blinks, and hands and heads that go with the voice.
import { LIFE } from '../data/cinema.js';

const { PI, abs, exp, floor, max, min, sin } = Math;
const TAU = 2 * PI;
const clamp = (v, a, b) => max(a, min(b, v));

// Values that are pulled along behind a goal. The first goal after a reset is taken at once.
export function createSprings() {
  const held = new Map();
  return {
    reset: () => held.clear(),
    to(key, goal, dt, [turns, damping]) {
      const now = held.get(key);
      if (!now) {
        held.set(key, { at: [...goal], speed: goal.map(() => 0) });
        return goal;
      }
      const w = TAU * turns;
      // Short steps keep a spring steady when a frame is late.
      const steps = Math.ceil(dt / 0.012);
      for (let n = 0; n < steps; n++)
        goal.forEach((g, i) => {
          now.speed[i] += ((g - now.at[i]) * w * w - 2 * damping * w * now.speed[i]) * (dt / steps);
          now.at[i] += now.speed[i] * (dt / steps);
        });
      return [...now.at];
    },
  };
}

export const breath = t => sin(t * TAU * LIFE.breath);

// A blink every few seconds, sometimes two together. From 0, open, to 1, shut.
export function blink(t, who = 0) {
  const beat = (t + who * 1.7) % 3.7;
  const shut = at => max(0, 1 - abs((beat - at) / 0.075 - 1));
  return max(shut(0.1), floor((t + who * 1.7) / 3.7) % 3 === 1 ? shut(0.36) : 0);
}

// Speech has a slow line and quick stresses. Both run from -1 to 1.
export const stress = t => sin(t * 6.7) * (0.55 + 0.45 * sin(t * 2.3 + 1));
const drift = t => 0.6 * sin(t * 1.9) + 0.4 * sin(t * 3.1 + 2);
const jaw = t => max(0, 0.35 + 0.65 * sin(t * TAU * 4.2) * (0.6 + 0.4 * sin(t * 5.3)));

const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);

// What the shot asked of the boss, with the life put on top. `voice` is how much he is
// talking and `heard` how much somebody else is, both from 0 to 1.
export function bossLife(pose, t, { voice, heard, quiet }) {
  const { boss, busy } = LIFE;
  const talk = quiet ? 0 : voice;
  const calmly = quiet ? 0.4 : 1;
  const arm = (side, s) => {
    const hand = pose[`${side}Hand`] ?? 'rest';
    const at = pose[side] ?? [s * 0.3, -0.05, 0.86];
    const free = side === 'left' && pose.board ? busy.board : busy[hand];
    // The two hands never keep the same time.
    const late = t + (s > 0 ? 0 : 0.9);
    let to = add(at, [boss.gesture[0] * drift(late) * s, 0, 0], talk * free);
    to = add(to, [0, -boss.gesture[1] * abs(stress(late)), boss.gesture[2] * stress(late)], talk * free);
    const hanging = hand === 'rest' && at[2] < 1.08 && !(side === 'left' && pose.board);
    if (hanging)
      to = add(to, [-s * boss.hanging[0], ...boss.hanging.slice(1)], talk * (0.6 + 0.4 * drift(t)));
    return add(to, [0, 0, boss.rise * breath(t)]);
  };
  const [nod, roll, turn] = pose.head ?? [0, 0, 0];
  const shift = sin(t * TAU * boss.shiftRate);
  return {
    ...pose,
    left: arm('left', 1),
    right: arm('right', -1),
    head: [
      nod - boss.nod * talk * stress(t) + boss.listen * heard * max(0, sin(t * 3.4)) * calmly,
      roll + boss.turn * 0.5 * talk * drift(t + 1) + boss.listen * heard * calmly,
      turn + boss.turn * talk * drift(t) + 0.02 * sin(t * 0.7) * calmly,
    ],
    lean: [
      boss.shoulders * talk * (0.5 + 0.5 * stress(t + 0.2)),
      boss.shift * shift * calmly,
      boss.shoulders * talk * drift(t),
    ],
    shift: boss.shift * shift * calmly,
    breath: breath(t),
    blink: blink(t),
    mouth: voice * jaw(t) * boss.mouth,
    brow: 0.006 * (talk * max(0, stress(t)) + 0.8 * heard * calmly),
  };
}

export function ledgerLife(pose, t, { voice, heard }) {
  const { ledger } = LIFE;
  const arm = (at, s) => {
    const late = t + (s > 0 ? 0 : 0.7);
    return [
      at[0] + s * 0.3 * ledger.arms * voice * drift(late),
      at[1] - ledger.arms * voice * abs(stress(late)),
      at[2] + ledger.arms * voice * (0.6 + stress(late)) + 0.006 * sin(t * 1.7 + s),
    ];
  };
  return {
    ...pose,
    left: arm(pose.left ?? [0.5, -0.16, 0.12], 1),
    right: arm(pose.right ?? [-0.5, -0.16, 0.12], -1),
    tilt: (pose.tilt ?? 0) + ledger.tilt * voice * drift(t) + ledger.listen * heard * sin(t * 1.1),
    nod: (pose.nod ?? 0) - ledger.nod * voice * stress(t) - 0.4 * ledger.listen * heard,
    bob: (pose.bob ?? 0) + ledger.bob * (sin(t * 2.6) + voice * abs(stress(t))),
    blink: max(pose.blink ?? 0, blink(t, 1)),
    lamp: 1 + 0.03 * sin(t * 2) + 0.05 * voice * sin(t * 17),
  };
}

// Fingers of your own hands. Each one was built straight into its pose; this only bends it
// a little further, or lifts it off what it holds and puts it back.
export function flexFingers(fingers, t, voice) {
  const { fidget, tap, tapEvery } = LIFE.you;
  for (const { object, rest, finger, holds, side } of fingers) {
    // Now and then they drum along a handle, first finger first.
    const beat = ((t + side * 1.3) % tapEvery) - 0.5 - finger * 0.09;
    const lift = beat > 0 && beat < 0.24 ? sin((beat / 0.24) * PI) : 0;
    const bend = holds
      ? -tap * lift - 0.12 * voice * max(0, stress(t + finger * 0.1))
      : fidget * (sin(t * 1.3 + finger * 0.9 + side) + 1.6 * voice * stress(t + finger * 0.08));
    object.quaternion.copy(rest);
    object.rotateX(-bend);
  }
}

// Where your own hands float in front of you. `turning` is how fast you look around.
export function handLife(t, voice, turning) {
  const { hands, gesture, lag, most } = LIFE.you;
  return [
    hands * 0.6 * sin(t * 0.9) + gesture * 0.7 * voice * drift(t) - clamp(turning[0] * lag, -most, most),
    -gesture * 0.4 * voice * abs(stress(t)),
    hands * breath(t - 0.3) + gesture * voice * stress(t) - clamp(turning[1] * lag, -most, most),
  ];
}

// How far something still swings once it has arrived: 0 before `end`, then dying away.
export const settle = (t, end, size = 0.04) =>
  t > end ? size * exp(-(t - end) * 4.5) * sin((t - end) * 11) : 0;
