// The small shape of the ground: rough in the open, level wherever something stands.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BUMPS } from '../src/data/scenery.js';
import { dip } from '../src/world/bumps.js';
import { generate } from '../src/world/generate.js';
import { regionAt } from '../src/world/grid.js';
import { cellAt, cellGround, cellPoint } from '../src/world/lattice.js';
import { bareHeight, direction, levelHeight, unit, walkingHeight } from '../src/world/surface.js';

const world = generate(0, 7);
const { radius } = world;
const yard = (x, z) => unit([-x / radius, z / radius, 1]);
const deepest = BUMPS.wideDepth + BUMPS.scoopDepth + BUMPS.gritDepth;
const dipAt = p => dip(world, regionAt(world, ...p), p);

test('open ground is rough, and never higher than what is built on it', () => {
  const dips = [];
  for (let i = 0; i < 4000; i++) {
    const p = yard(-160 + (i % 64) * 1.1, 60 + Math.floor(i / 64) * 1.1);
    const d = dipAt(p);
    assert.ok(d >= 0 && d <= deepest + 1e-9);
    dips.push(d);
  }
  dips.sort((a, b) => a - b);
  assert.ok(dips[3600] - dips[400] > 0.35, 'hollows and ridges');
  assert.ok(BUMPS.footing > deepest, 'footings reach the bottom of the deepest hollow');
});

test('everyone gets the same bumps from the same seed, and no cliffs between regions', () => {
  const again = generate(0, 7);
  let last = null;
  for (let x = -200; x < -60; x += 0.1) {
    const p = yard(x, 75);
    const id = regionAt(world, ...p);
    const height = bareHeight(world, id, p);
    assert.equal(height, bareHeight(again, id, p));
    if (last !== null) assert.ok(Math.abs(height - last) < 0.14, `a step of ${height - last} m`);
    last = height;
  }
});

test('Landfall, the bases, rocks and landmarks stand on level ground', () => {
  for (let a = 0; a < 6; a += 0.3) {
    const p = yard(29 * Math.sin(a), 29 * Math.cos(a));
    assert.equal(dipAt(p), 0);
  }
  for (const { id } of world.sites) assert.equal(dipAt(direction(world, id)), 0);
  let rocks = 0;
  for (let id = 12; id < world.count && rocks < 300; id++) {
    if (!world.features[id]) continue;
    rocks++;
    assert.equal(dip(world, id, direction(world, id)), 0);
  }
});

test('buildings keep their level, while feet follow the hollows', () => {
  let below = 0;
  for (let i = 0; i < 200; i++) {
    const cell = cellAt(world, yard(-90 - i * 0.7, 80));
    const p = cellPoint(world, cell);
    const id = regionAt(world, ...p);
    assert.equal(cellGround(world, cell), levelHeight(world, id, p));
    world.remaining[id] = 0;
    world.masks?.delete(id);
    const feet = walkingHeight(world, p, id);
    assert.ok(feet <= cellGround(world, cell) + 1e-9);
    if (feet < cellGround(world, cell) - 0.2) below++;
  }
  assert.ok(below > 20);
});
