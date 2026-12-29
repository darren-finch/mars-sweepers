import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FINDS } from '../src/data/finds.js';
import { LANDSCAPE } from '../src/data/planet.js';
import { brush, clearRegions, rings } from '../src/sim/brush.js';
import { blocked } from '../src/sim/collide.js';
import { act, begin } from '../src/sim/commands.js';
import { initFinds, updateFinds } from '../src/sim/finds.js';
import { FLAGS, generate } from '../src/world/generate.js';
import { regionAt } from '../src/world/grid.js';
import { centre, corners, dot, maskPoints, mix, unit } from '../src/world/surface.js';

test('lost property has 80 different names and lines, including the original twelve', () => {
  assert.equal(FINDS.length, 80);
  assert.equal(new Set(FINDS.map(f => f.name)).size, 80);
  assert.equal(new Set(FINDS.map(f => f.line)).size, 80);
  assert.equal(new Set(FINDS.map(f => f.model)).size, 80);
  for (const f of FINDS) assert.ok(f.name && f.line && f.salvage > 0);
  assert.deepEqual(
    FINDS.slice(0, 12).map(f => f.name),
    [
      'Somebody’s sock',
      'Probe wheel',
      'Golf ball',
      'TV remote',
      'Rubber duck',
      'Garden gnome',
      'Teapot',
      'Traffic cone',
      'Bowling pin',
      'Tiny flag',
      'Golden plunger',
      'Snow globe',
    ],
  );
});

for (const [size, count] of [20, 40, 80].entries()) {
  test(`${count} distinct finds are under reachable dust, off the start patch`, () => {
    const world = generate(size);
    initFinds({ world, colony: {} });
    const start = new Set(rings(world, world.sites[0].id, LANDSCAPE.startRings));
    assert.equal(world.findSites.length, count);
    assert.equal(world.biome[world.findSites[0].region], 1);
    assert.equal(new Set(world.findSites.map(s => s.region)).size, count);
    for (const { p, cell, region } of world.findSites) {
      assert.equal(regionAt(world, ...p), region);
      assert.equal(start.has(region), false);
      assert.ok(world.flags[region] & FLAGS.hidden);
      assert.equal(blocked(world, p), false);
      const point = maskPoints(world, region).subarray(3 * cell, 3 * cell + 3);
      const origin = centre(world, region);
      assert.ok(Math.hypot(...point.map((x, i) => x - origin[i])) > LANDSCAPE.largeCover);
    }
  });
}

test('a shortage of hidden rocks falls back to other large rocks in seed order', () => {
  const world = generate(0, 123);
  const hidden = world.flags.findIndex(f => f & FLAGS.hidden);
  for (const id of world.featureIds) if (id !== hidden) world.flags[id] &= ~FLAGS.hidden;
  const state = { world, colony: { rng: 999 } };
  initFinds(state);
  const sites = world.findSites;
  assert.equal(sites.length, 20);
  assert.equal(sites[0].region, hidden);
  assert.ok(sites.every(s => world.features[s.region] === 2));
  assert.equal(state.colony.rng, 999);
  world.remaining.fill(0);
  delete world.findSites;
  initFinds(state);
  assert.deepEqual(world.findSites, sites);
  assert.equal(state.colony.finds.exposed.length, 20);
});

test('only sweeping over the object exposes it; walking up pays the shared hub once', () => {
  const state = begin(generate(0));
  const { world, players, colony } = state;
  const [{ region, p }] = world.findSites;
  const [player] = players;
  const opposite = corners(world, region).sort((a, b) => dot(a, p) - dot(b, p))[0];
  brush(state, player, unit(mix(centre(world, region), opposite, 0.08, 0.92)));
  assert.ok(world.remaining[region] < 65535);
  updateFinds(state);
  assert.deepEqual(colony.finds.exposed, []);
  brush(state, player, p);
  act(state, { type: 'step', ticks: 1, id: player.id });
  assert.ok(world.remaining[region] > 0);
  assert.deepEqual(colony.finds.exposed, [0]);
  assert.deepEqual(colony.finds.found, []);
  assert.ok(state.events.some(e => e.type === 'uncover' && e.find === 0));
  state.changed.clear();
  world.masks.delete(region);
  world.remaining[region] = 65535;
  player.p = p;
  player.altitude = 10;
  updateFinds(state);
  assert.deepEqual(colony.finds.found, []);
  player.altitude = 0;
  players.push({ ...player, id: 2 });
  colony.hub.salvage = 7;
  updateFinds(state);
  updateFinds(state);
  assert.deepEqual(colony.finds.found, [0]);
  assert.deepEqual(colony.finds.exposed, []);
  assert.equal(colony.hub.salvage, 7 + FINDS[0].salvage);
  assert.ok(state.stockChanged);
  assert.ok(state.notice.includes(FINDS[0].line));
  assert.equal(state.events.filter(e => e.type === 'pickup').length, 1);
});

test('region finishes, old saves, and saved discoveries survive regeneration without double pay', () => {
  const state = begin(generate(0, 391));
  delete state.colony.finds;
  initFinds(state);
  const { world, players, colony } = state;
  const [a, b] = world.findSites;
  clearRegions(state, [a.region, b.region], players[0], 5, Infinity);
  updateFinds(state);
  assert.deepEqual(colony.finds.exposed, [0, 1]);
  players[0].p = a.p;
  updateFinds(state);
  assert.deepEqual(colony.finds.found, [0]);
  const saved = JSON.parse(JSON.stringify({ colony, players }));
  const restored = generate(world.size, world.seed);
  restored.remaining.set(world.remaining);
  const next = begin(restored, saved);
  updateFinds(next);
  assert.deepEqual(restored.findSites, world.findSites);
  assert.deepEqual(next.colony.finds, { found: [0], exposed: [1] });
  assert.equal(next.colony.hub.salvage, FINDS[0].salvage);
  next.players[0].p = b.p;
  updateFinds(next);
  assert.equal(next.colony.hub.salvage, FINDS[0].salvage + FINDS[1].salvage);
});
