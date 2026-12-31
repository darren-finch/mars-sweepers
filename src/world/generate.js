import { LANDSCAPE as L, PLANETS, SITES } from '../data/planet.js';
import { createGrid, neighbours, regionAt } from './grid.js';
import { coverOf } from './cover.js';
import { fillBiomes, hash, noise, smooth } from './biomes.js';

export const FLAGS = { building: 1, colony: 2, ruin: 4, large: 8, hidden: 16, fenced: 32 };

function footprint(world, centre, target) {
  const regions = [centre];
  const seen = new Set(regions);
  const adjacent = [];
  for (let i = 0; regions.length < target; i++) {
    neighbours(world, regions[i], adjacent);
    for (const id of adjacent) {
      if (seen.has(id)) continue;
      seen.add(id);
      regions.push(id);
      if (regions.length === target) break;
    }
  }
  return regions;
}

function placeSites(world) {
  const { biome, flags, remaining } = world;
  world.sites = SITES.map((site, index) => {
    const id = regionAt(world, ...site.direction);
    const regions = footprint(world, id, site.footprint);
    for (const r of regions) {
      if (site.biome) biome[r] = site.biome;
      if (index < 4) flags[r] |= FLAGS.colony;
      if (index > 0) flags[r] |= FLAGS.ruin;
    }
    return { name: site.name, id, regions };
  });
  const rings = L.startRings;
  const start = footprint(world, world.sites[0].id, 1 + 3 * rings * (rings + 1));
  for (const id of start) biome[id] = 1;
  return new Set(start);
}

// Latitude bands, subdivided by region count rather than longitude alone:
// the spherical projection puts more cells near each icosahedron corner.
function assignSectors({ count, sector, centres }, sectors) {
  const bands = Math.round(Math.sqrt(Math.PI * sectors) / 2);
  const bins = Math.floor(65536 / bands);
  const histogram = new Uint32Array(bands * bins);
  for (let id = 0; id < count; id++) {
    const lat = Math.asin(centres[id * 3 + 1]) / Math.PI + 0.5;
    const lon = Math.atan2(centres[id * 3], centres[id * 3 + 2]) / (2 * Math.PI) + 0.5;
    const row = Math.min(bands - 1, Math.floor(lat * bands));
    const bin = row * bins + Math.min(bins - 1, Math.floor(lon * bins));
    sector[id] = bin;
    histogram[bin]++;
  }
  let total = 0,
    first = 0;
  for (let row = 0; row < bands; row++) {
    const start = row * bins,
      end = start + bins;
    let size = 0;
    for (let bin = start; bin < end; bin++) size += histogram[bin];
    total += size;
    const next = Math.round((total * sectors) / count);
    let used = 0;
    for (let bin = start; bin < end; bin++) {
      const n = histogram[bin];
      histogram[bin] = first + Math.floor(((used + n / 2) * (next - first)) / size);
      used += n;
    }
    first = next;
  }
  for (let id = 0; id < count; id++) sector[id] = histogram[sector[id]];
}

function crater(seed, x, y, z) {
  const i = Math.round(x),
    j = Math.round(y),
    k = Math.round(z);
  const distanceSq = (x - i) ** 2 + (y - j) ** 2 + (z - k) ** 2;
  const radius = L.craterRadius / L.craterSpacing;
  if (distanceSq >= radius * radius) return 0;
  // A bowl with a raised rim that fades to zero slope at the edge of the cell.
  const t = distanceSq / (radius * radius);
  const profile = (1 - t) ** 2 * (4 * t - 1);
  const amplitude = hash(seed, i, j, k) * L.craterDepth;
  return profile * amplitude * (profile > 0 ? 4 * L.craterRim : 1);
}

function shapeTerrain({ seed, radius, centres, count, height }) {
  const hills = radius / L.hillWidth,
    ripples = radius / L.rippleWidth;
  const spacing = radius / L.craterSpacing;
  const ox = hash(seed, 1, 0, 0),
    oy = hash(seed, 0, 1, 0),
    oz = hash(seed, 0, 0, 1);
  const start = Math.cos(L.plateau / radius);
  const end = Math.cos((L.plateau + L.plateauBlend) / radius);
  for (let id = 0; id < count; id++) {
    const x = centres[3 * id],
      y = centres[3 * id + 1],
      z = centres[3 * id + 2];
    if (z >= start) continue;
    const broad = noise(seed, x * hills, y * hills, z * hills) * L.hillHeight;
    const fine = noise(~seed, x * ripples, y * ripples, z * ripples) * L.rippleHeight;
    const bowl = crater(seed, x * spacing + ox, y * spacing + oy, z * spacing + oz);
    const fade = z <= end ? 1 : smooth((start - z) / (start - end));
    height[id] = (broad + fine + bowl) * fade;
  }
}

function placeFeatures(world, sectors, start) {
  const { seed, count, features, flags, sector } = world;
  const offsets = new Uint32Array(sectors + 1);
  for (let id = 12; id < count; id++) {
    if (flags[id]) continue;
    const roll = hash(seed, id, 1, 0);
    if (roll < L.largeChance && !start.has(id)) {
      features[id] = 2;
      flags[id] |= FLAGS.large;
      if (hash(seed, id, 2, 0) < L.hiddenChance) flags[id] |= FLAGS.hidden;
    } else if (roll < L.largeChance + L.smallChance) {
      features[id] = 1;
    } else continue;
    offsets[sector[id] + 1]++;
  }
  // Sector s owns featureIds[featureOffsets[s] .. featureOffsets[s+1]).
  for (let s = 0; s < sectors; s++) offsets[s + 1] += offsets[s];
  const ids = new Uint32Array(offsets[sectors]);
  const cursor = offsets.slice();
  for (let id = 0; id < count; id++) if (features[id]) ids[cursor[sector[id]]++] = id;
  world.featureOffsets = offsets;
  world.featureIds = ids;
}

export function generate(size, seed = PLANETS[size].seed) {
  const { F, radius, sectors } = PLANETS[size];
  const grid = createGrid(F);
  const { count } = grid;
  const world = {
    size,
    seed,
    radius,
    ...grid,
    biome: new Uint8Array(count),
    remaining: new Uint16Array(count).fill(65535),
    flags: new Uint8Array(count),
    sector: new Uint16Array(count),
    height: new Float32Array(count),
    features: new Uint8Array(count),
  };
  const start = placeSites(world);
  fillBiomes(world);
  assignSectors(world, sectors);
  shapeTerrain(world);
  placeFeatures(world, sectors, start);
  // Dust starts right outside the hall. Only ground wholly under the deck is clean.
  for (const id of world.sites[0].regions) if (coverOf(world, id)?.open === 0) world.remaining[id] = 0;
  return world;
}
