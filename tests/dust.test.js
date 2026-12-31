// Where dust lies on a new world, and where it never can.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LANDING } from '../src/data/landing.js';
import { DEPOT, PADS, padAt } from '../src/data/scenery.js';
import { compress, restoreState, snapshotState } from '../src/save/pack.js';
import { act, begin } from '../src/sim/commands.js';
import { brush, drift, touch } from '../src/sim/brush.js';
import { block, blocked, standHeight } from '../src/sim/collide.js';
import { bankOf, coverOf } from '../src/world/cover.js';
import { dustDepth, mediumRock, rockSize } from '../src/world/drifts.js';
import { generate } from '../src/world/generate.js';
import { neighbours, regionAt } from '../src/world/grid.js';
import { bareHeight, direction, dot, heightAt, maskPoints, unit } from '../src/world/surface.js';

const world = generate(0);
const yard = (x, z) => unit([-x / world.radius, z / world.radius, 1]);
const depth = (w, p) => {
  const id = regionAt(w, ...p);
  return heightAt(w, id, p) - bareHeight(w, id, p);
};

test('dust starts right outside the hall, and never lies on the deck or the pads', () => {
  const w = { ...world, masks: new Map() };
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12;
    assert.equal(depth(w, yard(9.8 * Math.sin(a), 9.8 * Math.cos(a))), 0, `deck at ${i}`);
  }
  // Straight out of the north door, one step off the deck.
  assert.ok(depth(w, yard(0, DEPOT.deck + 0.9)) > 0.1);
  assert.ok(depth(w, yard(0, 21)) > 0.1, 'the contractor starts on dusty ground');
  for (let n = 0; n < 4; n++) assert.equal(depth(w, yard(PADS.x, padAt(n))), 0, `pad ${n}`);
});

test('nothing solid has dust under it, before or after a storm', () => {
  const s = begin(structuredClone(world));
  const w = s.world;
  const rock = w.features.findIndex((f, i) => f === 2 && i > 11);
  const spots = [direction(w, rock), direction(w, 3), yard(PADS.x, padAt(0)), yard(9, -10)];
  for (const p of spots) {
    const id = regionAt(w, ...p);
    assert.equal(depth(w, p), 0);
    touch(s, id).fill(90);
    const { covered } = coverOf(w, id);
    covered.forEach((is, i) => is && (w.masks.get(id)[i] = 0));
    w.remaining[id] = 20000;
    drift(s, id, 0.3);
    assert.equal(depth(w, p), 0, 'the storm put some back');
  }
  assert.ok(blocked(w, spots[0]));
});

test('dust banks up around rocks, rolls on open ground and meets at region edges', () => {
  const small = world.features.findIndex(
    (f, i) => f === 1 && world.biome[i] === 1 && !neighbours(world, i).some(n => world.features[n]),
  );
  const at = (id, metres) => {
    const o = direction(world, id);
    return unit([o[0], o[1] + metres / world.radius, o[2]]);
  };
  const r = rockSize(world.seed, small, false);
  const near = dustDepth(world, small, at(small, r * 0.8));
  assert.ok(near > LANDING.depth * 0.9, `${near} m beside a ${r} m rock`);
  let least = Infinity,
    most = 0;
  for (let id = 20000; id < 20400; id++) {
    if (world.features[id] || neighbours(world, id).some(n => world.features[n])) continue;
    const d = dustDepth(world, id, direction(world, id));
    least = Math.min(least, d);
    most = Math.max(most, d);
  }
  assert.ok(least > 0.1 && most < 0.45 && most > least * 1.4, `${least} to ${most} m`);
  // Two regions must agree about the edge they share, even right beside a large rock.
  let checked = 0;
  for (let id = 12; checked < 60; id++) {
    if (world.features[id] !== 2) continue;
    for (const next of neighbours(world, id)) {
      const [a, b] = [direction(world, id), direction(world, next)];
      const p = unit(a.map((v, k) => v + b[k]));
      assert.ok(Math.abs(dustDepth(world, id, p) - dustDepth(world, next, p)) < 0.01);
      checked++;
    }
  }
});

test('a region beside the hall can still be finished, and pays once', () => {
  const s = begin(structuredClone(world));
  const [id] = neighbours(s.world, s.world.sites[0].id);
  assert.equal(s.colony.yard, 1);
  const points = maskPoints(s.world, id);
  s.players[0].tool = 3;
  s.players[0].owned = [0, 3];
  for (let i = 0; i < points.length && s.world.remaining[id]; i += 9) {
    s.players[0].tank = 0;
    brush(s, s.players[0], unit(points.slice(i, i + 3)));
  }
  assert.equal(s.world.remaining[id], 0);
  assert.ok(s.completed.includes(id));
});

test('an older world keeps the plaza it was given', async () => {
  const s = begin(structuredClone(world));
  for (const id of s.world.sites[0].regions) s.world.remaining[id] = 0;
  delete s.colony.yard;
  s.colony.finished = 37;
  const saved = await restoreState(await compress(snapshotState(s)));
  const again = begin(saved.world, saved);
  assert.equal(again.colony.yard, 37);
  assert.ok(again.world.sites[0].regions.every(id => !again.world.remaining[id]));
  act(again, { type: 'step', id: 1, ticks: 60, input: {} });
  assert.equal(again.colony.finished, 37);
});

// A red one: ice can stand in a ring with nothing in the middle.
const medium = world.features.findIndex(
  (f, i) => f === 1 && i > 11 && world.biome[i] === 1 && mediumRock(world, i) > 0.8,
);
const beside = (id, metres) => {
  const o = direction(world, id);
  const side = unit([o[2], 0, -o[0]]);
  return unit(o.map((v, k) => v + (side[k] * metres) / world.radius));
};

test('medium rocks stop people on foot, can be jumped, and vehicles roll over them', () => {
  const w = { ...world, masks: new Map() };
  const from = beside(medium, 4);
  const inside = beside(medium, 0.1);
  const top = standHeight(w, inside);
  assert.ok(top > LANDING.body && top < 2, `${top} m`);
  assert.ok(blocked(w, inside));
  const out = block(w, from, inside);
  assert.ok(!blocked(w, out), 'pushed clear of it');
  assert.equal(block(w, from, inside, null, top), inside, 'over the top');
  assert.equal(block(w, from, inside, { climbs: false }), inside, 'on wheels');
  assert.equal(depth(w, beside(medium, 0.1)), 0, 'no dust under it');
  const pebble = world.features.findIndex((f, i) => f === 1 && i > 11 && !mediumRock(world, i));
  assert.equal(blocked(w, direction(world, pebble)), false, 'small stones are stepped over');
});

test('the bank against a rock follows the dust in front of it', () => {
  for (const id of [medium, world.features.findIndex((f, i) => f === 2 && i > 11)]) {
    const { covered } = coverOf(world, id);
    const bank = bankOf(world, id);
    const points = maskPoints(world, id);
    const o = direction(world, id);
    const at = i => unit(points.slice(3 * i, 3 * i + 3)).map((v, k) => (v - o[k]) * world.radius);
    assert.ok(bank.length > 20);
    let pairs = 0,
      straight = 0;
    for (let n = 0; n < bank.length; n += 2) {
      assert.ok(covered[bank[n]] && !covered[bank[n + 1]]);
      const [a, b] = [at(bank[n]), at(bank[n + 1])];
      // Near the middle every way out is as good as another.
      if (Math.hypot(...a) < 0.5) continue;
      pairs++;
      if (dot(a, b) > 0.8 * Math.hypot(...a) * Math.hypot(...b)) straight++;
    }
    // A large rock reaches the edge of its region here and there, with nothing beyond.
    assert.ok(straight > 0.9 * pairs, `${straight} of ${pairs} straight out from the rock`);
  }
  assert.equal(bankOf(world, world.sites[0].id), null, 'the depot deck has none');
});
