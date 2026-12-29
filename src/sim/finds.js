import { FINDS, LOST_PROPERTY } from '../data/finds.js';
import { LANDING } from '../data/landing.js';
import { PROPS } from '../data/scenery.js';
import { hash } from '../world/biomes.js';
import { FLAGS } from '../world/generate.js';
import { regionAt } from '../world/grid.js';
import { centre, cols, corners, maskIndex, rows, tilePoint, tiles, unit } from '../world/surface.js';

const distanceSq = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

// The rock covers the centre. Pick a real brush sample just inside a corner,
// favouring the widest gap between this rock and any neighbouring ones.
function hidingPlace(world, region) {
  const { centres, features, biome, radius } = world;
  const x = cols - 2,
    y = rows - 3;
  let best = LANDING.body;
  let site;
  tiles(centre(world, region), corners(world, region), (o, a, b, c, tile) => {
    const p = unit(tilePoint(o, a, b, c, (x + 0.5) / cols, (y + 0.5) / rows));
    let clearance = Infinity;
    // Each corner records its three owners after the position.
    for (const id of b.slice(3)) {
      if (features[id] !== 2) continue;
      const d = Math.sqrt(distanceSq(p, centres.subarray(id * 3, id * 3 + 3))) * radius;
      clearance = Math.min(clearance, d - PROPS.large[biome[id]]);
    }
    if (clearance <= best || regionAt(world, ...p) !== region) return;
    best = clearance;
    site = { region, p, cell: maskIndex(tile, x, y) };
  });
  return site;
}

function locations(world) {
  const { seed, size, featureIds, features, flags } = world;
  const count = LOST_PROPERTY.count[size];
  const sites = [];
  // Large features never occur in Landfall's protected rings or colony sites.
  // Draw without replacement, trying ordinary rocks only if the seed ran short.
  // Do not consider current dust, structures or the simulation's live RNG.
  for (const hidden of [true, false]) {
    const candidates = featureIds.filter(id => features[id] === 2 && !!(flags[id] & FLAGS.hidden) === hidden);
    // Leave the sock at the nearest eligible red rock for the starting brush.
    let first = -1;
    for (let i = 0; !sites.length && i < candidates.length; i++) {
      const region = candidates[i];
      if (world.biome[region] !== 1) continue;
      if (first < 0 || world.centres[3 * region + 2] > world.centres[3 * candidates[first] + 2]) first = i;
    }
    for (let n = candidates.length; n; n--) {
      const index = first >= 0 && n === candidates.length ? first : Math.floor(hash(seed, n, size, 17) * n);
      const region = candidates[index];
      candidates[index] = candidates[n - 1];
      const site = hidingPlace(world, region);
      if (site) sites.push(site);
      if (sites.length === count) return sites;
    }
  }
  throw new Error('Not enough accessible rocks for lost property');
}

function uncover(state, notify) {
  const { world, buriedFinds, colony } = state;
  for (let i = 0; i < buriedFinds.length; i++) {
    const id = buriedFinds[i];
    const { region, cell } = world.findSites[id];
    const dust = world.masks?.get(region)?.[cell] ?? 255;
    if (world.remaining[region] && dust > LANDING.dregs * 255) continue;
    buriedFinds.splice(i--, 1);
    colony.finds.exposed.push(id);
    if (notify) {
      state.events.push({ type: 'uncover', find: id, region });
      state.notice = `Lost property: ${FINDS[id].name}. Walk up to collect it.`;
    }
  }
}

export function initFinds(state) {
  const { world, colony } = state;
  world.findSites = locations(world);
  // Only these two lists are saved. Once exposed, a find survives storms
  // and mask eviction. Older saves may already have swept over its spot.
  const { found, exposed } = (colony.finds ??= { found: [], exposed: [] });
  state.buriedFinds = world.findSites
    .map((_, id) => id)
    .filter(id => !found.includes(id) && !exposed.includes(id));
  uncover(state, false);
}

export function updateFinds(state) {
  const { world, colony, players } = state;
  const { exposed, found } = colony.finds;
  if (state.changed.size) uncover(state, true);
  for (let i = 0; i < exposed.length; i++) {
    const id = exposed[i];
    const { p } = world.findSites[id];
    for (const player of players) {
      const distance = distanceSq(player.p, p) * world.radius ** 2 + (player.altitude ?? 0) ** 2;
      if (distance > LOST_PROPERTY.reach ** 2) continue;
      const { name, line, salvage } = FINDS[id];
      exposed.splice(i--, 1);
      found.push(id);
      colony.hub.salvage = (colony.hub.salvage || 0) + salvage;
      state.stockChanged = true;
      state.events.push({ type: 'pickup', find: id, player: player.id, salvage });
      state.notice = `${name}. ${line} The hub received ${salvage} kg of salvage.`;
      break;
    }
  }
}
