import { LANDING } from '../data/landing.js';
import { DUST as dust, FACTORY, ITEMS, RECIPES } from '../data/factory.js';
import { FLAGS } from '../world/generate.js';
import { neighbours } from '../world/grid.js';
import { direction, dot } from '../world/surface.js';
import { openShare } from './brush.js';

// Subtract goods already made before expanding their inputs. Otherwise a crate
// of completed frames could trigger a spurious shortage of both iron and basalt.
function shortage(stock, goals, efficiency) {
  const spare = { ...stock },
    need = {};
  function consume(item, n) {
    const available = Math.min(n, spare[item] || 0);
    spare[item] = (spare[item] || 0) - available;
    n -= available;
    if (n <= 0) return;
    const recipe = RECIPES[item];
    if (!recipe) {
      need[item] = (need[item] || 0) + n;
      return;
    }
    for (const [input, count] of Object.entries(recipe.inputs))
      consume(input, (n * count * (1 - efficiency)) / recipe.amount);
  }
  for (const [item, n] of Object.entries(goals)) consume(item, n);
  function salvage(item, n) {
    const recipe = RECIPES[item];
    if (!recipe) {
      if (need[item]) need[item] -= n;
      return;
    }
    for (const [input, count] of Object.entries(recipe.inputs)) salvage(input, (n * count) / recipe.amount);
  }
  for (const [item, n] of Object.entries(spare))
    if (RECIPES[item] && n > 0) salvage(item, n * FACTORY.reclaimShare);
  return need;
}

// Only scan until enough supply is found. Keep a lower bound between checks:
// each changed region could have lost at most one full layer.
function enough(state, tier, needed) {
  const { world, supply } = state;
  if (supply[tier] >= needed) return true;
  let total = 0;
  for (let id = 0; id < world.count; id++) {
    if (!world.remaining[id] || world.biome[id] !== tier || world.features[id] === 2) continue;
    total += (world.remaining[id] / 65535) * LANDING.kg;
    if (total >= needed * 2) break;
  }
  if (total < needed) {
    for (const id of world.featureIds) {
      if (!world.remaining[id] || world.biome[id] !== tier || world.features[id] !== 2) continue;
      total += (world.remaining[id] / 65535) * LANDING.kg * openShare(world, id);
      if (total >= needed) break;
    }
  }
  supply[tier] = total;
  return total >= needed;
}

function regrow(state, tier) {
  const { world, colony } = state;
  const origins = colony.buildings
    .filter(b => !b.planned && ['hub', 'hopper'].includes(b.kind))
    .map(b => direction(world, b.region));
  const available = new Uint8Array(world.count);
  const proximity = new Float32Array(world.count);
  const candidates = [];
  let clean = 0;
  for (let i = 0; i < world.count; i++) {
    if (world.biome[i] !== tier || world.remaining[i]) continue;
    clean++;
    if (world.flags[i] & (FLAGS.building | FLAGS.colony | FLAGS.ruin)) continue;
    available[i] = 1;
    candidates.push(i);
    const p = direction(world, i);
    let best = -1;
    for (const origin of origins) best = Math.max(best, dot(p, origin));
    proximity[i] = best;
  }
  if (!candidates.length) return;
  candidates.sort((a, b) => proximity[b] - proximity[a] || a - b);
  const limit = Math.ceil(clean / 3);
  let n = 0;
  for (const seed of candidates) {
    if (!available[seed]) continue;
    const queue = [seed];
    available[seed] = 0;
    for (let k = 0; k < queue.length && n < limit; k++) {
      const id = queue[k];
      world.remaining[id] = 65535;
      world.masks.delete(id);
      state.changed.add(id);
      colony.regrown.push(id);
      colony.finished--;
      n++;
      for (const other of neighbours(world, id)) {
        if (!available[other]) continue;
        available[other] = 0;
        queue.push(other);
      }
    }
    if (n === limit) break;
  }
  colony.regrowth[tier] = colony.level;
  state.census = null;
  colony.layoutVersion++;
  state.notice = `Supply alert. ${ITEMS[dust[tier]]} is running short. The winds refilled ${n} regions. Check your map.`;
}

export function checkSupply(state, goals) {
  const { colony } = state;
  state.supply ??= new Float64Array(dust.length);
  const efficiency = Math.min(FACTORY.maxEfficiency, colony.research.efficiency * FACTORY.efficiency);
  const need = shortage(colony.hub, goals, efficiency);
  for (let tier = 1; tier < dust.length; tier++) {
    const n = need[dust[tier]];
    if (!(n > 0) || colony.regrowth[tier] === colony.level) continue;
    if (!enough(state, tier, n)) regrow(state, tier);
  }
}
