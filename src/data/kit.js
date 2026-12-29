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
  { ...tool('Vacuum bomb', 2, 0, 2, 0, 25), special: 'bomb', rings: 3 },
  { ...tool('Sonic pulse', 4, Infinity, 15, 700, 15), special: 'pulse', halfAngle: Math.PI / 6 },
  { ...tool('Build hammer', 0, 0, 0, 0), special: 'hammer' },
  { ...tool('Resource monitor', 0, 0, 0, 0), special: 'monitor' },
];
export const HAMMER = 23;
export const MONITOR = 24;

export const VEHICLES = {
  // Size is the space a parked vehicle takes up, in metres from its middle.
  scuttle: { ...tool('Scuttle ride-on', 1, 17, 2.6, 600, 1.7), speed: 9, size: 1.3 },
  roller: { ...tool('Dune roller', 3, 48, 5.5, 5000, 3.4), speed: 11, size: 2.8 },
  hauler: { ...tool('Olympus hauler', 4, 72, 6.5, 14000, 3.9), speed: 13, size: 3.6 },
};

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
  modules: ['tether', 'jets', 'pound', 'drone', 'recall', 'aura'],
  tetherRange: [0, 60, 80, 100, 120],
  jetRange: 40,
  jetThrust: 0.1,
  jetFuel: 0.1,
  poundSpeed: 24,
  poundRings: [0, 0, 0, 1, 1],
  droneThreshold: 0.8,
  pulseCharge: 2,
  blastBatch: 37, // One Mk.2 footprint per tick, even for a fully upgraded charge.
  auraRadius: 2,
  recallDistance: 7,
  cooldown: { bomb: 20, pound: 20, recall: 180, pulse: 6 },
  tuning: 0.1,
};

// Creative worlds start at Frostline with a full warehouse so every machine can run.
export const CREATIVE = {
  stock: 100000,
  level: 4,
};
