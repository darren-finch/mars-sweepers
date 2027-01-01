// The story scenes, always from the player's own eyes. A scene is a list of shots. Each
// one says where the eyes are, what the hands and the others do, and which lines are
// said. Rooms on Earth are sets of their own; Mars is the real world of this save.
//
// Shots use the storyboard's axes (tools/storyboards): metres, X right, Y ahead, Z up.
import * as T from 'three';
import { calm } from '../core/util.js';
import { LIFE } from '../data/cinema.js';
import { hash } from '../world/biomes.js';
import { regionAt } from '../world/grid.js';
import { heightAt, walkingHeight } from '../world/surface.js';
import {
  WHEELS,
  aimForearm,
  bossModel,
  broom,
  contractorFigure,
  fingersOf,
  grip,
  hand,
  ledgerModel,
  rocketModel,
  toothbrush,
} from './cast.js';
import { axes, Form, free } from './form.js';
import { bossLife, breath, createSprings, flexFingers, handLife, ledgerLife, settle } from './life.js';
import { cam, present, sun } from './renderer.js';
import {
  backdrop,
  BAR,
  bossOfficeSet,
  cabinSet,
  hatch,
  helmet,
  helmetInside,
  launchSmoke,
  launchView,
  nameTag,
  officeSet,
  planet,
  sitePlan,
} from './story-sets.js';

const { atan2, cos, exp, max, min, PI, sin } = Math;
const v3 = (...a) => new T.Vector3(...a);
const clamp = (v, a = 0, b = 1) => max(a, min(b, v));
const lerp = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t);
const smooth = t => ((t = clamp(t)), t * t * (3 - 2 * t));
// How far through a move we are, given when it starts and how long it takes.
const move = (t, from, secs) => smooth((t - from) / secs);
const facing = (at, target) => atan2(target[0] - at[0], at[1] - target[1]);
const wave = (t, rate = 9) => sin(t * rate);

/* ---------- Hands ---------- */

// Hands are built in front of eyes that look along +Y from the origin, then carried by
// the camera. Fingers and back are directions: right, ahead, up.
const elbow = (side, right = 0.36, ahead = 0.12, up = -0.52) => [
  side === 'right' ? right : -right,
  ahead,
  up,
];
const turned = (from, to, t) => from + atan2(sin(to - from), cos(to - from)) * t;
function palm(g, at, fingers, back, wear = 'suit', side = 'right', more = {}) {
  const y = v3(...fingers).normalize();
  const z = v3(...back);
  z.addScaledVector(y, -z.dot(y)).normalize();
  return hand(g, axes(at, y.clone().cross(z), y, z), { wear, side, elbow: elbow(side), live: true, ...more });
}

// Something you hold: a group that can sway on its own.
function held(build) {
  const g = new Form();
  build(g);
  const object = g.done();
  object.traverse(part => {
    part.frustumCulled = false;
  });
  return object;
}

// Both hands on a broom whose head is out of the way, or on the floor ahead.
const broomInHand = (top, foot, places) =>
  held(g => {
    broom(g, top, foot);
    const [a, b] = [v3(...top), v3(...foot)];
    const way = b.clone().sub(a).normalize();
    for (const { along, side, back, elbows } of places)
      grip(g, a.clone().addScaledVector(way, along).toArray(), way.toArray(), elbow(side, ...elbows), back, {
        wear: 'earth',
        side,
        live: true,
      });
  });

// Sweeping, in the axes of eyes that look down at the floor by `tilt`. The bristles push
// ahead along the floor, lift, and come back; the top hand gives a little and the lower
// one does the work, so the handle swings instead of sliding.
const SWEEP = {
  top: [0.27, 0.36, -0.2],
  foot: [-0.18, 2.36, -0.42],
  tilt: 0.5,
  first: 0.4, // When each of the three strokes starts, and how far apart they are.
  apart: 1.7,
  back: -0.13,
  ahead: 0.17,
  lift: 0.075,
};
function sweepAt(t) {
  const { first, apart, back, ahead, lift } = SWEEP;
  const n = clamp(Math.floor((t - first) / apart), 0, 2);
  const s = (t - first - n * apart) / apart;
  // A push starts hard and eases off. The way back is quicker and off the floor.
  const push = 1 - (1 - clamp(s / 0.4)) ** 2.2;
  const home = smooth((s - 0.46) / 0.32);
  return {
    push: push * (1 - home),
    far: lerp(back, ahead, push * (1 - home)) + 0.03 * n * (1 - home),
    high: lift * sin(PI * clamp((s - 0.44) / 0.36)),
    down: s > 0 && s < 0.42,
  };
}
function sweepWith(object, { far, high }) {
  const { top, foot, tilt } = SWEEP;
  const [c, s] = [cos(tilt), sin(tilt)];
  const floor = (ahead, up) => v3(0, ahead * c - up * s, ahead * s + up * c);
  const [from, to] = [v3(...top), v3(...foot)];
  const hand = from.clone().add(floor(0.26 * far, -0.1 * far + 0.3 * high));
  const head = to.clone().add(floor(far, high));
  object.quaternion.setFromUnitVectors(to.clone().sub(from).normalize(), head.sub(hand).normalize());
  object.position.copy(hand).sub(from.applyQuaternion(object.quaternion));
}

const onTheBar = wear =>
  held(g => {
    for (const [s, side] of [
      [-1, 'left'],
      [1, 'right'],
    ])
      grip(g, [s * 0.27, ...BAR], [1, 0, 0], [s * 0.42, 0.1, 0.78], [0, -0.2, 1], {
        wear,
        side,
        r: 0.021,
        live: true,
      });
  });

// Hands on the bar tighten at liftoff, shake with it, then shift their hold. They turn
// around the bar, so they never leave it.
function brace(grips, t) {
  if (calm) return;
  const hold = 0.1 * exp(-t / 1.4) - 0.05 * move(t, 3.2, 0.5) + 0.05 * move(t, 4.4, 0.6);
  grips.rotation.x = hold + 0.012 * exp(-t / 3) * wave(t, 43);
  grips.position.set(0, ...BAR).sub(v3(0, ...BAR).applyEuler(grips.rotation));
}

/* ---------- The boss and Ledger ---------- */

const CURL = 'hold';
// The cup at his mouth, with the handle out to the side.
const SIP = { at: [-0.135, -0.17, 1.475], palm: [-0.7, -0.7, 0], way: [0.7, -0.7, 0.12] };
const BOSS = {
  mug: {
    right: [-0.29, -0.3, 1.17],
    rightHand: CURL,
    rightPalm: [-1, -0.12, 0],
    rightWay: [0.12, -1, 0],
  },
  board: { left: [0.2, -0.3, 1.06], board: true },
  open: {
    left: [0.56, -0.3, 1.28],
    right: [-0.56, -0.3, 1.28],
    leftHand: 'open',
    rightHand: 'open',
    leftPalm: [0.3, 0.75, -0.5],
    rightPalm: [-0.3, 0.75, -0.5],
  },
};

// Wheels turn as far as he drives, so he never slides.
function driveLedger(ledger, from, to, share, height) {
  const at = lerp(from, to, share);
  ledger.at(at[0], at[1], height(at[0], at[1]));
  return (share * Math.hypot(to[0] - from[0], to[1] - from[1])) / 0.135;
}

/* ---------- The scenes ---------- */

// What a shot can use: the set it plays on, the cast, `t` seconds and `u` from 0 to 1.
const ACT_ONE = [
  {
    set: 'office',
    secs: 6.5,
    fade: 1.4,
    wide: 80,
    // Your weight goes into each push.
    eyes(t) {
      const { push } = sweepAt(t);
      return [
        [0.1 - 0.015 * push, 0.4 + 0.05 * push, 1.62 - 0.028 * push],
        [-0.1, 2.6 + 0.03 * push, lerp(0.42, 0.62, move(t, 5, 1.4))],
      ];
    },
    enter({ carry, add }) {
      // Straight down the handle to the pile on the floor.
      const broomstick = broomInHand(SWEEP.top, SWEEP.foot, [
        { along: 0.13, side: 'right', back: [0.2, 0.2, 1], elbows: [0.5, 0.05, -0.42] },
        { along: 0.5, side: 'left', back: [-0.6, 0.2, 0.7], elbows: [0.34, 0.1, -0.5] },
      ]);
      carry('broom', broomstick);
      // Crumbs between the bristles and the pile, for the broom to push.
      const crumbs = new T.Group();
      for (let i = 0; i < 18; i++) {
        const [a, b, c] = [1, 2, 3].map(n => hash(31, i, n, 0));
        const crumb = held(g =>
          g.blob(i % 3 ? 'officedust2' : 'officedust', [0, 0, 0], 0.007 + 0.011 * c, i, 0.25, 1),
        );
        crumb.position.set(-0.29 + 0.42 * a, 2.22 + 0.36 * b, 0.008);
        crumb.userData.lead = 0.05 + 0.05 * c;
        crumbs.add(crumb);
      }
      add(crumbs, 'crumbs');
    },
    frame({ hands, props }, t) {
      // Three strokes, then the footsteps.
      const stroke = sweepAt(t);
      sweepWith(hands.broom, stroke);
      if (!stroke.down) return;
      const bristles = hands.broom.localToWorld(v3(...SWEEP.foot)).y;
      for (const crumb of props.crumbs.children) {
        const { position, rotation, userData } = crumb;
        const y = bristles + userData.lead;
        if (y <= position.y || y > position.y + 0.3) continue;
        rotation.x -= (y - position.y) * 40;
        position.y = y;
      }
    },
    cues: [
      [0.4, 'sweepStroke'],
      [2.1, 'sweepStroke'],
      [3.8, 'sweepStroke'],
      [5, 'officeStep'],
      [5.5, 'officeStep'],
      [6, 'officeStep'],
    ],
  },
  {
    set: 'office',
    secs: 4.2,
    wide: 74,
    eyes: t => [[0.1, 0.6, 1.62], lerp([0.4, 3, 0.7], [0.75, 4, 1.32], move(t, 0, 0.9))],
    enter({ carry, boss }) {
      carry(
        'broom',
        broomInHand(
          [-0.3, 0.55, 0.02],
          [-0.36, 0.72, -1.3],
          [{ along: 0.2, side: 'left', back: [-0.7, 0.7, 0], elbows: [0.5, 0.1, -0.42] }],
        ),
      );
      boss.show();
    },
    frame({ boss }, t) {
      const walk = move(t, -0.4, 1.7);
      const at = lerp([2.4, 6.2], [1, 3.1], walk);
      boss.at(at[0], at[1], 0.03 * Math.abs(sin(t * 7)) * (walk < 1 ? 1 : 0), facing(at, [0.1, 0.6]));
      boss.pose({ ...BOSS.mug, ...BOSS.board, mood: 'flat', head: [0.05 + 0.02 * wave(t, 3), 0, 0.05] });
    },
    lines: [[1.3, 'opening.room']],
    cues: [
      [0.1, 'officeStep'],
      [0.6, 'officeStep'],
    ],
  },
  {
    set: 'office',
    secs: 5,
    wide: 82,
    eyes: (t, u) => [lerp([3.2, 6.1, 1.62], [3.35, 6.8, 1.62], move(t, 0, 3)), [4.12, 12, 1.62]],
    enter({ boss }) {
      boss.show();
    },
    frame({ boss, sets }, t) {
      // One push on the handle, then he steps aside and turns to show it off. His arm
      // goes from in front of him out to the side, and never behind him.
      const push = move(t, 0.25, 0.6);
      const aside = move(t, 0.95, 1.2);
      sets.office.doors(max(0.001, move(t, 0.7, 1.7) + settle(t, 2.3, 0.05)));
      const at = lerp([4.62, 9.18], [5.2, 8.75], aside);
      const step = aside > 0 && aside < 1 ? 0.025 * Math.abs(sin(t * 8)) : 0;
      boss.at(...at, step, turned(facing(at, [4.05, 9.95]), facing(at, [3.1, 6.2]), aside));
      boss.pose({
        left: [0.29, -0.12, 0.95],
        right: lerp(lerp([-0.24, -0.3, 1.05], [-0.16, -0.5, 1.14], push), [-0.62, -0.24, 1.27], aside),
        rightHand: aside > 0.4 ? 'open' : 'flat',
        rightPalm: lerp([0.1, 0.5, 1], [-0.1, 0.45, -0.9], aside),
        rightWay: lerp([0.1, -0.8, 0.55], [-1, -0.12, 0.22], aside),
        mood: 'proud',
        head: [0, 0, lerp(0.05, -0.12, aside)],
      });
    },
    lines: [[2.6, 'opening.bigger']],
    cues: [[0.7, 'doorOpen']],
  },
  {
    set: 'office',
    secs: 6,
    wide: 70,
    eyes: () => [
      [0.1, 0.9, 1.62],
      [0.42, 2.6, 1.42],
    ],
    enter({ carry, boss }) {
      boss.show();
      carry(
        'broom',
        broomInHand(
          [-0.27, 0.5, -0.02],
          [-0.33, 0.68, -1.3],
          [{ along: 0.11, side: 'left', back: [-0.7, 0.7, 0], elbows: [0.5, 0.1, -0.42] }],
        ),
      );
    },
    frame({ boss, said }, t) {
      const at = [0.55, 2.35];
      // His hand is up before you finish.
      const up = move(said('opening.ask'), 1.7, 0.45);
      boss.at(...at, 0, facing(at, [0.1, 0.9]));
      boss.pose({
        board: true,
        left: [0.1, -0.29, 1.12],
        right: lerp([-0.29, -0.12, 0.92], [-0.34, -0.36, 1.32], up),
        rightHand: up > 0.4 ? 'open' : 'rest',
        rightPalm: lerp([-1, 0, 0.1], [0.05, 1, 0.12], up),
        rightWay: lerp([0, -0.15, -1], [-0.05, -0.05, 1], up),
        mood: up > 0.4 ? 'sorry' : 'flat',
        head: [0.03, 0.08 * up, 0.1 + 0.05 * up * wave(t, 5)],
      });
    },
    lines: [
      [0.5, 'opening.ask'],
      [0.6, 'opening.budget'],
    ],
  },
  {
    set: 'office',
    secs: 4.8,
    wide: 74,
    eyes: t => [
      [0.1, 0.9, lerp(1.62, 1.5, move(t, 0.5, 0.7))],
      [0.36, 2.6, 1.34],
    ],
    enter({ carry, boss, add }) {
      boss.show();
      add(
        held(g => broom(g, [-1, 3.1, 0.06], [-0.35, 1.95, 0.1])),
        'floorBroom',
      );
      carry(
        'plead',
        held(g => {
          for (const [s, side] of [
            [-1, 'left'],
            [1, 'right'],
          ])
            palm(g, [s * 0.2, 0.44, -0.235], [-s * 0.12, 0.8, 0.42], [s * 0.25, 0.42, -0.85], 'earth', side, {
              curl: 'open',
            });
        }),
      );
    },
    frame({ boss, hands }, t) {
      const at = [0.45, 2.55];
      const away = move(t, 1.6, 0.8);
      hands.plead.position.z = lerp(-0.4, 0, move(t, 0.4, 0.6)) + 0.008 * wave(t, 6);
      boss.at(...at, 0, facing(at, [0.1, 0.9]) + 0.25 * away);
      // He looks at the wall and has some coffee about it.
      const drink = move(t, 2.3, 0.7) - move(t, 3.9, 0.6);
      boss.pose({
        ...BOSS.mug,
        right: lerp(BOSS.mug.right, SIP.at, drink),
        rightPalm: lerp(BOSS.mug.rightPalm, SIP.palm, drink),
        rightWay: lerp(BOSS.mug.rightWay, SIP.way, drink),
        sip: -0.45 * move(t, 2.75, 0.4) * drink,
        left: [0.16, -0.31, 1.13],
        board: true,
        mood: 'blank',
        head: [0.05 - 0.12 * drink, -0.05 * away, -0.3 * away * (1 - 0.6 * drink)],
      });
    },
    lines: [[0.8, 'opening.plead']],
    cues: [[0.1, 'clatter']],
  },
  {
    set: 'office',
    secs: 7,
    wide: 72,
    out: 0.12,
    eyes: t => [[4.3, 2.6, 1.62], lerp([5.1, 4.6, 1.5], [5.75, 4.15, 1.6], move(t, 1.6, 0.9))],
    enter({ boss }) {
      boss.show('mug');
    },
    frame({ boss }, t) {
      const at = [5.35, 4.1];
      // He thinks. He finds the poster. He points.
      const idea = move(t, 1.7, 0.7);
      boss.at(...at, 0, facing(at, [4.3, 2.6]));
      boss.pose({
        ...BOSS.mug,
        left: lerp([0.13, -0.29, 1.4], [0.6, -0.16, 1.4], idea),
        leftHand: idea > 0.5 ? 'point' : 'rest',
        leftPalm: lerp([0.5, -1, 0.2], [0, -0.3, 1], idea),
        leftWay: lerp([-0.35, 0.1, 1], [1, 0.05, 0.3], idea),
        mood: idea > 0.5 ? 'sly' : 'think',
        head: [lerp(-0.12, 0.02, idea), 0.05, lerp(0.35, 0.1, idea)],
      });
    },
    lines: [[1.9, 'opening.mars']],
    tail: 1.6,
  },
];

const LIFTOFF = {
  set: 'liftoff',
  secs: 7,
  wide: 92,
  eyes(t) {
    const shake = 0.012 * exp(-t / 3.4);
    return [
      [shake * wave(t, 47), shake * wave(t, 53), 1.4 + shake * wave(t, 61)],
      [0.02, 1.2, 1.27],
      -3 + 60 * shake * wave(t, 41),
    ];
  },
  enter({ add }) {
    add(onTheBar('earth'), 'grip');
  },
  // The city tilts away and drops out of the window.
  frame({ sets, props }, t) {
    brace(props.grip, t);
    const climb = t * t;
    const { view, sky } = sets.liftoff;
    view.rotation.y = lerp(0.1, 0.3, clamp(t / 7));
    view.position.set(-4, 0, 26 - climb * 1.9);
    const high = clamp((t - 2) / 5);
    sky.low.value.set(0xf3ae72).lerp(new T.Color(0x35507c), high * 0.8);
    sky.high.value.set(0x6e9cc4).lerp(new T.Color(0x0b1024), high);
    sky.stars.value = clamp((t - 5) / 2) * 0.7;
  },
  cues: [
    [0, 'liftoff'],
    [0.05, 'rumble'],
  ],
};

// Your hands stay on the helmet's ear pieces and your arms do the turning: it lies in your
// lap with the visor up, and rolls forward until it looks where you look. `grip` is how far
// the fingers point up, measured on the helmet; elbows go from your knees out to the sides.
const ROLL = {
  from: 2.15,
  to: 0.12,
  grip: 0.4,
  ear: 0.069, // From the wrist to the middle of the palm.
  elbows: { low: [0.38, 0.44, 0.38], high: [0.47, 0.12, 0.84], over: [0.44, 0.2, 1.8] },
};
const SUIT_UP = {
  set: 'earthView',
  secs: 6,
  wide: 90,
  out: 0.5,
  eyes: t => [[0, 0, 1.4], lerp([0, 0.95, 0.86], [0, 1.2, 1.26], move(t, 2.1, 1.5))],
  enter({ carry, add }) {
    const lift = new T.Group();
    lift.shell = helmet();
    lift.shell.scale.setScalar(0.8);
    lift.shell.rotation.z = PI;
    const { grip: up, ear } = ROLL;
    lift.palms = [
      [-1, 'left'],
      [1, 'right'],
    ].map(([s, side]) =>
      held(g =>
        palm(g, [s * 0.217, -ear * cos(up), -ear * sin(up)], [0, cos(up), sin(up)], [s, 0, 0], 'suit', side, {
          curl: [30, 14, 10],
          thumb: [0.034, 0.05, -0.034],
          elbow: [s * 0.4, -0.36, -0.39],
          bends: true,
        }),
      ),
    );
    lift.add(lift.shell, ...lift.palms);
    add(lift, 'helmet');
    carry('inside', helmetInside(), true);
  },
  // The helmet comes up, over your eyes, and the view goes dark.
  frame({ props, hands, sets }, t) {
    // Look it over, roll it to face forward, lift it clear over your head, and bring it down.
    // From inside you only ever see the edge of the visor, so nothing cuts through.
    const turn = move(t, 1.2, 1.6);
    const up = move(t, 3.4, 0.9);
    const down = move(t, 4.25, 0.9);
    const lift = props.helmet;
    const look = (1 - turn) * smooth(t / 0.8);
    const held = 0.92 + 0.1 * turn + 0.04 * sin(PI * turn);
    lift.position.set(0, lerp(0.58, 0.5, up), lerp(held, 2.35, up));
    lift.rotation.set(
      lerp(ROLL.from, ROLL.to, turn) + 0.07 * look * sin(t * 2.6) + settle(t, 2.8),
      0.08 * look * sin(t * 1.9),
      0,
    );
    lift.visible = up < 1;
    // Elbows stay with your body, so the wrists bend as the helmet rolls.
    const { low, high, over } = ROLL.elbows;
    const [out, ahead, height] = lerp(lerp(low, high, turn), over, up);
    lift.updateMatrix();
    const back = lift.matrix.clone().invert();
    lift.palms.forEach((object, k) =>
      aimForearm(object, v3(k ? out : -out, ahead, height).applyMatrix4(back)),
    );
    hands.inside.visible = down > 0;
    hands.inside.position.set(0, 0, lerp(0.42, 0, down));
    sets.earthView.world.rotation.z += 0.0004;
  },
  cues: [[5, 'suitSeal']],
};

const MARS_AHEAD = {
  set: 'marsView',
  secs: 4.8,
  wide: 88,
  fade: 0.7,
  out: 0.9,
  eyes: t => [lerp([0, 0, 1.42], [0, 0.18, 1.42], move(t, 0, 4.8)), [0.03, 1.2, 1.36]],
  enter({ carry }) {
    carry(
      'hand',
      held(g =>
        palm(g, [0.3, 0.72, -0.27], [-0.25, 0.32, 0.9], [0.1, -0.95, 0.3], 'suit', 'right', {
          curl: [3, 6, 4],
        }),
      ),
    );
  },
  frame({ hands, sets }, t) {
    hands.hand.position.set(
      0.05 * (1 - move(t, 0.2, 1)),
      -0.12 * move(t, 0, 4.8),
      -0.3 * (1 - move(t, 0.2, 1)),
    );
    sets.marsView.world.scale.setScalar(1 + t * 0.03);
  },
};

// Landing: you come down the ramp at the origin, and play begins `HOME` metres ahead.
export const HOME = 13;
const DUST = 0.2; // How deep the storyboard's dust is.
const rel = (x, y) => [x, HOME + y];
const eyesAtHome = height => [0, HOME, height];

const ACT_THREE = [
  {
    set: 'mars',
    secs: 6,
    wide: 78,
    fade: 1,
    // From the seat to the sill.
    eyes: t => [
      lerp([0, -0.75, 3.7], [0, 0.1, 3.86], move(t, 0.4, 2.4)),
      [1.2, 20, lerp(2.4, 1.6, move(t, 0, 3))],
    ],
    enter({ add, carry }) {
      add(hatch(2.2, 5), 'hatch');
      carry(
        'frame',
        held(g =>
          palm(g, [-0.43, 0.7, -0.09], [0.1, 0.35, 0.93], [-0.45, -0.88, 0.1], 'suit', 'left', {
            curl: [16, 34, 26],
          }),
        ),
      );
    },
    frame({ hands }, t) {
      hands.frame.position.set(lerp(-0.4, 0, move(t, 1.2, 1)), 0, 0);
    },
    cues: [[0.1, 'hatchOpen']],
  },
  {
    set: 'mars',
    secs: 6,
    wide: 80,
    // A low sun behind you puts both shadows on the dust.
    light: [0.1, -0.92, 0.36],
    eyes: t => [
      [0, lerp(6.4, 9.4, move(t, 0, 4)), 1.85 + 0.02 * wave(t, 6.5) * (t < 4 ? 1 : 0)],
      [0.1, lerp(12.5, 15.4, move(t, 0, 4)), lerp(-0.35, 0.35, move(t, 3.8, 1.6))],
    ],
    enter({ shadow }) {
      shadow.you.visible = shadow.ledger.visible = true;
    },
    frame({ shadow, eyes, height, ledger }, t) {
      const [x, y] = eyes.at;
      shadow.you.position.set(x, y - 0.12, height(x, y));
      const [lx, ly] = [-1.02, y + 0.55];
      shadow.ledger.position.set(lx, ly, height(lx, ly));
      shadow.ledger.model.pose({ left: [0.62, -0.1, 0.85 + 0.1 * wave(t)], roll: t * 6 });
    },
    cues: [
      [0.3, 'dustStep'],
      [1.1, 'dustStep'],
      [1.9, 'dustStep'],
      [2.7, 'dustStep'],
      [3.5, 'dustStep'],
    ],
  },
  {
    set: 'mars',
    secs: 6.4,
    wide: 84,
    // A fast turn, then up after the rocket.
    eyes(t, u, { ship }) {
      const turn = move(t, 0.15, 0.55) * PI;
      const look = [
        sin(turn) * 9,
        HOME + cos(turn) * 12,
        lerp(1.2, 3 + ship.height * 0.94, move(t, 0.4, 0.8)),
      ];
      return [[0, HOME, 1.85], look];
    },
    enter({ carry, ship, add }) {
      ship.at(0, -0.6, 0);
      add(launchSmoke(), 'smoke');
      carry(
        'hand',
        held(g =>
          palm(g, [0.23, 0.52, -0.1], [-0.1, 0.62, 0.72], [0.12, -0.72, 0.65], 'suit', 'right', {
            curl: 'open',
          }),
        ),
      );
    },
    frame({ ship, hands, props }, t) {
      const age = t + 0.5;
      ship.at(age * 0.12, -0.6 - age * 0.2, 0.9 * age ** 2.05, [0.02 * age, 0.05 * clamp(age / 4), 0]);
      ship.flicker(t);
      props.smoke.position.set(0, -0.6, 0);
      props.smoke.pose(ship.height, age);
      hands.hand.position.z = lerp(-0.5, 0, move(t, 0.8, 0.5));
      hands.hand.rotation.y = 0.06 * wave(t, 8) * (t > 1.3 ? 1 : 0);
    },
    lines: [[1.2, 'opening.hey']],
    cues: [
      [0, 'liftoff'],
      [0.05, 'rumble'],
    ],
  },
  {
    set: 'mars',
    secs: 3.4,
    wide: 78,
    // Turn back, overshoot, then drop to his height.
    eyes(t) {
      const turn = lerp(PI, -0.16, move(t, 0, 0.7)) + 0.16 * move(t, 0.7, 0.5);
      return [
        eyesAtHome(1.85),
        [sin(turn) * 2 + 0.1 * move(t, 0.7, 0.5), HOME + cos(turn) * 2, lerp(1.9, 1.02, move(t, 0.7, 0.6))],
      ];
    },
    enter({ ledger }) {
      ledger.show();
    },
    frame({ ledger, height }, t) {
      const at = rel(0.1, 1.85);
      ledger.at(...at, height(...at), facing(at, rel(0, 0)));
      ledger.pose({ eyes: 'open', left: [0.52, -0.2, 0.22] });
    },
    lines: [[1.2, 'opening.who']],
  },
  {
    set: 'mars',
    secs: 5,
    wide: 72,
    eyes: () => [
      [-0.2, HOME - 0.35, 1.7],
      [-0.1, HOME + 1.9, 1.02],
    ],
    enter({ ledger }) {
      ledger.show();
    },
    frame({ ledger, height }, t) {
      const at = rel(0.15, 1.75);
      const up = move(t, 0.2, 0.4);
      ledger.at(...at, height(...at), facing(at, rel(-0.2, -0.35)) - 0.12);
      ledger.pose({
        eyes: 'happy',
        right: [-0.62, -0.14, lerp(0.2, 0.78 + 0.07 * wave(t, 10) * (t < 3.6 ? 1 : 0), up)],
        left: [0.5, -0.24, 0.16],
        tilt: 0.05 + 0.03 * wave(t, 5) * (t < 3.6 ? 1 : 0),
      });
    },
    lines: [[0.5, 'opening.ledger']],
    cues: [[0.1, 'ledgerHello']],
  },
  {
    set: 'mars',
    secs: 6,
    wide: 84,
    eyes: t => [eyesAtHome(1.85), [0, HOME + 2, lerp(1.4, 1.12, move(t, 0.1, 0.9))]],
    enter({ ledger, carry }) {
      ledger.show();
      const plan = sitePlan();
      const sheet = axes([0.13, 0.56, -0.035], [1, 0, 0], [0, 0.42, 0.9], [0, -0.9, 0.42]);
      // Each hand pinches one side of the sheet: fingers flat behind it, thumb in front.
      const paper = held(g => {
        for (const [s, side] of [
          [-1, 'left'],
          [1, 'right'],
        ])
          palm(
            g,
            v3(s * 0.415, -0.135, -0.03)
              .applyMatrix4(sheet)
              .toArray(),
            v3(-s * 0.82, 0.57, 0)
              .transformDirection(sheet)
              .toArray(),
            v3(0, 0, -1).transformDirection(sheet).toArray(),
            'suit',
            side,
            { curl: [0, 2, 2], thumb: [0.026, 0.078, -0.05] },
          );
      });
      plan.applyMatrix4(sheet.clone().scale(v3(0.86, 0.86, 0.86)));
      paper.add(plan);
      carry('plan', paper);
    },
    frame({ ledger, hands, height }, t) {
      const at = rel(-0.98, 1.62);
      ledger.at(...at, height(...at), facing(at, rel(0, 0)));
      ledger.pose({ eyes: 'happy', left: [0.6, -0.3, 0.5] });
      const open = move(t, 0.1, 0.8);
      hands.plan.position.set(0, 0, lerp(-0.45, 0, open));
      hands.plan.rotation.x = lerp(-0.5, 0, open) + 0.006 * wave(t, 2.2) + settle(t, 0.75, 0.05);
    },
    lines: [
      [0.7, 'opening.colony'],
      [0.8, 'opening.blueprints'],
    ],
    cues: [[0, 'paper']],
  },
  {
    set: 'mars',
    secs: 4.6,
    wide: 86,
    eyes: t => [eyesAtHome(1.85), lerp([0, HOME + 3, 1.1], [-5, HOME + 20, 1.75], move(t, 0, 1.1))],
    enter({ ledger }) {
      ledger.show();
    },
    frame({ ledger, height }, t) {
      const at = rel(-2.35, 3.1);
      ledger.at(...at, height(...at), facing(at, rel(-14, 24)));
      ledger.pose({
        eyes: 'open',
        left: [0.55, -0.1, 0.1],
        right: lerp([-0.5, -0.2, 0.2], [-0.6, -0.5, 0.62], move(t, 0.5, 0.6)),
      });
    },
    // Hold on the view for two full seconds before the line.
    lines: [[2.3, 'opening.no']],
  },
  {
    set: 'mars',
    secs: 5.4,
    wide: 74,
    out: 0.35,
    eyes: t => [
      eyesAtHome(1.8),
      [lerp(-0.4, 0, move(t, 0, 0.6)), HOME + 1.6, lerp(0.82, 0.98, move(t, 1.4, 0.8))],
    ],
    enter({ ledger, carry }) {
      ledger.show(true);
      carry(
        'hand',
        held(g =>
          palm(g, [-0.21, 0.5, -0.24], [0.35, 0.86, 0.2], [-0.12, 0.2, -0.95], 'suit', 'left', {
            curl: 'open',
          }),
        ),
      );
    },
    frame({ ledger, hands, height }, t) {
      const at = rel(0.28, 1.55);
      const offer = move(t, 0.3, 0.7);
      ledger.at(...at, height(...at), facing(at, rel(0, 0)));
      ledger.pose({
        eyes: t < 2.4 ? 'open' : 'happy',
        look: [t < 2.4 ? -0.045 * offer : 0, 0],
        right: lerp([-0.5, -0.2, 0.2], [-0.52, -0.46, 0.5], offer),
        left: [0.5, -0.1, 0.1],
        tilt: -0.05 * offer,
      });
      // You already had your hand out for something better.
      hands.hand.position.set(0, 0, lerp(-0.4, 0, move(t, 0.1, 0.5)) - 0.05 * move(t, 2, 0.7));
    },
    lines: [[0.9, 'opening.career']],
    cues: [[0.3, 'pickup']],
  },
];

/* ---------- Home, and back ---------- */

// These play at the Earth rocket. Its hatch is at the origin and Landfall is ahead.
const MARS_AGAIN = {
  frame({ ledger, height }, t, waving) {
    const at = [-0.55, 7.2];
    ledger.at(...at, height(...at), facing(at, [0, 0.4]));
    ledger.pose({
      eyes: 'happy',
      right: [-0.6, -0.1, waving ? 0.82 + 0.09 * wave(t, 9) : 0.2],
    });
  },
};

const RIDE_HOME = [
  {
    set: 'pad',
    secs: 5,
    wide: 82,
    out: 0.5,
    // One look back, then a step inside as the hatch shuts.
    eyes: t => [
      [0, 0.35 - 0.5 * move(t, 4, 1.1), 4.25 + 0.05 * sin(PI * move(t, 4, 0.8))],
      [0, 7.2, lerp(2.3, 1.75, move(t, 0, 1)) + settle(t, 1, 0.12)],
    ],
    enter({ add, carry, ledger }) {
      ledger.show();
      add(hatch(2.6, 5.4), 'hatch');
      carry(
        'hand',
        held(g =>
          palm(g, [0.3, 0.55, -0.1], [-0.12, 0.3, 0.95], [0.05, -0.97, 0.2], 'suit', 'right', {
            curl: 'open',
          }),
        ),
      );
    },
    frame(stage, t) {
      MARS_AGAIN.frame(stage, t, true);
      stage.hands.hand.position.z = lerp(-0.45, 0, move(t, 0.8, 0.5)) - 0.45 * move(t, 3.8, 0.5);
      stage.hands.hand.rotation.y = 0.12 * wave(t, 7) * (t > 1.2 ? 1 : 0);
    },
    lines: [[1, 'home.stay']],
    cues: [[4.3, 'hatchOpen']],
  },
  {
    set: 'cleanView',
    secs: 5.4,
    wide: 92,
    eyes(t) {
      const shake = 0.01 * exp(-t / 1.6);
      return [[shake * wave(t, 47), 0, 1.4 + shake * wave(t, 61)], [0, 1.2, 1.27], 90 * shake * wave(t, 41)];
    },
    enter({ add }) {
      add(onTheBar('suit'), 'grip');
    },
    frame({ sets, props }, t) {
      brace(props.grip, t);
      sets.cleanView.world.scale.setScalar(1.12 - t * 0.024);
    },
    cues: [
      [0, 'liftoff'],
      [0.05, 'rumble'],
    ],
  },
  {
    set: 'homeView',
    secs: 4,
    wide: 88,
    out: 0.7,
    eyes: t => [lerp([0, 0, 1.42], [0, 0.18, 1.42], move(t, 0, 4)), [-0.03, 1.2, 1.4]],
    frame({ sets }, t) {
      sets.homeView.world.scale.setScalar(0.85 + t * 0.055);
    },
  },
];

const PROMOTION = [
  {
    set: 'boss',
    secs: 4.4,
    wide: 78,
    fade: 0.8,
    eyes: t => [
      lerp([-0.35, -0.7, 1.62], [-0.15, 0.7, 1.62], move(t, 0, 2.2)).map((v, i) =>
        i === 2 ? v + 0.015 * wave(t, 6) * (t < 2 ? 1 : 0) : v,
      ),
      [0.2, 4.2, 1.28],
    ],
    enter({ boss }) {
      boss.show('plain');
    },
    frame({ boss }, t) {
      const at = [0.15, 3.35];
      const wideOpen = move(t, 0.5, 0.6);
      boss.at(...at, 0, facing(at, [-0.15, 0.7]));
      boss.pose({
        ...BOSS.open,
        left: lerp([0.3, -0.05, 0.86], BOSS.open.left, wideOpen),
        right: lerp([-0.3, -0.05, 0.86], BOSS.open.right, wideOpen),
        mood: 'proud',
      });
    },
    lines: [[1.4, 'home.congratulations']],
    cues: [
      [0.4, 'officeStep'],
      [1, 'officeStep'],
      [1.6, 'officeStep'],
    ],
  },
  {
    set: 'boss',
    secs: 6,
    wide: 72,
    eyes: t => [
      [0, 1.7, 1.6],
      [0.1, 3.4, lerp(1.34, 1.18, move(t, 1.2, 0.8))],
    ],
    enter({ boss, carry, name }) {
      boss.show('plain');
      const tag = nameTag(name);
      const group = held(g =>
        palm(g, [0.13, 0.4, -0.185], [-0.45, 0.72, 0.42], [0.3, 0.5, -0.8], 'earth', 'right', {
          curl: [16, 26, 18],
        }),
      );
      tag.applyMatrix4(axes([0.015, 0.47, -0.035], [1, 0.05, 0.05], [0, 0.35, 0.93], [0, -0.93, 0.35]));
      group.add(tag);
      carry('tag', group);
    },
    frame({ boss, hands }, t) {
      const at = [0.12, 3.05];
      const give = 1 - move(t, 1.4, 0.8);
      boss.at(...at, 0, facing(at, [0, 1.7]));
      boss.pose({
        left: [0.3, -0.12, 0.95],
        right: lerp([-0.24, -0.2, 1], [-0.12, -0.46, 1.16], give),
        rightHand: give > 0.3 ? 'open' : 'rest',
        rightPalm: lerp([-1, 0, 0.1], [0, 0.25, -1], give),
        rightWay: lerp([0, -0.15, -1], [0.1, -1, 0.1], give),
        mood: 'proud',
        head: [0.12 * give, 0, 0],
      });
      hands.tag.position.set(0, 0, lerp(-0.4, 0, move(t, 1.1, 0.8)));
    },
    lines: [[1.8, 'home.tag']],
    cues: [[1.2, 'award']],
  },
  {
    set: 'boss',
    secs: 5,
    wide: 70,
    eyes: () => [
      [0, 1.75, 1.62],
      [0.12, 3.4, 1.4],
    ],
    enter({ boss }) {
      boss.show('plain');
    },
    frame({ boss }, t) {
      const at = [0.12, 3.15];
      const up = move(t, 0.3, 0.4);
      boss.at(...at, 0, facing(at, [0, 1.75]));
      boss.pose({
        left: [0.27, -0.2, 1.02],
        leftPalm: [0.5, -1, 0],
        // One finger up, for the raise.
        right: lerp([-0.29, -0.12, 0.92], [-0.33, -0.33, 1.42 + 0.012 * wave(t, 8)], up),
        rightHand: up > 0.4 ? 'point' : 'rest',
        rightPalm: lerp([-1, 0, 0.1], [0.1, 1, 0.1], up),
        rightWay: lerp([0, -0.15, -1], [0.02, -0.02, 1], up),
        mood: 'proud',
        head: [-0.08, 0, 0],
      });
    },
    lines: [[0.6, 'home.raise']],
  },
  {
    set: 'boss',
    secs: 6,
    wide: 62,
    // Nobody moves. A slow push in, and the clock.
    quiet: true,
    eyes: t => [lerp([0, 1.95, 1.6], [0.03, 2.25, 1.6], move(t, 0, 6)), [0.1, 3.3, 1.57]],
    enter({ boss }) {
      boss.show('plain');
    },
    frame({ boss }, t) {
      const at = [0.12, 3.15];
      boss.at(...at, 0, facing(at, [0.02, 2.2]));
      boss.pose({ mood: t < 1.2 ? 'proud' : 'blank', head: [0.02, 0.03, 0] });
    },
    lines: [[3, 'home.less']],
    cues: [0.5, 1.5, 2.5, 3.5].map((at, i) => [at, i % 2 ? 'tock' : 'tick']),
  },
  {
    set: 'boss',
    secs: 7,
    wide: 76,
    out: 0.15,
    eyes: (t, u, { said }) => [
      [1.35, 1.5, 1.62],
      lerp([2, 3.3, 1.5], [3.1, 3.35, 1.55], move(said('home.back'), 1.8, 0.8)),
    ],
    enter({ boss }) {
      boss.show('plain');
    },
    frame({ boss, said }) {
      const at = [2.35, 3.35];
      const idea = move(said('home.back'), 1.8, 0.7);
      boss.at(...at, 0, facing(at, [1.35, 1.5]));
      boss.pose({
        left: lerp([0.13, -0.29, 1.4], [0.58, -0.16, 1.52], idea),
        leftHand: idea > 0.5 ? 'point' : 'rest',
        leftPalm: lerp([0.5, -1, 0.2], [0, -0.3, 1], idea),
        leftWay: lerp([-0.35, 0.1, 1], [1, 0.05, 0.35], idea),
        right: [-0.29, -0.12, 0.92],
        mood: idea > 0.5 ? 'sly' : 'think',
        head: [0, 0, lerp(-0.1, 0.12, idea)],
      });
    },
    lines: [
      [0.4, 'home.more'],
      [0.6, 'home.back'],
    ],
    tail: 0.8,
  },
];

const CREDITS_SHOT = {
  set: 'cleanView',
  secs: 4,
  wide: 88,
  fade: 0.8,
  credits: true,
  eyes: () => [
    [0, 0.1, 1.42],
    [0.42, 1.2, 1.4],
  ],
  frame({ sets }, t) {
    sets.cleanView.world.scale.setScalar(0.8 + min(t, 24) * 0.012);
  },
};

const LEFT_BEHIND = {
  set: 'pad',
  secs: 9,
  wide: 82,
  fade: 0.5,
  out: 0.8,
  eyes: (t, u, { ship }) => [
    [2.4, 17, 1.8],
    [0.3 * t, 0, lerp(3.4, 4 + ship.height * 0.92, move(t, 0.8, 1.4))],
  ],
  enter({ add, ledger }) {
    ledger.show();
    add(launchSmoke(), 'smoke');
  },
  frame({ ship, ledger, props, height }, t) {
    const age = max(0, t - 0.8);
    ship.at(age * 0.15, 0, 0.42 + 1.5 * age ** 2, [0, 0.03 * clamp(age / 4), 0], 'earth');
    if (age) ship.flicker(t);
    props.smoke.pose(ship.height, age);
    const at = [0.4, 12.6];
    ledger.at(...at, height(...at), facing(at, t < 4.5 ? [0.3 * t, 0] : [2.4, 17]));
    ledger.pose({
      eyes: t < 4.5 ? 'open' : 'happy',
      right: t < 4.5 ? [-0.62, -0.14, 0.8 + 0.08 * wave(t, 9)] : [-0.5, -0.3, 0.3],
    });
  },
  lines: [
    [2, 'crew.leaves'],
    [0.7, 'crew.thanks'],
  ],
  cues: [
    [0.7, 'liftoff'],
    [0.8, 'rumble'],
  ],
};

const BACK_ON_MARS = {
  set: 'pad',
  secs: 4.6,
  wide: 80,
  fade: 0.8,
  out: 0.6,
  eyes: t => [lerp([0, -0.4, 4.1], [0, 0.35, 4.25], move(t, 0.3, 1.6)), [0.2, 7, 1.75]],
  enter({ add, ledger }) {
    ledger.show();
    add(hatch(2.6, 5.4), 'hatch');
  },
  frame(stage, t) {
    MARS_AGAIN.frame(stage, t, t > 1);
  },
  lines: [[1.5, 'home.welcome']],
  cues: [[0.1, 'hatchOpen']],
};

export const STORIES = {
  opening: [...ACT_ONE, LIFTOFF, SUIT_UP, MARS_AHEAD, ...ACT_THREE],
  home: [...RIDE_HOME, ...PROMOTION, CREDITS_SHOT, BACK_ON_MARS],
  // The rest of the crew stay on Mars, watch it go, and share the credits.
  crew: [LEFT_BEHIND, CREDITS_SHOT],
};

/* ---------- Playing one ---------- */

const ROOMS = {
  office: officeSet,
  boss: bossOfficeSet,
  liftoff() {
    const set = cabinSet('RETURN TRIP NOT INCLUDED');
    const dome = backdrop(0xf3ae72, 0x6e9cc4);
    set.view = launchView();
    set.sky = dome.material.uniforms;
    set.scene.add(dome, set.view);
    return set;
  },
  earthView: () =>
    inSpace('RETURN TRIP NOT INCLUDED', planet([4, 60, -5.5], 17, 'earth', 3, [0.4, 0.2, 0.5])),
  marsView: () => inSpace('RETURN TRIP NOT INCLUDED', planet([-5, 60, -9], 23, 'mars', 6, [0.2, 0.3, 0.9])),
  cleanView: () => inSpace('THANK YOU FOR FLYING BCI', planet([2, 60, -10], 23, 'clean', 6, [0.2, 0.3, 0.9])),
  homeView: () => inSpace('THANK YOU FOR FLYING BCI', planet([4, 60, -6], 20, 'earth', 3, [0.4, 0.2, 0.5])),
};
function inSpace(motto, world) {
  const set = cabinSet(motto);
  set.world = world;
  set.scene.add(world, backdrop(0x05060c, 0x05060c, 1));
  return set;
}

// A model of the game stands on Y. Lay it into the storyboard's axes, where up is Z.
function actor(model) {
  const holder = new T.Group();
  const upright = new T.Group();
  upright.rotation.x = PI / 2;
  upright.add(model);
  holder.add(upright);
  holder.model = model;
  holder.visible = false;
  // Animated by code, so it must never be left out of a picture by an old outline.
  holder.traverse(part => {
    part.frustumCulled = false;
  });
  return holder;
}

const GHOST = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
function ghost(holder) {
  holder.traverse(part => {
    if (!part.isMesh) return;
    part.material = GHOST;
    part.castShadow = true;
  });
  return holder;
}

// Plays a story over the game. `out` is told what to show: fade(0 to 1), say(id),
// cue(sound) and credits(). `out.busy` is true while a line is still being read.
export function createStory({ story, state, view, out, name, frame }) {
  const shots = STORIES[story];
  let { world } = state;
  const lens = new T.PerspectiveCamera(60, 1, 0.03, 4000);
  const sets = {};
  const boss = {};
  const ships = {};
  let ledger, ship;
  // Mars, in the storyboard's axes: the origin is on the ground in front of `frame`.
  const mars = new T.Group();
  mars.matrixAutoUpdate = false;
  const up = v3(...frame.up);
  const ahead = v3(...frame.ahead)
    .addScaledVector(up, -up.dot(v3(...frame.ahead)))
    .normalize();
  const right = ahead.clone().cross(up);
  const origin = v3();
  const spot = v3();
  const groundAt = p => world.radius + heightAt(world, regionAt(world, ...p), p);
  origin.copy(up).multiplyScalar(groundAt(up.toArray()));
  mars.matrix.makeBasis(right, ahead, up).setPosition(origin);
  // How high the ground is at a place, from the flat floor of the story.
  const heightOf = lift => (x, y) => {
    spot.copy(origin).addScaledVector(right, x).addScaledVector(ahead, y);
    const unit = spot.clone().normalize();
    return unit.clone().multiplyScalar(lift(unit.toArray())).sub(origin).dot(up);
  };
  const height = heightOf(groundAt);
  // The top of the dust, where things stand.
  const surface = heightOf(p => world.radius + walkingHeight(world, p));

  const rig = new T.Group(); // Fixed to your eyes.
  const arms = new T.Group(); // What your hands hold. It follows a moment later.
  rig.matrixAutoUpdate = false;
  rig.add(arms);
  const eyes = { at: [0, 0, 1.8] };
  let props = {},
    hands = {},
    spoken = new Map();
  let index = -1,
    shot = null,
    t = 0,
    line = 0,
    cue = 0,
    over = false,
    shade = 1,
    tail = 0;
  // The life on top of the poses. `step` is the time since the last picture, and `clock`
  // runs on through every shot, so nobody starts breathing again at a cut.
  const springs = createSprings();
  const voice = { you: 0, boss: 0, ledger: 0 };
  let step = 0,
    clock = 0,
    fingers = [],
    gaze = null; // Where you looked last: left and right, up and down.
  const heardBy = who => max(...Object.keys(voice).map(other => (other === who ? 0 : voice[other])));
  const follow = (key, goal, spring) => springs.to(key, goal, step, spring);
  const onMars = () => shot.set === 'mars' || shot.set === 'pad';
  const floor = () => (onMars() ? mars : sets[shot.set].scene);

  const shadow = {};
  const stage = {
    sets,
    eyes,
    name,
    height,
    get props() {
      return props;
    },
    get hands() {
      return hands;
    },
    shadow,
    said: id => (spoken.has(id) ? t - spoken.get(id) : -1),
    // Something of this shot only.
    add(object, key) {
      floor().add(object);
      props[key] = object;
      fingers.push(...fingersOf(object));
      return object;
    },
    // In your hands. `fixed` things stay exactly in front of your eyes.
    carry(key, object, fixed = false) {
      (fixed ? rig : arms).add(object);
      hands[key] = object;
      fingers.push(...fingersOf(object));
    },
    boss: {
      show(kind = 'office') {
        boss[kind] ??= actor(bossModel({ mug: kind !== 'plain', board: kind === 'office' }));
        stage.boss.now = boss[kind];
        floor().add(boss[kind]);
        boss[kind].visible = true;
      },
      at(x, y, z, turn) {
        stage.boss.now.position.set(x, y, z);
        stage.boss.now.rotation.z = turn;
      },
      pose(pose) {
        const { model, position } = stage.boss.now;
        if (calm) return model.pose(pose);
        const alive = bossLife(pose, clock, { voice: voice.boss, heard: heardBy('boss'), quiet: shot.quiet });
        // He leans into a walk, and tips the other way when he stops.
        const [x, y] = [position.x, position.y];
        const pace =
          step && stage.boss.from ? Math.hypot(x - stage.boss.from[0], y - stage.boss.from[1]) / step : 0;
        if (step || !stage.boss.from) stage.boss.from = [x, y];
        const lean = [alive.lean[0] + LIFE.boss.stride * pace, alive.lean[1], alive.lean[2]];
        model.pose({
          ...alive,
          left: follow('left', alive.left, LIFE.hands),
          right: follow('right', alive.right, LIFE.hands),
          head: follow('head', alive.head, LIFE.head),
          lean: follow('lean', lean, LIFE.body),
        });
      },
    },
    ledger: {
      show(brush = false) {
        if (!ledger) {
          ledger = actor(ledgerModel());
          const gift = new Form();
          toothbrush(gift, [0, -0.02, 0.08], [0.1, -0.2, 1], [0, 1, 0], 1.25);
          ledger.gift = gift.done();
          ledger.model.fists.right.parent.add(ledger.gift);
        }
        mars.add(ledger);
        ledger.visible = true;
        ledger.gift.visible = brush;
      },
      at(x, y, z, turn = ledger.rotation.z) {
        const [c, s] = [cos(turn), sin(turn)];
        for (const [a, b] of WHEELS) z = max(z, surface(x + a * c - b * s, y + a * s + b * c));
        ledger.position.set(x, y, z);
        ledger.rotation.z = turn;
      },
      pose(pose) {
        if (calm) ledger.model.pose(pose);
        else {
          const alive = ledgerLife(pose, clock, { voice: voice.ledger, heard: heardBy('ledger') });
          const [tilt, nod] = follow('body', [alive.tilt, alive.nod], LIFE.body);
          const bent = follow('whip', [nod, tilt], LIFE.whip);
          ledger.model.pose({
            ...alive,
            left: follow('left', alive.left, LIFE.hands),
            right: follow('right', alive.right, LIFE.hands),
            tilt,
            nod,
            whip: [(bent[0] - nod) * LIFE.ledger.whip, (bent[1] - tilt) * LIFE.ledger.whip],
          });
        }
        ledger.gift.position.copy(ledger.model.fists.right.position);
      },
    },
    ship: {
      height: 0,
      at(x, y, z, lean = [0, 0, 0], kind = 'drop') {
        ships[kind] ??= actor(rocketModel({ kind, burn: 5.5 }));
        ship = ships[kind];
        mars.add(ship);
        ship.visible = true;
        ship.model.flame.visible = false;
        ship.position.set(x, y, z + height(0, 0));
        ship.rotation.set(lean[0], lean[1], PI + lean[2]);
        stage.ship.height = z;
      },
      flicker(time) {
        ship.model.flame.visible = true;
        ship.model.flame.scale.set(
          1 + 0.06 * wave(time, 40),
          1 + 0.06 * wave(time, 37),
          1 + 0.14 * wave(time, 31),
        );
      },
    },
  };

  function begin(next) {
    for (const object of [...Object.values(props), ...Object.values(hands)]) {
      object.removeFromParent();
      if (object.free) object.free();
      else free(object);
    }
    props = {};
    hands = {};
    fingers = [];
    gaze = null;
    springs.reset();
    stage.boss.from = null;
    for (const one of [...Object.values(boss), ledger, ...Object.values(ships), shadow.you, shadow.ledger])
      if (one) one.visible = false;
    index = next;
    shot = shots[index];
    if (!shot) return finish();
    t = 0;
    line = cue = 0;
    tail = shot.tail ?? 0;
    spoken = new Map();
    if (!onMars()) {
      sets[shot.set] ??= ROOMS[shot.set]();
      sets[shot.set].doors?.(0);
    } else if (!shadow.you) {
      shadow.you = ghost(actor(contractorFigure()));
      shadow.ledger = ghost(actor(ledgerModel()));
      shadow.you.rotation.z = shadow.ledger.rotation.z = PI;
      mars.add(shadow.you, shadow.ledger);
    }
    floor().add(rig);
    shot.enter?.(stage);
    if (shot.credits) out.credits();
  }

  // Your hands trail behind your eyes, and go along with what you say.
  function moveHands(way) {
    const now = [atan2(way.x, way.y), Math.asin(clamp(way.z, -1, 1))];
    if (step || !gaze) {
      const turned = i => (gaze && step ? sin(now[i] - gaze[i]) / step : 0);
      const at = handLife(clock, voice.you, [turned(0), turned(1)]);
      arms.position.set(...follow('arms', at, LIFE.view));
      gaze = now;
    }
    flexFingers(fingers, clock, voice.you);
  }

  // Look from one place to another, with the head tilted by `roll` degrees.
  function look([at, target, roll = 0]) {
    // Walking height follows the ground, which curves away under a long shot.
    if (shot.set === 'mars' && !props.hatch) {
      const lift = height(at[0], at[1]) - DUST;
      at = [at[0], at[1], at[2] + lift];
      target = [target[0], target[1], target[2] + lift];
    }
    eyes.at = at;
    const from = v3(...at);
    const way = v3(...target)
      .sub(from)
      .normalize();
    if (!calm) {
      const { you } = LIFE;
      from.z += you.breath * breath(clock);
      way.x += you.sway * sin(clock * 0.8);
      way.z += you.sway * 0.7 * sin(clock * 1.1) + you.nod * voice.you * sin(clock * 6.7);
      way.normalize();
      moveHands(way);
    }
    const side = way
      .clone()
      .cross(v3(0, 0, 1))
      .normalize();
    side.applyAxisAngle(way, (roll * PI) / 180);
    const top = side.clone().cross(way);
    rig.matrix.makeBasis(side, way, top).setPosition(from);
    rig.matrixWorldNeedsUpdate = true;
    return new T.Matrix4().makeBasis(side, top, way.clone().negate()).setPosition(from);
  }
  // The storyboard's width is for a wide screen. Taller screens see more up and down.
  function field(wide) {
    const aspect = innerWidth / innerHeight;
    const half = Math.tan((wide * PI) / 360);
    return min(88, (2 * Math.atan(half / clamp(aspect, 1.15, 1.78)) * 180) / PI);
  }

  function draw() {
    // Without motion, each shot is one still, taken once everyone is in place.
    const time = calm ? max(1.4, shot.secs * 0.62) : t;
    const u = clamp(time / shot.secs);
    if (calm) for (const id of spoken.keys()) spoken.set(id, -9);
    shot.frame?.(stage, time, u);
    const matrix = look(shot.eyes(time, u, stage));
    step = 0; // Drawing the same moment again moves nothing.
    // The hands and shadows follow where the eyes ended up.
    if (shot.light) shot.frame?.(stage, time, u);
    if (!onMars()) {
      lens.aspect = innerWidth / innerHeight;
      lens.fov = field(shot.wide);
      lens.updateProjectionMatrix();
      matrix.decompose(lens.position, lens.quaternion, lens.scale);
      present(sets[shot.set].scene, lens);
      return;
    }
    const paint = ({ root, show }) => {
      if (mars.parent !== root) root.add(mars);
      root.updateMatrixWorld();
      matrix.premultiply(mars.matrixWorld).decompose(cam.position, cam.quaternion, cam.scale);
      cam.fov = field(shot.wide);
      cam.updateProjectionMatrix();
      if (shot.light) {
        const way = v3(...shot.light)
          .normalize()
          .transformDirection(mars.matrixWorld);
        sun.target.position.copy(cam.position);
        sun.position.copy(cam.position).addScaledVector(way, 85);
      }
      sun.shadow.needsUpdate = true;
      show();
    };
    view.stage(paint);
    view.draw(state, false);
  }

  function finish() {
    if (over) return;
    over = true;
    for (const object of [...Object.values(props), ...Object.values(hands), mars, rig])
      object.removeFromParent();
    for (const set of Object.values(sets)) free(set.scene);
    free(mars);
    view.stage(null);
    out.done();
  }

  begin(0);
  return {
    get over() {
      return over;
    },
    get set() {
      return shot?.set;
    },
    get index() {
      return index;
    },
    get length() {
      return shots.length;
    },
    // For the storyboard check: hold one moment of one shot.
    hold(n, time) {
      begin(n);
      t = clock = time;
      for (const [, id] of shot.lines ?? []) spoken.set(id, 0);
      shade = 0;
      out.fade(0);
      draw();
    },
    // A click moves things along once the line on screen has been read.
    hurry() {
      if (!shot || line < (shot.lines?.length ?? 0)) return;
      if (!shot.credits) t = max(t, shot.secs);
      tail = 0;
    },
    stop: finish,
    // The same planet in a new copy, after a lost connection. The scene carries on in it.
    move(to) {
      ({ state, view } = to);
      ({ world } = state);
    },
    update(dt) {
      if (over) return;
      t += dt;
      step = dt;
      clock += dt;
      for (const who in voice)
        voice[who] += ((out.speaker === who ? 1 : 0) - voice[who]) * (1 - exp(-dt * LIFE.voice));
      const lines = shot.lines ?? [];
      while (cue < (shot.cues?.length ?? 0) && t >= shot.cues[cue][0]) out.cue(shot.cues[cue++][1]);
      // A second line waits until the first has been read, then a moment longer.
      if (line < lines.length && !out.busy) {
        const [wait, id] = lines[line];
        if (line ? (this.rest = (this.rest ?? 0) + dt) >= wait : t >= wait) {
          this.rest = 0;
          spoken.set(id, t);
          out.say(id);
          line++;
        }
      }
      const spokenAll = line === lines.length && !out.busy;
      if (t >= shot.secs && spokenAll) tail -= dt;
      const leaving = t >= shot.secs && spokenAll && tail <= 0;
      if (shot.fade && t < shot.fade) shade = 1 - t / shot.fade;
      else if (leaving && shot.out) shade = min(1, shade + dt / shot.out);
      else shade = 0;
      out.fade(shade);
      if (leaving && (!shot.out || shade >= 1)) {
        begin(index + 1);
        if (over) return;
        if (shot.fade) out.fade((shade = 1));
      }
      draw();
    },
  };
}
