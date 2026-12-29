import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Group } from 'three';
import { HAMMER } from '../src/data/kit.js';
import { LANDING } from '../src/data/landing.js';
import { LOCAL_WEATHER, WEATHERS } from '../src/data/local-weather.js';
import { createLocalWeather } from '../src/render/local-weather.js';
import { begin } from '../src/sim/commands.js';
import { updateLocalWeather } from '../src/sim/local-weather.js';
import { generate } from '../src/world/generate.js';
import { regionAt } from '../src/world/grid.js';
import { cross, direction, unit } from '../src/world/surface.js';

const world = generate(0);
const dt = 1 / LANDING.hz;

function tick(state, input = {}) {
  state.colony.time = ++state.colony.ticks * dt;
  updateLocalWeather(state, dt, input);
}

function spawn(biome = 1) {
  const state = begin(world);
  const player = state.players[0];
  if (biome !== 1) {
    const id = world.biome.findIndex((tier, id) => tier === biome && id > 12 && !world.features[id]);
    player.p = unit(direction(world, id));
    player.forward = unit(cross(player.p, [0, 1, 0]));
  }
  state.colony.ticks = LOCAL_WEATHER.first * LANDING.hz - 1;
  tick(state);
  assert.equal(state.colony.localWeather?.biome, biome);
  return state;
}

function follow(state) {
  state.players[0].p = state.colony.localWeather.p;
  tick(state, { sweep: true });
}

test('each biome spawns its own chase, which cannot wander across the boundary', () => {
  const kinds = new Set();
  for (let tier = 1; tier <= 5; tier++) {
    const state = spawn(tier);
    const { colony } = state;
    const start = colony.localWeather.p;
    kinds.add(colony.localWeather.kind);
    assert.match(state.notice, /sweep/i);
    let moved = false;
    for (let i = 0; i < LOCAL_WEATHER.duration * LANDING.hz; i++) {
      const { p } = colony.localWeather;
      assert.equal(world.biome[regionAt(world, ...p)], tier);
      assert.ok(Math.abs(Math.hypot(...p) - 1) < 1e-10);
      if (tier === 2) assert.ok(Math.abs(p[1] - start[1]) < 1e-10, 'iron follows the magnetic streaks');
      moved ||= Math.abs(start[0] - p[0]) * world.radius > 0.1;
      tick(state);
    }
    assert.ok(moved);
    assert.equal(colony.localWeather, null);
    assert.equal(colony.hub.salvage ?? 0, 0);
    assert.ok(colony.nextLocalWeather > colony.time);
  }
  assert.equal(kinds.size, 5);
});

test('red whirls wait for daylight, including a change of sky from the bunk', () => {
  const state = begin(world);
  const { colony } = state;
  colony.ticks = LOCAL_WEATHER.first * LANDING.hz - 1;
  colony.skyOffset = LANDING.sol / 2;
  tick(state);
  assert.ok(!colony.localWeather);
  colony.skyOffset = 0;
  colony.ticks += LOCAL_WEATHER.retry * LANDING.hz;
  tick(state);
  assert.equal(colony.localWeather.kind, 'whirl');
});

test('only close, active sweepers catch weather, pay salvage once and leave crossing storms alone', () => {
  for (let tier = 1; tier <= 5; tier++) {
    const state = spawn(tier);
    const {
      colony,
      players: [player],
    } = state;
    const front = { axis: [0, 0, 1], start: colony.ticks };
    colony.weather = structuredClone(front);
    const next = colony.next;
    player.tool = (tier - 1) * 4;
    tick(state, { sweep: true });
    player.p = colony.localWeather.p;
    tick(state);
    tick(state, { interact: true, sweep: true });
    if (tier > 1) {
      player.tool = 0;
      follow(state);
    }
    player.tool = HAMMER;
    follow(state);
    assert.equal(colony.localWeather.swept, 0);
    player.tool = (tier - 1) * 4;
    for (let i = 0; i < LOCAL_WEATHER.catchSeconds * LANDING.hz; i++) follow(state);
    assert.equal(colony.localWeather, null);
    tick(state, { sweep: true });
    assert.equal(player.weatherCaught, 1);
    assert.equal(colony.hub.salvage, WEATHERS[tier].salvage);
    assert.equal(state.stockChanged, true);
    assert.equal(state.events.filter(e => e.type === 'pickup').length, 1);
    assert.deepEqual(colony.weather, front);
    assert.equal(colony.next, next);
  }
});

test('vehicles automatically sweep a chase unless travelling with their sweeper raised', () => {
  const state = spawn();
  const player = state.players[0];
  state.colony.vehicles.push({ id: 3, driver: player.id, kind: 'scuttle', mk: 1, tank: 0 });
  player.vehicle = 3;
  player.p = state.colony.localWeather.p;
  tick(state, { run: true });
  assert.equal(state.colony.localWeather.swept, 0);
  tick(state);
  assert.equal(state.colony.localWeather.swept, dt);
});

test('loading a half-caught whirl preserves the route, personal Storm Chaser count and next schedule', () => {
  const state = spawn();
  state.players[0].weatherCaught = 9;
  for (let i = 0; i < 40; i++) follow(state);
  const saved = JSON.parse(JSON.stringify({ colony: state.colony, players: state.players }));
  const copy = begin(world, saved);
  for (let i = 0; i < 30; i++) {
    tick(state);
    tick(copy);
  }
  assert.deepEqual(copy.colony.localWeather, state.colony.localWeather);
  for (const game of [state, copy]) {
    for (let i = 40; i < LOCAL_WEATHER.catchSeconds * LANDING.hz; i++) follow(game);
    assert.equal(game.players[0].weatherCaught, 10);
    assert.match(game.notice, /Storm Chaser/);
    assert.equal(game.colony.hub.salvage, WEATHERS[1].salvage);
  }
  assert.equal(copy.colony.rng, state.colony.rng);
  assert.equal(copy.colony.nextLocalWeather, state.colony.nextLocalWeather);
});

test('local effects have finite transforms, hide far away and in orbit, and release their meshes', () => {
  const root = new Group();
  const weather = createLocalWeather(world, root);
  for (let tier = 1; tier <= 5; tier++) {
    const state = spawn(tier);
    weather.update(state, false);
    let count = 0;
    root.traverseVisible(mesh => {
      assert.ok(mesh.matrix.elements.every(Number.isFinite));
      if (!mesh.isInstancedMesh) return;
      assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
      count += mesh.count;
    });
    assert.ok(count > 0);
    weather.update(state, true);
    assert.ok(root.children.every(child => !child.visible));
    state.players[0].p = state.players[0].p.map(x => -x);
    weather.update(state, false);
    assert.ok(root.children.every(child => !child.visible));
  }
  weather.dispose();
  assert.equal(root.children.length, 0);
});
