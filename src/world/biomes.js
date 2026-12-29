import { BIOMES, LANDSCAPE as L, SITES } from '../data/planet.js';

// A coordinate hash keeps generation independent of traversal order. Values on
// the 3D lattice are shared across face boundaries, the meridian and the poles.
export function hash(seed, x, y, z) {
  let n = seed + Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1440662683);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

export function smooth(t) {
  return t * t * (3 - 2 * t);
}

function mix(a, b, t) {
  return a + (b - a) * t;
}

export function noise(seed, x, y, z) {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = Math.floor(z);
  const u = smooth(x - i),
    v = smooth(y - j),
    w = smooth(z - k);
  const a = mix(hash(seed, i, j, k), hash(seed, i + 1, j, k), u);
  const b = mix(hash(seed, i, j + 1, k), hash(seed, i + 1, j + 1, k), u);
  const c = mix(hash(seed, i, j, k + 1), hash(seed, i + 1, j, k + 1), u);
  const d = mix(hash(seed, i, j + 1, k + 1), hash(seed, i + 1, j + 1, k + 1), u);
  return mix(mix(a, b, v), mix(c, d, v), w) * 2 - 1;
}

const radians = Math.PI / 180;
const patches = L.patches.map(({ latitude, longitude, biome, radius }) => {
  const lat = latitude * radians,
    lon = longitude * radians;
  const direction = [Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)];
  return { direction, biome, radius };
});
for (let i = 0; i < 3; i++) {
  const { direction, biome } = SITES[i];
  patches.push({ direction, biome, radius: i === 0 ? L.plainsRadius : L.colonyRadius });
}

function reservePatches({ seed, count, centres, biome }) {
  for (const {
    direction: [dx, dy, dz],
    biome: tier,
    radius,
  } of patches) {
    const width = 1 - Math.cos(radius * radians);
    for (let id = 0; id < count; id++) {
      const x = centres[3 * id],
        y = centres[3 * id + 1],
        z = centres[3 * id + 2];
      const distance = 1 - (x * dx + y * dy + z * dz);
      if (distance > width * (1 + L.patchNoise) || biome[id]) continue;
      const scale = L.fineScale;
      const edge = noise(seed, x * scale, y * scale, z * scale);
      if (distance < width * (1 + L.patchNoise * edge)) biome[id] = tier;
    }
  }
}

function score(seed, tier, x, y, z) {
  const a = L.coarseScale,
    b = L.fineScale;
  const coarse = noise(seed, x * a, y * a, z * a);
  const fine = noise(~seed, x * b, y * b, z * b);
  const shape = coarse + L.edgeNoise * fine;
  const latitude = Math.abs(y);
  if (tier === 5) return latitude + shape * L.capNoise;
  if (tier === 1) return shape - latitude * L.latitudeBias;
  if (tier === 4) return shape + latitude * L.latitudeBias;
  return shape;
}

export function fillBiomes(world) {
  reservePatches(world);
  const { count, seed, biome, centres } = world;
  // Select a percentile by histogram instead of sorting the planet. Already
  // reserved sites count toward their biome, including the ones at both poles.
  const scores = new Uint16Array(count);
  const histogram = new Uint32Array(8192);
  const scale = histogram.length / (2 * (1 + L.edgeNoise + L.latitudeBias));
  for (const tier of [5, 1, 4, 3]) {
    let needed = Math.round(count * BIOMES[tier].share);
    histogram.fill(0);
    const salt = seed ^ Math.imul(tier, 0x9e3779b9);
    for (let id = 0; id < count; id++) {
      if (biome[id]) {
        if (biome[id] === tier) needed--;
        continue;
      }
      const n = 3 * id;
      const value = score(salt, tier, centres[n], centres[n + 1], centres[n + 2]);
      const bin = Math.min(histogram.length - 1, Math.floor(histogram.length / 2 + value * scale));
      scores[id] = bin;
      histogram[bin]++;
    }
    let threshold = histogram.length;
    while (threshold > 0 && needed > 0) needed -= histogram[--threshold];
    for (let id = 0; id < count; id++) {
      if (!biome[id] && scores[id] >= threshold) biome[id] = tier;
    }
  }
  for (let id = 0; id < count; id++) if (!biome[id]) biome[id] = 2;
}
