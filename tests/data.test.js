// Checks that the balance tables are complete and consistent.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DATA } from '../src/data/balance.js';

const { MAPS, SOIL, ITEMS, COL, MACH, TOOLS, ORDER, CARS, UPS, BOT, MOP, cost, soilKg } = DATA;

test('every planet has the fields the game reads', () => {
  for (const [k, m] of Object.entries(MAPS)) {
    for (const f of [
      'n',
      'hours',
      'f',
      'N',
      'PR',
      'SN',
      'depth',
      'cost',
      'need',
      'cars',
      'tier',
      'bots',
      'mops',
      'lv',
    ])
      assert.ok(m[f] !== undefined, `${k}.${f} missing`);
    assert.ok(m.cars <= CARS.length, `${k} allows more vehicles than exist`);
  }
});

test('one colour per item, and soils are the first items', () => {
  assert.equal(COL.length, ITEMS.length);
  SOIL.forEach((s, i) => assert.equal(ITEMS[i].n, s.n));
});

test('recipes only use items that exist', () => {
  for (const m of MACH)
    for (const [inputs, output] of m.r) {
      for (const k of inputs) assert.ok(ITEMS[k], `${m.n} uses missing item ${k}`);
      assert.ok(ITEMS[output], `${m.n} makes missing item ${output}`);
    }
});

test('unlock requirements point at real items', () => {
  for (const x of [...MACH, ...CARS])
    for (const k of Object.keys(x.need || {})) assert.ok(ITEMS[k], `${x.n} needs missing item ${k}`);
});

test('the tool order lists every tool once', () => {
  assert.deepEqual(
    [...ORDER].sort((a, b) => a - b),
    TOOLS.map((_, i) => i),
  );
});

test('upgrades and robots have positive costs', () => {
  for (const [k, u] of Object.entries(UPS)) assert.ok(u.c > 0 && u.m > 1 && u.max > 0, k);
  assert.ok(BOT.c > 0 && MOP.c > 0);
});

test('cost scaling keeps cheap things cheap and grows on bigger planets', () => {
  assert.equal(cost(MAPS.large, 10), 10);
  for (const c of [100, 1000, 1e5, 1e7]) {
    assert.ok(cost(MAPS.medium, c) >= cost(MAPS.small, c), `medium cheaper than small at ${c}`);
    assert.ok(cost(MAPS.large, c) >= cost(MAPS.medium, c), `large cheaper than medium at ${c}`);
  }
});

test('deeper soils hold at least as much dust', () => {
  for (const m of Object.values(MAPS))
    for (let t = 1; t < SOIL.length; t++) assert.ok(soilKg(m, t) >= soilKg(m, t - 1) * 0.999);
});
