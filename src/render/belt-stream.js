// Shared by the worker and renderer. A bit per resource preserves mixed loads
// without copying inventories or introducing simulated item objects.
import { FACTORY, ITEMS } from '../data/factory.js';
import { LANDING } from '../data/landing.js';
import { SCENERY } from '../data/scenery.js';
import { pathPoints } from '../world/lattice.js';

const items = Object.keys(ITEMS);
const bits = Object.fromEntries(items.map((id, i) => [id, 1 << i]));
export const blocked = 0x80000000;

export function cargoMask(stock) {
  let mask = 0;
  for (const id in stock) if (stock[id] > 0) mask |= bits[id];
  return mask;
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
    if (
      colony !== lastColony ||
      version !== colony.layoutVersion ||
      Math.hypot(x - origin[0], y - origin[1], z - origin[2]) * world.radius > SCENERY.rebuildDistance
    ) {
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
    } else if (tick === previous || !nearby.length) return;
    previous = tick;
    data.length = 0;
    for (const { belt, i } of nearby) {
      const mask = cargoMask(belt.segments[i]);
      if (!mask) continue;
      const stopped = belt.reason === 'Blocked output' && i === belt.segments.length - 1;
      data.push(belt.id, i, stopped ? mask | blocked : mask);
    }
    return Uint32Array.from(data);
  };
}

// Flow advances one metre per tick (10 m/s). Play the actual
// samples back at walking scale. Group a few ticks into one visual load,
// aligning each segment by dispatch tick so an isolated load crosses a joint
// once. Keep history only for the visible stretch, not the entire route.
export const slots = 1;
export const ticksPerSlot = 4;
export const slotsPerSecond = FACTORY.hz / ticksPerSlot;

export function createTrack() {
  return { last: -Infinity };
}

export function recordCargo(track, tick, offset, mask) {
  const batch = Math.floor((tick - offset) / ticksPerSlot);
  const delay = offset * slots;
  if (track.delay !== delay || tick - track.last > 1) {
    track.delay = delay;
    track.history = new Uint32Array(delay + slots + 2);
    // Entering a neighbourhood or skipping ahead: seed only occupied spans.
    if (tick > 1 && mask) track.history.fill(mask & ~blocked);
    track.batch = batch;
  }
  const history = track.history;
  const index = (batch + history.length) % history.length;
  if (track.batch !== batch) history[index] = 0;
  history[index] |= mask & ~blocked;
  track.batch = batch;
  track.last = tick;
  track.stopped = !!(mask & blocked);
  track.current = mask & ~blocked;
}

export function slotItem(track, whole, slot) {
  if (track.stopped) return cargoItem(track.current, slot);
  const batch = whole - track.delay - slot - 1;
  const history = track.history;
  return cargoItem(history[(batch + history.length) % history.length], Math.abs(batch));
}
