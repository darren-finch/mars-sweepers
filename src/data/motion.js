// How contractors and their tools move. Metres, seconds and radians, unless a line says
// otherwise. None of it changes the game: it is only what people see.
//
// A spring is [stiffness in turns a second, damping]. A damping of 1 never overshoots, and
// a lower one swings past and settles.

// How each tool is worked, by its place in TOOLS.
export const STYLES = {
  0: 'scrub',
  1: 'scrub',
  2: 'broom',
  3: 'broom',
  4: 'scrub',
  5: 'broom',
  6: 'broom',
  7: 'vac',
  8: 'chop',
  9: 'breaker',
  10: 'broom',
  11: 'vac',
  12: 'wand',
  13: 'broom',
  14: 'vac',
  15: 'vac',
  16: 'wand',
  17: 'vac',
  18: 'broom',
  19: 'vac',
  20: 'vac',
  22: 'vac',
};

// One stroke of each. `rate` is strokes a second. `shake` is how hard the motor trembles.
export const STROKES = {
  scrub: { rate: 2.7, side: 1, push: 0.4, lift: 0.06, drift: 0.55 },
  broom: { rate: 1.05, side: 0.75, push: 1, lift: 1, shake: 0 },
  vac: { rate: 0.5, side: 1, push: 0.25, lift: 0, shake: 0.5 },
  wand: { rate: 0.95, side: 1, push: 0.35, lift: 0.1, shake: 0.35 },
  breaker: { rate: 0.4, side: 0.7, push: 0.4, lift: 0, shake: 1 },
  chop: { rate: 1 / 0.85, side: 0, push: 0, lift: 0 },
};

// The whole contractor, as the crew and the outside camera see them.
export const BODY = {
  // Walking on Mars is closer to bounding. A step grows with speed, and the boot that is
  // down stays exactly where it landed.
  step: { least: 0.5, each: 0.25, most: 2.2 },
  stance: 0.62, // Metres the body travels over one boot.
  lift: { least: 0.07, each: 0.025 }, // How high a boot is carried.
  bounce: { least: 0.01, each: 0.005, most: 0.042 },
  sink: 0.004, // Knees are never quite straight at speed.
  moving: [0.12, 1.1], // m/s between standing and walking.
  shuffle: 0.34, // Turning on the spot counts as walking, in metres for each radian.
  lean: 0.022, // Into the way they are going, for each m/s.
  surge: 0.012, // Further for each m/s² of speeding up, and back while stopping.
  bank: 0.022, // Into a turn, for each m/s and each radian a second.
  hips: 0.13, // The turn of the hips with each step, which the shoulders undo.
  shoulders: 0.24,
  strafe: 0.75, // How far the hips turn towards a sideways walk.
  land: 0.42, // How much of a fall the knees take.
  breath: 0.26, // Breaths a second.
  idle: { after: 3.5, every: 7.5 }, // Seconds of standing about before they look around.
  springs: {
    height: [2.1, 0.5],
    lean: [1.9, 0.5],
    turn: [2.4, 0.6],
    head: [3, 0.65],
    grip: [3.2, 0.52],
    way: [2.5, 0.42], // The far end of a tool swings more than the hand on it.
    blend: [3.4, 1],
  },
  arm: 0.478, // As far as a wrist gets from the shoulder.
  // An elbow points back, down and out. `give` is how far it
  // leans from there to suit a grip, and below 1 it can never bend backwards.
  elbow: { way: [0.5, -0.5, -0.7], give: 0.75 },
  hook: [0.16, 1.55, 0.34], // The glove on the grapple line.
  settle: 0.28, // Seconds for the arms to change from one hold to another.
};

// How a tool is held. `at` is the middle of the right fist: +x is the contractor's left, and
// +z is ahead. `down` is how steeply the tool points at the ground, and `yaw` how far to the
// left. `work` is the same while it is used. A tool for the floor finds its own steepness.
// `arms` is the way each forearm leaves its fist, which decides how the fist sits on the
// handle. `thumb` is 1 towards the far end and -1 towards the contractor. `second` is how far
// along the left fist goes, and `twist` turns that shoulder forward to get it there.
export const HOLDS = {
  long: {
    at: [-0.1, 1, 0.24],
    yaw: 0.1,
    work: { at: [-0.07, 1, 0.29], yaw: 0.03 },
    arms: { R: [-0.56, -0.4, -0.72], L: [0.5, 0.62, -0.6] },
    thumb: { R: -1, L: 1 },
    second: 0.36,
    twist: -0.34,
  },
  aimed: {
    at: [-0.25, 0.93, 0.1],
    down: 0.16,
    yaw: 0.12,
    work: { at: [-0.23, 0.96, 0.13], down: 0.5, yaw: 0.14 },
    arms: { R: [-0.5, 0.5, -0.7], L: [0.7, 0.68, -0.22] },
    thumb: { R: 1, L: 1 },
    twist: -0.5,
  },
  mid: {
    at: [-0.33, 0.79, 0.12],
    down: 0.1,
    yaw: 0.08,
    work: { at: [-0.2, 0.9, 0.36], yaw: 0.25 },
    arms: { R: [-0.42, 0.62, -0.66] },
    thumb: { R: 1 },
  },
  short: {
    at: [-0.34, 0.77, 0.13],
    down: 0.1,
    yaw: 0.06,
    work: { at: [-0.16, 0.9, 0.42], yaw: 0.2 },
    arms: { R: [-0.42, 0.62, -0.66] },
    thumb: { R: 1 },
  },
  // A pick or a hammer. `up` is the top of the swing, over the right shoulder and well
  // clear of the helmet. `tilt` leans it away from the head.
  swung: {
    at: [-0.32, 0.84, 0.16],
    down: -0.15,
    yaw: 0.05,
    work: { at: [-0.14, 0.62, 0.46], down: 0.1, yaw: 0.14 },
    up: { at: [-0.37, 1.32, 0.16], down: -1.75, yaw: 0, tilt: 0.3 },
    arms: { R: [-0.1, 0.62, -0.78] },
    thumb: { R: 1 },
  },
  // A handheld screen, one glove on each side. `at` is the middle of it.
  screen: {
    at: [0, 1.1, 0.36],
    down: 0.1,
    yaw: 0,
    work: { at: [0, 1.1, 0.36], down: 0.1, yaw: 0 },
    arms: { R: [-0.62, -0.5, -0.6], L: [0.62, -0.5, -0.6] },
    thumb: { R: 1, L: 1 },
  },
};
// The hose from a backpack vac. It hangs past the right hip, in the contractor's axes, and
// goes into the side of the pack, in the axes of the chest.
export const HOSE = {
  hang: [-0.41, 0.82, -0.02],
  pack: [-0.15, 0.06, -0.2],
  into: [-0.1, -0.07, 0.01], // The way it comes, over its last few centimetres.
  lag: { turn: 0.06, go: 0.018, rise: 0.02 }, // Left behind by a turn, a step and a jump.
  spring: [1.7, 0.3],
};
// How far the stroke carries each: the glove in metres, and the far end in radians.
export const REACHES = {
  scrub: { side: 0.13, push: 0.12, lift: 0.1, turn: 0.3 },
  broom: { side: 0.07, push: 0.24, lift: 0.07, turn: 0.13 },
  vac: { side: 0.07, push: 0.06, lift: 0, turn: 0.34 },
  wand: { side: 0.12, push: 0.1, lift: 0.06, turn: 0.34 },
  breaker: { side: 0.05, push: 0.06, lift: 0, turn: 0.1 },
  chop: { side: 0, push: 0, lift: 0, turn: 0 },
};

// Your own hands, in first person. Right, up and back from where they rest.
export const HANDS = {
  // Turning the head leaves the hands behind for a moment, and the far end further still.
  lag: { turn: 0.021, tilt: 0.017, most: 0.085 },
  trail: { turn: 0.06, tilt: 0.045, most: 0.3 },
  sway: { side: 0.011, up: 0.013, back: 0.006, roll: 0.03, tip: 0.02 },
  surge: 0.0016, // Left behind when you start, for each m/s².
  strafe: 0.016, // The roll into a sideways step, for each m/s.
  run: { down: 0.035, across: 0.16, tilt: -0.07 }, // Carried across the body.
  rise: 0.012, // Hands float down as you go up, for each m/s.
  land: 0.5, // The dip when you land, for each m/s.
  breath: 0.0035,
  // A tool comes up from the belt and swings past where it will rest.
  draw: { down: -0.42, tilt: -0.85, roll: 0.7, back: 0.12 },
  pack: { down: -0.09, tilt: 0.34, roll: 0.5, jolt: 0.02 },
  springs: {
    hand: [3, 0.56],
    tip: [2.5, 0.38],
    draw: [2.5, 0.6],
    blend: [4, 0.8],
  },
  // How far the stroke carries the hand, in metres, and the far end, as a slope.
  reaches: {
    scrub: { side: 0.035, push: 0.05, lift: 0.02, turn: 0.15, tip: 0.05, roll: 0.16 },
    broom: { side: 0.018, push: 0.085, lift: 0.014, turn: 0.055, tip: 0.05, roll: 0.05 },
    vac: { side: 0.03, push: 0.016, lift: 0, turn: 0.17, tip: 0.02, roll: 0.1 },
    wand: { side: 0.035, push: 0.03, lift: 0.015, turn: 0.2, tip: 0.06, roll: 0.22 },
    breaker: { side: 0.016, push: 0.02, lift: 0, turn: 0.05, tip: 0.01, roll: 0.04 },
    chop: { side: 0, push: 0, lift: 0, turn: 0, tip: 0, roll: 0 },
  },
  shake: 0.0042, // Metres, at full.
  recoil: 0.022, // How far a running motor pushes back.
  spinUp: 3.2, // How fast a disc gets up to speed, and runs down.
};

// The parts of a tool that move by themselves. Times are in seconds.
export const WORKS = {
  late: 0.4, // Out of sight for this long, and it has been put away.
  blend: 7, // How fast a tool gets to work, and stops.
  spin: 11, // Radians a second, for rollers and jaws.
  fan: 34,
  idle: 0.16, // A motor that is only turning over, as a share of full speed.
  coils: 1.6, // Waves of light a second along a row of coils.
  trend: 6, // How often the monitor draws its line again.
  // The pull cord of the leaf blower: when it is first pulled, how often, and how many times.
  cord: { first: 0.55, every: 0.42, pulls: 3 },
  // When the pin is out, when the bomb leaves the hand, and when the next one comes up.
  bomb: { pin: 0.3, gone: 0.42, back: 1.5 },
};

// Someone in an open seat.
export const SEAT = {
  lean: 0.13, // Against a turn, for each radian a second.
  surge: 0.02, // Back into the seat, for each m/s².
  bump: 0.02, // How far the ground throws them, at 10 m/s.
  // Where the hands are on the wheel, in radians below its sides, and how far they go with it.
  rim: { radius: 0.19, tilt: 0.96, below: 0.7, steer: 0.7 },
  spring: [1.8, 0.4],
};
