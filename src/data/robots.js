// Every number about robots, their docks and the places that catch for them.

// rate is kg a second on dust of the robot's own tier. lane is how wide a strip it
// sweeps, in metres. Robots that fire capsules have a shot size and a range.
export const ROBOTS = {
  crumb: {
    name: 'Crumb',
    plural: 'Crumbs',
    description: 'Lives in a robot dock. Sweeps nearby regions and brings the dust back.',
    mk: 1,
    advancement: 'crumb',
    rate: 2,
    tank: 80,
    speed: 5,
    lane: 1,
    size: 0.9,
  },
  mop: {
    name: 'Mother Mop',
    plural: 'Mother Mops',
    description: 'Sweeps wide strips without stopping and fires the dust to a receiver.',
    mk: 3,
    advancement: 'mop',
    rate: 25,
    shot: 100,
    range: 500,
    speed: 9,
    lane: 3.4,
    size: 3,
  },
  orbital: {
    name: 'Orbital sweeper',
    plural: 'Orbital sweepers',
    description: 'Hovers across the whole planet on power from a Halo satellite. Each satellite runs two.',
    mk: 5,
    advancement: 'orbital',
    rate: 220,
    shot: 400,
    range: 2000,
    speed: 45,
    lane: 7,
    size: 4.4,
    hover: 2.2,
  },
};

// The parts that take a robot to each Mk. A new robot costs its first set and every
// set up to the fleet's Mk, so buying late is never cheaper than buying early.
export const ROBOT_PARTS = {
  crumb: [
    null,
    { brick: 40, red: 60, salvage: 4 },
    { plate: 8, gear: 5, wire: 10 },
    { motor: 3, tile: 12 },
    { circuit: 4, glass: 10 },
    { core: 1, concrete: 12 },
  ],
  mop: [
    null,
    null,
    null,
    { motor: 20, fiber: 60, frame: 15, salvage: 60 },
    { circuit: 20, glass: 40 },
    { core: 4, concrete: 40 },
  ],
  orbital: [null, null, null, null, null, { core: 20, circuit: 60, hydrogen: 200, salvage: 400 }],
};

// One payment opens the next Mk for every robot of a kind.
export const FLEET_COST = {
  crumb: [
    null,
    null,
    { gear: 40, plate: 60 },
    { motor: 30, tile: 160 },
    { circuit: 60, glass: 160 },
    { core: 20, concrete: 160 },
  ],
  mop: [null, null, null, null, { circuit: 90, glass: 240 }, { core: 30, concrete: 240 }],
  orbital: [],
};

export const ROBOT = {
  // Docks, by Mk.
  slots: [0, 8, 12, 16, 20, 24],
  buffer: [0, 2000, 4000, 8000, 15000, 30000],
  radius: [0, 300, 330, 360, 400, 450],
  // How much further each kind works from the dock that asked for it than Crumbs do.
  spread: { crumb: 1, mop: 2, orbital: 5 },
  // The most robots of one kind a dock can ask for, if its slots do not say less.
  mostWanted: 99,
  // How many robots may be sent to docks that asked for them in one go, every second.
  postings: 8,
  // Seconds between counts of the regions left in the wide area of a bigger robot.
  survey: 30,
  unloadSeconds: 3,
  // Where robots wait: metres from the middle of their dock, by kind, or from a hub.
  park: { crumb: 2.9, mop: 6.5, orbital: 9 },
  hubPark: 17,
  // Bare ground longer than this along a strip is driven over, not swept, in metres.
  bare: 1.5,
  // The most separate patches one job sweeps.
  patches: 24,
  // However strong it is, a robot spends at least this long over a region, in seconds.
  leastSweep: 1,
  // Capsules caught in a minute, by Mk. Hoppers below Mk.3 catch nothing. The limit on a
  // receiver is for robots and vehicles: launchers have a limit of their own.
  catches: { hopper: [0, 0, 0, 40, 60, 90], receiver: [0, 0, 60, 90, 140, 200] },
  // A robot that fires capsules keeps this many when nothing can take them.
  hold: 10,
  // How fast it works with nowhere to fire at.
  stranded: 0.1,
  rangeMk: 0.2,
  rangeResearch: 0.05,
  capsuleRate: 0.1,
  // Research, per rank.
  speedBonus: 0.1,
  tankBonus: 0.2,
  // Refits at the hub: how many robots may be on their way at once, and how long one takes.
  bays: 6,
  refitSeconds: 5,
  // A beacon calls robots to unfinished regions this close to it, in metres.
  beacon: 70,
  // A static fence keeps storm dust off this far around it, and further with research.
  fence: 100,
  fenceBonus: 0.25,
  // Seconds before looking again when there was nothing to do.
  rest: 8,
  // Brush marks are only cut in detail this close to a contractor, in metres.
  detail: 90,
  // Robots this close are reported and drawn one by one.
  near: 280,
  // From this share of the planet clean, every robot works faster.
  endgame: 0.9,
  endgameBonus: 0.5,
  // More than this many and the game says so. They still work.
  comfortable: 2000,
};
