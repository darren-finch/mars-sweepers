// Shared by the worker and renderer. A bit per resource preserves mixed loads
// while the nearby view draws the goods that are actually on each segment.
import { BELT_RATES, FACTORY, ITEMS } from '../data/factory.js';
import { LANDING } from '../data/landing.js';
import { SCENERY } from '../data/scenery.js';
import { pathPoints } from '../world/lattice.js';

const items = Object.keys(ITEMS);
const bits = Object.fromEntries(items.map((id, i) => [id, 1 << i]));
export const blocked = 0x80000000;
export const slots = 1;

export function cargoMask(stock) {
  let mask = 0;
  for (const id in stock) if (stock[id] > 0) mask |= bits[id];
  return mask;
}

function mass(stock) {
  let sum = 0;
  for (const id in stock) sum += stock[id];
  return sum;
}

// Cargo freezes from a blocked end backward, once every segment ahead is full.
// A full segment that is still sending onward must keep its goods moving.
function jammed(belt, i, speed) {
  if (belt.reason !== 'Blocked output') return false;
  const capacity = (BELT_RATES[belt.mk] * speed) / FACTORY.hz;
  for (let k = belt.segments.length - 1; k > i; k--) {
    if (mass(belt.segments[k]) < capacity - 1e-9) return false;
  }
  return mass(belt.segments[i]) > 0;
}

export function cargoItem(mask, sample) {
  if (!mask) return;
  let count = 0;
  for (let m = mask; m; m &= m - 1) count++;
  for (let i = sample % count; i > 0; i--) mask &= mask - 1;
  return items[31 - Math.clz32(mask & -mask)];
}

// The neighbourhood cache is independent of the slower stats report. A
// one-tick dispatch (e.g. one kiln firing) must be visible even on short runs.
export function beltReporter() {
  let lastColony, version, origin, previous;
  const nearby = [];
  const data = [];
  return ({ world, colony }, player) => {
    const tick = Math.floor(colony.ticks / (LANDING.hz / FACTORY.hz));
    const [x, y, z] = player.p;
    const rebuilt =
      colony !== lastColony ||
      version !== colony.layoutVersion ||
      Math.hypot(x - origin[0], y - origin[1], z - origin[2]) * world.radius > SCENERY.rebuildDistance;
    if (rebuilt) {
      origin = [x, y, z];
      lastColony = colony;
      version = colony.layoutVersion;
      nearby.length = 0;
      // Allow for the renderer and worker rebuilding on different frames.
      const range2 = ((SCENERY.smallRange + 2 * SCENERY.rebuildDistance) / world.radius) ** 2;
      for (const belt of colony.belts) {
        if (belt.planned) continue;
        const c = pathPoints(world, belt.path);
        for (let i = 0; i < belt.segments.length; i++) {
          const j = 3 * i;
          if ((c[j] - x) ** 2 + (c[j + 1] - y) ** 2 + (c[j + 2] - z) ** 2 < range2) nearby.push({ belt, i });
        }
      }
      previous = undefined;
    }
    if (!nearby.length) {
      const had = data.length > 0 || rebuilt;
      data.length = 0;
      previous = tick;
      return had ? new Uint32Array() : undefined;
    }
    // Factory flow is 10 Hz, but a co-op beat should still carry the latest loads
    // so a late packet does not freeze the tread until the next factory tick.
    if (tick !== previous) {
      previous = tick;
      data.length = 0;
      const speed = 1 + (colony.research?.belt || 0) * FACTORY.beltSpeed;
      for (const { belt, i } of nearby) {
        const mask = cargoMask(belt.segments[i]);
        if (!mask) continue;
        data.push(belt.id, i, jammed(belt, i, speed) ? mask | blocked : mask);
      }
    }
    return Uint32Array.from(data);
  };
}
