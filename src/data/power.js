// Power and capsule launchers. Kilowatts, metres and kilowatt-hours.
import { BUILDINGS } from './factory.js';

export const POWER = {
  // What each word on a blueprint means in kilowatts at its first Mk.
  draw: { No: 0, Small: 5, Medium: 12, Large: 40, 'Very large': 200 },
  // Each Mk above the first draws this much more. It works 50% faster for it.
  drawMk: 0.25,
  // These need no power at Mk.1, so Landing never waits for solar.
  freeAtMk1: ['kiln', 'dock'],
  // A machine with nothing to do still keeps its lights on.
  idle: 0.1,
  hz: 2,
  hub: 40,
  // How far each connector reaches the buildings around it.
  reach: { hub: 60, pylon: 40, tower: 40 },
  tower: 1000,
  // Peak output of a panel by Mk. Kinds share this table.
  panel: [0, 0, 15, 15, 80, 160],
  // The sun gives full power once it stands this high (the sine of its angle).
  fullSun: 0.5,
  storm: 0.3,
  solarResearch: 0.08,
  solarProject: 0.15,
  battery: [0, 0, 3, 6, 12, 24],
  batteryResearch: 0.2,
  // A grid with any source at all never drops below this, even on an empty night.
  floor: 0.1,
};

export const LAUNCHER = {
  range: [0, 0, 300, 800, 2000, Infinity],
  rate: [0, 0, 20, 30, 45, 60], // Capsules a minute.
  payload: [0, 0, 100, 250, 450, 800], // Kilograms.
  rateResearch: 0.1,
  // A part-filled capsule leaves after this many seconds, so nothing is left behind.
  patience: 10,
  // From this Mk on, the long-range launcher advancement is needed.
  longRange: 4,
};

// Kinds that make, store or carry power instead of using it.
export const SOLAR = ['solar', 'array'];

export function drawOf(kind, mk) {
  const { power, tier } = BUILDINGS[kind];
  if (mk === 1 && POWER.freeAtMk1.includes(kind)) return 0;
  return POWER.draw[power] * (1 + POWER.drawMk * (mk - tier));
}
