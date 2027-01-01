export const PLANETS = [
  { name: 'Small', radius: 645, F: 65, sectors: 85, seed: 7143 },
  { name: 'Medium', radius: 1289, F: 130, sectors: 338, seed: 14107 },
  { name: 'Large', radius: 2578, F: 260, sectors: 1352, seed: 27821 },
];

// Stage 0 ground shader's linear RGB colours encoded as sRGB for THREE.Color.
export const BIOMES = [
  null,
  { name: 'Red plains', dust: 'Red dust', color: 0xc4785a, share: 0.3 },
  { name: 'Rust fields', dust: 'Iron sand', color: 0x884c3d, share: 0.22 },
  { name: 'Basalt flats', dust: 'Basalt grit', color: 0x6a6063, share: 0.19 },
  { name: 'Glass dunes', dust: 'Glass sand', color: 0xb9bfae, share: 0.15 },
  { name: 'Frost caps', dust: 'Deep frost', color: 0xcfdbe6, share: 0.14 },
];

export const SITES = [
  { name: 'Landfall', direction: [0, 0, 1], footprint: 37, biome: 1 },
  { name: 'Westgate', direction: [-1, 0, 0], footprint: 61, biome: 3 },
  { name: 'Eastreach', direction: [1, 0, 0], footprint: 61, biome: 4 },
  { name: 'The Vault', direction: [0, -1, 0], footprint: 91, biome: 5 },
  { name: 'Crashed supply drop', direction: [0, 0, -1], footprint: 1 },
  { name: 'Weather station', direction: [0, 1, 0], footprint: 1, biome: 5 },
];

export const LANDSCAPE = {
  startRings: 6,
  // Latitude and longitude in degrees. Keep work of each tier within walking distance.
  patches: [
    { biome: 2, latitude: 9, longitude: 10, radius: 5 },
    { biome: 3, latitude: -15, longitude: -19, radius: 8 },
    { biome: 4, latitude: 40, longitude: -14, radius: 9 },
  ],
  colonyRadius: 9,
  plainsRadius: 11,
  patchNoise: 0.28,
  coarseScale: 3.5,
  fineScale: 18,
  edgeNoise: 0.24,
  latitudeBias: 0.9,
  capNoise: 0.09,
  plateau: 40,
  plateauBlend: 52,
  hillWidth: 160,
  hillHeight: 7.5,
  rippleWidth: 46,
  rippleHeight: 1.2,
  // The finest shape that whole regions can hold. Anything smaller is in src/world/bumps.js.
  roughWidth: 29,
  roughHeight: 1,
  craterSpacing: 208,
  craterRadius: 79,
  craterDepth: 3.6,
  craterRim: 0.25,
  // The share of regions with a large rock. They stand in groups: every biome has its own
  // chance that a rock spreads to the region next door.
  largeShare: 0.035,
  spread: [0, 0.42, 0.36, 0.55, 0.32, 0.6],
  spreadLeft: 0.65, // How much of that still finds free ground.
  smallChance: 0.19,
  hiddenChance: 1 / 60,
};
