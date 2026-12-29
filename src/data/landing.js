export const BRUSHES = [
  { name: 'Toothbrush', width: 0.6, tank: 25 },
  { name: 'Hand scrubber', width: 0.9, tank: 50 },
  { name: 'Push broom', width: 1.4, tank: 90 },
  { name: 'Wide broom', width: 2.2, tank: 140 },
];

export const LANDING = {
  hz: 60,
  walk: 4.5,
  run: 7.5,
  gravity: 3.71,
  jump: 4.2,
  eye: 1.68,
  reach: 3.6,
  spawn: 21,
  deposit: 12,
  depth: 0.225,
  kg: 132,
  finish: 0.95,
  // Brush marks: 72 × 72 cells a region, about 20 cm each.
  maskSize: 72,
  // The bristles thin out over this distance either side of the brush edge (m).
  feather: 0.16,
  // A cell thinner than this share of a full layer comes away completely.
  dregs: 0.14,
  maskLimit: 4096,
  near: 250,
  autosave: 45,
  stormMin: 900,
  stormMax: 1500,
  duration: 120,
  drift: 1 / 3,
  stormDot: 0.5,
  stormTravel: 0.42,
  wallClearance: 0.48,
  // How close the player's feet may come to a solid prop, in metres.
  body: 0.42,
  doorway: 1.8,
  chuteClearance: 2,
  sol: 720,
};
