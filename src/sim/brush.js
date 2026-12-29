import { LANDING as rules } from '../data/landing.js';
import { RAW_DUST } from '../data/kit.js';
import { LANDSCAPE } from '../data/planet.js';
import { noise } from '../world/biomes.js';
import { neighbours, regionAt } from '../world/grid.js';
import { centre, maskPoints } from '../world/surface.js';
import { equipment, tierBonus } from './kit.js';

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
  // Four contractors in different places each need their own neighbourhood.
  if (cache.size >= 16 * Math.max(1, state.players?.length ?? 1)) cache.delete(cache.keys().next().value);
  const points = maskPoints(world, id);
  entry = { points, covered: null, open: cells };
  if (world.features?.[id] === 2) {
    const o = centre(world, id);
    entry.covered = new Uint8Array(cells);
    const cover2 = LANDSCAPE.largeCover ** 2;
    for (let i = 0; i < cells; i++) {
      const x = points[3 * i] - o[0],
        y = points[3 * i + 1] - o[1],
        z = points[3 * i + 2] - o[2];
      if (x * x + y * y + z * z < cover2) {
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

function finish(state, id) {
  state.world.remaining[id] = 0;
  state.world.masks.delete(id);
  state.changed.add(id);
  state.colony.finished++;
  state.completed.push(id);
}

function update(state, id, mask) {
  const { world, changed } = state;
  const large = world.features?.[id] === 2;
  const { covered, open } = large ? samples(state, id) : { open: cells };
  const full = open * 255;
  let units = 0;
  for (let i = 0; i < cells; i++) units += mask[i];
  if (covered) units -= (cells - open) * 255;
  if (units <= full * (1 - rules.finish)) return finish(state, id);
  const remaining = Math.round((units * 65535) / full);
  // Only subtract harvested dust from the cached supply floor. Storm drift
  // can only improve the floor and is accounted for at the next recount.
  if (state.supply && world.remaining[id] > remaining)
    state.supply[world.biome[id]] -= ((world.remaining[id] - remaining) * rules.kg) / 65535;
  world.remaining[id] = remaining;
  if (units === full) world.masks.delete(id);
  changed.add(id);
}

// Dust the bristles leave behind: none under the brush, all of it past the feathered rim.
function residue(distance, radius) {
  const t = (distance - radius + rules.feather) / (2 * rules.feather);
  return t <= 0 ? 0 : t >= 1 ? 255 : 255 * smooth(t);
}

function collect(carrier, tier, kg) {
  const item = RAW_DUST[tier];
  carrier.cargo ??= {};
  carrier.cargo[item] = (carrier.cargo[item] || 0) + kg;
  carrier.tank += kg;
}

// Breadth-first rings include the centre, with no duplicates at pentagons.
export function rings(world, id, count) {
  if (count === 1) return [id, ...neighbours(world, id)];
  const ids = [id];
  const seen = new Set(ids);
  let i = 0;
  for (let n = 0; n < count; n++) {
    const end = ids.length;
    for (; i < end; i++) {
      for (const next of neighbours(world, ids[i])) {
        if (seen.has(next)) continue;
        seen.add(next);
        ids.push(next);
      }
    }
  }
  return ids;
}

// A whole-region effect can bypass detailed masks. Leave a region alone if
// the tank cannot take all its dust rather than discarding the surplus.
export function clearRegions(state, ids, carrier, mk, capacity) {
  const { world } = state;
  let kg = 0;
  for (const id of ids) {
    const tier = world.biome[id];
    if (!world.remaining[id] || tier > mk) continue;
    const open = world.features[id] === 2 ? samples(state, id).open : cells;
    const mass = (world.remaining[id] / 65535) * rules.kg * (open / cells);
    if (mass > capacity - carrier.tank) continue;
    collect(carrier, tier, mass);
    finish(state, id);
    kg += mass;
  }
  return kg;
}

// The furthest corner of these grids is under 10 m from its centre.
// Reject regions outside the circle or either side of the cone before
// generating thousands of mask positions for each of them.
function outside(world, id, p, radius, forward, cone) {
  const bound = 10;
  const k = 3 * id;
  const x = (world.centres[k] - p[0]) * world.radius;
  const y = (world.centres[k + 1] - p[1]) * world.radius;
  const z = (world.centres[k + 2] - p[2]) * world.radius;
  const length2 = x * x + y * y + z * z;
  if (length2 > (radius + bound + rules.feather + rules.ragged) ** 2) return true;
  if (!cone) return false;
  const along = x * forward[0] + y * forward[1] + z * forward[2];
  const across = Math.sqrt(Math.max(0, length2 - along * along));
  return along < -bound || across * cone - along * Math.sqrt(1 - cone * cone) > bound;
}

// The wander belongs to the ground, not the brush. A long stroke keeps its
// uneven edge instead of being averaged straight, and it runs on across seams.
function footprint(world, entry, point, radius, forward, cone) {
  const { points, covered } = entry;
  const indices = [];
  const ragged = Math.min(rules.ragged, radius * rules.raggedShare);
  const soft = rules.feather + ragged;
  const reach2 = (radius + soft) ** 2;
  for (let i = 0; i < cells; i++) {
    const x = points[3 * i],
      y = points[3 * i + 1],
      z = points[3 * i + 2];
    const radial = x * point[0] + y * point[1] + z * point[2];
    const dx = x - radial * point[0],
      dy = y - radial * point[1],
      dz = z - radial * point[2];
    const d = dx * dx + dy * dy + dz * dz;
    if (d > reach2 || covered?.[i]) continue;
    const distance = Math.sqrt(d);
    if (cone && dx * forward[0] + dy * forward[1] + dz * forward[2] < cone * distance) continue;
    let edge = radius;
    if (distance > radius - soft) {
      const k = 1 / rules.raggedWave;
      edge += ragged * noise(world.seed, x * k, y * k, z * k);
    }
    const left = Math.floor(residue(distance, edge));
    indices.push(i, left <= dregs ? 0 : left);
  }
  return indices;
}

// Spread the cone's projection over its two-second charge. Only cache
// geometry: nearby workers, storms, etc. can change dust before firing.
export function preparePulse(state, player, tool) {
  const { world } = state;
  const { p, forward } = player;
  const cone = Math.cos(tool.halfAngle);
  for (const id of rings(world, regionAt(world, ...p), 3)) {
    if (world.biome[id] > tool.mk || !world.remaining[id]) continue;
    if (outside(world, id, p, tool.reach, forward, cone)) continue;
    const entry = samples(state, id);
    if (entry.p === p && entry.forward === forward && entry.radius === tool.reach) continue;
    entry.p = p;
    entry.forward = forward;
    entry.radius = tool.reach;
    entry.indices = footprint(world, entry, p, tool.reach, forward, cone);
    break;
  }
}

export function brush(state, carrier, point, tool = equipment(state.colony, carrier), forward) {
  const { world } = state;
  let budget = Math.floor((tool.tank - carrier.tank) / kgPerUnit);
  if (budget < 1) return 0;
  const id = regionAt(world, ...point);
  const cone = forward && Math.cos(tool.halfAngle);
  const radius = cone ? tool.reach : tool.width / 2;
  const candidates = [];
  let total = 0,
    work = 0;
  for (const other of rings(world, id, cone ? 3 : 1)) {
    const tier = world.biome[other];
    if (tier > tool.mk || !world.remaining[other]) continue;
    if (outside(world, other, point, radius, forward, cone)) continue;
    const entry = samples(state, other);
    const mask = world.masks.get(other);
    const level = world.remaining[other] / 257;
    const start = total;
    const cached = cone && entry.p === point && entry.forward === forward && entry.radius === radius;
    const indices = cached ? entry.indices : footprint(world, entry, point, radius, forward, cone);
    for (let n = 0; n < indices.length; n += 2) {
      const i = indices[n],
        left = indices[n + 1];
      total += Math.max(0, (mask ? mask[i] : level) - left);
    }
    if (total > start) candidates.push({ other, indices, tier });
    work += (total - start) / tierBonus(tool.mk, tier);
  }
  if (!total) return 0;
  // Spend one tick's effort across the entire footprint, even on a biome
  // seam. Carry fractional mask bytes so a wide brush cannot outrun its rate.
  const share = Math.min(1, budget / total, tool.rate / (rules.hz * kgPerUnit * work));
  let fraction = 0,
    kg = 0;
  for (const { other, indices, tier } of candidates) {
    const mask = touch(state, other);
    let taken = 0;
    for (let n = 0; n < indices.length && budget; n += 2) {
      const index = indices[n];
      fraction += Math.max(0, mask[index] - indices[n + 1]) * share;
      const take = Math.min(budget, Math.floor(fraction));
      fraction -= take;
      mask[index] -= take;
      budget -= take;
      taken += take;
    }
    update(state, other, mask);
    if (taken) collect(carrier, tier, taken * kgPerUnit);
    kg += taken * kgPerUnit;
  }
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
