import { LANDING as rules, BRUSHES } from '../data/landing.js';
import { LANDSCAPE } from '../data/planet.js';
import { neighbours, regionAt } from '../world/grid.js';
import { centre, maskPoints } from '../world/surface.js';

const cells = rules.maskSize ** 2;
const kgPerUnit = rules.kg / (cells * 255);
const dregs = Math.round(rules.dregs * 255);
const smooth = t => t * t * (3 - 2 * t);

// Only cache sample positions in brush reach, never a grid of the planet.
// A region-sized rock covers the cells beneath it: they hold no dust to sweep.
function samples(state, id) {
  const { samples: cache, world } = state;
  let entry = cache.get(id);
  if (entry) return entry;
  if (cache.size >= 16) cache.delete(cache.keys().next().value);
  const points = maskPoints(world, id);
  entry = { points, covered: null, open: cells };
  if (world.features?.[id] === 2) {
    const o = centre(world, id);
    entry.covered = new Uint8Array(cells);
    for (let i = 0; i < cells; i++) {
      const d = Math.hypot(points[3 * i] - o[0], points[3 * i + 1] - o[1], points[3 * i + 2] - o[2]);
      if (d < LANDSCAPE.largeCover) {
        entry.covered[i] = 1;
        entry.open--;
      }
    }
  }
  cache.set(id, entry);
  return entry;
}

// The share of a region that can be swept: all of it, unless a large rock stands on it.
export const openShare = (world, id) => samples({ world, samples: new Map() }, id).open / cells;

export function touch(state, id) {
  const { world, changed } = state;
  const masks = world.masks;
  let mask = masks.get(id);
  if (mask) masks.delete(id);
  else {
    if (masks.size >= rules.maskLimit) {
      const oldest = masks.keys().next().value;
      masks.delete(oldest);
      changed.add(oldest);
    }
    // Covered cells stay full. They are out of sight and never counted.
    mask = new Uint8Array(cells).fill(255);
    if (world.remaining[id] < 65535) {
      const { covered, open } = samples(state, id);
      const units = Math.round((world.remaining[id] * open * 255) / 65535);
      const level = Math.floor(units / open);
      // Distribute the remainder so eviction never creates a whole fresh layer.
      let extra = units % open;
      for (let n = 0; n < cells; n++) {
        const i = (n * 137) % cells;
        if (!covered?.[i]) mask[i] = level + (extra-- > 0 ? 1 : 0);
      }
    }
  }
  masks.set(id, mask);
  return mask;
}

function update(state, id, mask) {
  const { world, colony, changed } = state;
  const large = world.features?.[id] === 2;
  const { covered, open } = large ? samples(state, id) : { open: cells };
  const full = open * 255;
  let units = 0;
  for (let i = 0; i < cells; i++) units += mask[i];
  if (covered) units -= (cells - open) * 255;
  if (units <= full * (1 - rules.finish)) {
    units = 0;
    colony.finished++;
    state.completed.push(id);
  }
  world.remaining[id] = Math.round((units * 65535) / full);
  if (units === 0 || units === full) world.masks.delete(id);
  changed.add(id);
}

// Dust the bristles leave behind: none under the brush, all of it past the feathered rim.
function residue(distance, radius) {
  const t = (distance - radius + rules.feather) / (2 * rules.feather);
  return t <= 0 ? 0 : t >= 1 ? 255 : 255 * smooth(t);
}

export function brush(state, player, point) {
  const { world } = state;
  const tool = BRUSHES[player.tool];
  // A pass clears the full layer. Only the tank limits how much comes away.
  let budget = Math.floor((tool.tank - player.tank) / kgPerUnit);
  if (budget < 1) return 0;
  const start = budget;
  const id = regionAt(world, ...point);
  const r = world.radius + world.height[id];
  const px = point[0] * r,
    py = point[1] * r,
    pz = point[2] * r;
  const radius = tool.width / 2;
  const reach2 = (radius + rules.feather) ** 2;
  const candidates = [];
  let total = 0;
  for (const other of [id, ...neighbours(world, id)]) {
    if (world.biome[other] !== 1 || !world.remaining[other]) continue;
    const { points, covered } = samples(state, other),
      mask = world.masks.get(other),
      level = world.remaining[other] / 257;
    for (let i = 0; i < cells; i++) {
      const x = points[3 * i] - px,
        y = points[3 * i + 1] - py,
        z = points[3 * i + 2] - pz;
      const radial = x * point[0] + y * point[1] + z * point[2];
      // Rounding can take this just below zero for a cell right under the tip.
      const d = Math.max(0, x * x + y * y + z * z - radial * radial);
      if (d > reach2 || covered?.[i]) continue;
      const left = residue(Math.sqrt(d), radius);
      const want = (mask ? mask[i] : level) - left;
      if (want <= 0) continue;
      total += want;
      candidates.push([other, i, d, left]);
    }
  }
  // If the tank cannot hold the whole footprint, thin it evenly.
  const share = Math.min(1, budget / total);
  candidates.sort((a, b) => a[2] - b[2]);
  const touched = new Map();
  for (const [region, index, , left] of candidates) {
    if (!budget) break;
    const mask = touched.get(region) ?? touch(state, region);
    touched.set(region, mask);
    let take = Math.ceil((mask[index] - left) * share);
    if (take <= 0) continue;
    if (mask[index] - take <= dregs) take = mask[index];
    take = Math.min(budget, take);
    mask[index] -= take;
    budget -= take;
  }
  for (const [region, mask] of touched) update(state, region, mask);
  const kg = (start - budget) * kgPerUnit;
  player.tank += kg;
  return kg;
}

export function drift(state, id, fraction) {
  const { world } = state;
  if (!world.remaining[id] || world.remaining[id] === 65535 || world.flags[id] & 1) return;
  const mask = touch(state, id),
    amount = Math.floor(Math.min(rules.drift, fraction) * 255);
  for (let i = 0; i < cells; i++) mask[i] = Math.min(255, mask[i] + amount);
  update(state, id, mask);
}
