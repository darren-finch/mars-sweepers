import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generate } from '../src/world/generate.js';
import { corners, direction, dot, unit } from '../src/world/surface.js';
import {
  CELLS,
  cellAt,
  cellOf,
  cellPoint,
  cellRing,
  footprint,
  offsetCell,
  offsetTo,
  facing,
  regionOf,
  sameHeading,
  spacing,
  walk,
} from '../src/world/lattice.js';

const worlds = [0, 1, 2].map(size => generate(size));

for (const world of worlds) {
  test(`planet ${world.size}: a region is twelve 1 m cells across, and its centre is a cell`, () => {
    const F = CELLS * world.F;
    let total = 0;
    const picks = [...Array(12).keys()];
    for (let i = 0; i < 400; i++) picks.push(12 + ((i * 7919) % (world.count - 12)));
    for (const region of picks) {
      const cell = cellOf(world, region);
      assert.ok(Math.abs(dot(cellPoint(world, cell), direction(world, region)) - 1) < 1e-6);
      assert.equal(regionOf(world, cell), region);
      assert.equal(cellAt(world, cellPoint(world, cell)), cell);
      const metres = spacing(world, cell);
      assert.ok(metres > (region < 12 ? 0.7 : 0.74) && metres < 1.3, `${metres} m`);
      total += metres;
    }
    assert.ok(Math.abs(total / picks.length - 1) < 0.06, `${total / picks.length} m on average`);
    assert.ok(Math.abs((4 * Math.PI * world.radius ** 2) / (10 * F * F + 2) - 0.866) < 0.02);
  });
}

test('neighbouring cells agree across every seam and near region corners', () => {
  const [world] = worlds;
  for (const region of [0, 5, 12, 400, 1800, 9000, world.sites[0].id]) {
    for (const corner of corners(world, region)) {
      const cell = cellAt(world, unit(corner.slice(0, 3)));
      const ring = cellRing(world, cell);
      assert.equal(new Set(ring).size, 6);
      ring.forEach((id, k) => {
        assert.ok(cellRing(world, id).includes(cell));
        assert.ok(cellRing(world, id).includes(ring[(k + 1) % 6]), 'the ring is out of order');
        assert.equal(cellAt(world, cellPoint(world, id)), id);
      });
    }
  }
});

test('walking straight and back returns to the start; offsets survive a round trip', () => {
  const [world] = worlds;
  const home = cellOf(world, world.sites[0].id);
  for (let heading = 0; heading < 6; heading++) {
    const out = walk(world, home, heading, 60);
    const back = walk(world, out.cell, (out.heading + 3) % 6, 60);
    assert.equal(back.cell, home);
    for (const offset of [
      [heading, 1, 0],
      [heading, 3, 2],
      [heading, 25, 11],
    ])
      assert.deepEqual(offsetTo(world, home, offsetCell(world, home, offset)), offset);
  }
});

test('a heading keeps pointing the same way across the seam that runs through Landfall', () => {
  const [world] = worlds;
  const home = cellOf(world, world.sites[0].id);
  let shifted = 0;
  for (let k = 0; k < 6; k++) {
    const near = walk(world, home, k, 14).cell;
    const far = walk(world, home, (k + 2) % 6, 14).cell;
    for (let heading = 0; heading < 6; heading++) {
      const same = sameHeading(world, near, far, heading);
      if (same !== heading) shifted++;
      const angle = dot(facing(world, near, heading), facing(world, far, same));
      assert.ok(angle > 0.97, `turned ${Math.round((Math.acos(angle) * 180) / Math.PI)} degrees`);
    }
  }
  assert.ok(shifted > 0, 'this test should cross a seam');
});

test('footprints are whole metres across and never repeat a cell', () => {
  const [world] = worlds;
  const home = cellOf(world, world.sites[0].id);
  for (const [size, count] of [
    [1, 1],
    [2, 3],
    [3, 7],
    [4, 13],
    [8, 55],
    [12, 121],
  ]) {
    const cells = footprint(world, home, size, 2);
    assert.equal(cells.length, count, `${size} m`);
    assert.equal(new Set(cells).size, count);
    assert.equal(cells[0], home);
  }
  assert.equal(footprint(world, 3, 4), null, 'a pentagon has no straight lines to build along');
});
