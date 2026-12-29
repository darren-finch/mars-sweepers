import { test } from 'node:test';
import assert from 'node:assert/strict';
import { simulate } from '../tools/balance-sim.js';
import { LEVELS, DUST } from '../src/data/progression.js';

test('Stage 2: small planet reaches Frostline by hand with no unlock gap over ten minutes', () => {
  const run = simulate('small', { toolsOnly: true });
  assert.equal(run.level, 'Frostline');
  assert.ok(run.longestGapMinutes > 0 && run.longestGapMinutes <= 10, `${run.longestGapMinutes} min`);
  assert.equal(run.machines, 0);
  assert.ok(run.timeline.some(entry => entry.name === 'Hand scrubber'));
  assert.ok(run.timeline.some(entry => entry.name === 'Plasma vac'));
  assert.equal(run.timeline.filter(entry => entry.phase).length, 12);
  assert.deepEqual(run, simulate('small', { toolsOnly: true }));
});

for (const planet of ['small', 'medium', 'large']) {
  test(`${planet}: required factory route fits the 35% supply budget for every biome`, () => {
    const budget = simulate(planet, { minimum: true });
    assert.equal(budget.level, 'Frostline');
    assert.ok(budget.machines > 0);
    assert.ok(budget.timeline.some(entry => entry.name === 'Machine efficiency'));
    for (const item of DUST) {
      assert.ok(budget.supply[item] > 0);
      assert.ok(budget.used[item] <= budget.supply[item] * 0.35, `${item}: ${budget.used[item]}`);
    }
  });

  test(`${planet}: model factory makes all project goods and reports cleanup separately`, () => {
    const run = simulate(planet);
    assert.deepEqual(Object.keys(run.levelHours), LEVELS);
    assert.equal(run.timeline.filter(entry => entry.phase).length, 12);
    assert.ok(run.levelHours.Frostline > 0);
    assert.ok(run.hours > run.levelHours.Frostline && Number.isFinite(run.hours));
    assert.ok(run.longestGapMinutes > 0 && run.longestPhaseMinutes > 0);
    assert.ok(run.used.frost > 0 && run.machines > 0);
    assert.ok(run.timeline.some(entry => entry.name === 'Olympus hauler'));
  });
}
