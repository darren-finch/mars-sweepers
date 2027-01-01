import { LANDING as rules } from '../data/landing.js';
import { RAW_DUST } from '../data/kit.js';
import { noise } from '../world/biomes.js';
import { coverOf, openCells } from '../world/cover.js';
import { FLAGS } from '../world/generate.js';
import { neighbours, regionAt } from '../world/grid.js';
import { maskPoints } from '../world/surface.js';
import { equipment, tierBonus } from './kit.js';
import { sweepOrder } from './robot-motion.js';
import { count } from './tally.js';

const cells = rules.maskSize ** 2;
const kgPerUnit = rules.kg / (cells * 255);
const dregs = Math.round(rules.dregs * 255);
const smooth = t => t * t * (3 - 2 * t);

// Only cache sample positions in brush reach, never a grid of the planet.
// Covered cells hold no dust, so there is nothing there to sweep.
export function samples(state, id) {
  const { samples: cache, world } = state;
  let entry = cache.get(id);
  if (entry) return entry;
  // Four contractors in different places each need their own neighbourhood.
  // A large patch that caves in reaches a second ring of regions.
  if (cache.size >= 40 * Math.max(1, state.players?.length ?? 1)) cache.delete(cache.keys().next().value);
  const cover = coverOf(world, id);
  entry = { points: maskPoints(world, id), covered: cover?.covered ?? null, open: cover?.open ?? cells };
  cache.set(id, entry);
  return entry;
}

// The share of a region that can be swept: all of it, unless something stands on it.
export const openShare = (world, id) => openCells(world, id) / cells;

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
    const cover = coverOf(world, id);
    const covered = cover?.covered;
    const open = cover?.open ?? cells;
    mask = new Uint8Array(cells).fill(255);
    if (covered) for (let i = 0; i < cells; i++) if (covered[i]) mask[i] = 0;
    if (world.remaining[id] < 65535) {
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

export function update(state, id, mask, visual = false) {
  const { world, changed } = state;
  const open = openCells(world, id);
  const full = open * 255;
  let units = 0;
  for (let i = 0; i < cells; i++) units += mask[i];
  if (units <= full * (1 - rules.finish)) {
    if (!visual) return finish(state, id);
    world.remaining[id] = Math.max(1, Math.round((units * 65535) / full));
    changed.add(id);
    return;
  }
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

// Only contractors sweep into a carrier, so this is also where their dust is counted.
export function collect(state, carrier, tier, kg) {
  const item = RAW_DUST[tier];
  count(state.colony, 'swept', kg);
  count(state.colony, `swept ${item}`, kg);
  state.tiers |= 1 << tier;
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
    const open = openCells(world, id);
    const mass = (world.remaining[id] / 65535) * rules.kg * (open / cells);
    if (mass > capacity - carrier.tank) continue;
    collect(state, carrier, tier, mass);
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

export function brush(
  state,
  carrier,
  point,
  tool = equipment(state.colony, carrier),
  forward,
  visual = false,
) {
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
    update(state, other, mask, visual);
    // A co-op screen may clear dust ahead of the server. The tank and the survey wait.
    if (taken && !visual) collect(state, carrier, tier, taken * kgPerUnit);
    kg += taken * kgPerUnit;
  }
  return kg;
}

/* Robots */

export function regionKg(state, id) {
  const open = openCells(state.world, id);
  return ((state.world.remaining[id] / 65535) * rules.kg * open) / cells;
}

// Which part of its strips a robot should sweep to pick up so many kilograms. Strips
// that are already clean are skipped, or a robot with little room would go over the
// same bare ground on every trip and never reach the rest.
export function stripsFor(state, kind, id, kg, share) {
  const mask = state.world.masks.get(id);
  if (!mask) return [0, Math.ceil(cells * share)];
  const order = sweepOrder(kind);
  let from = 0;
  while (from < cells - 1 && !mask[order[from]]) from++;
  let units = (kg * share) / kgPerUnit;
  let to = from;
  while (to < cells && units > 0) units -= mask[order[to++]];
  // Finish the region when what is left over would not be worth another trip.
  return [from, share >= 1 ? cells : to];
}

// Split those strips into patches that still hold dust. Going over a nearly clean region
// strip by strip looks like a robot polishing bare rock.
export function patchesOf(state, kind, id, [from, to], bare, most) {
  const mask = state.world.masks.get(id);
  if (!mask) return [{ k0: from, k1: to, kg: (regionKg(state, id) * (to - from)) / cells }];
  const order = sweepOrder(kind);
  for (let gap = bare; ; gap *= 2) {
    const patches = [];
    let last = null;
    for (let k = from; k < to; k++) {
      const units = mask[order[k]];
      if (!units) continue;
      if (!last || k - last.k1 > gap) patches.push((last = { k0: k, k1: k, kg: 0 }));
      last.k1 = k + 1;
      last.kg += units * kgPerUnit;
    }
    if (patches.length <= most) return patches;
  }
}

// A robot has swept from job.k to k along its strips. Far from any contractor only the
// total changes. Close by, the strips are cut into the brush marks, including the part
// it had already done before anyone was near enough to see. Returns the kilograms.
export function clearCells(state, kind, job, k, detailed) {
  const { world } = state;
  const id = job.region;
  const before = world.remaining[id];
  if (!before) return 0;
  const fresh = !world.masks.has(id);
  if (fresh && !detailed) {
    // Someone else may have taken dust since the job began. Never put any back.
    // The last speck is left for settleRegion, which counts the region as finished.
    const left = Math.max(1, Math.min(before, Math.round(job.left * (1 - k / cells))));
    world.remaining[id] = left;
    state.changed.add(id);
    const kg = ((before - left) * job.kg) / job.left;
    if (state.supply) state.supply[world.biome[id]] -= kg;
    return kg;
  }
  const cover = coverOf(world, id);
  const covered = cover?.covered,
    open = cover?.open ?? cells;
  const order = sweepOrder(kind);
  const mask = touch(state, id);
  if (fresh && job.k) {
    const level = Math.min(255, Math.round((job.left * 255) / 65535));
    for (let n = 0; n < cells; n++) if (!covered?.[order[n]]) mask[order[n]] = n < job.k ? 0 : level;
  }
  let units = 0;
  for (let n = job.k; n < k; n++) {
    const i = order[n];
    if (covered?.[i]) continue;
    units += mask[i];
    mask[i] = 0;
  }
  const left = Math.max(1, before - Math.round((units * 65535) / (open * 255)));
  world.remaining[id] = left;
  state.changed.add(id);
  const kg = units * kgPerUnit;
  if (state.supply) state.supply[world.biome[id]] -= kg;
  return kg;
}

// Take all the dust out of a region at once, whoever's it was. For testing worlds.
export function wipe(state, id) {
  const { world, colony } = state;
  if (!world.remaining[id]) return;
  if (state.supply)
    state.supply[world.biome[id]] -= Math.min(
      state.supply[world.biome[id]],
      (world.remaining[id] * rules.kg) / 65535,
    );
  world.remaining[id] = 0;
  world.masks.delete(id);
  state.changed.add(id);
  colony.finished++;
  (state.tidied ??= []).push(id);
}

// Count up what is really left once a robot has finished with a region.
export function settleRegion(state, id) {
  const { world, colony } = state;
  if (!world.remaining[id]) return false;
  const mask = world.masks.get(id);
  if (mask) {
    const open = openCells(world, id);
    let units = 0;
    for (let i = 0; i < cells; i++) units += mask[i];
    world.remaining[id] = Math.round((units * 65535) / (open * 255));
  }
  if (world.remaining[id] > 65535 * (1 - rules.finish)) return false;
  world.remaining[id] = 0;
  world.masks.delete(id);
  state.changed.add(id);
  colony.finished++;
  (state.tidied ??= []).push(id);
  return true;
}

// Shake a share of a full layer off a whole region and into a tank. A tank without room
// for all of it leaves the region alone.
export function knock(state, id, share, carrier, capacity) {
  const { world } = state;
  if (!world.remaining[id]) return 0;
  const fresh = !world.masks.has(id);
  const mask = touch(state, id);
  const amount = Math.round(255 * share);
  let units = 0;
  for (let i = 0; i < cells; i++) units += Math.min(mask[i], amount);
  const kg = units * kgPerUnit;
  if (kg > capacity - carrier.tank) {
    if (fresh) world.masks.delete(id);
    return 0;
  }
  for (let i = 0; i < cells; i++) mask[i] -= Math.min(mask[i], amount);
  const tier = world.biome[id];
  update(state, id, mask);
  collect(state, carrier, tier, kg);
  return kg;
}

export function drift(state, id, fraction) {
  const { world } = state;
  const sheltered = FLAGS.building | FLAGS.fenced;
  if (!world.remaining[id] || world.remaining[id] === 65535 || world.flags[id] & sheltered) return;
  const mask = touch(state, id),
    amount = Math.floor(Math.min(rules.drift, fraction) * 255);
  const covered = coverOf(world, id)?.covered;
  for (let i = 0; i < cells; i++) if (!covered?.[i]) mask[i] = Math.min(255, mask[i] + amount);
  update(state, id, mask);
}

// Lift the dust out from under a new building and send it to the hub. This never
// finishes a region: only sweeping earns the survey and its salvage.
export function digOut(state, p, radius) {
  const { world, colony } = state;
  for (const id of rings(world, regionAt(world, ...p), 1)) {
    if (!world.remaining[id] || outside(world, id, p, radius, null, 0)) continue;
    const { points } = samples(state, id);
    const reach2 = radius * radius;
    let mask = world.masks.get(id);
    let units = 0;
    for (let i = 0; i < cells; i++) {
      const [x, y, z] = [points[3 * i], points[3 * i + 1], points[3 * i + 2]];
      const up = x * p[0] + y * p[1] + z * p[2];
      if (x * x + y * y + z * z - up * up > reach2) continue;
      mask ??= touch(state, id);
      units += mask[i];
      mask[i] = 0;
    }
    if (!units) continue;
    const full = openCells(world, id) * 255;
    const left = Math.max(1, world.remaining[id] - Math.round((units * 65535) / full));
    const kg = units * kgPerUnit;
    if (state.supply) state.supply[world.biome[id]] -= kg;
    world.remaining[id] = left;
    state.changed.add(id);
    const item = RAW_DUST[world.biome[id]];
    colony.hub[item] = (colony.hub[item] || 0) + kg;
    state.stockChanged = true;
  }
}
