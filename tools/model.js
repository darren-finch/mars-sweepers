// What the balance simulator assumes about the person playing. Nothing here changes the
// game. Lists of three are for the small, medium and large planet.
export const MODEL = {
  // Targets, from plan/03-progression.md.
  hours: [10, 35, 75],
  // How far a total may stray, as hours.
  range: [
    [9, 11],
    [30, 40],
    [60, 90],
  ],
  gapMinutes: [10, 15, 20],
  phaseHours: [1.5, 4, 8],
  budget: 0.35,
  // An efficient player may finish this much sooner.
  faster: 0.4,

  // Coverage is the share of a perfect sweep that a person manages, once turning,
  // missing bits and looking around are taken off. Factory scales every fleet and line.
  players: {
    decent: { coverage: 0.6, factory: 1 },
    efficient: { coverage: 0.75, factory: 1.6 },
  },
  // Metres driven to empty a tank and come back.
  roundTrip: 40,

  // Seconds in one step, and how often achievements are looked at, in steps.
  step: 10,
  checkEvery: 3,
  // Give up after this many times the target.
  giveUp: 4,

  // Robots: the share of their work that goes where it was wanted, the share of the
  // time they have something to do, how far out a Crumb works as a share of its dock's
  // reach, and how much of the dust around a dock is swept before it is moved.
  aim: 0.5,
  busy: 0.8,
  haul: 0.4,
  dockWork: 0.5,
  // The share of the time a machine is fed and has room.
  uptime: 0.8,

  // Seconds the contractor spends on each job instead of sweeping, belts and walking
  // included.
  seconds: { buy: 40, base: 180, dock: 60, machine: 45, catcher: 60, panel: 10, upgrade: 4 },
  // Metres of belt that go with each building.
  belt: { hopper: 60, dock: 60, other: 24 },
  panelsEach: 4,

  // The most machines of a kind the contractor will bother with, and how many minutes
  // of work have to be waiting before another goes up.
  machines: { other: [6, 10, 16], rocket: [1, 2, 3] },
  patience: [5, 10, 15],
  // Robots owned by the end of each level, and how early in the level they arrive.
  fleet: {
    crumb: [
      [16, 24, 40],
      [32, 80, 160],
      [64, 160, 320],
      [96, 240, 480],
      [120, 320, 640],
    ],
    mop: [null, null, [2, 4, 8], [4, 10, 24], [6, 20, 48]],
    orbital: [null, null, null, null, [2, 8, 24]],
  },
  ramp: 1.5,

  // Unlocks are bought in step with the project: a little ahead, the useful ones first.
  lead: 0.05,
  pace: 1,
  first: [
    'crumb',
    'solar',
    'scrubber',
    'broom',
    'wide',
    'scuttle',
    'rake',
    'quad',
    'rotary',
    'roller',
    'mop',
    'plow',
    'vault',
    'fabricator',
    'rocket',
    'orbital',
    'skimmer',
    'titan',
  ],
  // A base turns up once this share of its biome has been swept.
  baseFound: 0.05,

  // The budget route in tools/balance-sim.js, and the order it buys research in.
  coverage: 0.6,
  lines: [8, 12, 18],
  beltSegments: 8,
  handResearch: ['width', 'tank', 'speed', 'servos'],
};
