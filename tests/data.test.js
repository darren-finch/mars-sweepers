import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUILDINGS, buildCost, goods, ITEMS, RECIPES, ROOFS, isFixed } from '../src/data/factory.js';
import { TOOLS, VEHICLES } from '../src/data/kit.js';
import { ACTIONS, BUILD_KEYS, pickSplash, SPLASHES } from '../src/data/interface.js';
import { BIOMES, PLANETS } from '../src/data/planet.js';
import { ORBIT, SCENERY } from '../src/data/scenery.js';

test('ground pound defaults to Ctrl', () => {
  assert.equal(ACTIONS.find(action => action.id === 'pound').key, 'ControlLeft');
});

test('no two actions on foot start on the same key, and the camera key is free while building', () => {
  const keys = ACTIONS.map(action => action.key);
  assert.equal(new Set(keys).size, keys.length);
  const camera = ACTIONS.find(action => action.id === 'camera').key;
  assert.ok(!Object.values(BUILD_KEYS).includes(camera));
});

test('the title screen has a pile of splash jokes and never repeats the last one', () => {
  assert.ok(SPLASHES.length >= 20);
  assert.equal(new Set(SPLASHES).size, SPLASHES.length);
  assert.ok(SPLASHES.includes('Promotions come with a price'));
  assert.ok(SPLASHES.includes('Check blueprint sizes next time'));
  for (const line of SPLASHES) {
    assert.ok(line.length > 8 && line.length <= 42, line);
    assert.doesNotMatch(line, /BCI sent you to Mars/);
  }
  let last = SPLASHES[0];
  for (let i = 0; i < 40; i++) {
    const next = pickSplash(last, () => 0);
    assert.notEqual(next, last);
    last = next;
  }
});

test('goods read naturally in a sentence', () => {
  assert.deepEqual(['motor', 'wire', 'red', 'panel2', 'satellite'].map(goods), [
    'motors',
    'wire',
    'red dust',
    'solar panels Mk.2',
    'Halo satellites',
  ]);
});

test('the far planet models land exactly on region centres', () => {
  for (const { F } of PLANETS) {
    assert.equal(F % SCENERY.horizon, 0);
    assert.equal(F % Math.min(F, ORBIT.detail), 0);
  }
});

test('each planet has a complete biome distribution and a tool family per tier', () => {
  assert.deepEqual(
    PLANETS.map(p => 10 * p.F ** 2 + 2),
    [42252, 169002, 676002],
  );
  assert.ok(Math.abs(BIOMES.slice(1).reduce((a, b) => a + b.share, 0) - 1) < 1e-8);
  assert.equal(new Set(TOOLS.map(t => t.name)).size, 26);
  for (let n = 0; n < 20; n++) {
    const tool = TOOLS[n];
    assert.equal(tool.mk, 1 + Math.floor(n / 4));
    assert.ok(tool.width > 0 && tool.tank > 0);
  }
  for (const kind of ['roller', 'roller', 'hauler']) assert.ok(VEHICLES[kind]);
});

test('every recipe is acyclic and uses known goods and buildings', () => {
  const raw = new Set(['red', 'iron', 'basalt', 'glassSand', 'frost', 'salvage']);
  function check(item, tier, path) {
    assert.ok(ITEMS[item], item);
    if (raw.has(item)) return;
    assert.ok(!path.includes(item), `circular recipe: ${path.join(' → ')} → ${item}`);
    const rule = RECIPES[item];
    assert.ok(rule && rule.tier <= tier && BUILDINGS[rule.machine].tier <= rule.tier, item);
    assert.ok(rule.amount > 0 && rule.seconds > 0);
    for (const [id, amount] of Object.entries(rule.inputs)) {
      assert.ok(amount > 0);
      check(id, rule.tier, [...path, item]);
    }
  }
  for (const id of Object.keys(ITEMS)) check(id, 5, []);
});

test('all construction and Mk upgrades have positive resource costs', () => {
  for (const [kind, rule] of Object.entries(BUILDINGS)) {
    if (isFixed(kind)) continue;
    for (let mk = rule.tier; mk <= 5; mk++) {
      const cost = Object.entries(buildCost(kind, mk));
      assert.ok(cost.length, kind);
      for (const [item, n] of cost) assert.ok(ITEMS[item] && n > 0, `${kind} needs ${item}`);
    }
  }
});

test('every building except a belt has a height a contractor can stand on', () => {
  for (const kind of Object.keys(BUILDINGS)) {
    if (kind === 'belt') {
      assert.equal(ROOFS[kind], undefined);
      continue;
    }
    assert.ok(ROOFS[kind] > 0, `${kind} has no stand height`);
  }
});

test('every vehicle has a height a contractor can stand on', () => {
  for (const [kind, car] of Object.entries(VEHICLES)) assert.ok(car.roof > 0, `${kind} has no stand height`);
});
