// The outlying bases, the pods between them, and the two kinds of rocket.

// Same order as world.sites. `key` is the advancement that brings a base online.
export const BASES = [
  { key: null, name: 'Landfall', trim: 0xb4481f, glow: 0xffc27a },
  { key: 'westgate', name: 'Westgate', trim: 0xb4481f, glow: 0xffb06a },
  { key: 'eastreach', name: 'Eastreach', trim: 0xf2b632, glow: 0xffe39a },
  { key: 'vault', name: 'The Vault', trim: 0x0b6fc4, glow: 0x9be0ff },
];

// A restored control room, in metres from its middle. z points out of the door and
// x to the right of someone walking in.
export const BASE = {
  hall: 5.4,
  height: 3.4,
  door: 1.3,
  lintel: 2.5,
  wall: 0.75,
  // Ground nothing can be built on, and the same around each of the outer domes.
  clear: 7.2,
  annex: 5.2,
  // Steps out from the middle and across, for each pair of belt ports.
  docks: [9, 1],
  dockPairs: 3,
  // How near someone must stand to work the controls of a base that is still dark.
  control: 7.5,
  // Vehicles sent to a base park in a ring around it.
  parking: { from: 13, step: 5, turns: 12 },
};

export const BASE_STATIONS = [
  { id: 'shop', name: 'shop', x: -3.5, z: -0.6, r: 1.1, h: 2.4 },
  { id: 'lab', name: 'research lab', x: 3.5, z: -0.6, r: 1.1, h: 2.4 },
  { id: 'transit', name: 'transit pod', x: 0, z: -3.6, r: 1.25, h: 2.6 },
];

// Landfall's own pod stands outside the east door once there is somewhere to go.
export const LANDFALL_POD = { id: 'transit', name: 'transit pod', x: -16.4, z: 3.4, r: 1.6, h: 2.8 };

export const TRANSIT = {
  // Seconds, for the shortest hop and for one halfway round the planet.
  quickest: 20,
  slowest: 40,
  // How close to a stop you must be to climb in, from its middle.
  board: 5.5,
  // Where a rider steps out of a stand-alone pad.
  step: 3.6,
};

export const STRIKE = { tool: 25 };

export const ROCKET = {
  // The rocket works has to stand this close to the Vault's uplink, in metres.
  reach: 130,
  liftoffSeconds: 14,
};

// The Earth rocket stands on the nearest free ground to Landfall. Metres from the hall to
// the first places tried, in the depot's own axes (x is west, z is north), then how much
// further out each later ring is.
export const HOMEBOUND = {
  spots: [
    [-19, -19],
    [-26, 8],
    [2, -27],
    [-8, 30],
    [27, 24],
    [24, -24],
    [31, 2],
  ],
  step: 9,
  rings: 40,
  // How close to the hatch you must stand to fly home.
  board: 9,
};

// The map marks what is left once this much of the planet is clean.
export const LAST_REGIONS = 0.9;
