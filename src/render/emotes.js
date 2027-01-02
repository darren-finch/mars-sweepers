// Plays an emote on a contractor, over whatever pose.js has just done. It mixes in and out,
// and nothing here is built or runs until somebody emotes.
import * as T from 'three';
import { calm } from '../core/util.js';
import { EMOTE_RULES } from '../data/emote-rules.js';
import { EMOTES, momentOf } from '../data/emotes.js';
import { LANDING } from '../data/landing.js';
import { walkingHeight } from '../world/surface.js';
import { contractorFigure, hand } from './cast.js';
import { createEffects, hologram } from './emote-dev-effects.js';
import { DEV_MOVES } from './emote-dev-moves.js';
import { clamp, ease, mix, MOVES as COMMON, REST } from './emote-moves.js';
import { createFinale } from './emote-finale.js';
import { HELD, HOLDING } from './emote-holds.js';
import { blowDust, flySlips, makeDust, makeProp, makeSlips, placeProp } from './emote-props.js';
import { axes, Form } from './form.js';
import { polishHands, wearing } from './suits.js';

const MOVES = { ...COMMON, ...DEV_MOVES };
const { PI, abs, acos, atan2, cos, hypot, max, min, sin } = Math;
const v3 = (...a) => new T.Vector3(...a);

// The sizes of the model in cast.js.
const HIPS = 0.852;
const WAIST = [0, 0.09, 0];
const ARM = [0.27, 0.3]; // To the palm.
const WRIST = 0.215;
const PALM = ARM[1] - WRIST;
const LEG = [0.34, 0.476];
// Further than this, in radians, and it would hurt.
const LIMIT = { twist: 1.5, wrist: 1.15 };
const SHAPES = {
  rest: { curl: [34, 40, 26] },
  open: { curl: 'open' },
  flat: { curl: 'flat' },
  point: { curl: 'point' },
  fist: { curl: [78, 85, 55] },
  grip: { curl: [58, 72, 48], thumb: [0.03, 0.05, -0.055] },
  thumb: { curl: [78, 85, 55], thumb: [0.108, 0.004, -0.012] },
  ...HOLDING,
};
const SIDES = ['L', 'R'];
const DOWN = v3(0, -1, 0);

/* Hands. The contractor's own have one shape and no wrist. */

function makeHand(outfit, side, shape) {
  const s = side === 'L' ? 1 : -1;
  const scale = 0.98;
  const size = scale * 1.22; // How thick a suit glove is, in cast.js.
  const name = side === 'L' ? 'left' : 'right';
  return wearing(outfit, () => {
    const f = new Form();
    const wrist = axes([0, -0.005, -WRIST], [0, -s, 0], [0, 0, -1], [s, 0, 0]);
    hand(f, wrist, { side: name, scale, ...SHAPES[shape] });
    const model = f.done();
    // So that a moving skin knows which arm it is on. See skins/hands.js.
    model.userData.hand = true;
    const whole = wrist.clone().scale(v3(size, size, size));
    model.userData.arms = [{ matrix: whole, back: v3(0, -1, 0), side: name }];
    model.rotation.x = -PI / 2;
    model.position.y = WRIST;
    return polishHands(model);
  });
}

function makeKit({ figure }) {
  const kit = { hands: {}, props: new Map(), stage: new T.Group(), floor: new T.Group() };
  for (const side of SIDES) {
    const wrist = new T.Group();
    wrist.position.y = -WRIST;
    figure.joints[`foreArm${side}`].add(wrist);
    kit.hands[side] = { wrist, shapes: new Map() };
  }
  // Things they hold move with them. Dust and paper stay where they fell.
  figure.add(kit.stage, kit.floor);
  return kit;
}
function showHand(member, side, shape) {
  const { wrist, shapes } = member.emoteKit.hands[side];
  if (shape && !shapes.has(shape)) {
    const model = makeHand(member.outfit, side, shape);
    member.repaint?.(model);
    shapes.set(shape, model);
    wrist.add(model);
  }
  for (const [name, model] of shapes) model.visible = name === shape;
}

/* Limbs */

// Bends two bones so that their end reaches `to`. Everything is in the parent's axes.
function reach(top, low, to, pole, [a, b], forward, palm, side) {
  const line = v3(...to).sub(top.position);
  const d = clamp(line.length(), 0.08, a + b - 0.002);
  line.normalize();
  const out = v3(...pole);
  out.addScaledVector(line, -out.dot(line)).normalize();
  const angle = acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1));
  const bone = line.multiplyScalar(cos(angle)).addScaledVector(out, sin(angle));
  const y = bone.negate();
  // The low bone swings towards +Z of the top one for an elbow, and -Z for a knee.
  const z = out.multiplyScalar(-forward);
  z.addScaledVector(y, -z.dot(y)).normalize();
  top.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(y.clone().cross(z), y, z));
  const bend = PI - acos(clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1));
  turnBy(low, -forward * bend, 0, 0);
  if (!palm) return;
  const local = v3(...palm).applyQuaternion(top.quaternion.clone().multiply(low.quaternion).invert());
  const s = side === 'L' ? -1 : 1;
  // A palm that would have to face along the arm can't choose a twist, so it has no say.
  const say = clamp((hypot(local.x, local.z) - 0.15) / 0.35);
  turnBy(low, -forward * bend, clamp(atan2(-s * local.z, s * local.x), -LIMIT.twist, LIMIT.twist) * say, 0);
}

const euler = new T.Euler();
const turnBy = (joint, x, y, z) => joint.quaternion.setFromEuler(euler.set(x, y, z, 'XYZ'));

// An arm with a wrist: the palm goes to `to` and the fingers point along `aim`.
function reachHand(joints, wrist, side, to, pole, palm, aim, bend) {
  const [upper, fore] = [joints[`upperArm${side}`], joints[`foreArm${side}`]];
  wrist.quaternion.identity();
  reach(upper, fore, to, pole, ARM, 1, palm, side);
  if (!aim || bend < 0.001) return;
  const arm = () => upper.quaternion.clone().multiply(fore.quaternion);
  // The wrist moves as the forearm does, so look twice.
  for (let n = 0; n < 2; n++) {
    const way = DOWN.clone().applyQuaternion(arm());
    way.lerp(v3(...aim).normalize(), bend).normalize();
    const at = v3(...to).addScaledVector(way, -PALM);
    reach(upper, fore, at.toArray(), pole, [ARM[0], WRIST], 1, palm, side);
    const turn = new T.Quaternion().setFromUnitVectors(DOWN, way.applyQuaternion(arm().invert()));
    const angle = 2 * acos(clamp(abs(turn.w), 0, 1));
    wrist.quaternion.identity().slerp(turn, angle > LIMIT.wrist ? LIMIT.wrist / angle : 1);
  }
}

const inHips = new T.Matrix4(),
  inTorso = new T.Matrix4(),
  one = v3(1, 1, 1),
  spin = new T.Quaternion();
const UP = v3(0, 1, 0);

// Puts the whole body where a move says.
function strike(member, p, t) {
  const { joints } = member.figure;
  const { hands, stage } = member.emoteKit;
  const { hips, torso } = joints;
  hips.position.set(...[0, HIPS, 0].map((v, i) => v + (p.hips?.[i] ?? 0)));
  turnBy(hips, ...(p.hipsTurn ?? [0, 0, 0]));
  const [tx, ty, tz] = p.torso ?? [0, 0, 0];
  turnBy(torso, tx + (calm ? 0 : 0.006 * sin(t * 2.1)), ty, tz);
  turnBy(joints.head, ...(p.head ?? [0, 0, 0]));
  // From the ground to the axes of the hips, and of the chest.
  inHips.compose(hips.position, hips.quaternion, one);
  inTorso
    .compose(v3(...WAIST), torso.quaternion, one)
    .premultiply(inHips)
    .invert();
  inHips.invert();
  for (const side of SIDES) {
    const s = side === 'L' ? 1 : -1;
    const [thigh, shin] = [joints[`thigh${side}`], joints[`shin${side}`]];
    const leg = p[`leg${side}`];
    if (leg) {
      turnBy(thigh, leg[0], 0, leg[1]);
      turnBy(shin, leg[2], 0, 0);
    } else {
      // Knees point ahead and a little out, whichever way the hips are turned.
      const foot = v3(...(p[`foot${side}`] ?? [s * 0.13, 0, 0])).applyMatrix4(inHips);
      const ahead = v3(s * 0.25, 0, 1).applyQuaternion(spin.copy(hips.quaternion).invert());
      reach(thigh, shin, foot.toArray(), ahead.toArray(), LEG, -1);
    }
    const floor = p[`${side}w`];
    const to = floor
      ? v3(...floor)
          .applyMatrix4(inTorso)
          .toArray()
      : (p[side] ?? REST[side]);
    // An arm at rest always bends backwards at the elbow, whatever the move asks for later.
    const raised = ease(hypot(...to.map((v, k) => v - REST[side][k])), 0.04, 0.26);
    const loose = [s * 0.3, -0.3, -1];
    const pole = mix(loose, p[`elbow${side}`] ?? loose, raised);
    const bend = p[`bend${side}`] ?? 1;
    reachHand(joints, hands[side].wrist, side, to, pole, p[`palm${side}`], p[`aim${side}`], bend);
  }
  const [x, y, z, yaw = 0] = p.root ?? [0, 0, 0];
  stage.position.set(x, y, z);
  stage.quaternion.setFromAxisAngle(UP, yaw);
  hips.position.applyQuaternion(stage.quaternion).add(stage.position);
  hips.quaternion.premultiply(stage.quaternion);
}

/* Mixing. Whenever something changes, it starts from the last picture. */

const turning = member => [
  ...Object.values(member.figure.joints),
  ...SIDES.map(side => member.emoteKit.hands[side].wrist),
];
function remember(member) {
  const { act } = member;
  act.hips = member.figure.joints.hips.position.clone();
  act.turns = turning(member).map(joint => joint.quaternion.clone());
}
function blend(member, k) {
  const { act } = member;
  const { hips } = member.figure.joints;
  hips.position.lerpVectors(act.hips, hips.position, k);
  turning(member).forEach((joint, i) => {
    spin.copy(joint.quaternion);
    joint.quaternion.copy(act.turns[i]).slerp(spin, k);
  });
}

const idOf = emote => `${emote.key} ${emote.tick} ${emote.with ?? ''} ${emote.place ?? ''}`;

// Call before the body is posed. Returns whether the emote has the body, so that the tool
// and the contractor's own hands stay away.
export function beginEmote(member, { emote }) {
  const { act } = member;
  if (!emote && !act) return false;
  const now = performance.now() / 1000;
  const id = emote ? idOf(emote) : '';
  if (id === act?.id) {
    if (id || now - act.since < EMOTE_RULES.blendOut) return true;
    return endEmote(member);
  }
  if (!emote && calm) return endEmote(member);
  member.emoteKit ??= makeKit(member);
  member.act = { id, emote, since: now, last: act?.emote ?? act?.last, t: act?.t ?? 0, out: act?.out ?? 0 };
  if (emote && act?.emote?.key !== emote.key) hideProps(member);
  if (emote && act?.emote?.key !== emote.key) member.act.out = 0;
  remember(member);
  return true;
}
function hideProps(member) {
  const { props, stage, dust, slips, finale } = member.emoteKit;
  for (const prop of props.values()) prop.visible = false;
  for (const mesh of [dust, slips, finale?.object]) if (mesh) mesh.visible = false;
  hideEffects(member);
  stage.visible = true;
}
function endEmote(member) {
  for (const side of SIDES) {
    showHand(member, side, null);
    member.emoteKit.hands[side].wrist.quaternion.identity();
  }
  hideProps(member);
  member.hand.visible = true;
  member.act = null;
  return false;
}

// Call once the body is posed, and before hair and moving skins. `time` is the world's clock.
export function playEmote(member, time) {
  const { act } = member;
  if (!act) return;
  const since = performance.now() / 1000 - act.since;
  member.hand.visible = false;
  if (!act.emote) {
    hideEffects(member);
    // On the way out, the hands are open and everything goes back behind the back.
    for (const side of SIDES) showHand(member, side, 'rest');
    const k = ease(since, 0, EMOTE_RULES.blendOut);
    for (const side of SIDES) member.emoteKit.hands[side].wrist.quaternion.identity();
    blend(member, k);
    props(member, act.last.key, act.pose, act.out * (1 - k));
    return;
  }
  const { key, tick, place } = act.emote;
  const row = EMOTES[key];
  const went = max(0, time - tick / LANDING.hz);
  const t = calm ? row.still : momentOf(key, row.loop ? went : min(went, lengthOfMove(act.emote)));
  const p = MOVES[key].pose(t, { ...member.beside, place });
  strike(member, p, t);
  for (const side of SIDES) showHand(member, side, p[`hand${side}`] ?? 'rest');
  const k = calm ? 1 : ease(since, 0, EMOTE_RULES.blendIn);
  if (k < 1) blend(member, k);
  act.pose = p;
  act.t = t;
  act.out = k * (row.loop || calm ? 1 : 1 - ease(went, row.long - 0.25, row.long));
  props(member, key, p, act.out);
  if (!calm) scatter(member, key, t, went);
  if (MOVES[key].effects) showEffects(member, key, t);
}
// The one nobody answers runs for longer than the real thing.
const lengthOfMove = ({ key, with: other }) =>
  key === 'highFive' && other == null ? Infinity : EMOTES[key].long;

function props(member, key, pose, out) {
  const { emoteKit: kit, figure } = member;
  for (const name of MOVES[key].props ?? []) {
    const where = pose?.props?.[name];
    if (!where) continue;
    if (!kit.props.has(name)) kit.props.set(name, makeProp(name));
    const prop = kit.props.get(name);
    const hand = where === 'held' && kit.hands[HELD[name].side].wrist;
    const home = hand || (where.chest ? figure.joints.torso : kit.stage);
    if (prop.parent !== home) home.add(prop);
    placeProp(prop, name, where, out);
  }
}
function scatter({ emoteKit: kit }, key, t, went) {
  const move = MOVES[key];
  if (move.puffs || move.swirl) {
    if (!kit.dust) kit.floor.add((kit.dust = makeDust()));
    blowDust(kit.dust, move, t);
  }
  if (move.slips) {
    const { slips } = move;
    // Two emotes throw paper, and each kind has a shape of its own.
    if (kit.slips?.userData.kind !== slips) {
      if (kit.slips) kit.slips.visible = false;
      kit.papers ??= {};
      if (!kit.papers[slips]) kit.floor.add((kit.papers[slips] = makeSlips(slips)));
      kit.slips = kit.papers[slips];
    }
    flySlips(kit.slips, slips, t, EMOTES[key].long, Math.floor(went / EMOTES[key].long));
  }
  if (move.finale) {
    if (!kit.finale) kit.floor.add((kit.finale = createFinale()).object);
    kit.finale.show(t);
  }
}

/* Holes in the world, and what comes out of them. Only the playtesters' emotes have these. */

const LIGHTS = [0x27c9ff, 0xff3fb4];
const helmet = v3();

// Another contractor, made of light. They are posed here and nowhere else.
function makeCopy({ outfit, emoteKit }, color) {
  const paint = hologram(color);
  const repaint = model =>
    model.traverse(part => {
      if (!part.isMesh) return;
      part.material = paint;
      part.castShadow = part.receiveShadow = false;
    });
  const figure = wearing(outfit, () => contractorFigure());
  repaint(figure);
  figure.visible = false;
  emoteKit.floor.add(figure);
  const copy = { outfit, figure, paint, repaint };
  copy.emoteKit = makeKit(copy);
  return copy;
}
function poseCopies(member, key, t) {
  const { emoteKit: kit, ground } = member;
  kit.copies ??= [];
  // Building one takes a moment, so they are not built in the same picture.
  if (t > 0.1 && kit.copies.length < MOVES[key].copies)
    kit.copies.push(makeCopy(member, LIGHTS[kit.copies.length]));
  kit.copies.forEach((copy, i) => {
    const p = MOVES[key].pose(t, { place: i + 1 });
    const [x, y, z, yaw] = p.root;
    strike(copy, { ...p, root: [x, y + (ground?.level(x, z) ?? 0), z, yaw] }, t);
    for (const side of SIDES) showHand(copy, side, p[`hand${side}`] ?? 'rest');
  });
}
// Draws the contractor after the ceiling in emote-dev-effects.js, which then hides them.
function drawLate(member, late) {
  const { emoteKit: kit, figure } = member;
  if (!!kit.late === late) return;
  kit.late = late;
  for (const child of figure.children)
    if (child !== kit.floor) child.traverse(part => (part.renderOrder += late ? 2 : -2));
}
function showEffects(member, key, t) {
  const { act, emoteKit: kit, figure, ground } = member;
  if (!kit.effects) kit.floor.add((kit.effects = createEffects()).object);
  kit.effects.object.visible = true;
  if (MOVES[key].copies) poseCopies(member, key, t);
  const { shake, roof = false } = kit.effects.show(key, t, {
    head: figure.worldToLocal(figure.joints.head.getWorldPosition(helmet)),
    feet: kit.stage.position.y,
    stage: kit.stage,
    copies: kit.copies ?? [],
    ground,
    label: member.label,
  });
  drawLate(member, roof);
  act.shake = calm ? 0 : shake;
}
function hideEffects(member) {
  const { act, emoteKit: kit } = member;
  if (!kit.effects) return;
  kit.effects.object.visible = false;
  for (const { figure } of kit.copies ?? []) figure.visible = false;
  drawLate(member, false);
  if (act) act.shake = 0;
}

// How high the ground around a contractor is, for light that lies on it. It is measured once,
// and again when they have moved or turned.
const AROUND = { half: 8, cells: 24, most: 0.6 }; // Metres, squares along a side, metres.
const spot = v3();
function groundAround(member, player, world, { up, ahead, left }) {
  if (!player.emote || !MOVES[player.emote.key]?.effects) return;
  const was = member.ground;
  if (was?.ahead.dot(ahead) > 0.995 && was.up.distanceToSquared(up) * world.radius ** 2 < 0.01) return;
  const { half, cells, most } = AROUND;
  const here = world.radius + walkingHeight(world, player.p) + (player.altitude || 0);
  const wide = cells + 1;
  const heights = new Float32Array(wide * wide);
  // On a roof there is nothing round about to lie on.
  if (!(player.altitude > 0.05))
    for (let i = 0; i < heights.length; i++) {
      const [x, z] = [i % wide, Math.floor(i / wide)].map(n => (n / cells) * 2 * half - half);
      spot
        .copy(up)
        .addScaledVector(left, x / here)
        .addScaledVector(ahead, z / here)
        .normalize();
      const high = (world.radius + walkingHeight(world, spot.toArray())) * spot.dot(up) - here;
      heights[i] = clamp(high, -most, most);
    }
  const at = (x, z) => heights[z * wide + x];
  const level = (x, z) => {
    const [a, b] = [x, z].map(n => clamp(((n + half) / (2 * half)) * cells, 0, cells - 0.001));
    const [i, k] = [Math.floor(a), Math.floor(b)];
    return mix(mix(at(i, k), at(i + 1, k), a - i), mix(at(i, k + 1), at(i + 1, k + 1), a - i), b - k);
  };
  member.ground = { level, up: up.clone(), ahead: ahead.clone() };
}

/* Two at once */

const gap = v3(),
  flat = v3(),
  across = v3();
// Where the one they are emoting with is, from a contractor at `up` who looks `ahead`. What
// was seen last is kept, so that somebody who leaves halfway does not spoil it.
export function besideOf(member, player, players, world, { up, ahead, left }) {
  groundAround(member, player, world, { up, ahead, left });
  const other = player.emote?.with == null ? null : players.find(p => p.id === player.emote.with);
  if (!player.emote || (player.emote.with == null && member.beside)) member.beside = null;
  if (!other) return;
  const p = other.shown?.p ?? other.p;
  gap.fromArray(p).sub(up).multiplyScalar(world.radius);
  const rise =
    walkingHeight(world, p) + other.altitude - walkingHeight(world, player.p) - (player.altitude || 0);
  flat.fromArray(other.forward);
  across.copy(left);
  member.beside = {
    beside: [gap.dot(left), clamp(rise, -0.8, 0.8), gap.dot(ahead)],
    heading: atan2(flat.dot(across), flat.dot(ahead)),
  };
}
