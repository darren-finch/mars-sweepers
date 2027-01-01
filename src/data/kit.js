import { BRUSHES, LANDING } from './landing.js';

export const RAW_DUST = [null, 'red', 'iron', 'basalt', 'glassSand', 'frost'];

function tool(name, mk, rate, width, tank, reach = LANDING.reach) {
  return { name, mk, rate, width, tank, reach };
}

// Indices are persistent tool ids. The first four are the original full-pass brushes.
export const TOOLS = [
  ...BRUSHES.map(({ name, width, tank }) => tool(name, 1, Infinity, width, tank)),
  tool('Fridge magnet', 2, 4, 0.8, 120),
  tool('Magnet rake', 2, 8, 1.6, 220),
  tool('Magnet sweeper', 2, 12, 2.4, 300),
  tool('Magnetic backpack vac', 2, 16, 2, 500, 5),
  tool('Grit pick', 3, 8, 1, 300),
  tool('Rotary breaker', 3, 14, 1.8, 450),
  tool('Breaker broom', 3, 20, 2.8, 600),
  tool('Crusher vac', 3, 26, 2.4, 900, 6),
  tool('Sonic wand', 4, 14, 1.2, 700),
  tool('Sonic broom', 4, 24, 3, 1000),
  tool('Sonic backpack vac', 4, 34, 2.6, 1400, 7),
  tool('Long-shot sonic vac', 4, 30, 2.2, 1600, 25),
  tool('Heat gun', 5, 22, 1.4, 1500),
  tool('Steam lance', 5, 36, 2.4, 2200, 10),
  tool('Thermal broom', 5, 50, 3.6, 3000),
  tool('Plasma vac', 5, 70, 3, 4500, 12),
  {
    ...tool('Leaf blower', 1, 12, 4, 0),
    special: 'blower',
    range: 60,
    help: 'Hold Sweep and face a hopper or Landfall within 60 m. Dust goes there. There is no tank.',
  },
  { ...tool('Vacuum bomb', 2, 0, 2, 0, 25), special: 'bomb', rings: 2 },
  { ...tool('Sonic pulse', 4, Infinity, 15, 700, 15), special: 'pulse', halfAngle: Math.PI / 6 },
  { ...tool('Build hammer', 0, 0, 0, 0), special: 'hammer' },
  { ...tool('Resource monitor', 0, 0, 0, 0), special: 'monitor' },
  {
    ...tool('Orbital strike', 5, 0, 2, 0, 200),
    special: 'strike',
    rings: 2,
    help: 'Mark a spot up to 200 m away. A Halo satellite clears it and sends the dust to a receiver, a hopper or a hub.',
  },
  { ...tool('Robot controller', 0, 0, 0, 0), special: 'controller' },
];
export const HAMMER = 23;
export const MONITOR = 24;
export const CONTROLLER = 26;

export const VEHICLES = {
  // Size is the space a parked vehicle takes up, in metres from its middle. Camera is
  // how far back and up the driver's view sits, as a share of the Dune roller's.
  // accel and brake are m/s². turn is radians a second. reverse is the share of top speed.
  scuttle: {
    ...tool('Scuttle ride-on', 1, 17, 2.6, 600, 1.7),
    speed: 9,
    size: 1.3,
    roof: 1.15,
    camera: 0.68,
    accel: 9,
    brake: 12,
    turn: 2.6,
    reverse: 0.45,
  },
  dash: {
    ...tool('Dash buggy', 2, 16, 1.8, 2500, 2.2),
    speed: 20,
    size: 1.9,
    roof: 1.45,
    camera: 0.85,
    accel: 11,
    brake: 13,
    turn: 2.8,
    reverse: 0.4,
  },
  quad: {
    ...tool('Twin-brush quad', 2, 36, 4.6, 2000, 2.6),
    speed: 11,
    size: 2,
    roof: 1.55,
    camera: 0.9,
    accel: 8,
    brake: 11,
    turn: 2.2,
    reverse: 0.4,
  },
  roller: {
    ...tool('Dune roller', 3, 48, 5.5, 5000, 3.4),
    speed: 11,
    size: 2.8,
    roof: 2.05,
    camera: 1,
    accel: 5.5,
    brake: 7,
    turn: 1.5,
    reverse: 0.35,
  },
  plow: {
    ...tool('Skim plow', 3, 78, 9, 8000, 3.6),
    speed: 14,
    size: 3.4,
    roof: 2.15,
    camera: 1.15,
    accel: 5,
    brake: 6.5,
    turn: 1.35,
    reverse: 0.35,
  },
  hauler: {
    ...tool('Olympus hauler', 4, 72, 6.5, 14000, 3.9),
    speed: 13,
    size: 3.6,
    roof: 2.45,
    camera: 1,
    accel: 3.2,
    brake: 3.6,
    turn: 0.85,
    reverse: 0.3,
  },
  // Climbs walks over rocks and landmarks. Floats goes over anything but a building.
  crab: {
    ...tool('Crater crab', 4, 66, 6, 12000, 3.4),
    speed: 12,
    size: 3,
    roof: 1.85,
    camera: 1.1,
    climbs: true,
    accel: 3.4,
    brake: 4,
    turn: 0.95,
    reverse: 0.3,
  },
  skimmer: {
    ...tool('Hover skimmer', 5, 120, 7, 16000, 3.4),
    speed: 26,
    size: 3,
    roof: 1.35,
    camera: 1.1,
    climbs: true,
    floats: true,
    accel: 6,
    brake: 5,
    turn: 1.2,
    reverse: 0.35,
  },
  // The Titan empties itself as it drives, one shot at a time.
  titan: {
    ...tool('Titan harvester', 5, 190, 12, 50000, 5.6),
    speed: 12,
    size: 5.2,
    roof: 2.9,
    camera: 1.7,
    shot: 800,
    range: 2000,
    seconds: 1,
    accel: 2.2,
    brake: 2.4,
    turn: 0.62,
    reverse: 0.28,
  },
};

// Dust flicked up while a brush is actually lifting it. Vehicles throw a wider, lower cloud.
export const SWEEP_DUST = {
  hand: { rate: 62, most: 150, up: 1.35, out: 1.25, size: 0.03, seconds: 0.62, burst: 8 },
  vehicle: { rate: 96, most: 240, up: 0.8, out: 1.9, size: 0.046, seconds: 0.85, burst: 14 },
  // Most of what a vac lifts goes up the nozzle.
  vac: { rate: 150, most: 300, up: 1, out: 0.8, size: 0.024, seconds: 0.5, burst: 10, drunk: 0.8 },
};
// What the hot tools blow out in front of them.
export const FUMES = {
  16: { rate: 70, color: 0xff9a4a, speed: 5, size: 0.016, seconds: 0.3 },
  17: { rate: 90, color: 0xf7f4ef, speed: 4.2, size: 0.045, seconds: 0.5 },
};
// The tools whose dust streams into the nozzle.
export const DRINKS = new Set([7, 11, 14, 15, 19]);

export const KIT = {
  overTier: 0.6,
  speed: 0.12,
  width: 0.06,
  tank: 0.2,
  servos: 0.08,
  engineSpeed: 0.08,
  engineRate: 0.06,
  vehicleMkSpeed: 0.1,
  vehicleMkRate: 0.25,
  vehicleMkTank: 0.5,
  hubRange: 25,
  // How close the player must be to climb into a vehicle, from its edge.
  boardRange: 5.5,
  modules: [
    'tether',
    'jets',
    'packer',
    'pound',
    'drone',
    'skates',
    'grapple',
    'shadow',
    'coat',
    'aura',
    'wire',
    'sender',
  ],
  tetherRange: [0, 60, 80, 100, 120],
  poundSpeed: 24,
  poundRings: [0, 0, 0, 1, 1],
  droneThreshold: 0.8,
  pulseCharge: 2,
  blastBatch: 37, // One Mk.2 footprint per tick, even for a fully upgraded charge.
  auraRadius: 2,
  // The Packing arm starts once the tank is this full.
  packer: { from: 0.5 },
  // Top speed over bare ground, and the seconds it takes to get there.
  skates: { boost: 1.9, spin: 0.8 },
  grapple: {
    range: 60,
    step: 0.5, // Metres between looks along the line of sight.
    nearest: 3,
    inward: [0.8, 0.4], // Metres in from the edge to come down, whichever has a top.
    body: 0.9, // How far below the line someone hangs when it is checked for room.
    speed: 26,
    climb: 18,
    over: 0.4, // Metres above the top before letting go.
    hop: 2,
    seconds: 5,
  },
  // Metres kept free of storm dust, and kilograms a second caught from the wind.
  coat: { radius: 40, rate: 12 },
  // Metres wide the Cheese wire cuts, how many times larger a patch it can bring down than
  // a brush can, and how high it still reaches the ground.
  wire: { width: 0.7, stretch: 1.3, height: 1.2 },
  // The Return to sender fires a tank this full, this far.
  sender: { from: 0.98, range: 1200 },
  // How far a Vacuum bomb can fire its dust, by Mk, and the seconds from throwing it to the
  // blast. Dust with nowhere to go waits this long, and then any hopper will do.
  bombRange: [0, 0, 120, 160, 200, 240],
  bombFuse: 1.1,
  shipmentPatience: 45,
  cooldown: { bomb: 20, pound: 20, grapple: 5, pulse: 6, strike: 45, sender: 20 },
  tuning: 0.1,
};

// Jump jets. Hold Jump to climb, steer with the move keys, and hover to stay put.
export const JETS = {
  height: 20, // Metres over the ground.
  rankHeight: 0.2, // Each rank of research adds this share, to the height and the fuel.
  climb: 7.5, // Metres a second, and how hard they push to get there (m/s²).
  push: 17,
  air: 9.5, // Steering speed in the air, and with Run held.
  airRun: 13.5,
  seconds: 9, // How long a full tank climbs for.
  hoverBurn: 0.22, // Share of the climbing burn used to stay level.
  refill: 2.6, // Seconds on the ground to fill up again.
  glide: 5.5, // Falling is never faster than this while there is fuel.
  brake: 14, // How quickly a hover stops rising or falling (m/s²).
};

// Creative worlds start at Frostline with a full warehouse so every machine can run.
export const CREATIVE = {
  stock: 100000,
  level: 4,
  satellites: 1,
};
