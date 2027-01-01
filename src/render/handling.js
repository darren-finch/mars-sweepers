// How your own hands carry things, in first person. Every tool, brush and crate is held by
// the same pair of arms: they are left behind when you turn, swing as you walk, dip when
// you land, and bring a tool up from the belt. The camera itself never shakes.
import * as T from 'three';
import { calm } from '../core/util.js';
import { LANDING } from '../data/landing.js';
import { BODY, HANDS } from '../data/motion.js';
import { travel } from './pose.js';
import { clamp, mix, smooth, Spring } from './springs.js';
import { newStroke, stroke, styleOf } from './strokes.js';

const { abs, cos, exp, hypot, min, PI, sin } = Math;
const LATE = 0.5; // Seconds. After a longer wait, start again with steady hands.
const LEAP = 4; // Metres. Further than this in one picture is travel, not walking.
const NOTHING = HANDS.reaches.chop;

export function createHandling(radius) {
  const { springs } = HANDS;
  const spring = of => new Spring(of);
  const hand = [0, 1, 2].map(() => spring(springs.hand));
  const tip = [0, 1].map(() => spring(springs.tip));
  const roll = spring(springs.tip);
  const drawn = spring(springs.draw);
  const [working, walking, running, packing, crouching] = Array.from({ length: 5 }, () =>
    spring(springs.blend),
  );
  const motion = { going: [0, 0], turning: 0 };
  const beat = newStroke();
  // Where the glove and the far end are, away from their places at rest. `work` is how far
  // the tool is from being carried to being used. Right, up and back, as the camera has it.
  const now = { x: 0, y: 0, z: 0, tx: 0, ty: 0, roll: 0, work: 0, raise: 0, spin: 0 };
  const left = new T.Vector3();
  let before = -Infinity,
    dt = 0,
    fresh = true,
    pitch = 0,
    nodding = 0,
    forth = 0,
    phase = 0,
    worked = 0,
    falling = 0,
    raised = 0,
    holding,
    time = 0,
    pace = 0;

  const to = (s, goal) => (fresh ? s.set(goal) : s.to(goal, dt));
  const share = (s, goal) => clamp(to(s, goal), 0, 1);

  // Once for each picture, before anything is held. `up` and `ahead` are directions.
  function update(player, { up, ahead, time: clock }) {
    const ms = performance.now() / 1000;
    const late = ms - before;
    before = ms;
    fresh = calm || !(late < LATE);
    dt = clamp(late, 0.001, 0.1);
    time = clock;
    left.crossVectors(up, ahead);
    const steady = travel(motion, { up, ahead, left, radius, dt: fresh ? 0 : dt, leap: LEAP });
    if (fresh || !steady) {
      motion.going.fill(0);
      motion.turning = forth = nodding = falling = 0;
      pitch = player.pitch;
    }
    if (calm) return;
    const [ahead_, aside] = motion.going;
    const rising = player.velocity || 0;
    const aloft = rising !== 0 || player.hovering || player.reel;
    pace = aloft ? 0 : hypot(ahead_, aside);
    share(walking, smooth(...BODY.moving, pace));
    share(crouching, player.crouching ? 1 : 0);
    share(packing, player.packing ? 1 : 0);
    share(running, pace > (LANDING.walk + LANDING.run) / 2 ? 1 : 0);
    const long = min(BODY.step.most, BODY.step.least + BODY.step.each * pace);
    phase = (phase + (pace * dt) / (2 * long)) % 1;

    // What is left behind when the head turns, and when the feet start or stop.
    nodding = mix(nodding, (player.pitch - pitch) / dt, 1 - exp(-dt * 20));
    pitch = player.pitch;
    const gain = clamp((ahead_ - forth) / dt, -20, 20);
    forth = ahead_;
    const { lag, trail } = HANDS;
    const held = (v, most) => clamp(v, -most, most);
    to(hand[0], held(motion.turning * lag.turn, lag.most));
    to(hand[1], held(-nodding * lag.tilt, lag.most) - HANDS.rise * clamp(rising, -4, 5));
    to(hand[2], gain * HANDS.surge);
    to(tip[0], held(-motion.turning * trail.turn, trail.most));
    to(tip[1], held(nodding * trail.tilt, trail.most));
    to(roll, held(motion.turning * 0.05, 0.25) + aside * HANDS.strafe + 0.07 * crouching.at);
    // Down you come, and then the hands do.
    if (falling > 1.2 && rising >= 0 && !player.hovering && !player.reel) {
      hand[1].push(-HANDS.land * min(falling, 6));
      tip[1].push(-HANDS.land * min(falling, 6) * 1.5);
    }
    falling = Math.max(0, -rising);
  }

  // What is in hand. Asked once for each picture, by whichever rig draws it.
  function hold(id, sweeping) {
    if (id !== holding) {
      if (holding !== undefined || !fresh) drawn.set(0);
      holding = id;
      worked = raised = now.spin = 0;
    }
    const style = styleOf(id);
    const busy = !!sweeping && !packing.at;
    const w = (now.work = fresh ? (working.set(+!!sweeping), +!!sweeping) : share(working, +busy));
    if (calm) return now;
    worked = w > 0.01 || busy ? worked + dt : 0;
    stroke(style, worked, beat);
    const m = HANDS.reaches[style] ?? NOTHING;
    const { sway, draw, pack, run } = HANDS;
    const b = phase * 2 * PI;
    const walk = clamp(walking.at, 0, 1) * (0.55 + 0.06 * pace) * (1 - 0.55 * w);
    const fast = clamp(running.at, 0, 1) * (1 - w);
    const away = 1 - (fresh ? drawn.set(1) : drawn.to(1, dt));
    const p = clamp(packing.at, 0, 1);
    const breath = sin(time * 1.7) * HANDS.breath * (1 - walk);
    const motor = beat.shake * w;
    now.x = hand[0].at + sway.side * sin(b) * walk - w * m.side * beat.side;
    now.y =
      hand[1].at +
      breath -
      sway.up * cos(2 * b) * walk -
      run.down * fast +
      draw.down * away +
      w * m.lift * beat.lift +
      p * (pack.down + pack.jolt * abs(sin(time * 11)));
    now.z = hand[2].at + sway.back * sin(2 * b) * walk + draw.back * away - w * m.push * beat.push;
    now.tx = tip[0].at + sway.tip * sin(b - 0.5) * walk + run.across * fast + w * m.turn * beat.side;
    now.ty =
      tip[1].at +
      sway.tip * cos(2 * b - 0.6) * walk +
      run.tilt * fast +
      draw.tilt * -away -
      w * m.tip * (beat.push + beat.lift) +
      p * pack.tilt +
      breath * 2;
    now.roll =
      roll.at + sway.roll * sin(b) * walk + draw.roll * away + p * pack.roll - w * m.roll * beat.side;
    if (beat.shake || motor) {
      now.x += motor * HANDS.shake;
      now.y += beat.shake * sin(time * 71) * w * HANDS.shake;
      now.z += w * HANDS.recoil * (0.8 + 0.2 * sin(time * 23));
    }
    // A pick that lands jars the arm.
    now.raise = beat.raise;
    if (style === 'chop') {
      if (raised > 0.05 && beat.raise <= 0.05 && busy) knock(0.55);
      raised = beat.raise;
      now.y += w * 0.06 * beat.raise;
      now.z += w * (0.07 * beat.raise - 0.05);
    }
    now.spin += ((busy ? 1 : 0) - now.spin) * (1 - exp(-dt * HANDS.spinUp));
    now.turn = now.spin * 16 * dt; // How far a disc goes round, in this picture.
    return now;
  }

  function knock(force) {
    if (calm) return;
    hand[1].push(-force);
    hand[2].push(force * 0.5);
    tip[1].push(-force * 2);
    roll.push(force * 2);
  }
  return { update, hold, knock };
}
