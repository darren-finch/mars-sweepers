// The pieces of each machine that move while it works. What stands still is in
// machines.js. +Z is the output, -Z the inputs and +X the control box.
import { DARK, GLOW, RUST, STEEL, WHITE, YEL, box, cyl, mk } from './models.js';
import { kit } from './kit.js';
import { POWER_MOVING } from './power-art.js';

const { PI, abs, cos, sin } = Math;

// Moving pieces. `make` builds one in its resting place around its own origin and
// `at` says where that is. `move` gets the pose and how many cycles have passed.
const platen = {
  at: [0, 1.88, 0],
  make(g) {
    mk(g, box(1.72, 0.29, 1.68), YEL);
    for (let i = -2; i <= 2; i++) mk(g, box(0.13, 0.29, 0.03), DARK, i * 0.31, 0, 0.85).rotation.z = -0.48;
    kit(g, 'pistonRod', 0, 0.12, 0, [0.8, 1.6, 0.8]);
  },
  // Down fast, hold, then up slowly.
  move(pose, turn) {
    const t = turn % 1;
    const down = t < 0.16 ? (t / 0.16) ** 2 : t < 0.38 ? 1 : 1 - (t - 0.38) / 0.62;
    pose.position.y -= 0.52 * down;
  },
};

function vanes(color, middle) {
  return {
    at: [0, 2.63, 0.5],
    make(g) {
      for (let i = 0; i < 8; i++) {
        const a = (i * PI) / 4;
        mk(g, box(0.3, 1, 0.13), color, sin(a) * 0.69, cos(a) * 0.69).rotation.set(0, 0.58, -a, 'ZXY');
      }
      mk(g, cyl(0.26, 0.29, 0.26, 14), middle, 0, 0, 0.08).rotation.x = PI / 2;
    },
    move(pose, turn) {
      pose.rotation.z = -turn * 2 * PI;
    },
  };
}

const gears = (x, scale, way) => ({
  at: [x, 2.42, 0],
  make(g) {
    kit(g, 'cogC', 0, -0.11 * scale * 2, 0, [scale, scale * 1.2, scale]);
    g.children[0].geometry.applyMatrix4(
      g.children[0].matrix.compose(g.children[0].position, g.children[0].quaternion, g.children[0].scale),
    );
    g.children[0].position.set(0, 0, 0);
    g.children[0].scale.setScalar(1);
    g.children[0].rotation.z = PI / 2;
  },
  move(pose, turn) {
    pose.rotation.x = way * turn * PI;
  },
});

const bobbin = x => ({
  at: [x, 1.68, 0],
  make(g) {
    for (let i = 0; i < 9; i++) mk(g, cyl(0.38, 0.39, 0.19, 12), i % 2 ? WHITE : STEEL, 0, (i - 4) * 0.19);
    for (const s of [-1, 1]) mk(g, box(0.07, 1.6, 0.05), RUST, 0, 0, s * 0.385);
  },
  move(pose, turn) {
    pose.rotation.y = turn * 2 * PI * (x ? 1 : -1);
  },
});

const paddle = {
  at: [0, 2.02, 0],
  make(g) {
    mk(g, cyl(0.11, 0.11, 1.35, 12), STEEL, 0, 0.62);
    for (const a of [0, PI / 2]) {
      const bar = mk(g, box(1.95, 0.16, 0.13), WHITE, 0, 0.05);
      bar.rotation.y = a;
      for (const s of [-1, 1]) mk(g, box(0.14, 0.34, 0.2), RUST, s * 0.9 * cos(a), 0.12, s * 0.9 * sin(a));
    }
  },
  move(pose, turn) {
    pose.rotation.y = turn * PI;
  },
};

const hoist = {
  at: [0, 3.12, 0],
  make(g) {
    kit(g, 'hoist', 0, -1.06, 0, 0.46);
  },
  move(pose, turn) {
    pose.position.y -= 0.13 - 0.13 * cos(turn * 2 * PI);
  },
};

const scanner = {
  at: [0, 0.98, 0],
  make(g) {
    kit(g, 'scanner', 0, 0, 0, [0.95, 1.3, 1.15]);
    mk(g, box(0.06, 0.05, 1.3), WHITE, 0, 0.98, 0, GLOW);
  },
  move(pose, turn) {
    pose.position.x += 0.95 * sin(turn * 2 * PI);
  },
};

const craneArm = {
  at: [-3.3, 0.18 + 3.003 * 1.5, 1.9],
  make(g) {
    kit(g, 'crane/arm', 0, 0, 0, 1.5);
  },
  move(pose, turn) {
    pose.rotation.y = -1.05 + 0.75 * sin(turn * 2 * PI);
  },
};

// The rocket itself, so that it can leave. It stands where factory-art.js puts the
// middle of the works.
export const CRAFT = { at: [0, 0.12 + 1.62 * 1.75, 0], scale: 1.75 };
export function rocketCraft(g) {
  let y = 0;
  for (const [part, rise] of [
    ['rocketFins', 0],
    ['rocketSides', 0.42],
    ['rocketFuel', 1],
    ['rocketSides', 0.5],
    ['rocketTop', 1],
  ]) {
    y += rise * 1.12;
    kit(g, part, 0, y, 0, 1.12);
  }
}
const craft = {
  at: CRAFT.at,
  scale: CRAFT.scale,
  make: rocketCraft,
  // Once one has gone, the next is raised from the floor of the works.
  move(pose, turn, { away = 0 }) {
    pose.scale.setScalar(CRAFT.scale * Math.max(0.0001, 1 - away));
  },
};

// An arm that swings between the feed and the bench, reaching down at each end.
const arm = (figure, x, z, facing, scale = 1) => ({
  figure,
  at: [x, 0.18, z],
  scale,
  joints(turn) {
    const swing = sin(turn * 2 * PI);
    const reach = abs(swing) ** 3;
    return {
      base: [0, facing + 0.85 * swing, 0],
      lower: [0.12 + 0.3 * reach, 0, 0],
      upper: [0.95 + 0.2 * reach, 0, 0],
      hand: [0.85 - 0.05 * reach, 0, 0],
    };
  },
});

// Cycles a second, or one for each craft when left out.
export const MOVING = {
  ...POWER_MOVING,
  press: { parts: [platen] },
  recycler: { rate: 0.35, parts: [gears(-1.2, 1.75, 1), gears(1.2, 1.75, 1)] },
  smelter: { rate: 0.3, parts: [hoist] },
  trap: { rate: 0.5, parts: [vanes(STEEL, RUST)] },
  reclaimer: { rate: 0.8, parts: [vanes(YEL, WHITE)] },
  spinner: { rate: 0.7, parts: [bobbin(-0.81), bobbin(0), bobbin(0.81)] },
  mixer: { rate: 0.45, parts: [paddle] },
  assembler: {
    rate: 0.22,
    parts: [arm('armGrip', 1.75, 0.95, -2, 1.2), arm('armGrip', 1.75, -1.35, -1.1, 1.2)],
  },
  fabricator: { rate: 0.2, parts: [scanner, arm('armTool', 2.3, 1.05, -1.75, 1.2)] },
  rocket: { rate: 0.06, parts: [craneArm, craft] },
};

// Where smoke or steam leaves a machine: place, size and colour.
export const VENTS = {
  kiln: { at: [0, 4, 0], size: 0.3, color: 0x6f5a55 },
  smelter: { at: [0, 2.3, 0], size: 0.26, color: 0xd9b48f },
  recycler: { at: [-0.92, 3.4, -0.92], size: 0.22, color: 0x6f5a55 },
  refinery: { at: [0.99, 6.5, 0], size: 0.32, color: 0xe6e0da },
  melter: { at: [0, 2.2, 0], size: 0.34, color: 0xe2f6ff },
  electrolyzer: { at: [0.9, 4.3, 0], size: 0.26, color: 0xe2f6ff },
};
