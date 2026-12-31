import { coverOf } from '../src/world/cover.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LANDING } from '../src/data/landing.js';
import { PLANETS } from '../src/data/planet.js';
import { createGrid, neighbours, regionAt, triangle } from '../src/world/grid.js';
import { generate } from '../src/world/generate.js';

function checkGrid(grid) {
  const { F, centres, count } = grid;
  assert.equal(count, 10 * F * F + 2);
  assert.equal(centres.length, count * 3);
  const visits = new Uint8Array(count);
  for (let face = 0; face < 20; face++) {
    for (let i = 0; i <= F; i++) {
      for (let j = 0; j <= F - i; j++) visits[triangle(grid, face, i, j)]++;
    }
  }

  const ring = [],
    reverse = [];
  for (let id = 0; id < count; id++) {
    assert.equal(visits[id], id < 12 ? 5 : id < 12 + 30 * (F - 1) ? 2 : 1);
    const x = centres[3 * id],
      y = centres[3 * id + 1],
      z = centres[3 * id + 2];
    assert.ok(Math.abs(x * x + y * y + z * z - 1) < 1e-6);
    assert.equal(regionAt(grid, x, y, z), id);
    assert.equal(neighbours(grid, id, ring), ring);
    assert.equal(ring.length, id < 12 ? 5 : 6);
    for (let k = 0; k < ring.length; k++) {
      const a = ring[k],
        b = ring[(k + 1) % ring.length];
      assert.equal(ring.indexOf(a), k);
      neighbours(grid, a, reverse);
      assert.ok(reverse.includes(id) && reverse.includes(b));
      // Each adjacent pair defines the same outward-facing triangle at all three vertices.
      assert.equal(reverse[(reverse.indexOf(b) + 1) % reverse.length], id);
    }
  }
}

test('all face seams, pentagons, cyclic neighbours and centre lookups survive cloning', () => {
  for (const F of [1, 2, 7, 65, 130, 260]) checkGrid(structuredClone(createGrid(F)));
});

test('the renderer and point lookup agree immediately around shared triangle centroids', () => {
  const grid = createGrid(65);
  const p = grid.centres;
  for (let face = 0; face < 20; face++) {
    for (let i = 0; i < grid.F; i++) {
      for (let j = 0; i + j < grid.F; j++) {
        const a = triangle(grid, face, i, j);
        const b = triangle(grid, face, i + 1, j);
        const c = triangle(grid, face, i, j + 1);
        checkCorner(a, b, c);
        if (i + j + 1 < grid.F) checkCorner(triangle(grid, face, i + 1, j + 1), b, c);
      }
    }
  }
  function checkCorner(a, b, c) {
    const x = p[a * 3] + p[b * 3] + p[c * 3];
    const y = p[a * 3 + 1] + p[b * 3 + 1] + p[c * 3 + 1];
    const z = p[a * 3 + 2] + p[b * 3 + 2] + p[c * 3 + 2];
    for (const id of [a, b, c]) {
      const u = x + 0.001 * p[id * 3];
      const v = y + 0.001 * p[id * 3 + 1];
      const w = z + 0.001 * p[id * 3 + 2];
      const length = Math.hypot(u, v, w);
      assert.equal(regionAt(grid, u / length, v / length, w / length), id);
    }
  }
});

function checkBiomes(world) {
  const { biome, centres, count, sites, features } = world;
  const counts = new Array(6).fill(0);
  const nearestZ = new Array(6).fill(-1);
  for (let id = 0; id < count; id++) {
    const b = biome[id];
    assert.ok(b >= 1 && b <= 5);
    counts[b]++;
    nearestZ[b] = Math.max(nearestZ[b], centres[id * 3 + 2]);
  }
  for (const [index, share] of [30, 22, 19, 15, 14].entries()) {
    assert.ok(Math.abs((counts[index + 1] * 100) / count - share) <= 2);
  }
  assert.ok(nearestZ[2] >= Math.cos((2 * Math.PI) / 20));
  assert.ok(nearestZ[3] >= Math.cos((2 * Math.PI) / 10));
  assert.ok(nearestZ[4] >= Math.cos((2 * Math.PI) / 6));
  const seen = new Set([sites[0].id]);
  for (let i = 0; i < 6; i++) {
    for (const id of [...seen]) for (const n of neighbours(world, id)) seen.add(n);
  }
  assert.equal(seen.size, 127);
  for (const id of seen) {
    assert.equal(biome[id], 1);
    assert.notEqual(features[id], 2);
  }
}

function checkSites(world) {
  const { sites, centres, biome, features, flags, remaining } = world;
  const directions = [
    [0, 0, 1],
    [-1, 0, 0],
    [1, 0, 0],
    [0, -1, 0],
    [0, 0, -1],
    [0, 1, 0],
  ];
  for (const [i, dir] of directions.entries()) {
    const { id, regions } = sites[i];
    assert.equal(regionAt(world, ...dir), id);
    for (let axis = 0; axis < 3; axis++) assert.ok(Math.abs(centres[id * 3 + axis] - dir[axis]) < 1e-6);
    if (i < 4) assert.equal(regions.length, [37, 61, 61, 91][i]);
    assert.ok(regions.includes(id));
    assert.equal(new Set(regions).size, regions.length);
    for (const r of regions) {
      if (i !== 4) assert.equal(biome[r], [1, 3, 4, 5, 0, 5][i]);
      assert.equal(features[r], 0);
      assert.equal(remaining[r], coverOf(world, r)?.open === 0 ? 0 : 65535);
      if (i < 4) assert.ok(flags[r] & 2);
      if (i > 0) assert.ok(flags[r] & 4);
    }
  }
  assert.equal(sites[3].id, 11);
  assert.equal(sites[5].id, 0);
}

function checkSectors(world) {
  const { sector, count } = world;
  const seen = new Uint8Array(count);
  const done = new Set();
  const queue = new Uint32Array(count);
  const adjacent = [];
  for (let id = 0; id < count; id++) {
    if (seen[id]) continue;
    const s = sector[id];
    assert.ok(!done.has(s), `Disconnected sector ${s}`);
    done.add(s);
    queue[0] = id;
    seen[id] = 1;
    let size = 1;
    for (let i = 0; i < size; i++) {
      for (const n of neighbours(world, queue[i], adjacent)) {
        if (seen[n] || sector[n] !== s) continue;
        seen[n] = 1;
        queue[size++] = n;
      }
    }
    assert.ok(size >= 400 && size <= 600);
  }
  assert.equal(done.size, [85, 338, 1352][world.size]);
}

function checkTerrain(world) {
  const { sector, centres, count, height, features, featureOffsets, featureIds, flags, remaining } = world;
  const sectors = PLANETS[world.size].sectors;
  let scenery = 0,
    hidden = 0;
  const types = new Set();
  for (let id = 0; id < count; id++) {
    assert.ok(Number.isFinite(height[id]));
    if (centres[id * 3 + 2] >= Math.cos(25 / world.radius)) assert.equal(height[id], 0);
    if (id < 12) assert.equal(features[id], 0);
    if (features[id]) {
      scenery++;
      types.add(world.biome[id] * 10 + features[id]);
    }
    assert.equal(features[id] === 2, !!(flags[id] & 8));
    if (flags[id] & 16) {
      hidden++;
      assert.equal(features[id], 2);
    }
    assert.equal(remaining[id], id === world.sites[0].id ? 0 : 65535);
  }
  assert.ok(hidden > 0);
  assert.equal(types.size, 10);
  assert.equal(featureOffsets.length, sectors + 1);
  assert.equal(featureOffsets[sectors], scenery);
  assert.equal(featureIds.length, scenery);
  for (let s = 0; s < sectors; s++) {
    for (let n = featureOffsets[s]; n < featureOffsets[s + 1]; n++) {
      assert.equal(sector[featureIds[n]], s);
      assert.ok(features[featureIds[n]]);
      if (n > featureOffsets[s]) assert.ok(featureIds[n] > featureIds[n - 1]);
    }
  }
}

for (const [size, count] of [42252, 169002, 676002].entries()) {
  test(`${PLANETS[size].name}: terrain, sector features, sites, biome shares and distances`, t => {
    const start = performance.now();
    const world = generate(size);
    t.diagnostic(`Generated ${world.count} regions in ${(performance.now() - start).toFixed(1)} ms`);
    assert.equal(world.count, count);
    assert.equal(world.radius, [645, 1289, 2578][size]);
    // A hexagon 12 m between flat sides covers about 125 m², and dust is 1 kg a square metre.
    const area = (4 * Math.PI * world.radius ** 2) / count;
    const across = Math.sqrt((2 * area) / Math.sqrt(3));
    assert.ok(Math.abs(across - 12) < 0.1, `${across} m across`);
    assert.ok(Math.abs(LANDING.kg - area) < 1, `${area} m²`);
    checkBiomes(world);
    checkSites(world);
    checkSectors(world);
    checkTerrain(world);
  });
}

test('seeds are reproducible and distance rules survive changing the seed', () => {
  const first = generate(0, 0);
  assert.deepEqual(generate(0, 0), structuredClone(first));
  for (const seed of [1, 2, 3, 123456789, 0xffffffff]) {
    const world = generate(0, seed);
    assert.notDeepEqual(world.biome, first.biome);
    assert.notDeepEqual(world.features, first.features);
    checkSites(world);
    checkBiomes(world);
  }
});
