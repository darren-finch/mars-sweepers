import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generate } from '../src/world/generate.js';
import { neighbours, regionAt } from '../src/world/grid.js';
import { corners, maskPoints, heightAt, unit, direction, dot } from '../src/world/surface.js';
import { dustDepth } from '../src/world/drifts.js';
import { aim, begin, act, eyeOf, walkLap } from '../src/sim/commands.js';
import { brush, drift, touch } from '../src/sim/brush.js';
import { blocked } from '../src/sim/collide.js';
import { LANDING, BRUSHES } from '../src/data/landing.js';

const world = generate(0);
const state = begin(world);
const player = state.players[0];

test('each edge has identical endpoints on both sides, including all pentagons', () => {
  for (const id of [...Array(12).keys(), world.sites[0].id, 400, 17890]) {
    const ring = neighbours(world, id);
    const own = corners(world, id);
    assert.equal(own.length, ring.length);
    for (const other of ring) {
      const theirs = corners(world, other);
      const shared = own.filter(a => theirs.some(b => a.every((v, i) => v === b[i])));
      assert.equal(shared.length, 2, `seam ${id} to ${other}`);
    }
    const points = maskPoints(world, id);
    assert.equal(points.length, LANDING.maskSize ** 2 * 3);
    assert.ok(points.every(Number.isFinite));
  }
});

test('one foot lap crosses both poles; jump uses 3.71 m/s²', () => {
  const result = walkLap(world);
  assert.ok(result.north && result.south && Math.abs(result.seconds - 900) < 45);
  act(state, { type: 'step', id: player.id, input: { jump: true }, ticks: 1 });
  const v = player.velocity;
  act(state, { type: 'step', id: player.id, input: {}, ticks: LANDING.hz });
  assert.ok(Math.abs(v - player.velocity - 3.71) < 1e-6);
});

test('crouching is slow, looks from lower down, and waits for the ground', () => {
  const crouched = begin(generate(0));
  const [someone] = crouched.players;
  const go = (input, ticks) => {
    const from = someone.p.slice();
    act(crouched, { type: 'step', id: someone.id, input, ticks });
    return Math.acos(Math.min(1, dot(from, someone.p))) * crouched.world.radius;
  };
  const walked = go({ move: 1 }, LANDING.hz);
  assert.equal(someone.crouching, false);
  someone.pitch = -0.6;
  const far = dot(aim(crouched.world, someone), someone.p);
  // Running makes no difference to somebody who is crouching.
  const crept = go({ move: 1, run: true, crouch: true }, LANDING.hz);
  assert.equal(someone.crouching, true);
  assert.ok(Math.abs(crept / walked - LANDING.crouch / LANDING.walk) < 0.02, `${crept} and ${walked}`);
  assert.equal(eyeOf(someone), LANDING.crouchEye);
  assert.ok(dot(aim(crouched.world, someone), someone.p) > far, 'the same look lands closer');
  go({ jump: true, crouch: true }, 1);
  go({ crouch: true }, 5);
  assert.equal(someone.crouching, false, 'nobody crouches in the air');
  go({ crouch: true }, 4 * LANDING.hz);
  assert.equal(someone.crouching, true, 'and they do once they land');
  go({}, 1);
  assert.equal(someone.crouching, false);
});

test('brush, storm, tier protection, automatic finish and mask eviction', () => {
  const id = world.biome.findIndex(
    (b, i) => i > 11 && b === 1 && !world.flags[i] && world.remaining[i] === 65535,
  );
  const point = Array.from(world.centres.slice(3 * id, 3 * id + 3));
  assert.equal(regionAt(world, ...point), id);
  const before = world.remaining[id];
  brush(state, player, point);
  assert.ok(player.tank > 0);
  assert.ok(world.remaining[id] < before);
  const after = world.remaining[id];
  drift(state, id, 0.1);
  assert.ok(world.remaining[id] > after);
  const locked = world.sites[1].id;
  brush(state, player, world.centres.slice(3 * locked, 3 * locked + 3));
  assert.equal(world.remaining[locked], 65535);
  player.tool = 3;
  const points = maskPoints(world, id);
  for (let i = 0; i < points.length && world.remaining[id]; i += 3) {
    // The wide broom overlaps adjacent regions along the perimeter.
    if (player.tank > 40) {
      act(state, { type: 'visit', id: player.id, label: 'landfall' });
      act(state, { type: 'step', id: player.id, ticks: 150, input: { move: 1, run: true } });
      act(state, { type: 'step', id: player.id, ticks: 60, input: { interact: true } });
      assert.equal(player.tank, 0);
    }
    const p = points.slice(i, i + 3);
    const r = Math.hypot(...p);
    brush(
      state,
      player,
      p.map(v => v / r),
    );
  }
  assert.equal(world.remaining[id], 0);
  assert.ok(!world.masks.has(id));
  drift(state, id, 0.3);
  assert.equal(world.remaining[id], 0);
  for (let i = 0; i <= LANDING.maskLimit; i++) touch(state, i);
  assert.equal(world.masks.size, 4096);
  assert.ok(!world.masks.has(0));
});

test('a region at 98% swept is unfinished; at 99% it finishes and pays salvage', () => {
  const w = generate(0);
  const s = begin(w);
  const id = w.biome.findIndex((b, i) => i > 11 && b === 2 && !w.flags[i] && !w.features[i]);
  const total = LANDING.maskSize ** 2;
  const mask = touch(s, id);
  w.remaining[id] = 60000;
  mask.fill(0, 0, Math.floor(total * 0.98));
  drift(s, id, 0);
  assert.ok(w.remaining[id] > 0, 'finished too early');
  assert.equal(s.completed.length, 0);
  mask.fill(0, 0, Math.ceil(total * 0.99));
  drift(s, id, 0);
  assert.equal(w.remaining[id], 0);
  assert.deepEqual(s.completed, [id]);
  act(s, { type: 'step', id: 1, ticks: 1, input: {} });
  assert.equal(s.colony.hub.salvage, 2);
});

test('the ragged rim is seeded, uneven and stays within its limit', () => {
  const marks = [0, 1].map(() => {
    const w = generate(0);
    const s = begin(w);
    const id = w.biome.findIndex(
      (b, i) => b === 1 && !w.features[i] && w.remaining[i] === 65535 && i > 20000,
    );
    brush(s, { tool: 3, tank: 0 }, direction(w, id));
    return { w, id, mask: w.masks.get(id) };
  });
  assert.deepEqual(marks[0].mask, marks[1].mask);
  const { w, id, mask } = marks[0];
  const o = direction(w, id);
  const points = maskPoints(w, id);
  // Sort the rim into directions and measure how far the brush got in each one.
  const reach = Array(16).fill(0);
  const east = unit([o[2], 0, -o[0]]);
  const north = [
    o[1] * east[2] - o[2] * east[1],
    o[2] * east[0] - o[0] * east[2],
    o[0] * east[1] - o[1] * east[0],
  ];
  for (let i = 0; i < mask.length; i++) {
    if (mask[i] > 127) continue;
    const p = unit(points.slice(3 * i, 3 * i + 3)).map((x, k) => x - o[k]);
    const sector = Math.floor((Math.atan2(dot(p, north), dot(p, east)) / Math.PI + 1) * 8) % 16;
    reach[sector] = Math.max(reach[sector], Math.hypot(...p) * w.radius);
  }
  assert.ok(Math.max(...reach) - Math.min(...reach) > 0.08, 'the rim is a perfect circle');
});

test('every brush leaves a round mark with a feathered, slightly ragged rim', () => {
  const w = generate(0);
  const s = begin(w);
  const id = w.biome.findIndex((b, i) => b === 1 && !w.features[i] && w.remaining[i] === 65535 && i > 20000);
  const o = direction(w, id);
  const points = maskPoints(w, id);
  for (let tool = 0; tool < BRUSHES.length; tool++) {
    w.masks.clear();
    w.remaining.fill(65535);
    brush(s, { tool, tank: 0 }, o);
    const mask = w.masks.get(id);
    const radius = BRUSHES[tool].width / 2;
    const ragged = Math.min(LANDING.ragged, radius * LANDING.raggedShare);
    let rim = 0;
    for (let i = 0; i < mask.length; i++) {
      const p = unit(points.slice(3 * i, 3 * i + 3));
      const d = Math.hypot(...p.map((x, k) => x - o[k])) * w.radius;
      if (d < radius - LANDING.feather - ragged) assert.equal(mask[i], 0, `dust under brush ${tool}`);
      if (d > radius + LANDING.feather + ragged + 0.01)
        assert.equal(mask[i], 255, `brush ${tool} reached too far`);
      if (mask[i] && mask[i] < 255) rim++;
    }
    assert.ok(rim > 4, 'no soft rim');
  }
});

test('ground around a region-sized rock is dusty, sweepable and finishable', () => {
  const w = generate(0);
  const s = begin(w);
  const id = w.features.findIndex((f, i) => f === 2 && w.biome[i] === 1);
  assert.equal(w.remaining[id], 65535);
  const points = maskPoints(w, id);
  const o = Array.from(w.centres.slice(3 * id, 3 * id + 3));
  const sweeper = { tool: 3, tank: 0 };
  // Sweeping on top of the rock finds nothing.
  assert.equal(brush(s, { tool: 0, tank: 0 }, o), 0);
  let kg = 0;
  for (let i = 0; i < points.length && w.remaining[id]; i += 3) {
    sweeper.tank = 0;
    const before = w.remaining[id];
    brush(s, sweeper, unit(points.slice(i, i + 3)));
    kg += ((before - w.remaining[id]) * LANDING.kg) / 65535;
  }
  assert.equal(w.remaining[id], 0);
  assert.ok(kg > 0);
  assert.equal(s.completed.filter(n => n === id).length, 1);
});

test('one pass clears the full dust height, even at a run', () => {
  const w = generate(0);
  const s = begin(w);
  const id = w.biome.findIndex((b, i) => b === 1 && !w.features[i] && w.remaining[i] === 65535 && i > 20000);
  const o = direction(w, id);
  const east = unit([o[2], 0, -o[0]]);
  const sweeper = { tool: 3, tank: 0 };
  const step = LANDING.run / LANDING.hz / w.radius;
  for (let n = -8; n <= 8; n++) {
    const p = unit([
      o[0] * Math.cos(n * step) + east[0] * Math.sin(n * step),
      o[1] * Math.cos(n * step) + east[1] * Math.sin(n * step),
      o[2] * Math.cos(n * step) + east[2] * Math.sin(n * step),
    ]);
    brush(s, sweeper, p);
  }
  const points = maskPoints(w, id);
  const mask = w.masks.get(id);
  const radius = BRUSHES[3].width / 2 - LANDING.feather - LANDING.ragged;
  for (let i = 0; i < mask.length; i++) {
    const p = unit(points.slice(3 * i, 3 * i + 3));
    const along = Math.abs(dot(p, east)) * w.radius;
    const across =
      Math.hypot(...p.map((x, k) => x - o[k] * (p[0] * o[0] + p[1] * o[1] + p[2] * o[2]))) * w.radius;
    if (along < 0.6 && across < radius) assert.equal(mask[i], 0, 'a run left dust in the path');
  }
});

test('large rocks and landmarks stop the player', () => {
  const w = generate(0);
  const s = begin(w);
  const rock = w.features.findIndex((f, i) => f === 2 && w.biome[i] === 1);
  const centre = direction(w, rock);
  assert.equal(blocked(w, centre), true);
  const player = s.players[0];
  const away = unit([centre[2], 0, -centre[0]]);
  const start = 8 / w.radius;
  player.p = unit([
    centre[0] * Math.cos(start) + away[0] * Math.sin(start),
    centre[1] * Math.cos(start) + away[1] * Math.sin(start),
    centre[2] * Math.cos(start) + away[2] * Math.sin(start),
  ]);
  player.forward = unit([
    centre[0] - player.p[0] * (centre[0] * player.p[0] + centre[1] * player.p[1] + centre[2] * player.p[2]),
    centre[1] - player.p[1] * (centre[0] * player.p[0] + centre[1] * player.p[1] + centre[2] * player.p[2]),
    centre[2] - player.p[2] * (centre[0] * player.p[0] + centre[1] * player.p[1] + centre[2] * player.p[2]),
  ]);
  for (let n = 0; n < 180; n++)
    act(s, { type: 'step', id: player.id, ticks: 1, input: { move: 1, run: true } });
  assert.equal(blocked(w, player.p, player.altitude), false, 'never inside it');
  const marker = 2;
  assert.equal(blocked(w, direction(w, marker)), true);
});

test('a bare brush cell lowers the walking surface by the depth of the dust there', () => {
  const w = generate(0);
  const id = w.biome.findIndex((type, i) => i > 11 && type === 1 && !w.flags[i] && !w.features[i]);
  let least = Infinity,
    most = 0;
  const points = maskPoints(w, id);
  w.masks = new Map();
  const mask = new Uint8Array(LANDING.maskSize ** 2).fill(255);
  w.masks.set(id, mask);
  for (let k = 0; k < mask.length; k++) {
    const p = unit(points.slice(k * 3, k * 3 + 3));
    const before = heightAt(w, id, p);
    mask[k] = 0;
    const depth = before - heightAt(w, id, p);
    assert.ok(Math.abs(depth - dustDepth(w, id, p)) < 1e-6, `mask cell ${k}`);
    least = Math.min(least, depth);
    most = Math.max(most, depth);
    mask[k] = 255;
  }
  assert.ok(least > 0.1 && most > least + 0.02, `from ${least} to ${most} m`);
});

test('storm movement replays identically after reload and leaves buildings and finished regions alone', () => {
  const w = generate(0);
  const s = begin(w);
  const id = w.sites[0].id;
  const [bare, building, dust] = neighbours(w, id);
  w.remaining[bare] = 0;
  w.remaining[building] = w.remaining[dust] = 32000;
  w.flags[building] |= 1;
  const p = direction(w, dust);
  s.colony.weather = { start: 0, y: p[1], r: Math.hypot(p[0], p[2]), angle: Math.atan2(p[0], p[2]) };
  const restored = begin(structuredClone(w), structuredClone({ colony: s.colony, players: s.players }));
  for (const copy of [s, restored]) {
    for (let n = 0; n < 2; n++) act(copy, { type: 'step', id: 1, ticks: 60 * LANDING.hz, input: {} });
    assert.equal(copy.world.remaining[bare], 0);
    assert.equal(copy.world.remaining[building], 32000);
    assert.ok(copy.world.remaining[dust] > 32000 && copy.world.remaining[dust] <= 32000 + 65535 / 3);
    assert.equal(copy.colony.weather, null);
  }
  assert.deepEqual(restored.world.remaining, w.remaining);
  assert.deepEqual(restored.world.masks, w.masks);
});
