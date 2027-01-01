// Every tool a contractor can hold. The business end is at the origin and the handle
// runs along +Z to the hand. `grip` is where the hand is, in metres.
import * as T from 'three';
import { CONTROLLER, MONITOR } from '../data/kit.js';
import { HOLDS, STYLES } from '../data/motion.js';
import { grip as fist, toothbrush } from './cast.js';
import { Form, stand } from './form.js';
import { BLUE, box, DARK, GLOW, mk, RUST, STEEL, WHITE, YEL } from './models.js';
import { createHose } from './hose.js';
import { dye } from './suits.js';
import { alongCable, ball, bar, block, bolt, cable, drum, loop, tufts, turned } from './tool-shapes.js';

const { PI, cos, max, min, sin } = Math;
const TAU = 2 * PI;
const STRAW = 0xc9a468;
const WOOD = 0xb98a5c;
const GLASS = 0x18303f;
const COPPER = 0xe97c39;
const RUBBER = 0x4a4448; // The raised part of a grip.
const BRIGHT = 0xcad6e5; // Steel worn shiny by the job.
const BLACK = 0x000000;
const LAMP = 0xffffff;
const HEAT = { emissive: 0xff5717, emissiveIntensity: 2 };
const AMBER = { emissive: 0xffa02e, emissiveIntensity: 1.6 };
const GREEN = { emissive: 0x5effac, emissiveIntensity: 1.1 };
const RED = { emissive: 0xff3a1c, emissiveIntensity: 2.2 };
export const AXIS = 0.05; // Height of the handle.
const SIDES = [-1, 1];
const times = (n, make) => Array.from({ length: n }, (_, i) => make(i));

// Light or flame that hangs in the air in front of a tool. tool-motion.js sizes it.
const haze = (color, opacity) =>
  new T.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: T.AdditiveBlending,
    toneMapped: false,
  });
const FLAME = haze(0xff7a2c, 0.5);
const FLAME_HEART = haze(0xffe2a8, 0.6);

function kitOf(g) {
  const h = (g.head = new T.Group());
  g.add(h);
  const kit = {
    h,
    // A piece that moves by itself. What is put in it keeps the coordinates of `to`, and
    // turns about `pivot`. See tool-motion.js, which also dims and brightens the lit ones.
    part(name, pivot = [0, 0, 0], { lit = false, to = h } = {}) {
      const group = new T.Group();
      Object.assign(group.userData, { pivot, lit });
      to.add(group);
      (g.moving ??= new Map()).set(name, group);
      return group;
    },
    // A tongue of flame from a nozzle, pointing ahead or down.
    flare(name, at, r, long, down = false) {
      const group = kit.part(name, at);
      for (const [share, paint] of [
        [1, FLAME],
        [0.55, FLAME_HEART],
      ]) {
        const cone = new T.ConeGeometry(r * share, long * share, 12, 1, true);
        cone.translate(0, (long * share) / 2, 0);
        cone.rotateX(down ? PI : -PI / 2);
        mk(group, cone, paint, ...at);
      }
      return group;
    },
    // A part from the lathe, on the line of the handle.
    turn: (color, profile, { sides, light, x = 0, y = AXIS, z = 0, to = h } = {}) =>
      mk(to, turned(profile, sides), color, x, y, z, light),
    rod: (r, length, color, z = 0, y = AXIS, x = 0) => mk(g, drum(r, r, length), color, x, y, z),
    ring: (r, t, color, z, light, to = h) => mk(to, loop(r, t), color, 0, AXIS, z, light),
    // A clamp around a pipe, with its screw on top.
    clamp(r, z, color = STEEL, y = AXIS) {
      kit.turn(color, bandOf(r, 0.03), { y, z: z - 0.015, to: g });
      mk(g, box(0.02, 0.016, 0.022), color, 0, y + r + 0.01, z);
      mk(g, bolt(0.006, 'x'), DARK, 0.01, y + r + 0.011, z);
    },
    // A wrapped grip with finger ridges and a pommel, where the hand goes. It is no
    // thicker than a glove can close around.
    handle(z, r = 0.032, length = 0.26) {
      r = min(r, 0.028 / viewScale(null, z));
      g.thick = r + 0.004;
      const [from, to] = [z - length / 2, z + length / 2];
      const at = { sides: 16, to: g };
      kit.turn(
        DARK,
        [
          [0, from],
          [r, from],
          [r, to],
          [0, to],
        ],
        at,
      );
      const ridges = Math.round(length / 0.034);
      const step = (length - 0.03) / ridges;
      for (let i = 0; i < ridges; i++) {
        const near = from + 0.018 + i * step;
        const far = near + step * 0.62;
        kit.turn(
          RUBBER,
          [
            [r - 0.001, near],
            [r + 0.004, near + 0.005],
            [r + 0.004, far - 0.005],
            [r - 0.001, far],
          ],
          at,
        );
      }
      // A guard in front of the thumb.
      kit.turn(
        STEEL,
        [
          [r - 0.002, from - 0.02],
          [r + 0.004, from - 0.018],
          [r + 0.009, from - 0.004],
          [r + 0.009, from + 0.004],
          [r, from + 0.008],
        ],
        at,
      );
      kit.turn(
        STEEL,
        [
          [0, to - 0.004],
          [r + 0.004, to - 0.004],
          [r + 0.01, to + 0.002],
          [r + 0.01, to + 0.014],
          [r + 0.003, to + 0.024],
          [0, to + 0.025],
        ],
        at,
      );
      mk(g, loop(0.013, 0.003, 14), STEEL, 0, AXIS, to + 0.034).rotation.y = PI / 2;
    },
  };
  return kit;
}
// A flat band with rounded edges that sits just outside a radius.
const bandOf = (r, wide, thick = 0.006) => [
  [r - 0.002, 0],
  [r + thick, wide * 0.15],
  [r + thick, wide * 0.85],
  [r - 0.002, wide],
];
// Paint chevrons, for anything that could take a hand off.
function hazard(to, x, y, z, wide, tall, turn = 0) {
  const plate = new T.Group();
  plate.position.set(x, y, z);
  plate.rotation.y = turn;
  to.add(plate);
  mk(plate, box(wide, tall, 0.004), YEL);
  const n = Math.round(wide / (tall * 0.9));
  for (let i = 0; i < n; i++)
    mk(plate, box(tall * 0.36, tall * 1.05, 0.005), DARK, ((i + 0.5) / n - 0.5) * wide * 0.86).rotation.z =
      -0.5;
  return plate;
}
// A maker's label: a pale plate, a stripe and two lines nobody reads.
function label(to, x, y, z, wide = 0.07, tilt = 0) {
  const plate = new T.Group();
  plate.position.set(x, y, z);
  plate.rotation.x = tilt;
  to.add(plate);
  mk(plate, box(wide, 0.003, wide * 0.5), WHITE);
  mk(plate, box(wide * 0.94, 0.004, wide * 0.13), RUST, 0, 0.0005, -wide * 0.15);
  for (const [k, long] of [
    [0.02, 0.7],
    [0.14, 0.46],
  ])
    mk(plate, box(wide * long, 0.004, wide * 0.05), DARK, (-wide * (0.86 - long)) / 2, 0.0005, wide * k);
}

// Long tools are drawn smaller, or they would fill the view. The hands never are.
const HAND = 0.92;
export const viewScale = (id, reach) =>
  reach > 2 ? 0.5 : id === 21 || id === 25 ? 0.68 : id === 0 || id === 1 ? 1 : 0.83;

// The first-person hands: the right one at the end of the handle with the thumb towards
// the business end. Anything long gets the left hand too, further up and from below.
function addHands(g, id, z, r) {
  const big = HAND / viewScale(id, z);
  // An arm that only comes in to pull something, held where it pulls. See tool-motion.js.
  const helper = (name, elbow, way, back, r) => {
    const f = new Form();
    fist(
      f,
      [0, 0, 0],
      way,
      elbow.map(v => v * big),
      back,
      { side: 'left', scale: big, exact: true, r },
    );
    const arm = stand(f);
    arm.userData.hand = true;
    const group = new T.Group();
    Object.assign(group.userData, { pivot: [0, 0, 0] });
    group.add(arm);
    g.add(group);
    g.moving.set(name, group);
  };
  if (id === 20) helper('cordArm', [-0.5, -0.4, -0.34], [1, 0, 0], [0, 0.5, 0.8], 0.012);
  if (id === 21) helper('pinArm', [-0.4, -0.3, -0.6], [0, 1, 0], [-0.5, 0, 0.87], 0.006);
  const f = new Form();
  // Form axes: x is right, y is ahead and z is up. A tool's own +z runs back to the hand.
  const put = (at, side, elbow, back, { way = 1, ...more }) => {
    const from = [0, -at, AXIS];
    fist(
      f,
      from,
      [0, way, 0],
      from.map((v, k) => v + elbow[k] * big),
      back,
      {
        side,
        scale: big,
        exact: true,
        ...more,
      },
    );
  };
  if (SCREENS[id]) {
    for (const k of [1, -1]) {
      const { at, up } = sideOf(id, SCREEN.own, k);
      const elbow = new T.Vector3(0.2 * k, -0.42, -0.28);
      // The fingers go round behind, and the back of the hand faces outwards.
      const across = elbow.clone().addScaledVector(up, -elbow.dot(up)).negate();
      const back = up.clone().cross(across).multiplyScalar(-k);
      fist(
        f,
        at,
        up.toArray(),
        at.map((v, i) => v + elbow.getComponent(i) * big),
        back.toArray(),
        {
          side: k > 0 ? 'right' : 'left',
          scale: big,
          exact: true,
          r: 0.048,
          lean: 0.5,
        },
      );
    }
  } else put(z, 'right', [0.17, -0.42, -0.17], [0.8, 0, 0.6], { r, lean: 0.72 });
  // A pole is held from above, with the thumb back towards the player, as anyone sweeps.
  if (z > 2) put(z - 0.62, 'left', [-0.46, -0.49, -0.41], [-0.5, 0, 0.87], { r: 0.028, lean: 0.2, way: -1 });
  // A heavy barrel rests in the palm instead.
  const support = SUPPORT[id];
  if (support) put(support[0], 'left', [-0.5, -0.47, -0.42], [0.45, 0, -0.9], { r: support[1], lean: 0.25 });
  const arms = stand(f);
  arms.userData.hand = true;
  g.add(arms);
}
// The handheld screens, held by both sides in every view: how far out the gloves go and how
// far up, in the axes of the screen. A whole contractor carries one a little smaller.
const SCREENS = { [MONITOR]: [0.262, -0.03], [CONTROLLER]: [0.25, -0.06] };
const SCREEN = {
  own: { scale: 1, tip: -0.5, behind: 0.022 },
  crew: { scale: 0.8, tip: -0.75, behind: 0.008 },
};
export const isScreen = id => !!SCREENS[id];
function holdScreen(g, screen, crew) {
  const { scale, tip } = crew ? SCREEN.crew : SCREEN.own;
  screen.position.set(0, AXIS, 0);
  screen.rotation.x = tip;
  screen.scale.setScalar(scale);
  return 0.01;
}
// Where the glove on one side closes, and the way its thumb points, in the axes of a Form.
function sideOf(id, { scale, tip, behind: z }, k) {
  const [x, y] = SCREENS[id].map(n => n * scale);
  const up = new T.Vector3(0, -sin(tip), cos(tip));
  return { at: [k * x, y * up.y + z * up.z, AXIS + y * up.z - z * up.y], up };
}
// How a tool of this length is held when the whole contractor can be seen. See HOLDS.
export const holdOf = (id, long) => {
  if (SCREENS[id]) return 'screen';
  if (id === 'hammer' || SWUNG.has(id)) return 'swung';
  if (long > 1.9) return 'long';
  if (STYLES[id] === 'vac') return 'aimed';
  return long > 0.6 ? 'mid' : 'short';
};
const UP = new T.Vector3(0, 1, 0);
const spun = new T.Quaternion();
const axisX = new T.Vector3(1, 0, 0);
// The turn of a held tool, in the contractor's axes. It never flips, even straight up.
export function aimTool(q, yaw, down, tilt = 0) {
  q.setFromAxisAngle(UP, yaw).multiply(spun.setFromAxisAngle(axisX, down));
  q.multiply(spun.setFromAxisAngle(UP, PI));
  return tilt ? q.premultiply(spun.setFromAxisAngle(TO_BACK, tilt)) : q;
}
const TO_BACK = new T.Vector3(0, 0, 1);

// Fists for the crew and the outside camera: only the gloves, closed around the handle. They
// belong to the tool, so they can never slip or turn on it, and pose.js brings each arm to
// its wrist. `holds` says where that is, in the tool's axes.
const GLOVE = 0.98; // The size of the figure's own hands.
const NEAR = { 15: 1.05, 17: 0.56 }; // Where the left fist goes, where first person is too far.
function addFists(g, id, z, r, down) {
  const hold = HOLDS[holdOf(id, z)];
  const nominal = aimTool(new T.Quaternion(), hold.work.yaw, down ?? hold.work.down ?? 0.5).invert();
  g.gloves = {};
  g.holds = {};
  // `at` and `line` are in the axes of a Form, and the thumb points along the line.
  const put = (side, at, r, line = new T.Vector3(0, hold.thumb[side], 0)) => {
    const out = side === 'R' ? -1 : 1;
    const arm = new T.Vector3(...hold.arms[side]).normalize().applyQuaternion(nominal);
    // From the tool's axes to those of a Form.
    arm.set(arm.x, -arm.z, arm.y);
    const lean = max(-0.1, min(r > 0.02 ? 0.7 : 0.9, Math.asin(-arm.dot(line))));
    const across = arm.addScaledVector(line, -arm.dot(line)).normalize().negate();
    const back = line.clone().cross(across).multiplyScalar(out);
    const f = new Form();
    const { matrix } = fist(f, at, line.toArray(), null, back.toArray(), {
      side: side === 'R' ? 'right' : 'left',
      scale: GLOVE,
      exact: true,
      r,
      lean,
    });
    const [thumb, fingers] = [0, 1].map(k => new T.Vector3().setFromMatrixColumn(matrix, k).normalize());
    const wrist = new T.Vector3().setFromMatrixPosition(matrix);
    // The joint, so a bent wrist has no gap in it.
    f.blob(dye('glove', 'white'), wrist.toArray(), 0.041, 0, 0, 2);
    const own = v => new T.Vector3(v.x, v.z, -v.y);
    g.holds[side] = { wrist: own(wrist), arm: own(fingers).negate(), thumb: own(thumb).multiplyScalar(out) };
    const glove = (g.gloves[side] = stand(f));
    glove.userData.hand = true;
    g.add(glove);
  };
  if (SCREENS[id]) {
    for (const [side, k] of [
      ['R', 1],
      ['L', -1],
    ]) {
      const { at, up } = sideOf(id, SCREEN.crew, k);
      put(side, at, 0.033, up);
    }
    return;
  }
  const along = at => [0, -at, AXIS];
  put('R', along(z), r);
  if (hold.second) put('L', along(z - hold.second), 0.028);
  else if (SUPPORT[id]) put('L', along(NEAR[id] ?? SUPPORT[id][0]), SUPPORT[id][1]);
}

// Floor tools are made flat, for looking along. Held by a pole the neck has to bend, or the
// head would stand on its edge. `low` is the lowest corner. Returns how the pole must lie for
// the head to be flat on the ground, and how high the fist is then.
const FIST = 1; // Metres above the ground.
const SUNK = 0.03;
const NECK = { brush: [0.15, 0.5], wide: [0.3, 0.66] };
const fallOff = t => 1 - t * t * (3 - 2 * t);
function bendNeck(g, [from, to], long) {
  // What moves by itself has been taken off already, and may hang lower than the rest.
  let low = min(0, g.lowest ?? 0);
  const meshes = [];
  g.updateMatrixWorld(true);
  g.traverse(part => part.isMesh && meshes.push(part));
  for (const part of meshes) {
    // A part that had nothing to be joined to still has a place of its own.
    part.geometry = part.geometry.clone().applyMatrix4(part.matrixWorld);
    part.position.set(0, 0, 0);
    part.quaternion.identity();
    part.scale.set(1, 1, 1);
    g.add(part);
    part.geometry.computeBoundingBox();
    low = min(low, part.geometry.boundingBox.min.y);
  }
  const STEPS = 24;
  const step = (to - from) / STEPS;
  const base = AXIS - low - SUNK;
  const height = angle => {
    let y = base + (long - to) * sin(angle);
    for (let i = 0; i < STEPS; i++) y += step * sin(angle * (1 - fallOff((i + 0.5) / STEPS)));
    return y;
  };
  let [a, b] = [0, 1.2];
  for (let i = 0; i < 30; i++) height((a + b) / 2) < FIST ? (a = (a + b) / 2) : (b = (a + b) / 2);
  // The middle line of the neck, from the pole back to the head.
  const line = [[AXIS, to]];
  for (let i = STEPS - 1; i >= 0; i--) {
    const turn = a * fallOff((i + 0.5) / STEPS);
    const [y, z] = line[0];
    line.unshift([y + step * sin(turn), z - step * cos(turn)]);
  }
  const at = new T.Vector3(),
    normal = new T.Vector3();
  for (const { geometry } of meshes) {
    const { position, normal: normals } = geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      at.fromBufferAttribute(position, i);
      if (at.z >= to) continue;
      const share = max(0, (at.z - from) / (to - from));
      const k = min(STEPS - 1, Math.floor(share * STEPS));
      const part = share * STEPS - k;
      const [y, z] = [0, 1].map(n => line[k][n] + (line[k + 1][n] - line[k][n]) * part);
      const turn = a * fallOff(share);
      const along = at.z < from ? at.z - from : 0;
      const up = at.y - AXIS;
      position.setXYZ(
        i,
        at.x,
        y + up * cos(turn) - along * sin(turn),
        z + up * sin(turn) + along * cos(turn),
      );
      normal.fromBufferAttribute(normals, i).applyAxisAngle(axisX, turn);
      normals.setXYZ(i, normal.x, normal.y, normal.z);
    }
    geometry.computeBoundingSphere();
    geometry.computeBoundingBox();
  }
  // Where the head has gone, for the parts that are put back on it.
  const [y, z] = line[0];
  const head = new T.Matrix4().makeTranslation(0, y, z).multiply(new T.Matrix4().makeRotationX(a));
  head.multiply(new T.Matrix4().makeTranslation(0, -AXIS, -from));
  return { down: a, height: height(a), long: long - (from + to) / 2, head };
}
const HOSED = new Set([7, 11, 14, 15, 19]);
// Once the parts have been joined into one mesh.
export function finishCrewTool(g, id) {
  const neck = id === 2 || id === 3 ? NECK.brush : [5, 6, 10, 13, 18].includes(id) ? NECK.wide : null;
  if (neck) g.floor = bendNeck(g, neck, g.grip);
  // The breaker hangs in a joint instead, so that it is always level.
  else if (g.level) g.floor = { down: 0, height: JOINT[1] - SUNK, long: g.grip - JOINT[2] - 0.05 };
  if (HOSED.has(id)) {
    g.hose = createHose();
    g.add(g.hose.model);
  }
  addFists(
    g,
    id,
    g.grip,
    g.thick ?? 0.012,
    g.floor && Math.asin(sin(g.floor.down) + (FIST - g.floor.height) / g.floor.long),
  );
}
// Where the hose leaves a vac, and which way.
export const SOCKET = { at: [0.07, 0.2, 0.57], way: [0.68, 0, 0.73] };
// The middle of the breaker's joint, from the middle of its disc.
const JOINT = [0, 0.47, 0.25];

// Where the left hand holds the heavy ones, and how thick they are there.
const SUPPORT = {
  7: [0.62, 0.062],
  11: [0.62, 0.062],
  14: [0.62, 0.062],
  15: [0.95, 0.062],
  17: [0.42, 0.06],
  19: [0.62, 0.062],
};

/* ---------- Brushes ---------- */

// A wooden pole, a little thicker in the middle, with painted ends.
function woodenPole(g, { turn, clamp }, from, to, trim) {
  const long = to - from;
  turn(
    WOOD,
    [0, 0.1, 0.35, 0.65, 0.9, 1].map((t, i) => [
      [0.0235, 0.0245, 0.0262, 0.0262, 0.0252, 0.0245][i],
      from + t * long,
    ]),
    { sides: 14, to: g },
  );
  turn(trim, bandOf(0.0245, 0.13, 0.004), { z: from + 0.3, to: g });
  for (const z of [from + 0.45, from + 0.475]) turn(WHITE, bandOf(0.025, 0.012, 0.0025), { z, to: g });
  turn(trim, bandOf(0.0255, 0.05, 0.003), { z: to - 0.5, to: g });
  clamp(0.026, from + 0.27);
}
// A steel pole in two lengths, with a twist lock where they meet.
function steelPole(g, { turn, rod }, from, to, trim, r = 0.034) {
  const joint = from + (to - from) * 0.45;
  rod(r * 0.8, joint - from + 0.02, BRIGHT, from);
  rod(r, to - joint, STEEL, joint);
  turn(
    trim,
    [
      [r * 0.8, 0],
      [r + 0.006, 0.02],
      [r + 0.012, 0.035],
      [r + 0.012, 0.1],
      [r + 0.002, 0.115],
    ],
    { z: joint - 0.05, to: g },
  );
  for (const k of times(10, i => i)) {
    const a = (TAU * k) / 10;
    const rib = mk(
      g,
      box(0.008, 0.006, 0.052),
      DARK,
      sin(a) * (r + 0.013),
      AXIS + cos(a) * (r + 0.013),
      joint + 0.018,
    );
    rib.rotation.z = -a;
  }
  // Marks along the inner tube, to set the length by.
  for (let z = from + 0.18; z < joint - 0.08; z += 0.06)
    turn(DARK, bandOf(r * 0.8, 0.005, 0.0012), { z, to: g });
}

function brushOf(g, kit, id) {
  const { h, turn, handle } = kit;
  if (id === 0) {
    const f = new Form();
    // The back half of the handle sits in the hand; the bristles are at the origin.
    toothbrush(f, [0, -0.34, AXIS], [0, 1, 0], [0, 0, 1], 1.5);
    g.add(stand(f));
    return 0.36;
  }
  if (id === 1) {
    // A floor brush from any cupboard: a rubber bumper, a painted block and a wooden back.
    mk(h, block(0.374, 0.026, 0.184, { round: 0.36 }), DARK, 0, 0.066);
    mk(h, block(0.36, 0.05, 0.17, { round: 0.36 }), RUST, 0, 0.096);
    mk(h, block(0.3, 0.03, 0.118, { round: 0.4, top: [0.94, 0.86] }), YEL, 0, 0.134);
    for (const x of SIDES) for (const z of SIDES) mk(h, bolt(0.009), STEEL, x * 0.125, 0.148, z * 0.032);
    label(h, -0.085, 0.15, 0, 0.06);
    const bed = { width: 0.34, depth: 0.14, columns: 16, rows: 6, top: 0.06, tall: 0.12, thick: 0.46 };
    mk(
      h,
      tufts(bed, (i, j) => j > 0 && j < 5),
      STRAW,
    );
    mk(
      h,
      tufts(bed, (i, j) => j === 0 || j === 5),
      YEL,
    );
    // The handle comes up out of the block on a bent iron.
    mk(h, block(0.075, 0.022, 0.085), STEEL, 0, 0.154, 0.034);
    mk(
      h,
      bar(
        [
          [0, 0.158, 0.02],
          [0, 0.156, 0.07],
          [0, 0.11, 0.13],
          [0, AXIS + 0.012, 0.19],
          [0, AXIS, 0.25],
        ],
        [0.017, 0.014],
        { sides: 10 },
      ),
      STEEL,
    );
    for (const x of SIDES) mk(h, bolt(0.007), DARK, x * 0.024, 0.165, 0.034);
    turn(
      RUST,
      [
        [0.012, 0.19],
        [0.026, 0.205],
        [0.029, 0.23],
        [0.027, 0.262],
      ],
      { to: g },
    );
    turn(
      WOOD,
      [
        [0.024, 0.25],
        [0.028, 0.29],
        [0.026, 0.33],
      ],
      { to: g },
    );
    handle(0.42, 0.034, 0.24);
    return 0.42;
  }
  const wide = id === 3;
  const w = wide ? 1.7 : 0.95;
  const trim = wide ? BLUE : RUST;
  mk(h, block(w, 0.066, 0.15, { round: 0.3 }), trim, 0, 0.142);
  mk(h, block(w + 0.014, 0.022, 0.164, { round: 0.3 }), DARK, 0, 0.108);
  mk(h, block(w * 0.97, 0.02, 0.09, { round: 0.4 }), WHITE, 0, 0.183);
  const bed = {
    width: w * 0.985,
    depth: 0.12,
    columns: wide ? 62 : 34,
    rows: 5,
    top: 0.105,
    tall: 0.125,
    thick: 0.46,
    splay: 0.14,
  };
  mk(
    h,
    tufts(bed, (i, j) => j > 0 && j < 4),
    wide ? 0x6f9cc0 : STRAW,
  );
  mk(
    h,
    tufts(bed, (i, j) => j === 0 || j === 4),
    wide ? WHITE : YEL,
  );
  // End caps take the knocks from table legs and boulders.
  for (const s of SIDES) {
    mk(h, block(0.05, 0.088, 0.172, { round: 0.42 }), DARK, s * (w / 2 - 0.012), 0.146);
    mk(h, bolt(0.01, 'x'), STEEL, s * (w / 2 + 0.012), 0.146).rotation.y = s < 0 ? PI : 0;
    for (const x of [0.2, 0.4]) mk(h, bolt(0.009), STEEL, s * w * x, 0.193);
  }
  if (wide) {
    // Three sections, hinged so that it gives before the contractor does.
    for (const s of SIDES) {
      mk(h, block(0.07, 0.014, 0.13), STEEL, s * 0.29, 0.199);
      mk(h, drum(0.013, 0.013, 0.12, { sides: 10 }), BRIGHT, s * 0.29, 0.21, -0.06);
      for (const x of SIDES) mk(h, bolt(0.007), DARK, s * 0.29 + x * 0.024, 0.206, 0.03);
      mk(
        h,
        bar(
          [
            [s * 0.36, 0.2, 0],
            [s * 0.78, 0.2, 0],
          ],
          [0.012, 0.01],
          { sides: 8 },
        ),
        STEEL,
      );
    }
  }
  label(h, w * 0.3, 0.194, 0, 0.09);
  // The socket, the stays and a wing nut.
  mk(h, block(0.15, 0.022, 0.12), STEEL, 0, 0.2, 0.02);
  mk(
    h,
    bar(
      [
        [0, 0.205, 0],
        [0, 0.195, 0.06],
        [0, 0.13, 0.13],
        [0, AXIS + 0.01, 0.2],
        [0, AXIS, 0.29],
      ],
      [0.034, 0.03],
      { sides: 14 },
    ),
    STEEL,
  );
  for (const s of SIDES) {
    mk(
      h,
      bar(
        [
          [s * 0.32, 0.196, 0.03],
          [s * 0.2, 0.15, 0.17],
          [s * 0.03, 0.06, 0.4],
        ],
        0.0085,
        { sides: 8 },
      ),
      STEEL,
    );
    mk(h, bolt(0.012), DARK, s * 0.32, 0.196, 0.028);
    mk(h, bolt(0.008), DARK, s * 0.055, 0.21, 0.055);
    mk(g, block(0.03, 0.026, 0.008), YEL, s * 0.021, AXIS + 0.052, 0.27).rotation.z = s * 0.5;
  }
  mk(g, drum(0.008, 0.008, 0.024, { sides: 10, axis: 'y' }), STEEL, 0, AXIS + 0.026, 0.27);
  if (wide) steelPole(g, kit, 0.24, 2.18, BLUE, 0.03);
  else woodenPole(g, kit, 0.22, 2.18, RUST);
  handle(2.25, 0.032, 0.3);
  return 2.25;
}

/* ---------- Wide heads on a pole ---------- */

// A box on the pole with a screen, two buttons and a cable down to the head.
function controlBox(g, z, trim, light) {
  mk(g, block(0.088, 0.094, 0.23), WHITE, 0, 0.115, z);
  mk(g, block(0.094, 0.02, 0.238), trim, 0, 0.078, z);
  for (const d of [-0.075, 0.075]) mk(g, turned(bandOf(0.036, 0.024)), DARK, 0, AXIS, z + d - 0.012);
  mk(g, block(0.066, 0.01, 0.1), DARK, 0, 0.163, z - 0.035);
  mk(g, box(0.056, 0.008, 0.086), GLASS, 0, 0.166, z - 0.035);
  for (const [k, long] of [0.04, 0.028, 0.036].entries())
    mk(g, box(long, 0.004, 0.008), LAMP, (long - 0.044) / 2, 0.1705, z - 0.06 + k * 0.022, light);
  for (const [k, color] of [RUST, YEL].entries())
    mk(g, drum(0.011, 0.01, 0.012, { sides: 10, axis: 'y' }), color, k ? 0.02 : -0.02, 0.16, z + 0.055);
  mk(g, box(0.05, 0.006, 0.01), DARK, 0, 0.162, z + 0.085);
  for (const s of SIDES)
    for (const k of times(4, i => i))
      mk(g, box(0.004, 0.034, 0.008), DARK, s * 0.0445, 0.122, z - 0.03 + k * 0.018);
  mk(
    g,
    cable(
      [
        [0.03, 0.1, z - 0.11],
        [0.055, 0.075, z - 0.24],
        [0.05, 0.05, z - 0.6],
        [0.055, 0.06, z - 1],
        [0.09, 0.12, 0.26],
      ],
      0.007,
      24,
      6,
    ),
    DARK,
  );
  for (const at of [z - 0.42, z - 0.8]) mk(g, turned(bandOf(0.034, 0.012, 0.022), 12), DARK, 0.014, AXIS, at);
}

function wideHead(g, kit, id) {
  const { h, handle } = kit;
  const n = id === 5 ? 7 : 11;
  const trim = id === 10 ? YEL : id === 13 ? BLUE : RUST;
  const light = id === 18 ? HEAT : GLOW;
  const w = n * 0.145;
  mk(h, block(w, 0.12, 0.2, { round: 0.22 }), trim, 0, 0.115);
  mk(h, block(w + 0.02, 0.036, 0.216, { round: 0.22 }), WHITE, 0, 0.186);
  mk(h, block(w * 0.9, 0.014, 0.05), DARK, 0, 0.206, -0.055);
  for (const s of SIDES) {
    // Rubber cheeks, each on two bolts.
    mk(h, block(0.056, 0.19, 0.25, { round: 0.42 }), DARK, s * (w / 2 + 0.018), 0.092);
    mk(h, block(0.02, 0.11, 0.15), trim, s * (w / 2 + 0.043), 0.095);
    for (const z of SIDES)
      mk(h, bolt(0.013, 'x'), STEEL, s * (w / 2 + 0.05), 0.1, z * 0.045).rotation.y = s < 0 ? PI : 0;
    for (const x of [0.2, 0.44])
      for (const z of [-0.09, 0.09]) mk(h, bolt(0.009), STEEL, s * w * x, 0.202, z);
    // A lamp in a socket on each side.
    mk(h, block(0.075, 0.016, 0.065), STEEL, s * w * 0.33, 0.208, 0.03);
    mk(h, block(0.052, 0.018, 0.042), LAMP, s * w * 0.33, 0.216, 0.03, light);
  }
  if (id === 10 || id === 18) for (const s of SIDES) hazard(h, s * w * 0.3, 0.125, 0.101, w * 0.26, 0.05);
  // The drive, with cooling fins and a cap.
  mk(h, block(0.29, 0.19, 0.29), DARK, 0, 0.135, 0.12);
  mk(h, block(0.2, 0.05, 0.19), trim, 0, 0.25, 0.11);
  for (const k of times(5, i => i)) {
    for (const s of SIDES) mk(h, block(0.026, 0.13, 0.016), STEEL, s * 0.15, 0.145, 0.045 + k * 0.037);
    if (k < 4) mk(h, box(0.13, 0.006, 0.013), DARK, 0, 0.277, 0.065 + k * 0.03);
  }
  mk(h, drum(0.03, 0.026, 0.03, { sides: 12, axis: 'y' }), STEEL, 0.1, 0.225, 0.215);
  label(h, -0.075, 0.232, 0.225, 0.075);
  mk(
    h,
    turned([
      [0.075, 0],
      [0.075, 0.03],
      [0.05, 0.055],
      [0.045, 0.1],
      [0, 0.1],
    ]),
    STEEL,
    0,
    AXIS + 0.02,
    0.25,
  );

  // Tines and chisels work in two sets, turn about. The magnets are all one roller.
  const sets = id === 5 || id === 10 ? times(2, k => kit.part(`set${k}`, [0, 0.08, -0.1])) : null;
  const roller = id === 6 ? kit.part('roller', [0, -0.012, -0.05]) : null;
  const lamps =
    id === 13 || id === 18 ? times(3, k => kit.part(`lamps${k}`, [0, 0, 0], { lit: true })) : null;
  for (const k of times(n, i => i)) {
    const x = (k - (n - 1) / 2) * 0.145;
    const works = sets?.[k % 2] ?? h;
    if (id === 5) {
      // Sprung tines, with a magnet on the end of each.
      mk(h, block(0.07, 0.05, 0.06), DARK, x, 0.075, -0.115);
      mk(
        works,
        bar(
          [
            [x, 0.08, -0.1],
            [x, 0.088, -0.2],
            [x, 0.07, -0.3],
            [x, 0.02, -0.35],
            [x, -0.05, -0.362],
          ],
          [0.018, 0.009],
          { sides: 8 },
        ),
        STEEL,
      );
      for (const z of [0, 1, 2]) mk(works, loop(0.02, 0.005, 12), BRIGHT, x, 0.086, -0.145 - z * 0.013);
      mk(works, block(0.052, 0.1, 0.05), RUST, x, -0.04, -0.36);
      mk(works, block(0.056, 0.034, 0.054), BRIGHT, x, -0.098, -0.36);
    } else if (id === 6) {
      // One long roller of magnets, red to blue and back again.
      mk(roller, drum(0.082, 0.082, 0.128, { axis: 'x' }), k % 2 ? BLUE : RUST, x - 0.064, -0.012, -0.05);
      for (const a of times(6, i => (i * TAU) / 6))
        mk(
          roller,
          box(0.12, 0.014, 0.022),
          BRIGHT,
          x,
          -0.012 + 0.082 * cos(a),
          -0.05 + 0.082 * sin(a),
        ).rotation.x = a;
      mk(roller, turned(bandOf(0.082, 0.016, 0.008), 18, 'x'), DARK, x + 0.0645, -0.012, -0.05);
    } else if (id === 10) {
      // Chisels in sockets. The springs forgive the rock, up to a point.
      mk(
        h,
        turned(
          [
            [0, -0.03],
            [0.05, -0.03],
            [0.066, -0.015],
            [0.066, 0.05],
            [0, 0.05],
          ],
          6,
          'y',
        ),
        STEEL,
        x,
        0.005,
        -0.04,
      );
      for (const y of times(3, i => i)) {
        const coil = mk(h, loop(0.046, 0.009, 14), YEL, x, -0.036 - y * 0.021, -0.04);
        coil.rotation.x = PI / 2 + 0.12;
      }
      mk(
        works,
        turned(
          [
            [0.004, -0.225],
            [0.03, -0.17],
            [0.036, -0.12],
            [0.036, -0.02],
            [0, -0.02],
          ],
          6,
          'y',
        ),
        DARK,
        x,
        0,
        -0.04,
      );
      mk(
        works,
        turned(
          [
            [0, -0.232],
            [0.007, -0.228],
            [0.0315, -0.171],
            [0, -0.171],
          ],
          6,
          'y',
        ),
        BRIGHT,
        x,
        0,
        -0.04,
      );
    } else {
      const hot = id === 18;
      // A flared horn for sound, or a burner in a slotted shield for heat.
      const flare = hot
        ? [
            [0.052, -0.14],
            [0.06, -0.135],
            [0.06, -0.02],
            [0.044, 0],
            [0.04, 0.05],
          ]
        : [
            [0.068, -0.14],
            [0.074, -0.136],
            [0.056, -0.09],
            [0.038, -0.03],
            [0.034, 0.05],
          ];
      mk(h, turned(flare, 14, 'y'), hot ? STEEL : BLUE, x, 0, 0);
      mk(
        lamps[k % 3],
        turned(
          [
            [0, -0.118],
            [flare[0][0] - 0.008, -0.118],
            [flare[0][0], -0.14],
          ],
          14,
          'y',
        ),
        LAMP,
        x,
        0,
        0,
        light,
      );
      mk(
        h,
        turned(bandOf(hot ? 0.06 : 0.036, 0.018, 0.007), 14, 'y'),
        hot ? YEL : WHITE,
        x,
        hot ? -0.045 : -0.02,
      );
      if (hot)
        for (const a of times(6, i => (i * TAU) / 6))
          mk(h, box(0.012, 0.045, 0.006), DARK, x + 0.0585 * sin(a), -0.085, 0.0585 * cos(a)).rotation.y = a;
      else
        for (const y of [0.012, 0.03])
          mk(lamps[k % 3], loop(0.037, 0.005, 14), LAMP, x, y, 0, light).rotation.x = PI / 2;
    }
  }
  if (id === 18)
    for (const k of times(n, i => i))
      kit.flare(`flame${k}`, [(k - (n - 1) / 2) * 0.145, -0.13, 0], 0.045, 0.16, true);
  if (id === 6)
    mk(
      h,
      bar(
        [
          [-w / 2, 0.06, -0.16],
          [w / 2, 0.06, -0.16],
        ],
        0.012,
        { sides: 8 },
      ),
      STEEL,
    );
  if (id === 13 || id === 18)
    mk(
      h,
      cable(
        [
          [-w * 0.42, 0.16, -0.115],
          [-w * 0.15, 0.13, -0.125],
          [w * 0.15, 0.13, -0.125],
          [w * 0.42, 0.16, -0.115],
        ],
        0.011,
      ),
      id === 18 ? COPPER : DARK,
    );
  steelPole(g, kit, 0.3, 2.04, trim, 0.036);
  controlBox(g, 1.5, trim, id === 18 ? HEAT : GREEN);
  handle(2.13, 0.04, 0.36);
  return 2.13;
}

/* ---------- Vacuums ---------- */

// The end that faces the holder: a little screen with a level on it, and a status lamp.
function readout(to, y, z, wide, tall, light, level = 0.7) {
  mk(to, block(wide, 0.014, tall, { round: 0.2 }), DARK, 0, y, z).rotation.x = PI / 2;
  mk(to, box(wide * 0.84, tall * 0.74, 0.004), GLASS, 0, y, z + 0.0065);
  const cells = 6;
  const pitch = (wide * 0.68) / cells;
  for (let i = 0; i < cells; i++) {
    const lit = i < cells * level;
    const x = (i - (cells - 1) / 2) * pitch;
    mk(
      to,
      box(pitch * 0.66, tall * 0.24, 0.004),
      lit ? LAMP : RUBBER,
      x,
      y - tall * 0.14,
      z + 0.008,
      lit ? light : undefined,
    );
  }
  mk(to, box(wide * 0.4, tall * 0.09, 0.004), LAMP, -wide * 0.14, y + tall * 0.17, z + 0.008, light);
  mk(to, box(tall * 0.12, tall * 0.12, 0.004), LAMP, wide * 0.3, y + tall * 0.17, z + 0.008, GREEN);
}

function vacuum(g, kit, id) {
  const { h, turn, rod, ring, clamp, handle } = kit;
  const trim = { 7: RUST, 11: YEL, 14: BLUE, 15: BLUE, 19: 0xff7744 }[id];
  const light = id === 19 ? HEAT : GLOW;
  const length = id === 15 ? 1.35 : 0.85;
  // A flared mouth. The profile turns back at the lip, so it is really hollow.
  turn(
    id === 11 ? DARK : BLUE,
    [
      [0.236, -0.1],
      [0.25, -0.1],
      [0.244, -0.04],
      [0.205, 0.08],
      [0.16, 0.19],
      [0.128, 0.27],
      [0.116, 0.31],
    ],
    { sides: 28 },
  );
  turn(
    RUBBER,
    [
      [0.09, 0.26],
      [0.105, 0.2],
      [0.15, 0.09],
      [0.205, -0.02],
      [0.236, -0.1],
    ],
    { sides: 28 },
  );
  turn(
    BLACK,
    [
      [0, 0.2],
      [0.115, 0.2],
    ],
    { sides: 20 },
  );
  turn(
    DARK,
    [
      [0.226, -0.115],
      [0.236, -0.13],
      [0.262, -0.128],
      [0.27, -0.112],
      [0.268, -0.085],
      [0.246, -0.075],
    ],
    { sides: 28 },
  );
  // A grille, to stop anything with a memo attached.
  for (const a of [0, PI / 3, -PI / 3]) mk(h, box(0.42, 0.012, 0.012), STEEL, 0, AXIS, -0.055).rotation.z = a;
  mk(h, loop(0.11, 0.007), STEEL, 0, AXIS, -0.055);
  for (const a of times(8, i => ((i + 0.5) * TAU) / 8))
    mk(h, bolt(0.009, 'x'), STEEL, 0.214 * cos(a), AXIS + 0.214 * sin(a), 0.055).rotation.set(0, 0, a);
  // The ribbed neck bends without letting go.
  for (const k of times(9, i => i))
    turn(
      k % 2 ? WHITE : trim,
      [
        [0.09, 0],
        [0.108, 0.007],
        [0.108, 0.02],
        [0.09, 0.029],
      ],
      { z: 0.3 + k * 0.029, sides: 20 },
    );
  // The barrel stops short of the grip behind it.
  rod(0.058, length - 0.66, STEEL, 0.52);
  clamp(0.059, 0.585, trim);
  turn(
    trim,
    [
      [0.058, 0],
      [0.068, 0.012],
      [0.066, 0.035],
      [0.046, 0.07],
      [0.034, 0.075],
    ],
    { z: length - 0.17 },
  );
  if (id === 15) {
    clamp(0.059, 1.12, trim);
    for (const z of [0.72, 0.8, 1.02]) turn(WHITE, bandOf(0.058, 0.02, 0.004), { z });
  }
  // The motor pod rides on top, with a gauge the player can read.
  mk(h, block(0.168, 0.13, 0.35), WHITE, 0, 0.2, 0.425);
  mk(h, block(0.18, 0.05, 0.36), trim, 0, 0.13, 0.425);
  mk(h, block(0.13, 0.022, 0.13), DARK, 0, 0.266, 0.35);
  for (const k of times(5, i => i)) mk(h, block(0.112, 0.01, 0.012), STEEL, 0, 0.278, 0.302 + k * 0.024);
  mk(h, block(0.12, 0.018, 0.105), trim, 0, 0.268, 0.525);
  mk(h, block(0.1, 0.012, 0.085), GLASS, 0, 0.276, 0.525);
  for (const k of times(5, i => i))
    mk(h, box(0.012, 0.005, 0.016 + k * 0.009), LAMP, -0.034 + k * 0.017, 0.283, 0.545 - k * 0.0045, light);
  for (const s of SIDES) {
    mk(h, drum(0.052, 0.048, 0.02, { axis: 'x' }), DARK, s * 0.084 - (s < 0 ? 0.02 : 0), 0.205, 0.37);
    for (const a of times(3, i => (i * PI) / 3))
      mk(h, box(0.006, 0.08, 0.01), STEEL, s * 0.106, 0.205, 0.37).rotation.x = a;
    for (const z of [0.27, 0.58])
      mk(h, bolt(0.008, 'x'), STEEL, s * 0.088, 0.13, z).rotation.y = s < 0 ? PI : 0;
    mk(h, box(0.004, 0.02, 0.09), trim, s * 0.0845, 0.215, 0.5);
  }
  mk(
    h,
    bar(
      [
        [0, 0.255, 0.27],
        [0, 0.31, 0.29],
        [0, 0.318, 0.4],
        [0, 0.31, 0.47],
        [0, 0.262, 0.485],
      ],
      [0.014, 0.01],
      { up: [1, 0, 0], sides: 8 },
    ),
    DARK,
  ).visible = id !== 15;
  readout(h, 0.213, 0.602, 0.118, 0.07, light, id === 7 || id === 14 ? 0.55 : 0.85);
  for (const x of SIDES) mk(h, bolt(0.007, 'z'), STEEL, x * 0.066, 0.166, 0.598);
  // The hose to the backpack, ribbed like the neck. A whole contractor has a pack for it to
  // reach, so theirs is made in hose.js.
  const hose = [
    [0.07, 0.2, 0.57],
    [0.17, 0.2, 0.68],
    [0.2, 0.08, 0.86],
    [0.15, -0.06, 1.08],
    [0.1, -0.12, length + 0.55],
  ];
  if (!kit.crew) mk(g, cable(hose, 0.031, 26, 10), DARK);
  for (const [at, way] of kit.crew ? [] : alongCable(hose, id === 15 ? 30 : 22)) {
    const rib = mk(g, loop(0.032, 0.0055, 12), RUBBER, ...at.toArray());
    rib.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), way);
  }
  mk(g, drum(0.044, 0.04, 0.05, { sides: 14 }), STEEL, 0.062, 0.2, 0.545).rotation.y = 0.75;

  if (id === 7)
    // A horseshoe magnet on each cheek, wound with copper.
    for (const s of SIDES) {
      const x = s * 0.235;
      const arc = times(9, i => [x, AXIS + 0.075 * cos((i * PI) / 8), 0.12 + 0.075 * sin((i * PI) / 8)]);
      mk(
        h,
        bar([[x, AXIS + 0.075, 0], ...arc, [x, AXIS - 0.075, 0]], [0.03, 0.028], {
          up: [1, 0, 0],
          sides: 10,
        }),
        RUST,
      );
      for (const y of SIDES) {
        mk(h, block(0.062, 0.062, 0.05), BRIGHT, x, AXIS + y * 0.075, -0.02);
        for (const k of times(4, i => i))
          mk(h, loop(0.034, 0.006, 14), COPPER, x, AXIS + y * 0.075, 0.035 + k * 0.014);
      }
      mk(h, block(0.07, 0.05, 0.05), DARK, s * 0.2, AXIS, 0.165);
    }
  if (id === 11) {
    // Crusher teeth, set in steel.
    turn(
      STEEL,
      [
        [0.214, -0.14],
        [0.226, -0.15],
        [0.262, -0.15],
        [0.27, -0.14],
        [0.27, -0.1],
      ],
      { sides: 28 },
    );
    const jaw = kit.part('jaw', [0, AXIS, 0]);
    for (const k of times(12, i => i)) {
      const a = (TAU * k) / 12;
      const tooth = new T.Group();
      tooth.position.set(0.24 * sin(a), AXIS + 0.24 * cos(a), -0.14);
      tooth.rotation.z = -a;
      jaw.add(tooth);
      mk(
        tooth,
        turned(
          [
            [0.034, -0.04],
            [0.04, 0],
            [0.04, 0.02],
          ],
          6,
        ),
        DARK,
      );
      mk(
        tooth,
        bar(
          [
            [0, 0, 0],
            [0, -0.008, -0.07],
            [0, -0.04, -0.13],
          ],
          [
            [0.026, 0.03],
            [0.022, 0.024],
            [0.005, 0.005],
          ],
          { sides: 6 },
        ),
        YEL,
      );
      mk(
        tooth,
        bar(
          [
            [0, -0.027, -0.108],
            [0, -0.044, -0.137],
          ],
          [
            [0.0125, 0.0125],
            [0.003, 0.003],
          ],
          { sides: 6 },
        ),
        BRIGHT,
      );
    }
    hazard(h, 0, 0.133, 0.607, 0.15, 0.03);
  }
  if (id === 14 || id === 15 || id === 19)
    // Coils around the mouth, each lit from underneath and held on four stays.
    for (const k of times(4, i => i)) {
      const r = 0.253 - k * 0.028;
      const z = -0.025 + k * 0.07;
      ring(r, 0.014, trim, z);
      ring(r - 0.006, 0.0125, LAMP, z + 0.021, light, kit.part(`coil${k}`, [0, 0, 0], { lit: true }));
      for (const a of times(4, i => ((i + 0.5) * TAU) / 4))
        mk(h, box(0.03, 0.03, 0.05), STEEL, cos(a) * r, AXIS + sin(a) * r, z + 0.008).rotation.z = a;
    }
  if (id === 15) {
    // A scope with real glass in both ends, and knobs to blame a miss on.
    const y = 0.375;
    mk(
      h,
      turned([
        [0.05, -0.2],
        [0.062, -0.2],
        [0.062, -0.12],
        [0.042, -0.08],
        [0.042, 0.09],
        [0.052, 0.12],
        [0.052, 0.17],
        [0.04, 0.17],
      ]),
      DARK,
      0,
      y,
      0.42,
    );
    mk(
      h,
      turned([
        [0.052, 0],
        [0, -0.012],
      ]),
      GLASS,
      0,
      y,
      0.236,
    );
    mk(
      h,
      turned([
        [0.041, 0],
        [0, 0.006],
      ]),
      LAMP,
      0,
      y,
      0.584,
      GLOW,
    );
    turn(BLUE, bandOf(0.062, 0.02, 0.004), { y, z: 0.27 });
    mk(h, drum(0.022, 0.02, 0.03, { sides: 12, axis: 'y' }), STEEL, 0, y + 0.038, 0.41);
    mk(h, drum(0.022, 0.02, 0.03, { sides: 12, axis: 'x' }), STEEL, 0.038, y, 0.41);
    for (const z of [0.35, 0.5]) {
      turn(STEEL, bandOf(0.042, 0.026, 0.008), { y, z: z - 0.013 });
      mk(h, block(0.034, 0.08, 0.03), STEEL, 0, 0.3, z);
    }
  }
  if (id === 19)
    // Two plasma tubes in cages, and fins that never quite keep up.
    for (const s of SIDES) {
      const x = s * 0.135;
      mk(h, drum(0.028, 0.028, 0.24), LAMP, x, 0.2, 0.3, HEAT);
      for (const z of [0.27, 0.41, 0.54]) turn(STEEL, bandOf(0.03, 0.03, 0.012), { x, y: 0.2, z });
      for (const a of times(4, i => (i * TAU) / 4 + PI / 4))
        mk(h, box(0.008, 0.008, 0.28), DARK, x + 0.04 * cos(a), 0.2 + 0.04 * sin(a), 0.42);
      mk(
        h,
        cable(
          [
            [x, 0.2, 0.57],
            [x * 1.1, 0.17, 0.62],
            [s * 0.07, 0.08, 0.64],
          ],
          0.01,
        ),
        COPPER,
      );
    }
  handle(length, 0.045, 0.3);
  return length;
}

/* ---------- Everything else ---------- */

// An N or an S from flat strips, for the ends of a magnet.
function letter(to, name, x, y, z, size) {
  const strokes =
    name === 'N'
      ? [
          [-0.38, 0, 0.2, 1, 0],
          [0.38, 0, 0.2, 1, 0],
          [0, 0, 0.2, 1.1, 0.62],
        ]
      : [
          [0, -0.42, 0.9, 0.18, 0],
          [0, 0, 0.9, 0.18, 0],
          [0, 0.42, 0.9, 0.18, 0],
          [-0.36, -0.21, 0.2, 0.5, 0],
          [0.36, 0.21, 0.2, 0.5, 0],
        ];
  for (const [dx, dz, w, d, a] of strokes)
    mk(to, box(w * size, 0.003, d * size), WHITE, x + dx * size, y, z + dz * size).rotation.y = a;
}

const BUILD = {
  // The horseshoe magnet, barely big enough for a glove.
  4(g, { h, turn, handle }) {
    const y = 0.08;
    const arc = times(17, i => [0.12 * cos((i * PI) / 16), y, 0.12 * sin((i * PI) / 16)]);
    const flat = {
      sides: 16,
      outline: times(16, i => {
        const a = ((i + 0.5) * TAU) / 16;
        const square = v => Math.sign(v) * Math.abs(v) ** 0.45;
        return [square(cos(a)), square(sin(a))];
      }),
    };
    mk(
      h,
      bar(
        [[0.12, y, -0.175], [0.12, y, -0.06], ...arc, [-0.12, y, -0.06], [-0.12, y, -0.175]],
        [0.046, 0.046],
        flat,
      ),
      RUST,
    );
    for (const [i, x] of [-0.12, 0.12].entries()) {
      mk(h, block(0.099, 0.099, 0.08, { round: 0.18, edge: 0.1 }), BRIGHT, x, y, -0.212);
      mk(h, block(0.103, 0.103, 0.014, { round: 0.2 }), DARK, x, y, -0.166);
      letter(h, i ? 'S' : 'N', x, y + 0.0475, -0.095, 0.048);
      for (const k of times(5, n => n))
        mk(h, loop(0.056, 0.0065, 16), COPPER, x, y, -0.034 + k * 0.0135).scale.set(0.98, 0.98, 1);
      // Whatever it picked up last and will not give back.
      for (const k of times(7, n => n)) {
        const filing = mk(
          h,
          box(0.006, 0.006, 0.03),
          DARK,
          x + 0.012 * (((k * 5) % 7) - 3),
          y + 0.012 * (((k * 3) % 7) - 3),
          -0.258,
        );
        filing.rotation.set(((k * 11) % 7) * 0.13 - 0.4, ((k * 4) % 7) * 0.13 - 0.4, 0);
      }
    }
    mk(h, block(0.07, 0.022, 0.05), DARK, 0, y + 0.052, 0.12);
    mk(h, block(0.044, 0.012, 0.026), LAMP, 0, y + 0.066, 0.12, GLOW);
    mk(h, block(0.09, 0.085, 0.05), STEEL, 0, 0.066, 0.155);
    for (const s of SIDES) mk(h, bolt(0.009), DARK, s * 0.03, 0.108, 0.155);
    turn(STEEL, [
      [0.04, 0.17],
      [0.038, 0.19],
      [0.03, 0.2],
    ]);
    handle(0.28, 0.03, 0.16);
    return 0.28;
  },
  8(g, { h, turn, handle }) {
    // The head crosses the handle: a long point below, curved back towards the hand, and a
    // chisel above. One forged piece, worn bright at both ends.
    const across = { up: [1, 0, 0], sides: 8 };
    mk(
      h,
      bar(
        [
          [0, 0.34, 0.044],
          [0, 0.26, 0.022],
          [0, 0.17, 0.006],
          [0, 0.05, 0],
          [0, -0.09, 0.006],
          [0, -0.22, 0.026],
          [0, -0.34, 0.058],
          [0, -0.44, 0.095],
        ],
        [
          [0.016, 0.062],
          [0.026, 0.05],
          [0.04, 0.042],
          [0.052, 0.046],
          [0.042, 0.042],
          [0.034, 0.034],
          [0.024, 0.024],
          [0.013, 0.013],
        ],
        across,
      ),
      DARK,
    );
    mk(
      h,
      bar(
        [
          [0, 0.335, 0.043],
          [0, 0.375, 0.057],
          [0, 0.4, 0.068],
        ],
        [
          [0.0165, 0.063],
          [0.0095, 0.066],
          [0.002, 0.067],
        ],
        across,
      ),
      BRIGHT,
    );
    mk(
      h,
      bar(
        [
          [0, -0.415, 0.085],
          [0, -0.46, 0.103],
          [0, -0.505, 0.124],
        ],
        [
          [0.0165, 0.0165],
          [0.0105, 0.0105],
          [0.0015, 0.0015],
        ],
        across,
      ),
      BRIGHT,
    );
    // The eye, its wedge and two yellow bands.
    mk(h, block(0.118, 0.16, 0.15), RUST, 0, AXIS);
    for (const s of SIDES) {
      mk(h, block(0.13, 0.026, 0.164), YEL, 0, AXIS + s * 0.076);
      for (const y of SIDES)
        mk(h, bolt(0.011, 'x'), STEEL, s * 0.058, AXIS + y * 0.04, 0.035).rotation.y = s < 0 ? PI : 0;
    }
    mk(h, block(0.06, 0.06, 0.018), WOOD, 0, AXIS, -0.08);
    mk(h, box(0.012, 0.046, 0.02), BRIGHT, 0, AXIS, -0.083);
    mk(h, block(0.05, 0.016, 0.044), LAMP, 0, AXIS + 0.094, 0.052, GLOW);
    // An oval haft with a swell before the grip.
    mk(
      g,
      bar(
        [
          [0, AXIS, 0.06],
          [0, AXIS, 0.16],
          [0, AXIS - 0.003, 0.3],
          [0, AXIS - 0.002, 0.42],
          [0, AXIS, 0.54],
        ],
        [
          [0.03, 0.042],
          [0.028, 0.038],
          [0.025, 0.033],
          [0.027, 0.034],
          [0.03, 0.032],
        ],
        { sides: 14 },
      ),
      WOOD,
    );
    turn(
      RUST,
      [
        [0.034, 0.075],
        [0.046, 0.08],
        [0.046, 0.12],
        [0.034, 0.13],
      ],
      { to: g },
    );
    for (const z of [0.4, 0.43])
      turn(
        YEL,
        [
          [0.03, z],
          [0.0365, z + 0.003],
          [0.0365, z + 0.014],
          [0.03, z + 0.017],
        ],
        { to: g },
      );
    for (const k of times(3, i => i))
      mk(
        g,
        box(0.002, 0.004, 0.06 + 0.02 * (k % 2)),
        DARK,
        -0.008 + k * 0.009,
        AXIS + 0.034,
        0.24 + k * 0.03,
      );
    handle(0.66, 0.042, 0.28);
    return 0.66;
  },
  // The rotary breaker: a guard over a ring of cutters that turn.
  9(g, kit) {
    const { clamp, handle } = kit;
    const h = kit.crew ? (g.level = new T.Group()) : kit.h;
    const upright = (profile, sides) => turned(profile, sides, 'y');
    mk(
      h,
      upright(
        [
          [0.86, 0.1],
          [0.98, 0.1],
          [0.995, 0.12],
          [0.99, 0.17],
          [0.93, 0.225],
          [0.84, 0.262],
          [0.6, 0.3],
          [0.38, 0.32],
          [0, 0.32],
        ],
        40,
      ),
      BLUE,
    );
    mk(
      h,
      upright(
        [
          [0, 0.1],
          [0.87, 0.1],
        ],
        40,
      ),
      DARK,
    );
    mk(
      h,
      upright(
        [
          [0.96, 0.095],
          [1.004, 0.1],
          [1.012, 0.118],
          [1.008, 0.15],
          [0.97, 0.16],
        ],
        40,
      ),
      WHITE,
    );
    for (const k of times(8, i => i)) {
      const a = (k * TAU) / 8;
      const spoke = new T.Group();
      spoke.rotation.y = a;
      h.add(spoke);
      mk(
        spoke,
        bar(
          [
            [0, 0.318, 0.34],
            [0, 0.312, 0.6],
            [0, 0.278, 0.82],
            [0, 0.22, 0.94],
          ],
          [
            [0.04, 0.018],
            [0.034, 0.018],
            [0.028, 0.016],
            [0.022, 0.012],
          ],
          { sides: 8 },
        ),
        0x57c9d3,
      );
      mk(spoke, bolt(0.018), STEEL, 0, 0.215, 0.955);
      // Slots, so the heat has somewhere to go.
      for (const z of [0.5, 0.58, 0.66])
        mk(spoke, box(0.11, 0.012, 0.026), DARK, z * 0.383, 0.303 - (z - 0.5) * 0.16, z * 0.924).rotation.set(
          0.16,
          0.39,
          0,
        );
    }
    for (const s of SIDES) hazard(h, s * 0.3, 0.2, 0.93, 0.34, 0.07, s * 0.33).rotation.x = -0.55;
    // The motor: a finned drum, a cap and a warning light in a cage.
    mk(
      h,
      upright(
        [
          [0.38, 0.31],
          [0.4, 0.33],
          [0.38, 0.36],
          [0.27, 0.38],
          [0.27, 0.54],
          [0.25, 0.56],
          [0, 0.56],
        ],
        28,
      ),
      RUST,
    );
    for (const k of times(4, i => i))
      mk(h, upright(bandOf(0.27, 0.018, 0.026), 28), DARK, 0, 0.4 + k * 0.034);
    mk(
      h,
      upright(
        [
          [0.23, 0.555],
          [0.235, 0.59],
          [0.2, 0.63],
          [0.09, 0.645],
          [0, 0.645],
        ],
        24,
      ),
      DARK,
    );
    for (const a of times(8, i => (i * TAU) / 8)) {
      mk(h, bolt(0.016), STEEL, 0.33 * sin(a + 0.39), 0.366, 0.33 * cos(a + 0.39));
      mk(h, box(0.016, 0.014, 0.09), STEEL, 0.16 * sin(a), 0.636, 0.16 * cos(a)).rotation.y = a;
    }
    mk(h, drum(0.035, 0.028, 0.045, { sides: 12, axis: 'y' }), LAMP, 0, 0.64, 0, AMBER);
    const p = (g.disc = new T.Group());
    h.add(p);
    mk(
      p,
      upright(
        [
          [0.78, 0.02],
          [0.88, 0.02],
          [0.88, 0.09],
          [0.78, 0.09],
        ],
        40,
      ),
      STEEL,
      0,
      0,
    );
    for (const k of times(24, i => i)) {
      const a = (k * TAU) / 24;
      const tooth = new T.Group();
      tooth.position.set(cos(a) * 0.9, 0.05, sin(a) * 0.9);
      tooth.rotation.y = -a;
      p.add(tooth);
      mk(tooth, block(0.11, 0.09, 0.09), k % 2 ? YEL : DARK);
      mk(
        tooth,
        bar(
          [
            [0.03, 0, 0.03],
            [0.07, -0.02, -0.03],
            [0.1, -0.035, -0.1],
          ],
          [
            [0.034, 0.034],
            [0.028, 0.028],
            [0.004, 0.02],
          ],
          { sides: 6 },
        ),
        BRIGHT,
      );
    }
    if (kit.crew) {
      // Seen from outside, the pole stands on a joint over the motor.
      for (const s of SIDES) mk(h, block(0.03, 0.2, 0.12), STEEL, s * 0.07, 0.42, JOINT[2]);
      mk(h, drum(0.026, 0.026, 0.2, { sides: 12, axis: 'x' }), DARK, -0.1, JOINT[1], JOINT[2]);
      for (const part of h.children) part.position.sub(new T.Vector3(...JOINT));
      h.position.set(0, AXIS, JOINT[2] + 0.05);
      steelPole(g, kit, h.position.z, 2.14, RUST, 0.034);
      handle(2.25, 0.036, 0.34);
      return 2.25;
    }
    // The pole joins through a yoke, with a cable to the motor.
    mk(
      h,
      bar(
        [
          [0, 0.45, 0.2],
          [0, 0.4, 0.4],
          [0, 0.2, 0.62],
          [0, AXIS + 0.02, 0.86],
          [0, AXIS, 1.12],
        ],
        [
          [0.06, 0.05],
          [0.055, 0.045],
          [0.05, 0.04],
          [0.044, 0.04],
          [0.04, 0.04],
        ],
        { sides: 12 },
      ),
      STEEL,
    );
    steelPole(g, kit, 1.06, 2.14, RUST, 0.034);
    clamp(0.041, 1.08, RUST);
    mk(
      g,
      cable(
        [
          [0.05, 0.6, 0.1],
          [0.1, 0.56, 0.36],
          [0.09, 0.3, 0.64],
          [0.06, 0.1, 0.98],
          [0.045, 0.07, 1.6],
          [0.04, 0.06, 2],
        ],
        0.011,
      ),
      DARK,
    );
    handle(2.25, 0.036, 0.34);
    return 2.25;
  },
  // The leaf blower: a round engine with a pull cord and a long nozzle.
  20(g, { h, part, turn, clamp, handle }) {
    turn(
      YEL,
      [
        [0.082, -0.2],
        [0.074, -0.08],
        [0.074, 0.1],
        [0.08, 0.3],
        [0.092, 0.42],
        [0.094, 0.56],
        [0.07, 0.6],
        [0.045, 0.62],
      ],
      { sides: 22 },
    );
    // The end flattens into a wide lip, so it is plain which way the air goes.
    const lip = [
      [0, AXIS, -0.18],
      [0, AXIS, -0.25],
      [0, AXIS, -0.33],
      [0, AXIS, -0.42],
    ];
    mk(
      h,
      bar(
        lip,
        [
          [0.086, 0.086],
          [0.098, 0.076],
          [0.128, 0.056],
          [0.15, 0.044],
        ],
        { sides: 24 },
      ),
      DARK,
    );
    mk(
      h,
      bar(
        [
          [0, AXIS, -0.4],
          [0, AXIS, -0.424],
        ],
        [
          [0.14, 0.036],
          [0.142, 0.037],
        ],
        { sides: 24 },
      ),
      BLACK,
    );
    mk(
      h,
      bar(
        [
          [0, AXIS, -0.405],
          [0, AXIS, -0.418],
        ],
        [
          [0.153, 0.048],
          [0.155, 0.049],
        ],
        { sides: 24, open: true },
      ),
      RUBBER,
    );
    for (const x of [-0.07, 0, 0.07]) mk(h, box(0.006, 0.07, 0.03), STEEL, x, AXIS, -0.412);
    for (const z of [-0.17, 0.08, 0.33]) turn(WHITE, bandOf(z > 0.2 ? 0.083 : 0.077, 0.03, 0.009), { z });
    clamp(0.075, -0.06, STEEL);
    hazard(h, 0, AXIS + 0.079, 0.2, 0.11, 0.045).rotation.x = -PI / 2;
    // The engine hangs below the pipe, where it hides nothing.
    mk(g, block(0.24, 0.2, 0.34), RUST, 0, -0.1, 0.55);
    mk(g, block(0.256, 0.05, 0.36), DARK, 0, -0.205, 0.55);
    mk(g, block(0.15, 0.06, 0.2), DARK, 0, 0.005, 0.55);
    for (const s of SIDES)
      for (const k of times(2, i => i))
        mk(g, block(0.05, 0.022, 0.09), RUBBER, s * 0.09, -0.236, 0.47 + k * 0.17);
    // Fan housing on the left, cylinder and exhaust on the right.
    mk(
      g,
      turned(
        [
          [0.115, 0],
          [0.12, 0.012],
          [0.112, 0.045],
          [0.09, 0.056],
          [0, 0.056],
        ],
        24,
        'x',
      ),
      DARK,
      -0.115,
      -0.1,
      0.55,
    ).rotation.y = PI;
    const fan = part('fan', [-0.17, -0.1, 0.55], { to: g });
    for (const a of times(6, i => (i * PI) / 6))
      mk(fan, box(0.006, 0.16, 0.009), a ? STEEL : YEL, -0.173, -0.1, 0.55).rotation.x = a;
    mk(
      g,
      turned(
        [
          [0.045, 0],
          [0.045, 0.02],
          [0.03, 0.03],
          [0, 0.03],
        ],
        16,
        'x',
      ),
      YEL,
      -0.168,
      -0.1,
      0.55,
    ).rotation.y = PI;
    for (const k of times(5, i => i))
      mk(g, block(0.012, 0.13 - k * 0.006, 0.15 - k * 0.006), STEEL, 0.128 + k * 0.019, -0.075, 0.52);
    mk(g, block(0.05, 0.06, 0.1), BRIGHT, 0.155, -0.165, 0.63);
    mk(
      g,
      bar(
        [
          [0.17, -0.165, 0.67],
          [0.18, -0.17, 0.72],
          [0.2, -0.185, 0.75],
        ],
        0.013,
        { sides: 10 },
      ),
      DARK,
    );
    mk(
      g,
      cable(
        [
          [0.22, -0.06, 0.52],
          [0.24, 0, 0.55],
          [0.17, 0.03, 0.6],
          [0.08, 0, 0.62],
        ],
        0.007,
      ),
      DARK,
    );
    // A pull cord that starts it on the ninth try.
    const cord = part('cord', [-0.17, -0.06, 0.6], { to: g });
    mk(
      cord,
      cable(
        [
          [-0.17, -0.06, 0.6],
          [-0.18, 0.01, 0.66],
          [-0.15, 0.045, 0.69],
        ],
        0.004,
      ),
      WHITE,
    );
    const pull = part('pull', [-0.15, 0.05, 0.692], { to: g });
    mk(pull, drum(0.012, 0.012, 0.07, { sides: 10, axis: 'x' }), RUST, -0.185, 0.05, 0.692);
    mk(g, block(0.13, 0.09, 0.09), WHITE, 0, -0.1, 0.755);
    mk(g, drum(0.026, 0.024, 0.02, { sides: 12, axis: 'y' }), RUST, 0.03, -0.056, 0.755);
    mk(g, block(0.09, 0.02, 0.05), DARK, 0, 0.135, 0.48);
    mk(g, block(0.066, 0.016, 0.034), LAMP, 0, 0.146, 0.48, AMBER);
    label(g, 0, AXIS + 0.096, 0.56, 0.08);
    mk(g, drum(0.034, 0.03, 0.24), DARK, 0, AXIS, 0.6);
    handle(0.95, 0.038, 0.24);
    return 0.95;
  },
  // The vacuum bomb: a ribbed ball with a fuse light, a lever and a pin.
  21(g, { h, part }) {
    const y = 0.1;
    const ports = part('ports', [0, 0, 0], { lit: true });
    const pin = part('pin', [0, 0.306, -0.02]);
    mk(h, ball(0.166), BLUE, 0, y);
    const upright = (profile, sides) => turned(profile, sides, 'y');
    mk(
      h,
      upright(
        [
          [0.16, -0.03],
          [0.178, -0.026],
          [0.184, -0.012],
          [0.184, 0.012],
          [0.178, 0.026],
          [0.16, 0.03],
        ],
        28,
      ),
      WHITE,
      0,
      y,
    );
    for (const a of times(4, i => (i * PI) / 4)) {
      const rib = times(15, i => [
        0.17 * sin((i / 14) * 2.5 + 0.32),
        y + 0.17 * cos((i / 14) * 2.5 + 0.32),
        0,
      ]);
      for (const turnBy of [a, a + PI])
        mk(h, bar(rib, [0.008, 0.006], { up: [0, 0, 1], sides: 6 }), DARK).rotation.y = turnBy;
    }
    for (const k of times(8, i => i)) {
      const a = (k * TAU) / 8 + PI / 8;
      const port = new T.Group();
      port.position.set(sin(a) * 0.178, y, cos(a) * 0.178);
      port.rotation.y = a;
      h.add(port);
      if (k % 2) mk(port, bolt(0.013), STEEL).rotation.x = PI / 2;
      else {
        mk(
          port,
          turned(
            [
              [0.03, -0.01],
              [0.03, 0.008],
              [0.02, 0.014],
              [0.018, 0.006],
            ],
            14,
          ),
          STEEL,
        );
        mk(
          ports,
          turned(
            [
              [0.02, 0.006],
              [0.012, 0.017],
              [0, 0.02],
            ],
            12,
          ),
          LAMP,
          ...port.position.toArray(),
          k % 4 ? GLOW : AMBER,
        ).rotation.y = a;
      }
    }
    // Four little mouths underneath, where everything goes.
    for (const a of times(4, i => (i * TAU) / 4)) {
      const mouth = mk(
        h,
        turned(
          [
            [0.018, 0.01],
            [0.03, 0.022],
            [0.036, 0.022],
            [0.03, -0.01],
          ].reverse(),
          12,
        ),
        DARK,
        sin(a) * 0.115,
        y - 0.115,
        cos(a) * 0.115,
      );
      mouth.quaternion.setFromUnitVectors(
        new T.Vector3(0, 0, 1),
        new T.Vector3(sin(a), -1, cos(a)).normalize(),
      );
    }
    mk(
      h,
      upright(
        [
          [0.075, 0.25],
          [0.082, 0.258],
          [0.082, 0.272],
          [0.06, 0.28],
          [0.052, 0.3],
          [0.052, 0.318],
          [0.04, 0.326],
          [0, 0.326],
        ],
        20,
      ),
      DARK,
    );
    for (const k of times(3, i => i))
      mk(h, upright(bandOf(0.051, 0.007, 0.004), 20), STEEL, 0, 0.283 + k * 0.012);
    // The lever follows the ball down to where a palm holds it.
    mk(
      h,
      bar(
        [
          [0, 0.332, -0.03],
          [0, 0.334, 0.04],
          [0, 0.315, 0.1],
          [0, 0.262, 0.158],
          [0, 0.18, 0.192],
        ],
        [
          [0.024, 0.005],
          [0.024, 0.005],
          [0.022, 0.005],
          [0.019, 0.005],
          [0.016, 0.005],
        ],
        { sides: 8 },
      ),
      YEL,
    );
    mk(h, bolt(0.012), STEEL, 0, 0.335, 0);
    mk(pin, drum(0.005, 0.005, 0.13, { sides: 8, axis: 'x' }), BRIGHT, -0.08, 0.306, -0.02);
    mk(pin, loop(0.03, 0.0045, 18), BRIGHT, -0.106, 0.292, -0.02).rotation.y = -0.5;
    mk(pin, block(0.034, 0.05, 0.004), RUST, -0.118, 0.24, -0.02).rotation.z = -0.2;
    mk(pin, box(0.024, 0.004, 0.005), WHITE, -0.117, 0.25, -0.02).rotation.z = -0.2;
    return 0.2;
  },
  // The steam lance: a long insulated barrel, a boiler and a pressure dial.
  17(g, { h, part, turn, clamp, handle }) {
    turn(
      WHITE,
      [
        [0.04, -0.42],
        [0.054, -0.4],
        [0.054, 0.74],
        [0.04, 0.76],
      ],
      { to: g },
    );
    // Quilted wraps, tied down with wire.
    for (const k of times(6, i => i)) {
      const z = -0.36 + k * 0.125;
      turn(
        k % 2 ? WHITE : BLUE,
        [
          [0.052, z],
          [0.068, z + 0.014],
          [0.071, z + 0.045],
          [0.068, z + 0.076],
          [0.052, z + 0.09],
        ],
        { to: g },
      );
      turn(STEEL, bandOf(0.0695, 0.007, 0.003), { z: z + 0.042, to: g });
    }
    // A flared nozzle, white hot inside.
    turn(
      RUST,
      [
        [0.085, -0.6],
        [0.1, -0.6],
        [0.104, -0.585],
        [0.088, -0.52],
        [0.07, -0.46],
        [0.062, -0.41],
      ],
      { sides: 22 },
    );
    turn(
      LAMP,
      [
        [0.032, -0.5],
        [0.06, -0.54],
        [0.085, -0.6],
      ],
      { light: HEAT },
    );
    turn(BLACK, [
      [0, -0.5],
      [0.033, -0.5],
    ]);
    for (const a of times(8, i => (i * TAU) / 8))
      mk(h, box(0.012, 0.006, 0.06), DARK, 0.086 * sin(a), AXIS + 0.086 * cos(a), -0.52).rotation.set(
        0.24 * cos(a),
        -0.24 * sin(a),
        -a,
      );
    turn(STEEL, bandOf(0.064, 0.03, 0.01), { z: -0.44 });
    // The boiler: riveted, strapped on and a little too close to the knuckles.
    const low = -0.045;
    turn(
      RUST,
      [
        [0, 0.38],
        [0.05, 0.385],
        [0.095, 0.405],
        [0.116, 0.44],
        [0.116, 0.78],
        [0.095, 0.815],
        [0.05, 0.835],
        [0, 0.84],
      ],
      { y: low, sides: 24, to: g },
    );
    for (const z of [0.455, 0.735]) {
      turn(DARK, bandOf(0.116, 0.036, 0.008), { y: low, z, to: g });
      for (const a of times(12, i => (i * TAU) / 12))
        mk(g, ball(0.0065), STEEL, 0.125 * sin(a), low + 0.125 * cos(a), z + 0.018);
    }
    label(g, -0.095, low + 0.07, 0.61, 0.09);
    for (const s of SIDES)
      mk(
        g,
        bar(
          [
            [s * 0.06, AXIS + 0.03, 0.46],
            [s * 0.09, AXIS - 0.02, 0.46],
          ],
          0.012,
          { sides: 8 },
        ),
        STEEL,
      );
    // Copper pipes, from the boiler up and along the barrel.
    mk(
      g,
      cable(
        [
          [0.09, 0.02, 0.44],
          [0.12, 0.09, 0.4],
          [0.075, 0.13, 0.33],
          [0.062, 0.125, 0.1],
          [0.06, 0.12, -0.2],
          [0.03, 0.1, -0.37],
        ],
        0.012,
        36,
        10,
      ),
      COPPER,
    );
    mk(
      g,
      cable(
        [
          [-0.06, 0.05, 0.78],
          [-0.05, 0.13, 0.72],
          [-0.02, 0.16, 0.62],
        ],
        0.01,
      ),
      COPPER,
    );
    for (const z of [0.24, -0.08]) clamp(0.071, z, STEEL);
    // A dial with a needle that has never been in the green part.
    const dial = new T.Group();
    dial.position.set(0, 0.195, 0.6);
    dial.rotation.x = -0.75;
    g.add(dial);
    mk(
      dial,
      turned(
        [
          [0, -0.02],
          [0.045, -0.02],
          [0.066, 0],
          [0.072, 0.02],
          [0.066, 0.03],
          [0.058, 0.03],
          [0.057, 0.02],
          [0, 0.02],
        ],
        22,
      ),
      STEEL,
    );
    mk(
      dial,
      turned(
        [
          [0.056, 0.02],
          [0, 0.0225],
        ],
        22,
      ),
      WHITE,
    );
    for (const k of times(9, i => i)) {
      const a = -2.2 + k * 0.55;
      mk(
        dial,
        box(0.004, 0.011, 0.003),
        k > 6 ? RUST : DARK,
        0.045 * sin(a),
        0.045 * cos(a),
        0.0235,
      ).rotation.z = -a;
    }
    const needle = part('needle', [0, 0, 0.026], { to: dial });
    mk(needle, box(0.005, 0.046, 0.003), LAMP, 0.014, 0.013, 0.026, RED).rotation.z = -0.95;
    mk(dial, drum(0.007, 0.006, 0.01, { sides: 10 }), DARK, 0, 0, 0.022);
    // The valve, painted red like all important valves.
    mk(g, drum(0.009, 0.009, 0.06, { sides: 10, axis: 'x' }), STEEL, 0.1, low + 0.03, 0.62);
    const wheel = new T.Group();
    wheel.position.set(0.165, low + 0.03, 0.62);
    wheel.rotation.y = PI / 2;
    g.add(wheel);
    const valve = part('valve', [0, 0, 0], { to: wheel });
    mk(valve, loop(0.045, 0.008, 18), RUST);
    for (const a of [0, PI / 3, -PI / 3])
      mk(valve, box(0.084, 0.009, 0.007), a ? RUST : WHITE).rotation.z = a;
    turn(
      DARK,
      [
        [0.05, 0.74],
        [0.044, 0.78],
        [0.034, 0.84],
      ],
      { to: g },
    );
    handle(0.95, 0.042, 0.26);
    return 0.95;
  },
  // The resource monitor: a slate with its screen turned back toward the contractor.
  24(g, { h, part, crew }) {
    const slate = new T.Group();
    h.add(slate);
    // `up` blocks lie on their backs: x across, y up the screen, z towards the reader.
    const panel = (w, tall, thick, color, x = 0, y = 0, z = 0, light) =>
      Object.assign(mk(slate, block(w, thick, tall, { round: 0.12 }), color, x, y, z, light).rotation, {
        x: PI / 2,
      });
    const lamp = (w, tall, x, y, light, z = 0.0335, to = slate) =>
      mk(to, box(w, tall, 0.004), LAMP, x, y, z, light);
    panel(0.52, 0.35, 0.05, WHITE);
    panel(0.53, 0.36, 0.014, DARK, 0, 0, -0.004);
    for (const x of SIDES) {
      panel(0.056, 0.38, 0.074, RUST, x * 0.255);
      for (const y of SIDES) {
        panel(0.074, 0.074, 0.086, DARK, x * 0.253, y * 0.168);
        mk(slate, bolt(0.009, 'z'), STEEL, x * 0.253, y * 0.168, 0.042);
      }
      for (const k of times(4, i => i))
        mk(slate, box(0.03, 0.007, 0.006), DARK, x * 0.255, -0.03 + k * 0.02, 0.037);
    }
    panel(0.435, 0.275, 0.014, DARK, 0, 0.012, 0.022);
    panel(0.415, 0.252, 0.01, GLASS, 0, 0.013, 0.0275);
    // Stock as bars over a grid, with a rising line above that owes a lot to optimism.
    for (const k of times(4, i => i))
      mk(slate, box(0.225, 0.002, 0.002), RUBBER, -0.075, -0.08 + k * 0.045, 0.033);
    for (const k of times(6, i => i)) {
      const tall = 0.035 + [0, 0.028, 0.02, 0.05, 0.068, 0.085][k];
      const x = -0.17 + k * 0.038;
      const bar = part(`bar${k}`, [x, -0.08, 0], { to: slate });
      lamp(0.026, tall, x, -0.08 + tall / 2, k === 2 ? AMBER : GLOW, 0.0335, bar);
    }
    const trend = [
      [-0.17, 0.02],
      [-0.132, 0.05],
      [-0.094, 0.04],
      [-0.056, 0.07],
      [-0.018, 0.088],
      [0.02, 0.108],
    ];
    const line = part('trend', [-0.17, 0.02, 0], { to: slate });
    for (const [i, [x, y]] of trend.slice(1).entries()) {
      const [px, py] = trend[i];
      lamp(Math.hypot(x - px, y - py) + 0.003, 0.004, (x + px) / 2, (y + py) / 2, GREEN, 0.034, line);
      line.children.at(-1).rotation.z = Math.atan2(y - py, x - px);
    }
    lamp(0.125, 0.014, 0.125, 0.112, AMBER);
    for (const k of times(6, i => i)) {
      const y = 0.08 - k * 0.026;
      lamp(0.012, 0.012, 0.068, y, k === 3 ? AMBER : GREEN);
      lamp(
        [0.075, 0.06, 0.082, 0.05, 0.07, 0.064][k],
        0.007,
        0.084 + [0.075, 0.06, 0.082, 0.05, 0.07, 0.064][k] / 2,
        y,
        GREEN,
      );
    }
    // Keys, a knob and a note about not pressing the keys.
    for (const k of times(5, i => i))
      panel(0.034, 0.02, 0.02, k === 4 ? RUST : DARK, -0.15 + k * 0.045, -0.153, 0.026);
    mk(
      slate,
      turned(
        [
          [0.022, 0],
          [0.022, 0.016],
          [0.018, 0.022],
          [0, 0.022],
        ],
        14,
      ),
      STEEL,
      0.135,
      -0.152,
      0.024,
    );
    mk(slate, box(0.003, 0.014, 0.004), RUST, 0.135, -0.145, 0.046);
    mk(slate, box(0.055, 0.05, 0.003), YEL, 0.19, 0.155, 0.032).rotation.z = -0.12;
    for (const k of times(3, i => i))
      mk(slate, box(0.034, 0.0035, 0.004), DARK, 0.189, 0.167 - k * 0.011, 0.0325).rotation.z = -0.12;
    // An aerial that folds, and a battery on the back.
    mk(slate, drum(0.017, 0.014, 0.035, { sides: 12, axis: 'y' }), DARK, 0.2, 0.17, -0.01);
    mk(slate, drum(0.0085, 0.0085, 0.08, { sides: 10, axis: 'y' }), STEEL, 0.2, 0.2, -0.01);
    const aerial = part('aerial', [0.2, 0.2, -0.01], { to: slate });
    mk(aerial, drum(0.0055, 0.0055, 0.075, { sides: 10, axis: 'y' }), BRIGHT, 0.2, 0.275, -0.01);
    mk(aerial, ball(0.016), LAMP, 0.2, 0.355, -0.01, AMBER);
    panel(0.26, 0.17, 0.05, DARK, 0, 0.02, -0.045);
    panel(0.1, 0.05, 0.012, YEL, 0.05, 0.055, -0.072);
    for (const k of times(5, i => i)) mk(slate, box(0.2, 0.006, 0.005), STEEL, 0, -0.045 + k * 0.014, -0.071);
    for (const x of SIDES)
      for (const y of SIDES) mk(slate, bolt(0.007, 'z'), STEEL, x * 0.17, y * 0.12, -0.026).rotation.y = PI;
    return holdScreen(g, slate, crew);
  },
  // The robot controller: a handset with a small map between two thumbsticks.
  26(g, { h, part, crew }) {
    const pad = new T.Group();
    h.add(pad);
    // `up` blocks lie on their backs: x across, y up the screen, z towards the reader.
    const panel = (w, tall, thick, color, x = 0, y = 0, z = 0, light) =>
      Object.assign(mk(pad, block(w, thick, tall, { round: 0.12 }), color, x, y, z, light).rotation, {
        x: PI / 2,
      });
    const lamp = (w, tall, x, y, light, z = 0.0335, to = pad) =>
      mk(to, box(w, tall, 0.004), LAMP, x, y, z, light);
    panel(0.46, 0.22, 0.05, WHITE);
    panel(0.47, 0.23, 0.014, DARK, 0, 0, -0.004);
    for (const x of SIDES) {
      panel(0.11, 0.3, 0.062, RUST, x * 0.215, -0.03);
      for (const y of [0.085, -0.155]) mk(pad, bolt(0.008, 'z'), STEEL, x * 0.25, y, 0.034);
      // A stick in a dark well, with a rubber cap.
      mk(pad, drum(0.04, 0.044, 0.012, { sides: 16, axis: 'z' }), DARK, x * 0.215, 0.02, 0.035);
      const stick = part(x < 0 ? 'stickL' : 'stickR', [x * 0.215, 0.02, 0.036], { to: pad });
      mk(stick, drum(0.009, 0.011, 0.035, { sides: 10, axis: 'z' }), STEEL, x * 0.215, 0.02, 0.04);
      mk(stick, drum(0.024, 0.02, 0.012, { sides: 14, axis: 'z' }), RUBBER, x * 0.215, 0.02, 0.07);
      for (const k of times(3, i => i))
        mk(pad, box(0.045, 0.006, 0.006), DARK, x * 0.215, -0.1 - k * 0.018, 0.032);
    }
    // The map: a dock in the middle and robots going about their business.
    panel(0.27, 0.19, 0.014, DARK, 0, 0.008, 0.022);
    panel(0.25, 0.17, 0.01, GLASS, 0, 0.008, 0.0275);
    for (const k of times(4, i => i)) {
      mk(pad, box(0.24, 0.0015, 0.002), RUBBER, 0, -0.06 + k * 0.045, 0.033);
      mk(pad, box(0.0015, 0.16, 0.002), RUBBER, -0.09 + k * 0.06, 0.008, 0.033);
    }
    lamp(0.022, 0.022, 0, 0.01, AMBER);
    for (const [k, [x, y]] of [
      [-0.075, 0.05],
      [0.06, 0.045],
      [0.085, -0.03],
      [-0.05, -0.045],
    ].entries()) {
      const robot = part(`robot${k}`, [x, y, 0], { to: pad });
      lamp(0.013, 0.013, x, y, k === 1 ? GREEN : GLOW, 0.035, robot);
      const line = lamp(Math.hypot(x, y - 0.01) - 0.02, 0.0025, x / 2, (y + 0.01) / 2, GLOW, 0.0338);
      line.rotation.z = Math.atan2(y - 0.01, x);
    }
    for (const k of times(4, i => i))
      panel(0.03, 0.014, 0.016, k ? DARK : YEL, -0.06 + k * 0.04, -0.098, 0.026);
    // A stubby aerial, and a battery behind.
    mk(pad, drum(0.013, 0.016, 0.03, { sides: 12, axis: 'y' }), DARK, 0.11, 0.12, -0.01);
    const aerial = part('aerial', [0.11, 0.13, -0.01], { to: pad });
    mk(aerial, drum(0.006, 0.006, 0.09, { sides: 10, axis: 'y' }), BRIGHT, 0.11, 0.14, -0.01);
    mk(aerial, ball(0.014), LAMP, 0.11, 0.235, -0.01, AMBER);
    panel(0.2, 0.12, 0.045, DARK, 0, 0.01, -0.04);
    panel(0.08, 0.04, 0.012, YEL, 0.04, 0.03, -0.064);
    return holdScreen(g, pad, crew);
  },
  // The strike designator: a folding dish, a feed horn and a covered switch.
  25(g, { h: body, part, turn, rod, handle }) {
    // The dish turns as it looks for the satellite, with everything that is fixed to it.
    let h = part('dish', [0, AXIS, 0]);
    const dished = { sides: 32, to: h };
    // Eight petals, dished on both sides.
    turn(
      WHITE,
      [
        [0.26, -0.115],
        [0.25, -0.1],
        [0.19, -0.045],
        [0.11, -0.005],
        [0.055, 0.02],
        [0.05, 0.05],
      ],
      dished,
    );
    turn(
      STEEL,
      [
        [0, -0.02],
        [0.09, -0.03],
        [0.18, -0.066],
        [0.258, -0.117],
      ],
      dished,
    );
    turn(
      RUST,
      [
        [0.246, -0.112],
        [0.258, -0.128],
        [0.272, -0.122],
        [0.272, -0.108],
        [0.252, -0.098],
      ],
      dished,
    );
    for (const a of times(8, i => (i * TAU) / 8)) {
      const petal = new T.Group();
      petal.position.y = AXIS;
      petal.rotation.z = a;
      h.add(petal);
      mk(
        petal,
        bar(
          [
            [0, 0.06, 0.026],
            [0, 0.13, 0.002],
            [0, 0.2, -0.042],
            [0, 0.262, -0.1],
          ],
          [0.008, 0.007],
          { up: [1, 0, 0], sides: 6 },
        ),
        DARK,
      );
      mk(petal, box(0.003, 0.17, 0.003), DARK, 0, 0.166, -0.0705).rotation.x = -0.45;
    }
    // Three legs hold the feed where the dish points.
    for (const a of times(3, i => (i * TAU) / 3 + PI / 2))
      mk(
        h,
        bar(
          [
            [0.235 * cos(a), AXIS + 0.235 * sin(a), -0.115],
            [0.022 * cos(a), AXIS + 0.022 * sin(a), -0.275],
          ],
          0.0055,
          { sides: 6 },
        ),
        STEEL,
      );
    turn(
      DARK,
      [
        [0, -0.302],
        [0.018, -0.302],
        [0.03, -0.29],
        [0.03, -0.262],
        [0.014, -0.24],
        [0, -0.238],
      ],
      { sides: 14, to: h },
    );
    mk(h, ball(0.022), LAMP, 0, AXIS, -0.312, RED);
    h = body;
    rod(0.043, 0.42, WHITE, 0);
    for (const z of [0.06, 0.36]) turn(BLUE, bandOf(0.043, 0.03, 0.007), { z, to: g });
    turn(DARK, [
      [0.056, 0.02],
      [0.064, 0.03],
      [0.06, 0.055],
      [0.044, 0.065],
    ]);
    // The sight: a ring, a cross and a very small dot for a very large mistake.
    mk(h, block(0.165, 0.11, 0.25), BLUE, 0, 0.14, 0.225);
    mk(h, block(0.175, 0.03, 0.26), DARK, 0, 0.1, 0.225);
    mk(h, block(0.13, 0.014, 0.14), DARK, 0, 0.197, 0.265);
    mk(h, block(0.115, 0.012, 0.125), GLASS, 0, 0.201, 0.265);
    for (const r of [0.018, 0.042])
      mk(h, loop(r, 0.0028, 24), LAMP, 0, 0.209, 0.265, GLOW).rotation.x = PI / 2;
    for (const s of SIDES) {
      mk(h, box(0.022, 0.003, 0.0035), LAMP, s * 0.04, 0.209, 0.265, GLOW);
      mk(h, box(0.0035, 0.003, 0.022), LAMP, 0, 0.209, 0.265 + s * 0.04, GLOW);
    }
    mk(h, box(0.006, 0.004, 0.006), LAMP, 0, 0.2095, 0.265, RED);
    // The switch has a lid, for all the good it does.
    hazard(h, 0, 0.1975, 0.145, 0.12, 0.05).rotation.x = -PI / 2;
    const toggle = part('toggle', [0, 0.196, 0.145]);
    mk(toggle, drum(0.011, 0.007, 0.024, { sides: 10, axis: 'y' }), BRIGHT, 0, 0.198, 0.145).rotation.x =
      0.35;
    const lid = part('lid', [0, 0.202, 0.112]);
    mk(
      lid,
      bar(
        [
          [0, 0.202, 0.112],
          [0, 0.236, 0.118],
          [0, 0.246, 0.15],
          [0, 0.232, 0.176],
        ],
        [0.024, 0.0045],
        { sides: 6 },
      ),
      RUST,
    );
    for (const s of SIDES) {
      // Folding solar wings, three cells by two.
      const wing = new T.Group();
      wing.position.set(s * 0.09, 0.118, 0.225);
      wing.rotation.z = s * 0.12;
      h.add(wing);
      mk(wing, drum(0.012, 0.012, 0.13, { sides: 10 }), STEEL, 0, 0, -0.065);
      const fold = part(s < 0 ? 'wingL' : 'wingR', [0, 0, 0], { to: wing });
      mk(fold, block(0.22, 0.012, 0.15), WHITE, s * 0.12);
      for (const i of times(3, k => k))
        for (const j of SIDES) {
          mk(fold, box(0.062, 0.006, 0.062), 0x1f3f78, s * (0.05 + i * 0.07), 0.0055, j * 0.0345);
          mk(fold, box(0.062, 0.007, 0.002), BRIGHT, s * (0.05 + i * 0.07), 0.0055, j * 0.0345);
        }
      mk(
        fold,
        bar(
          [
            [s * 0.01, -0.006, 0],
            [s * 0.2, -0.016, 0],
          ],
          0.006,
          { sides: 6 },
        ),
        STEEL,
      );
    }
    mk(
      h,
      cable(
        [
          [0.05, 0.12, 0.35],
          [0.085, 0.07, 0.37],
          [0.08, 0.02, 0.28],
          [0.06, 0.02, 0.1],
          [0.045, AXIS, 0.03],
        ],
        0.0075,
      ),
      DARK,
    );
    handle(0.5, 0.038, 0.24);
    return 0.5;
  },
  hammer(g, { h, turn, handle }) {
    // Two striking faces on a steel core: one for building, one for changing your mind.
    const upright = (profile, sides) => turned(profile, sides, 'y');
    mk(h, block(0.15, 0.3, 0.15), STEEL, 0, AXIS);
    mk(h, block(0.19, 0.15, 0.2), YEL, 0, AXIS);
    for (const s of SIDES) {
      const face = new T.Group();
      face.position.y = AXIS;
      face.rotation.x = s < 0 ? PI : 0;
      h.add(face);
      mk(face, block(0.206, 0.02, 0.216), DARK, 0, 0.074);
      mk(
        face,
        upright(
          [
            [0.09, 0.14],
            [0.098, 0.146],
            [0.098, 0.2],
            [0.088, 0.206],
          ],
          20,
        ),
        RUST,
      );
      for (const k of times(2, i => i))
        mk(face, upright(bandOf(0.09, 0.014, 0.014), 20), BRIGHT, 0, 0.155 + k * 0.022);
      mk(
        face,
        upright(
          [
            [0.1, 0.2],
            [0.122, 0.208],
            [0.134, 0.225],
            [0.134, 0.286],
            [0.124, 0.3],
            [0, 0.3],
          ],
          20,
        ),
        DARK,
      );
      mk(
        face,
        upright(
          [
            [0.108, 0.298],
            [0.116, 0.302],
            [0.112, 0.313],
            [0, 0.315],
          ],
          20,
        ),
        BRIGHT,
      );
      for (const a of times(8, i => (i * TAU) / 8))
        mk(face, box(0.02, 0.044, 0.008), RUBBER, 0.133 * sin(a), 0.256, 0.133 * cos(a)).rotation.y = a;
      // Side plates, with a lit window and four bolts.
      mk(h, block(0.014, 0.12, 0.17), STEEL, s * 0.098, AXIS);
      mk(h, box(0.008, 0.05, 0.09), DARK, s * 0.104, AXIS);
      mk(h, box(0.006, 0.034, 0.074), LAMP, s * 0.108, AXIS, 0, GLOW);
      for (const y of SIDES)
        for (const z of SIDES)
          mk(h, bolt(0.011, 'x'), DARK, s * 0.104, AXIS + y * 0.044, z * 0.066).rotation.y = s < 0 ? PI : 0;
    }
    hazard(h, 0, AXIS, -0.102, 0.15, 0.06);
    // A small level on top, because standards. The bubble is never quite in the middle.
    mk(h, block(0.05, 0.034, 0.1), DARK, 0, 0.14, 0.13);
    mk(h, drum(0.013, 0.013, 0.076, { sides: 12 }), LAMP, 0, 0.16, 0.092, GREEN);
    for (const z of [0.115, 0.14]) turn(DARK, bandOf(0.013, 0.004, 0.0015), { y: 0.16, z, sides: 12 });
    mk(h, ball(0.0075), WHITE, 0, 0.169, 0.121);
    // The haft: painted, striped, and marked off in centimetres.
    turn(
      STEEL,
      [
        [0.048, 0.09],
        [0.054, 0.1],
        [0.05, 0.16],
        [0.04, 0.18],
      ],
      { to: g },
    );
    turn(
      YEL,
      [
        [0.034, 0.16],
        [0.036, 0.2],
        [0.032, 0.36],
        [0.034, 0.52],
      ],
      { sides: 16, to: g },
    );
    for (const z of [0.2, 0.235]) turn(DARK, bandOf(0.0355, 0.018, 0.002), { z, sides: 16, to: g });
    for (const k of times(12, i => i))
      mk(g, box(k % 5 ? 0.01 : 0.02, 0.003, 0.003), DARK, 0, AXIS + 0.0335, 0.29 + k * 0.017);
    // A tape measure on a clip.
    mk(g, block(0.03, 0.062, 0.062), RUST, 0.05, AXIS - 0.01, 0.4);
    mk(g, drum(0.022, 0.02, 0.006, { sides: 14, axis: 'x' }), WHITE, 0.064, AXIS - 0.01, 0.4);
    mk(g, box(0.014, 0.003, 0.03), YEL, 0.05, AXIS - 0.04, 0.38);
    handle(0.66, 0.044, 0.3);
    return 0.66;
  },
};

// The wands: a coil of rings around a barrel. Sonic, heat and pulse.
function wand(g, { h, part, flare, turn, rod, ring, handle }, id) {
  const heat = id === 16,
    pulse = id === 22;
  const light = heat ? HEAT : GLOW;
  const trim = heat ? RUST : BLUE;
  rod(0.05, 0.6, WHITE, -0.02);
  if (heat) flare('flame', [0, AXIS, -0.11], 0.05, 0.3);
  // The tip: a glowing eye between three prongs.
  turn(
    DARK,
    [
      [0.036, -0.09],
      [0.05, -0.088],
      [0.074, -0.06],
      [0.074, -0.02],
      [0.05, -0.005],
    ],
    { sides: 20 },
  );
  turn(
    LAMP,
    [
      [0, -0.112],
      [0.022, -0.104],
      [0.037, -0.085],
    ],
    { light, sides: 16 },
  );
  for (const a of times(3, i => (i * TAU) / 3 + PI / 2)) {
    const [x, y] = [cos(a), sin(a)];
    mk(
      h,
      bar(
        [
          [x * 0.066, AXIS + y * 0.066, -0.04],
          [x * 0.07, AXIS + y * 0.07, -0.1],
          [x * 0.044, AXIS + y * 0.044, -0.145],
        ],
        [
          [0.013, 0.011],
          [0.011, 0.009],
          [0.005, 0.005],
        ],
        { sides: 8 },
      ),
      STEEL,
    );
  }
  for (const k of times(4, i => i)) {
    const r = pulse ? 0.25 - k * 0.04 : 0.105;
    const z = k * 0.1;
    turn(
      trim,
      [
        [r - 0.018, z - 0.016],
        [r + 0.014, z - 0.016],
        [r + 0.022, z - 0.007],
        [r + 0.022, z + 0.01],
        [r + 0.012, z + 0.018],
        [r - 0.018, z + 0.018],
      ],
      { sides: 28 },
    );
    ring(r - 0.004, 0.0125, LAMP, z + 0.033, light, part(`coil${k}`, [0, 0, 0], { lit: true }));
    // Stays from the barrel, so the rings float on something.
    for (const a of times(4, i => ((i + 0.5) * TAU) / 4)) {
      const stay = mk(
        h,
        box(r - 0.05, 0.016, 0.014),
        STEEL,
        (cos(a) * (r + 0.04)) / 2,
        AXIS + (sin(a) * (r + 0.04)) / 2,
        z,
      );
      stay.rotation.z = a;
      if (!k)
        mk(h, bolt(0.009), BRIGHT, cos(a) * (r + 0.02), AXIS + sin(a) * (r + 0.02), z).rotation.z =
          a - PI / 2;
    }
    turn(k % 2 ? DARK : COPPER, bandOf(0.05, 0.05, 0.006), { z: z + 0.022, sides: 16 });
  }
  // The works: a body with a screen, a charge pack below and a cable between.
  mk(h, block(0.112, 0.1, 0.25), trim, 0, 0.135, 0.49);
  mk(h, block(0.12, 0.026, 0.258), DARK, 0, 0.098, 0.49);
  mk(h, block(0.082, 0.012, 0.13), DARK, 0, 0.187, 0.5);
  mk(h, box(0.07, 0.006, 0.115), GLASS, 0, 0.192, 0.5);
  for (const k of times(5, i => i)) {
    const long = [0.014, 0.034, 0.052, 0.03, 0.018][k];
    mk(h, box(long, 0.004, 0.009), LAMP, 0, 0.196, 0.464 + k * 0.017, light);
  }
  for (const s of SIDES) {
    for (const k of times(3, i => i)) mk(h, box(0.005, 0.036, 0.01), DARK, s * 0.056, 0.14, 0.42 + k * 0.022);
    for (const z of [0.385, 0.595])
      mk(h, bolt(0.007, 'x'), STEEL, s * 0.058, 0.1, z).rotation.y = s < 0 ? PI : 0;
    mk(
      h,
      drum(0.017, 0.015, 0.012, { sides: 12, axis: 'x' }),
      YEL,
      s * 0.056 - (s < 0 ? 0.012 : 0),
      0.14,
      0.545,
    );
  }
  if (!heat) readout(h, 0.14, 0.617, 0.084, 0.05, light, pulse ? 1 : 0.7);
  mk(h, block(0.075, 0.07, 0.15), WHITE, 0, -0.025, 0.46);
  mk(h, block(0.082, 0.018, 0.156), DARK, 0, -0.025, 0.46);
  for (const k of times(3, i => i))
    mk(h, box(0.012, 0.012, 0.004), LAMP, -0.018 + k * 0.018, -0.004, 0.536, k < 2 ? GREEN : AMBER);
  mk(
    h,
    cable(
      [
        [0.03, -0.045, 0.4],
        [0.05, -0.05, 0.34],
        [0.062, 0, 0.32],
        [0.05, 0.05, 0.34],
      ],
      0.008,
    ),
    DARK,
  );
  if (heat) {
    // A slotted shield over the hottest stretch, and it is still too hot.
    mk(h, block(0.19, 0.15, 0.1), RUST, 0, AXIS, 0.365);
    for (const s of SIDES)
      for (const k of times(4, i => i))
        mk(h, box(0.006, 0.09, 0.012), LAMP, s * 0.0945, AXIS, 0.332 + k * 0.022, HEAT);
    for (const k of times(4, i => i))
      mk(h, block(0.2, 0.012, 0.09), STEEL, 0, AXIS - 0.066 + k * 0.044, 0.365);
    readout(h, 0.148, 0.617, 0.084, 0.042, light, 1);
    hazard(h, 0, 0.108, 0.622, 0.1, 0.022);
  }
  turn(
    STEEL,
    [
      [0.05, 0.56],
      [0.056, 0.565],
      [0.05, 0.585],
      [0.036, 0.6],
    ],
    { to: g },
  );
  handle(0.69, 0.045, 0.27);
  return 0.69;
}

// Tools that are swung instead of pushed. `chop` lifts them slowly, from 0 to 1, and drops
// them fast.
const CHOP = 0.85; // Seconds.
export const SWUNG = new Set([8]);
export function chop(time) {
  const t = (time / CHOP) % 1;
  if (t < 0.6) return (1 - cos((PI * t) / 0.6)) / 2;
  return t < 0.76 ? 1 - ((t - 0.6) / 0.16) ** 2 : 0;
}

// `hands` is true for your own arms, 'crew' for a tool in the hands of a whole contractor,
// which needs `finishCrewTool` once its parts are joined, or false for the tool alone.
export function toolModel(id, hands = true) {
  const g = new T.Group();
  const parts = kitOf(g);
  parts.crew = hands === 'crew';
  const z =
    typeof id === 'number' && id < 4
      ? brushOf(g, parts, id)
      : [7, 11, 14, 15, 19].includes(id)
        ? vacuum(g, parts, id)
        : [5, 6, 10, 13, 18].includes(id)
          ? wideHead(g, parts, id)
          : [12, 16, 22].includes(id)
            ? wand(g, parts, id)
            : (id === 23 ? BUILD.hammer : BUILD[id])(g, parts);
  g.grip = z;
  if (hands === true) addHands(g, id, z, g.thick ?? 0.012);
  return g;
}
