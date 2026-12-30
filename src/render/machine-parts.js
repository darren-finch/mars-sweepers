// What makes each machine more than its silhouette: kit parts that stay put, and
// pieces that move while it works. +Z is the output, -Z the inputs and +X the
// control box, so parts keep to the corners and the left side.
import { DARK, GLOW, RUST, STEEL, WHITE, YEL, box, cyl, mk } from './models.js';
import { hasKit, kit } from './kit.js';
import { POWER_MOVING } from './power-art.js';

const { PI, abs, cos, sin } = Math;

// Fixed detail, in metres from the middle of the footprint.
export const DETAILS = {
  hopper(g, tier) {
    kit(g, 'pipeBend', -1.05, 0, -0.72, 0.36, PI);
    // From Mk.3 it catches capsules: a wide collar and a dish to guide them in.
    if (tier < 3) return;
    kit(g, 'dish', -0.98, 1.7, 0.75, 0.95, -0.7);
    for (const s of [-1, 1]) {
      mk(g, box(2.5, 0.42, 0.09), YEL, 0, 2.2, s * 1.16).rotation.x = s * 0.5;
      mk(g, box(0.09, 0.42, 2.5), YEL, s * 1.16, 2.2, 0).rotation.z = -s * 0.5;
    }
  },
  crate(g) {
    kit(g, 'boxSmall', -0.75, 2.1, 0.35, 0.82, 0.3);
    kit(g, 'boxWide', 0.35, 2.1, -0.3, 0.9, PI / 2 + 0.12);
  },
  silo(g) {
    kit(g, 'tankSmall', -1.4, 0.12, -1.1, 1.35, 0.7);
    kit(g, 'beacon', 0, 5.95, 0, 0.72);
    kit(g, 'pipeBend', -1.32, 0.1, 0.62, 0.42, -PI / 2);
  },
  kiln(g) {
    kit(g, 'tankSmall', -1.42, 0.14, 0.95, 1.4, 2.2);
    kit(g, 'pipeBend', -1.18, 0.12, -0.82, 0.5, PI);
    kit(g, 'barrel', -1.05, 0.14, 1.55, 1.7);
  },
  smelter(g) {
    kit(g, 'funnelHigh', -1.02, 0.12, -1.18, 0.9);
    kit(g, 'barrels', -1.15, 0.14, 1.25, 1.5, 0.6);
    kit(g, 'pipeValve', 1.12, 0.12, -1.16, 0.56, PI / 2);
  },
  press(g) {
    kit(g, 'pistonBody', 0, 3.05, 0, [1.05, 0.95, 1.05]);
    kit(g, 'boxLong', -1.35, 0.12, 1.05, 0.72, 1.1);
    kit(g, 'tankSmall', -1.55, 0.12, -0.55, 1.1, 1.6);
  },
  recycler(g) {
    kit(g, 'funnelSquare', 0.1, 2.9, 0, [1.5, 0.72, 1.3]);
    kit(g, 'boxSmall', -1.25, 0.12, 1.36, 0.75, 0.4);
    kit(g, 'cogE', -0.72, 0.16, 1.62, 0.55);
  },
  trap(g) {
    kit(g, 'tankSmall', -1.2, 0.12, 0.85, 1.35, 1.9);
    kit(g, 'pipeBend', -0.95, 0.12, -0.72, 0.42, PI);
  },
  reclaimer(g) {
    kit(g, 'barrels', -1.22, 0.14, 0.95, 1.4, 1.2);
    kit(g, 'boxSmall', -1.2, 0.12, -0.75, 0.8, 0.8);
  },
  spinner(g) {
    kit(g, 'boxLong', -1.5, 0.12, 0.62, 0.8, PI / 2);
    kit(g, 'boxSmall', -1.5, 0.56, 0.62, 0.62, 0.3);
  },
  melter(g) {
    kit(g, 'tankLarge', -1.38, 0.12, 0.98, 1.15, 0.5);
    kit(g, 'pipeBend', -1.22, 0.1, -0.88, 0.46, PI);
  },
  mixer(g) {
    kit(g, 'boxLarge', -1.38, 0.12, 0.98, 0.72, 0.9);
    kit(g, 'boxSmall', -1.36, 0.52, 0.98, 0.66, 0.3);
  },
  assembler(g) {
    kit(g, 'hoodWindow', -1.9, 0.18, 0, [1.35, 1.3, 1.5], PI / 2);
    kit(g, 'walkway', -3.05, 0.2, 0.55, [1.1, 1.15, 0.8], PI / 2);
    kit(g, 'boxLarge', 1.5, 0.18, 2.2, 0.85, 0.5);
    kit(g, 'boxSmall', 2.2, 0.18, -2.2, 0.95, 0.2);
    kit(g, 'barrels', -1.7, 0.18, 2.55, 1.6, 0.8);
  },
  refinery(g) {
    kit(g, 'pipeLong', 0, 2.55, -0.25, [0.72, 0.42, 0.42]);
    kit(g, 'pipeValve', 0, 1.1, 0.35, 0.62, PI / 2);
    kit(g, 'pipeBend', -1.75, 0.15, 1.05, 0.85, PI);
    kit(g, 'barrels', 1.65, 0.18, 2.5, 1.6, 0.4);
    kit(g, 'tankLarge', 2.15, 0.18, -2.05, 1.5);
  },
  electrolyzer(g) {
    kit(g, 'generatorLarge', -2.35, 0.18, 0.35, [1.25, 1.35, 1.1], PI / 2);
    kit(g, 'glassPipeLong', 0, 2.95, 0.12, [0.72, 0.4, 0.4]);
    kit(g, 'tankLarge', 1.7, 0.18, 2.3, 1.5);
    kit(g, 'tankSmall', 2.3, 0.18, -2.1, 1.7, 0.4);
  },
  fabricator(g) {
    kit(g, 'hoodStrong', -2.3, 0.18, 0, [1.2, 1.35, 1.35], PI / 2);
    kit(g, 'boxLarge', 1.6, 0.18, 2.4, 0.85, 0.7);
    kit(g, 'boxSmall', 1.55, 0.65, 2.4, 0.7, 0.2);
    kit(g, 'barrels', 2.2, 0.18, -2.1, 1.6, 0.4);
  },
  rocket(g) {
    kit(g, 'crane/crane', -3.3, 0.18, 1.9, 1.5, 0.7);
    kit(g, 'generatorLarge', 3.35, 0.18, 1.7, [1.6, 1.7, 1.6], -0.5);
    kit(g, 'walkwayStairs', -2.75, 0.12, -0.35, [1.25, 1.02, 1.1], 0);
    kit(g, 'tankLarge', 2.8, 0.18, -3.1, 2.1);
    kit(g, 'barrels', 1.9, 0.18, 3.9, 1.8, 0.5);
    kit(g, 'boxLarge', -1.9, 0.18, 4.1, 1, 0.4);
    kit(g, 'cone', 1.35, 0.18, 4.9, 1.5);
    kit(g, 'cone', -1.35, 0.18, 4.9, 1.5);
  },
};

// Moving pieces. `make` builds one in its resting place around its own origin and
// `at` says where that is. `move` gets the pose and how many cycles have passed.
const platen = {
  at: [0, 1.88, 0],
  make(g) {
    mk(g, box(1.72, 0.29, 1.68), YEL);
    for (let i = -2; i <= 2; i++) mk(g, box(0.13, 0.29, 0.03), DARK, i * 0.31, 0, 0.85).rotation.z = -0.48;
    if (hasKit()) kit(g, 'pistonRod', 0, 1.15, 0, [0.8, 1.05, 0.8]);
    else mk(g, cyl(0.46, 0.37, 1.35), STEEL, 0, 0.82);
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
    if (hasKit()) kit(g, 'cogC', 0, -0.11 * scale * 2, 0, [scale, scale * 1.2, scale]);
    else mk(g, cyl(0.83, 0.83, 0.18, 8), YEL);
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
    if (hasKit()) return kit(g, 'hoist', 0, -1.06, 0, 0.42);
    mk(g, cyl(0.08, 0.08, 1, 8), STEEL, 0, -0.45);
    mk(g, cyl(0.22, 0.26, 0.2, 12), DARK, 0, -0.95);
  },
  move(pose, turn) {
    pose.position.y -= 0.13 - 0.13 * cos(turn * 2 * PI);
  },
};

const scanner = {
  at: [0, 0.98, 0],
  make(g) {
    if (hasKit()) kit(g, 'scanner', 0, 0, 0, [0.95, 1.05, 1.15]);
    else mk(g, box(0.2, 0.2, 1.8), WHITE, 0, 1.1);
    mk(g, box(0.06, 0.05, 1.3), WHITE, 0, 0.98, 0, GLOW);
  },
  move(pose, turn) {
    pose.position.x += 0.95 * sin(turn * 2 * PI);
  },
};

const craneArm = {
  at: [-3.3, 0.18 + 3.003 * 1.5, 1.9],
  make(g) {
    if (hasKit()) return kit(g, 'crane/arm', 0, 0, 0, 1.5);
    mk(g, box(0.4, 0.5, 4.6), RUST, 0, 0.3, -1.6);
  },
  move(pose, turn) {
    pose.rotation.y = -1.05 + 0.75 * sin(turn * 2 * PI);
  },
};

// The rocket itself, so that it can leave. It stands where factory-art.js puts the
// middle of the works.
export const CRAFT = { at: [0, 0.12 + 1.62 * 1.75, 0], scale: 1.75 };
export function rocketCraft(g) {
  if (!hasKit()) {
    mk(g, cyl(0.5, 0.6, 3.4, 20), WHITE, 0, 1.8);
    mk(g, cyl(0.05, 0.5, 1.2, 20), RUST, 0, 4.1);
    return;
  }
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
