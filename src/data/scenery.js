// Dimensions of the original depot, in metres.
export const HALL = 9;
export const WALL = 4;
export const STN = [
  { id: 'shop', a: Math.PI * 0.75 },
  { id: 'map', a: -Math.PI * 0.75 },
  { id: 'brew', a: Math.PI * 0.25 },
  { id: 'bed', a: -Math.PI * 0.25 },
];

// Ground the depot stands on, which belts and buildings must go around. Metres
// from the middle of the hall, in the depot model's own axes: z is north, x is west.
export const DEPOT = {
  door: 1.25,
  wall: 1.1,
  indoors: 10.2,
  solids: [
    ...STN.map(({ a }) => ({ x: 7.5 * Math.sin(a), z: 7.5 * Math.cos(a), r: 1.9 })),
    { x: 0, z: -8.3, r: 2 },
    { x: 9, z: -10, r: 2.7 },
    { x: -13, z: 9, r: 2.9 },
    { x: -13, z: 13, r: 2.9 },
  ],
};

export const SCENERY = {
  // Steps along each face of the horizon. Must divide every planet's region grid.
  horizon: 65,
  smallRange: 115,
  largeRange: 210,
  // Belts beyond this are drawn without moving treads or goods.
  beltDetail: 60,
  rebuildDistance: 12,
  landmarkRange: 270,
  shadowInterval: 1 / 12,
};

// Solid footprints, in metres from the prop's centre. Index is the biome.
export const PROPS = {
  // Share of a building's footprint that stops the player.
  building: 0.88,
  large: [0, 4.6, 4.6, 5.3, 4.2, 4.2],
  marker: 0.9,
  station: 3.2,
  drop: 4.6,
  ruin: 4.1,
};

// Detailed dust around the player. Distances in metres.
export const DUST = {
  range: 52,
  margin: 9,
  rebuildDistance: 9,
  // Height picture of the area, and the soft spot each brush cell paints in it.
  texels: 1536,
  touchTexels: 1024,
  spot: 0.5,
  blur: 0.18,
  // Mesh steps along each sixth of a region.
  fineRange: 20,
  steps: 40,
  touchSteps: 18,
  farSteps: 8,
  // Blurred dust share where the ground is bare, and where the layer is at full height.
  // How quickly the camera settles after stepping on or off the dust.
  stepMs: 70,
  bare: 0.14,
  full: 0.95,
};

// The planet seen from orbit is a model: relief, rocks and buildings are drawn
// far larger than life. Lengths are shares of the planet's radius.
export const ORBIT = {
  // Steps along each face of the model. Must divide the region grid of every planet.
  detail: 130,
  hills: [
    { scale: 1.9, height: 0.03 },
    { scale: 4.6, height: 0.017 },
    { scale: 11, height: 0.006 },
  ],
  capHeight: 0.014,
  craters: 120,
  craterMin: 0.035,
  craterMax: 0.2,
  craterDepth: 0.17,
  clearance: 0.13,
  rocks: 1100,
  rockMin: 0.007,
  rockMax: 0.034,
  sites: 0.0042,
  monuments: 0.009,
  sun: [-0.72, 0.42, 0.62],
  sunlight: 3.9,
  skylight: 0.55,
  zoomMin: 0.3,
  zoomMax: 2.4,
};
