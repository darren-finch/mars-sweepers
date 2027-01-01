export const BRUSHES = [
  { name: 'Toothbrush', width: 0.6, tank: 2 },
  { name: 'Hand scrubber', width: 0.9, tank: 8 },
  { name: 'Push broom', width: 1.4, tank: 20 },
  { name: 'Wide broom', width: 2.2, tank: 45 },
];

export const LANDING = {
  hz: 60,
  walk: 4.5,
  run: 7.5,
  gravity: 3.71,
  jump: 4.2,
  eye: 1.68,
  // Crouched: slower, and close enough to read the dust.
  crouch: 2.2,
  crouchEye: 1.02,
  reach: 3.6,
  spawn: 21,
  deposit: 12,
  depth: 0.225,
  // One kilogram a square metre, so this is also the size of a region (m²).
  kg: 124,
  // A region is finished once this share of its dust is gone.
  finish: 0.99,
  // Brush marks: 72 × 72 cells a region, about 20 cm each.
  maskSize: 72,
  // The bristles thin out over this distance either side of the brush edge (m).
  feather: 0.16,
  // The brush edge wanders in and out by up to this much (m), in waves about this
  // long (m). Small brushes wander less: never more than this share of their radius.
  ragged: 0.13,
  raggedWave: 0.42,
  raggedShare: 0.3,
  // A cell thinner than this share of a full layer comes away completely.
  dregs: 0.14,
  maskLimit: 4096,
  near: 250,
  hammer: 140, // Metres the build hammer reaches.
  autosave: 300,
  stormMin: 900,
  stormMax: 1500,
  duration: 120,
  drift: 1 / 3,
  stormDot: 0.5,
  stormTravel: 0.42,
  wallClearance: 0.48,
  // How close the player may come to anything solid, in metres. Also the highest edge
  // that can be stepped onto without jumping.
  body: 0.42,
  // Room a contractor needs to stand up, and the drop that still counts as a step down.
  head: 1.8,
  stepDown: 0.3,
  // Wheels roll over anything lower than this.
  wheels: 1.2,
  // Someone caught inside something is eased out to the nearest of these distances, or
  // after this many seconds sent back to Landfall.
  easeOut: [0.4, 0.8, 1.2, 1.6, 2.2],
  stuckSeconds: 1,
  liftOut: 7, // Metres a rising ruin can carry someone standing over it.
  doorway: 1.8,
  sol: 720,
  morningAngle: -1.18,
  initialSunAngle: 0.65,
  coffeeSeconds: 90,
  coffeeBoost: 0.35,
};
