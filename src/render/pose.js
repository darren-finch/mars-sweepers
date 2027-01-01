// How a contractor seen from outside stands, bounds along, flies and works. The crew in a
// co-op world, the outside camera, the Shadow shift hologram and the Profile page are all
// posed here.
//
// Nothing is played back. The legs follow the ground that goes by, a tool is carried by
// springs, and the arms then reach for wherever the tool is. Work in the contractor's own
// axes: +x is their left, +y is up and +z is ahead.
import * as T from 'three';
import { calm } from '../core/util.js';
import { HAMMER, MONITOR } from '../data/kit.js';
import { BODY, HOLDS, HOSE, REACHES } from '../data/motion.js';
import { beginEmote, playEmote } from './emotes.js';
import { held } from './equipment.js';
import { aimTool, AXIS, holdOf, SOCKET } from './hand-tools.js';
import { clamp, mix, smooth, Spring } from './springs.js';
import { newStroke, stroke, styleOf } from './strokes.js';
import { wearing } from './suits.js';

const { PI, abs, asin, atan2, cos, exp, hypot, max, min, sin, sqrt } = Math;
const TAU = 2 * PI;
const HIPS = 0.86; // All of these are the sizes of the model in cast.js.
const LEG = [0.34, 0.47];
const ARM = [0.27, 0.215]; // To the wrist.
const OPEN = 0.08; // From the wrist to the palm of an open hand.
const LATE = 0.5; // Seconds. After a longer wait, start again from wherever they are now.
const AHEAD = new T.Vector3(0, 0, 1);
const SIDES = [
  ['L', 1],
  ['R', -1],
];

// Build a model the first time it is needed, then only show or hide it.
export function choose(models, key, make, parent) {
  for (const [other, model] of models) model.visible = other === key;
  if (key == null || models.has(key)) return models.get(key);
  const model = make();
  models.set(key, model);
  parent.add(model);
  return model;
}

// Works out how somebody moves from where they were drawn last. `up` and `ahead` are
// directions on the planet and `left` is the way across. Returns false after a leap.
const went = new T.Vector3();
export function travel(member, { up, ahead, left, radius, dt, leap }) {
  const last = (member.last ??= { up: up.clone(), ahead: ahead.clone() });
  went.subVectors(up, last.up).multiplyScalar(radius);
  const leapt = went.length() > leap;
  member.going ??= [0, 0];
  if (leapt) {
    member.going.fill(0);
    member.turning = 0;
  } else if (!dt) return true;
  else {
    // The simulation moves in steps of its own, so even them out a little.
    const share = 1 - exp(-dt * 16);
    member.going[0] += (went.dot(ahead) / dt - member.going[0]) * share;
    member.going[1] += (went.dot(left) / dt - member.going[1]) * share;
    const turned = atan2(last.ahead.dot(left), last.ahead.dot(ahead));
    member.turning = mix(member.turning ?? 0, -turned / dt, share);
  }
  last.up.copy(up);
  last.ahead.copy(ahead);
  return !leapt;
}

// Where the glove on the grapple line is, from somebody's feet.
export function hookHand(feet, up, ahead, left) {
  const [x, y, z] = BODY.hook;
  return feet.addScaledVector(left, x).addScaledVector(up, y).addScaledVector(ahead, z);
}

const vec = () => new T.Vector3();
function begin({ joints }) {
  const { springs } = BODY;
  const three = spring => [0, 0, 0].map(() => new Spring(spring));
  for (const name of Object.keys(joints)) joints[name].rotation.order = 'YXZ';
  return {
    before: -Infinity,
    phase: 0, // Through two steps, from 0 to 1. The left boot lands at 0.
    still: 0, // Seconds without going up or down.
    idle: 0,
    work: 0, // Seconds this stretch of work has gone on.
    fell: 0,
    air: false,
    held: undefined,
    settling: 0,
    height: new Spring(springs.height),
    lean: new Spring(springs.lean),
    bank: new Spring(springs.lean),
    twist: new Spring(springs.turn),
    hips: new Spring(springs.turn),
    nod: new Spring(springs.head),
    look: new Spring(springs.head),
    fast: 0,
    walking: new Spring(springs.blend),
    working: new Spring(springs.blend),
    flying: new Spring(springs.blend),
    stoop: new Spring(springs.turn),
    squat: new Spring(springs.turn),
    left: new Spring(springs.blend), // How much each arm reaches, instead of swinging.
    right: new Spring(springs.blend),
    grip: three(springs.grip),
    hose: three(HOSE.spring),
    aim: three(springs.way), // To the left, down, and over to the right.
    spin: 0,
    stroke: newStroke(),
    arms: new Map(SIDES.map(([side]) => [side, [new T.Quaternion(), new T.Quaternion()]])),
    // Which way each elbow is, and the thumb. They follow a new hold instead of jumping to it.
    wrist: vec(), // Where the right one was last, and how far a new tool has to move it.
    slip: vec(),
    swapped: false,
    elbows: new Map(SIDES.map(([side]) => [side, [vec(), vec()]])),
  };
}

/* Two bones from a shoulder or a hip to a target, and the turns that put them there. */

const [gap, out, middle, first, second, x, y, z] = Array.from({ length: 8 }, vec);
const axes = new T.Matrix4();
const upper = new T.Quaternion(),
  lower = new T.Quaternion(),
  back = new T.Quaternion();
// A limb hangs along -y and bends towards +z.
function along(q, way, front) {
  y.copy(way).negate();
  z.copy(front).addScaledVector(y, -front.dot(y));
  if (z.lengthSq() < 1e-6) z.copy(AHEAD).addScaledVector(y, -y.z);
  z.normalize();
  x.crossVectors(y, z);
  return q.setFromRotationMatrix(axes.makeBasis(x, y, z));
}
function reach(from, to, [a, b], hint) {
  gap.subVectors(to, from);
  const long = clamp(gap.length(), abs(a - b) + 0.03, (a + b) * 0.998);
  gap.normalize();
  const near = (a * a - b * b + long * long) / (2 * long);
  out.copy(hint).addScaledVector(gap, -hint.dot(gap)).normalize();
  middle
    .copy(from)
    .addScaledVector(gap, near)
    .addScaledVector(out, sqrt(max(a * a - near * near, 0)));
  first.subVectors(middle, from).normalize();
  second.copy(from).addScaledVector(gap, long).sub(middle).normalize();
}

// Bends an arm of someone in a seat, so that its palm is at `to`. Both are in the chest's axes.
export function grasp(joints, [side, k], to) {
  spot.from.set(k * 0.29, 0.31, 0);
  gap.subVectors(to, spot.from).normalize();
  spot.to.copy(to).addScaledVector(gap, -OPEN);
  reach(spot.from, spot.to, ARM, spot.hint.set(k * 0.5, -0.7, -0.4));
  along(upper, first, second);
  along(lower, second, spot.hint.set(-k * 0.3, 1, 0));
  joints[`upperArm${side}`].quaternion.copy(upper);
  joints[`foreArm${side}`].quaternion.copy(upper.invert()).multiply(lower);
}

/* The parts of a pose. `s` is the state from begin(), and `now` what is going on. */

const spot = { hips: vec(), torso: vec(), from: vec(), to: vec(), hint: vec(), knee: [vec(), vec()] };
const turn = { hips: new T.Quaternion(), torso: new T.Quaternion(), whole: new T.Quaternion() };
const euler = new T.Euler(0, 0, 0, 'YXZ');
const foot = [vec(), vec()];
const grip = vec(),
  other = vec(),
  wrist = vec();
const aim = { turn: new T.Quaternion(), yaw: 0, down: 0, tilt: 0 };

// Where each boot is, and how far the hips are through their bounce.
function step(s, now, dt) {
  const { speed, ahead, left } = now;
  const long = min(BODY.step.most, BODY.step.least + BODY.step.each * speed);
  s.phase = (s.phase + (speed * dt) / (2 * long)) % 1;
  const stance = min(BODY.stance, long * 0.9);
  const down = stance / (2 * long); // The share of the time a boot is on the ground.
  const high = BODY.lift.least + BODY.lift.each * speed;
  const k = now.paces; // Shuffling round on the spot lifts the boots without going anywhere.
  for (let i = 0; i < 2; i++) {
    const p = (s.phase + i * 0.5) % 1;
    let at, lift;
    if (p < down) {
      at = 0.5 - p / down;
      lift = 0;
    } else {
      const u = (p - down) / (1 - down);
      // It trails on behind for a moment, folds, and then reaches past where it will land.
      at = mix(-0.5, 0.5, smooth(0, 1, u)) - 0.16 * sin(PI * u) * cos(PI * u);
      lift = sin(PI * u ** 0.8) * high;
    }
    foot[i].set(left * at * stance * k, lift, ahead * at * stance * k);
  }
  now.beat = s.phase * TAU;
  now.bounce = -cos(2 * (now.beat - PI * down)) * 0.5 * now.hop;
}

function legs(s, joints, now) {
  const wide = mix(mix(0.13, 0.19, now.working), 0.105, now.walking);
  const split = mix(0.045, 0.2, now.working);
  const rise = clamp(now.rising / 3, -1, 1);
  const paddle = calm ? 0 : sin(now.time * 2.1 + now.id) * 0.05;
  SIDES.forEach(([side, k], i) => {
    const at = foot[i];
    // A walking boot falls under the hips, whichever way those are turned.
    other.set(k * 0.105, 0, 0).applyAxisAngle(T.Object3D.DEFAULT_UP, now.face);
    at.x = mix(k * wide, at.x + other.x, now.walking);
    at.z = mix(k * split, at.z + other.z, now.walking);
    at.y *= now.walking;
    // In the air they trail going up, tuck at the top, and reach for the ground coming down.
    const tuck = i ? 0.57 : 0.68;
    other.set(
      k * 0.125,
      spot.hips.y - tuck - 0.09 * abs(rise) + (i ? -paddle : paddle),
      -0.1 - (i ? 0.16 : 0.02) * (1 + rise) - 0.02 * now.ahead * now.speed + (rise < 0 ? -rise * 0.2 : 0),
    );
    at.lerp(other, now.flying);

    spot.from
      .set(k * 0.115, -0.04, 0)
      .applyQuaternion(turn.hips)
      .add(spot.hips);
    spot.hint.set(k * (0.1 + 0.25 * now.low), 0, 1).applyAxisAngle(T.Object3D.DEFAULT_UP, now.face);
    // The boot is stiff. Rest it on its heel or its toe, whichever is lower.
    for (let pass = 0; pass < 2; pass++) {
      spot.to.copy(at);
      if (pass) {
        const tilt = second.z / hypot(second.y, second.z);
        spot.to.y += (tilt > 0 ? 0.1 : 0.16) * abs(tilt) * (1 - now.flying);
      }
      reach(spot.from, spot.to, LEG, spot.hint);
    }
    spot.knee[i].copy(middle);
    along(upper, first, spot.hint);
    along(lower, second, spot.hint);
    joints[`thigh${side}`].quaternion.copy(back.copy(turn.hips).invert()).multiply(upper);
    joints[`shin${side}`].quaternion.copy(back.copy(upper).invert()).multiply(lower);
  });
}

function shoulder(k) {
  return spot.from
    .set(k * 0.29, 0.31, 0)
    .applyQuaternion(turn.whole)
    .add(spot.torso);
}
// Elbows only bend one way. Leans from there towards a wish for where the elbow goes, going
// round the line from the shoulder to the wrist. Leaning has no edge for the arm to snap over.
const natural = vec(),
  wish = vec();
function bendOf(elbow, to, k) {
  const { way, give } = BODY.elbow;
  gap.subVectors(to, spot.from).normalize();
  natural.fromArray(way);
  natural.x *= k;
  natural.applyQuaternion(turn.whole).addScaledVector(gap, -natural.dot(gap)).normalize();
  wish.copy(elbow).addScaledVector(gap, -elbow.dot(gap));
  // A wish close to that line hardly says anything, so it hardly counts.
  const size = wish.length();
  return wish.multiplyScalar(give / max(size, 0.06)).add(natural);
}

// One arm. `share` is how much it reaches for the wrist in `to`, and the rest of it swings.
// `to.elbow` is the way from the shoulder to the elbow, and `to.thumb` the way the thumb side
// of the forearm faces.
const free = [new T.Quaternion(), new T.Quaternion()];
function arm(s, joints, now, [side, k], share, to, dt) {
  const swing = -cos(now.beat + (k > 0 ? 0 : PI)) * now.walking;
  const quick = smooth(2, 8, now.speed) * now.walking;
  const float = now.flying * (1 - 0.35 * clamp(now.rising / 3, 0, 1));
  const wave = calm ? 0 : sin(now.time * 1.6 + k) * 0.05 * (now.flying * 2 + 0.3);
  const upX = mix(-0.08, -0.1 + swing * (0.45 + 0.35 * quick), now.walking) - 0.35 * float;
  const upZ = k * (0.17 + 0.05 * now.breath + 0.1 * quick + 0.55 * float + wave);
  const foreX = -0.3 - (0.35 + 0.85 * quick + 0.25 * swing) * now.walking - 0.25 * float;
  free[0].setFromEuler(euler.set(upX - now.pitch * 0.5, 0, upZ));
  free[1].setFromEuler(euler.set(foreX, 0, 0));
  if (now.wave && k < 0) {
    free[0].slerp(upper.setFromEuler(euler.set(-0.25, 0, -2.25)), now.wave);
    free[1].slerp(lower.setFromEuler(euler.set(-0.5, 0, 0.45 * sin(now.time * 9))), now.wave);
  }
  if (share > 0.001) {
    const [elbow, thumb] = s.elbows.get(side);
    const follow = s.fresh || !elbow.lengthSq() ? 1 : 1 - exp(-dt * (s.settling > 0 ? 9 : 16));
    elbow.lerp(to.elbow, follow);
    shoulder(k);
    reach(spot.from, to.wrist, ARM, bendOf(elbow, to.wrist, k));
    along(upper, first, second);
    // Rolling the forearm round on itself has no short cut through the middle.
    along(lower, second, to.thumb);
    if (follow < 1) lower.slerp(along(back, second, thumb), 1 - follow);
    thumb.copy(AHEAD).applyQuaternion(lower);
    lower.premultiply(back.copy(upper).invert());
    upper.premultiply(back.copy(turn.whole).invert());
    free[0].slerp(upper, min(1, share));
    free[1].slerp(lower, min(1, share));
  }
  // Changing from one hold to another takes a moment.
  const kept = s.arms.get(side);
  const quickly = s.settling > 0 ? 1 - s.settling / BODY.settle : 1;
  // A closed fist stays on its handle whatever happens.
  const part = to.held ? 1 : 0.12 + 0.88 * quickly ** 2;
  [joints[`upperArm${side}`], joints[`foreArm${side}`]].forEach((joint, i) => {
    kept[i].slerp(free[i], part);
    joint.quaternion.copy(kept[i]);
  });
}

// How steeply a tool must lie for its far end to be `high` off the ground.
function lay({ floor, grip: long }, y, high) {
  const drop = floor
    ? sin(floor.down) + (y - high - floor.height) / floor.long
    : (y - high - AXIS - 0.01) / long;
  return asin(clamp(drop, -0.95, 0.95));
}
// From the middle of the right fist to a place on the tool.
const from = (v, { grip: long }, to) =>
  to
    .set(v.x, v.y - AXIS, v.z - long)
    .applyQuaternion(aim.turn)
    .add(grip);

// Where the right fist is and which way the tool points.
function carry(s, now, tool, dt) {
  const hold = HOLDS[now.hold];
  const { work, up } = hold;
  const { style } = now;
  const w = style ? now.working : 0;
  const moves = REACHES[style];
  const beat = s.stroke;
  const long = tool.grip;
  const swing = cos(now.beat) * now.walking; // The right arm goes with the left leg.
  const aimed = now.hold === 'aimed';
  const onFloor = !!tool.floor || (!!style && !aimed && style !== 'chop');
  grip.fromArray(hold.at);
  let { yaw } = hold;
  let down = hold.down ?? 0;
  if (now.hold === 'short' || now.hold === 'swung') {
    grip.z += swing * 0.14;
    grip.y += 0.04 * abs(swing);
    down -= swing * 0.2;
  } else {
    grip.x += swing * 0.02;
    yaw += swing * 0.04;
    down += 0.03 * sin(2 * now.beat) * now.walking;
  }
  // Floor tools are carried just clear of the dust.
  const stay = spot.hips.y - HIPS;
  grip.y += stay;
  if (tool.floor) down = lay(tool, grip.y, 0.1);
  if (w > 0.001) {
    other.fromArray(work.at);
    other.y += stay;
    // Short tools have to be taken down to the dust.
    if (onFloor) other.y = min(other.y, long * 0.78 + AXIS);
    grip.lerp(other, w);
    yaw = mix(yaw, work.yaw, w);
    down = mix(down, onFloor ? lay(tool, other.y, 0) : work.down, w);
  }
  // A tool has weight: it is left behind by a turn, and drifts up in the air.
  yaw -= clamp(now.turning * 0.09, -0.4, 0.4);
  down -= 0.25 * now.flying - clamp(now.rising * 0.03, -0.15, 0.15);

  const goal = [yaw, down, 0];
  grip.toArray().forEach((n, i) => grip.setComponent(i, s.fresh ? s.grip[i].set(n) : s.grip[i].to(n, dt)));
  [aim.yaw, aim.down, aim.tilt] = goal.map((n, i) => (s.fresh ? s.aim[i].set(n) : s.aim[i].to(n, dt)));
  let high = 0.1 * (1 - w);
  if (w > 0.001 && up) {
    // Up beside the helmet, and down as fast as gravity never managed here.
    const r = w * beat.raise;
    other.fromArray(up.at);
    other.y += stay;
    grip.lerp(other, r);
    aim.yaw = mix(aim.yaw, up.yaw, r);
    aim.down = mix(aim.down, up.down, r);
    aim.tilt = mix(aim.tilt, up.tilt, r);
  } else if (w > 0.001) {
    grip.x += w * moves.side * beat.side;
    grip.z += w * moves.push * beat.push;
    grip.y += w * (moves.lift * beat.lift * 0.5 + 0.006 * beat.shake);
    aim.yaw += w * (moves.turn * beat.side + 0.012 * beat.shake);
    high += w * moves.lift * beat.lift * 1.6;
  }
  const settled = tool.floor ? 1 - now.flying : onFloor ? smooth(0.5, 1, w) : 0;
  const rest = () => {
    // Arms are only so long, and the tool comes with them.
    for (let pass = 0; pass < 4; pass++) {
      if (settled) aim.down = mix(aim.down, lay(tool, grip.y, high), pass ? 1 : settled);
      // Nothing goes through the floor.
      if (!now.flying) aim.down = min(aim.down, lay(tool, grip.y, 0));
      aimTool(aim.turn, aim.yaw, aim.down, aim.tilt);
      for (const [side, k] of SIDES) {
        // The left hand has no say until it gets there.
        const say = k < 0 ? 1 : smooth(0, 0.9, s.left.at);
        if (!tool.holds[side] || !say) continue;
        from(tool.holds[side].wrist, tool, wrist);
        gap.subVectors(wrist, shoulder(k));
        const over = gap.length() - BODY.arm;
        if (over > 0) grip.addScaledVector(gap.normalize(), -over * say);
      }
    }
  };
  rest();
  // A new tool may be held from another side. The hand goes there, and does not jump.
  if (s.swapped) s.slip.copy(s.wrist).sub(from(tool.holds.R.wrist, tool, wrist));
  s.swapped = false;
  if (s.slip.lengthSq() > 1e-6) {
    grip.add(s.slip);
    s.slip.multiplyScalar(exp(-dt * 12));
    rest();
  }
}

// Where the right wrist is while that arm swings by itself.
const hanging = ({ upperArmR, foreArmR }) => {
  const [a, b] = ARM;
  other.set(0, -b, 0).applyQuaternion(foreArmR.quaternion);
  other.y -= a;
  return other.applyQuaternion(upperArmR.quaternion).applyQuaternion(turn.whole).add(shoulder(-1));
};

// The hose hangs from the tool to the pack, and swings a little.
const hose = Array.from({ length: 5 }, vec);
function hang(s, now, tool, hand, dt) {
  const { lag, pack, into } = HOSE;
  const [start, out, low, near, end] = hose;
  low.fromArray(HOSE.hang);
  low.y += spot.hips.y - HIPS - now.rising * lag.rise;
  low.x -= clamp(now.turning * lag.turn, -0.12, 0.12);
  low.z -= clamp(now.ahead * now.speed * lag.go, -0.12, 0.14);
  low.toArray().forEach((n, i) => low.setComponent(i, s.fresh ? s.hose[i].set(n) : s.hose[i].to(n, dt)));
  end.fromArray(pack).applyQuaternion(turn.whole).add(spot.torso);
  near.fromArray(into).applyQuaternion(turn.whole).add(end);
  // The rest is done in the tool's axes, because the hose is part of it.
  back.copy(hand.quaternion).invert();
  for (const point of [low, near, end]) point.sub(hand.position).applyQuaternion(back);
  start.fromArray(SOCKET.at);
  out.fromArray(SOCKET.way).multiplyScalar(0.11).add(start);
  tool.hose.lay(hose);
}

// What an arm needs to know to hold on to a fist on the tool.
function takeHold(tool, side, k, to) {
  const hold = tool.holds[side];
  from(hold.wrist, tool, to.wrist);
  to.elbow.copy(hold.arm).applyQuaternion(aim.turn).multiplyScalar(ARM[1]).add(to.wrist).sub(shoulder(k));
  to.thumb.copy(hold.thumb).applyQuaternion(aim.turn);
  to.held = true;
}

function limbs(member, player, time) {
  const { figure, hand } = member;
  const { joints } = figure;
  if (!joints) return;
  const s = (member.life ??= begin(figure));
  const clock = performance.now() / 1000;
  const late = clock - s.before;
  s.fresh = !(late < LATE) || calm;
  const dt = s.fresh ? 1 / 60 : max(late, 0.001);
  s.before = clock;

  const id = player.tool === HAMMER ? 'hammer' : player.tool;
  const tool = choose(
    member.tools,
    player.tool === MONITOR ? null : id,
    () => wearing(member.outfit, () => held(id, 'crew')),
    hand,
  );
  const blend = (spring, goal) => clamp(s.fresh ? spring.set(goal) : spring.to(goal, dt), 0, 1);
  const pull = (spring, goal) => (s.fresh ? spring.set(goal) : spring.to(goal, dt));

  /* What is going on. */
  const [forth, aside] = member.going ?? [member.speed, 0];
  const turning = clamp(member.turning ?? 0, -6, 6);
  const rising = member.rising ?? 0;
  s.still = abs(rising) < 0.3 ? s.still + dt : 0;
  const aloft = player.burning || player.hovering || player.reel || s.still < 0.2;
  const air = member.altitude > 0.06 && !!aloft;
  const real = calm ? 0 : hypot(forth, aside);
  const speed = max(real, calm ? 0 : abs(turning) * BODY.shuffle);
  const working = !!player.sweeping && !!tool;
  const style = styleOf(player.tool);
  const long = tool?.grip ?? 0.8;
  const now = {
    time,
    id: player.id ?? 0,
    speed,
    ahead: real > 0.01 ? forth / real : 0,
    left: real > 0.01 ? aside / real : 0,
    paces: speed ? real / speed : 0,
    turning,
    rising,
    style,
    long,
    hold: holdOf(id, long),
    walking: blend(s.walking, air ? 0 : smooth(...BODY.moving, speed)),
    working: blend(s.working, working && style ? 1 : 0),
    flying: blend(s.flying, air ? 1 : 0),
  };
  now.hop = min(BODY.bounce.most, BODY.bounce.least + BODY.bounce.each * speed) * 2 * now.walking;
  now.wave = calm ? 0 : clamp(player.wave ?? 0, 0, 1);
  s.work = working ? s.work + dt : now.working > 0.01 ? s.work + dt : 0;
  stroke(calm ? null : style, s.work, s.stroke);
  s.settling = max(0, s.settling - dt);
  if (s.held !== id) {
    if (s.held !== undefined && !s.fresh) {
      s.settling = BODY.settle;
      if (tool) {
        // It swings up off the belt, in the hand that was hanging there.
        s.swapped = true;
        if (!s.armed) [-0.33, 0.74, 0.06].forEach((v, i) => s.grip[i].set(v));
        [-0.35, 0.75, 0].forEach((v, i) => s.aim[i].set(v));
      }
    }
    s.armed = !!tool;
    s.held = id;
  }
  // Knees take a landing, and a jump starts from them.
  if (s.air && !air) s.height.push(-BODY.land * min(6, max(1.5, s.fell)));
  if (!s.air && air && rising > 1) s.height.push(0.5);
  s.fell = air ? max(0, -rising) : 0;
  s.air = air;

  /* The hips and the back. */
  step(s, now, dt);
  const busy = now.working * (now.hold === 'aimed' ? 0.3 : 1);
  const low = !style || now.hold === 'aimed' ? 0 : clamp((0.97 - min(0.97, long * 0.78)) / 0.72, 0, 1);
  // On the move they stay a little higher, or they would be walking on their knees.
  const deep = low * (style === 'chop' ? 0.5 : 1 - 0.22 * now.walking);
  now.stoop = pull(s.stoop, working ? deep : 0);
  // Crouched with nothing to reach for, the back stays straighter.
  now.squat = clamp(pull(s.squat, player.crouching && !air ? 1 : 0), 0, 1.15) * (1 - 0.15 * now.walking);
  now.low = max(now.stoop, now.squat);
  const { side, push, raise } = s.stroke;
  now.breath = calm ? 0 : sin(time * TAU * BODY.breath + now.id);
  const gain = (speed - s.fast) / dt;
  s.fast = mix(s.fast, speed, 1 - exp(-dt * 8));
  const surge = s.fresh ? 0 : clamp(gain, -22, 22) * BODY.surge;
  const sway = calm ? 0 : sin(time * 0.62 + now.id * 2) * (1 - now.walking) * (1 - now.flying);
  const lean = pull(
    s.lean,
    now.ahead * (speed * BODY.lean + surge) * (now.ahead < 0 ? 0.5 : 1) +
      now.flying * (0.1 + 0.035 * forth * (player.burning ? 1.2 : 0.6)) +
      now.working * (0.13 + 0.06 * now.walking),
  );
  const bank = pull(
    s.bank,
    -clamp(turning * real * BODY.bank, -0.35, 0.35) - now.left * speed * BODY.lean * 0.55,
  );
  const sink = pull(
    s.height,
    -BODY.sink * now.walking - 0.02 * now.working - (style === 'chop' ? 0.06 * now.working : 0),
  );
  let heading = atan2(now.left, now.ahead);
  if (abs(heading) > PI * 0.55) heading -= Math.sign(heading) * PI;
  now.face = pull(s.hips, real > 0.3 ? clamp(heading, -BODY.strafe, BODY.strafe) * now.walking : 0);
  now.face += clamp(-turning * 0.06, -0.3, 0.3);
  const c = cos(now.beat) * now.walking;
  const shrug = now.working * side * REACHES[style ?? 'chop'].turn;
  spot.hips.set(
    0.028 * sway + 0.05 * busy * side + 0.012 * sin(now.beat) * now.walking,
    HIPS +
      clamp(sink - 0.33 * now.low, -0.46, 0.05) +
      now.bounce +
      0.006 * now.breath +
      now.flying * (calm ? 0 : 0.03 * sin(time * 2.3 + now.id)) -
      now.working * (style === 'chop' ? 0.09 * (1 - raise) : 0.015 * (1 + push)),
    0.05 * busy * push - 0.16 * now.low,
  );
  const fold =
    lean +
    0.98 * now.stoop +
    0.5 * now.squat * (1 - clamp(now.stoop, 0, 1)) +
    busy * 0.07 * push +
    (style === 'chop' ? now.working * mix(0.42, -0.2, raise) : 0);
  const hipPitch = 0.3 * fold;
  turn.hips.setFromEuler(
    euler.set(
      hipPitch,
      now.face - c * BODY.hips,
      bank * 0.4 + 0.03 * sway + 0.035 * sin(now.beat) * now.walking,
    ),
  );
  // Two hands on one tool bring the left shoulder forward.
  const both = tool?.holds.L && !player.reel ? (HOLDS[now.hold].twist ?? 0) : 0;
  const twist = pull(s.twist, clamp(turning * 0.05, -0.3, 0.3) + both) + shrug * 0.75;
  turn.torso.setFromEuler(
    euler.set(
      fold - hipPitch + 0.03 + 0.022 * now.breath,
      twist - now.face + c * BODY.shoulders,
      bank * 0.6 - 0.05 * sway,
    ),
  );
  turn.whole.copy(turn.hips).multiply(turn.torso);
  now.pitch = fold;
  spot.torso.set(0, 0.09, 0).applyQuaternion(turn.hips).add(spot.hips);
  joints.hips.position.copy(spot.hips);
  joints.hips.quaternion.copy(turn.hips);
  joints.torso.quaternion.copy(turn.torso);

  legs(s, joints, now);

  /* Standing about for long enough, they look around, or at what they have on their wrist. */
  s.idle = real > 0.2 || working || air || calm ? 0 : s.idle + dt;
  const spell = s.idle - BODY.idle.after;
  const turnOf = Math.floor(spell / BODY.idle.every + now.id);
  const within = spell > 0 ? spell % BODY.idle.every : 0;
  const act = smooth(0, 0.5, within) * (1 - smooth(2.4, 3, within));
  const glance = spell > 0 && turnOf % 3 !== 2 ? act * 0.75 * sin(within * 2.1) : 0;
  const wristUp = spell > 0 && turnOf % 3 === 2 ? act : 0;

  /* The tool, and the arms that hold it. */
  let two = 0;
  if (tool) {
    carry(s, now, tool, dt);
    hand.quaternion.copy(aim.turn);
    hand.position.set(0, -AXIS, -long).applyQuaternion(aim.turn).add(grip);
    // The breaker's head hangs in a joint, and is always level.
    if (tool.level)
      tool.level.quaternion
        .copy(aim.turn)
        .invert()
        .multiply(aimTool(back, aim.yaw, 0));
    if (tool.hose) hang(s, now, tool, hand, dt);
    if (tool.disc && !calm) {
      s.spin += ((working ? 1 : 0) - s.spin) * (1 - exp(-dt * 3));
      tool.disc.rotation.y += s.spin * 14 * dt;
    }
    two = tool.holds.L ? 1 : 0;
  }
  const kneel = two ? 0 : min(1, max(working ? now.stoop : 0, now.squat)) * (1 - now.walking);
  const goal = player.reel ? 1 : max(two, kneel, wristUp);
  const leftHand = blend(s.left, goal);
  const { L, R } = arms;
  // The open hand closes as it gets there.
  const closed = !!two && !player.reel && leftHand > 0.9;
  if (two && !player.reel) takeHold(tool, 'L', 1, L);
  else {
    if (player.reel) L.wrist.fromArray(BODY.hook);
    else if (kneel > wristUp) L.wrist.copy(spot.knee[0]).add(other.set(0.01, 0.1, 0.03));
    else L.wrist.set(0.06, 1.16, 0.34);
    L.elbow.set(0.55, -0.6, -0.55);
    L.thumb.set(-1, 0.1, 0.2);
    // That was the place for the palm.
    gap.subVectors(L.wrist, shoulder(1));
    L.wrist.addScaledVector(gap.normalize(), -OPEN);
  }
  L.held = closed;
  if (tool) takeHold(tool, 'R', -1, R);
  else R.held = false;
  if (tool?.gloves.L) tool.gloves.L.visible = closed;
  // An emote brings its own hands.
  figure.hands.L(!closed && !member.act);
  figure.hands.R(!tool && !member.act);
  arm(s, joints, now, SIDES[0], closed ? 1 : two ? smooth(0, 0.9, leftHand) : leftHand, L, dt);
  if (tool) s.wrist.copy(R.wrist);
  else s.wrist.copy(hanging(joints));
  arm(s, joints, now, SIDES[1], tool ? 1 : blend(s.right, 0), R, dt);
  if (tool) s.right.set(1);

  /* The head keeps its eyes level, leads a turn, and watches the work. */
  const watch = now.working * (now.hold === 'aimed' ? 0.12 : 0.3) + 0.55 * wristUp;
  const nod = pull(s.nod, -(player.pitch ?? 0) * 0.55 + watch - fold * 0.8 - 0.03);
  const look = pull(s.look, clamp(turning * 0.13, -0.5, 0.5) + glance + 0.3 * wristUp + 0.35 * shrug);
  joints.head.rotation.set(
    clamp(nod - now.bounce * 0.5, -0.95, 0.75),
    clamp(look - twist - c * (BODY.shoulders - BODY.hips), -1.1, 1.1),
    clamp(-bank * 0.8, -0.3, 0.3),
  );

  if (member.flames) {
    member.flames.visible = !!player.burning;
    const flicker = calm ? 1 : 1 + 0.18 * sin(time * 61 + now.id);
    member.flames.scale.set(1, flicker, 1);
  }
}
const arms = Object.fromEntries(
  SIDES.map(([side]) => [side, { wrist: vec(), elbow: vec(), thumb: vec(), held: false }]),
);

export function pose(member, player, time) {
  beginEmote(member, player);
  limbs(member, player, time);
  playEmote(member, time);
  // Last, because hair and the like follow the body.
  if (calm) return;
  // A few skins join in with the emote they suit.
  const act = member.act?.emote ? { key: member.act.emote.key, t: member.act.t, out: member.act.out } : null;
  member.figure.tick?.(time, performance.now() / 1000, act);
}
