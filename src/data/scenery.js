// Dimensions of the original depot, in metres.
export const HALL = 9;
export const WALL = 4;
export const STN = [
  { id: 'shop', a: Math.PI * 0.75 },
  { id: 'map', a: -Math.PI * 0.75 },
  { id: 'brew', a: Math.PI * 0.25 },
  { id: 'bed', a: -Math.PI * 0.25 },
];

// Stations the player opens with E. Metres in the depot model's axes: z is north, x
// is west. The shop and its monitor are in the hall; the lab stands outside, by the
// north door.
export const STATIONS = [
  { id: 'shop', name: 'shop', x: 7.5 * Math.sin(STN[0].a), z: 7.5 * Math.cos(STN[0].a), r: 1.9, h: 3.4 },
  { id: 'monitor', name: 'resources monitor', x: 7.3, z: -2.75, r: 0.95, h: 2.7 },
  { id: 'lab', name: 'research lab', x: 6.8, z: 14.2, r: 2.7, h: 4.2 },
  { id: 'ledger', name: 'Ledger', x: 2.9, z: 6.75, r: 0.72, h: 1.7 },
  ...STN.slice(1).map(({ id, a }, i) => ({
    id,
    name: ['planet map', 'coffee machine', 'bunk'][i],
    x: 7.5 * Math.sin(a),
    z: 7.5 * Math.cos(a),
    r: 1.65,
    h: 3,
  })),
];
// Ledger's dock, just inside the north door. `path` is his way out to the yard, and
// `speed` is metres a second. He is not built for speed.
export const LEDGER = {
  x: 2.9,
  z: 6.75,
  turn: -2.4,
  path: [
    [0.6, 7.4],
    [0, 9.6],
    [0, 12.5],
  ],
  speed: 2.3,
};

// A row of parking pads outside the west door. Vehicles face away from the hall.
// The row can grow at either end, so there is always a next pad.
export const PADS = { x: 18, first: 4.6, step: 8.6, radius: 4 };
export const padAt = n => (n % 2 ? -1 : 1) * (PADS.first + PADS.step * Math.floor(n / 2));

// Ground the depot stands on, which belts and buildings must go around. Metres
// from the middle of the hall, in the depot model's own axes: z is north, x is west.
export const DEPOT = {
  // Nothing gathers on the deck, or under the comms plinth and the solar posts.
  deck: 10.75,
  yard: [
    [9, -10, 2.4],
    [7.6, -11.4, 1.1],
    [10.9, -11.2, 0.9],
    [-12.1, 11, 1],
    [-13.4, 11, 1],
    ...[9, 13].flatMap(z => [-14.5, -11.5].map(x => [x, z, 0.5])),
  ],
  door: 1.25,
  wall: 1.1,
  indoors: 10.2,
  // Per face: steps out, lateral steps at 60 degrees. Offset the pairs away
  // from the dish, side doors, solar array, lab and parking lane respectively.
  docks: [
    [11, 3],
    [13, 0],
    [11, -4],
    [13, 0],
    [10, 5],
    [10, 3],
  ],
  dockHeight: 2.4,
  dockRadius: 0.52,
  lastDockRow: 24,
  alternateSides: [0, 1, -1, 2, -2, 3, -3, 4, -4],
  solids: [
    ...STN.map(({ a }) => ({ x: 7.5 * Math.sin(a), z: 7.5 * Math.cos(a), r: 1.9 })),
    { x: STATIONS[1].x, z: STATIONS[1].z, r: 1 },
    { x: STATIONS[2].x, z: STATIONS[2].z, r: 3.3 },
    ...[0, 1, 2, 3].map(n => ({ x: PADS.x, z: padAt(n), r: PADS.radius })),
    { x: 0, z: -8.3, r: 2 },
    { x: 9, z: -10, r: 2.7 },
    { x: -13, z: 9, r: 2.9 },
    { x: -13, z: 13, r: 2.9 },
  ],
};

// How a crossing storm looks. Seconds and metres.
export const STORM = {
  arrive: 34, // How long its front takes to spread out to full size, and to draw back.
  leave: 24,
  sight: 520, // Drawn once its front is this close.
  thick: 46, // Metres from the front to the thick of it.
  wide: 640,
  tall: 88,
  puff: 19,
  puffs: 420,
  rows: 7,
  wind: 21,
  grit: 260,
  gusts: 26,
  haze: 0.05,
  colors: [0x7b4630, 0xb26a46, 0xe8b088],
};

// Dust thrown up by feet, wheels and jump jets. `trail` is metres between puffs, `exhaust`
// seconds, and `wash` how high the jets still stir up the ground.
export const WAKE = { pool: 150, trail: 0.75, exhaust: 0.024, wash: 7 };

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

// Working machines near the player.
export const MACHINE_LOOK = {
  swing: 1.1, // Radians a second a launcher turns.
  lamp: { working: 0x5effac, waiting: 0xffcf44, blocked: 0xff483e, blockedDim: 0x6b2622, unknown: 0x6b6670 },
  puffs: 5,
  rise: 0.34, // Puffs a second, as a share of their life.
  smoke: 0.42,
  ease: 2.5, // How quickly a machine spins up and down.
  fastest: 0.8, // Seconds for the quickest press stroke worth watching.
};

// Solid footprints, in metres from the prop's centre. Index is the biome.
export const PROPS = {
  // Share of a building's footprint that stops the player.
  building: 0.88,
  large: [0, 4.6, 4.6, 5.3, 4.2, 4.2],
  // Medium rocks stop anyone on foot. Smaller stones than `mediumLeast` metres are stepped
  // over. The first number is the solid share of the rock, the last how high it stands.
  medium: 0.8,
  mediumLeast: 0.6,
  mediumTall: 0.9,
  // How high a large rock stands, as a share of its size.
  largeTall: 0.82,
  marker: 0.9,
  station: 3.2,
  drop: 4.6,
  ruin: 4.1,
  markerRoof: 1.3,
  stationRoof: 3.4,
  dropRoof: 2.6,
  ruinRoof: 3.2,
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

// Untouched dust, in metres and shares of the usual layer. It rolls in long swells and
// short ripples, never thins below `least`, and banks up against rocks.
export const DRIFTS = {
  ripple: 3.2,
  ripples: 0.45,
  swell: 13,
  swells: 0.4,
  least: 0.5,
  smallRise: 0.3,
  largeRise: 0.72,
  largeWidth: 2.4,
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
  sunlight: 3.3,
  skylight: 0.55,
  zoomMin: 0.3,
  zoomMax: 2.4,
};
