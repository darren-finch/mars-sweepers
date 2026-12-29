import assert from 'node:assert/strict';
import { test } from 'node:test';
import { generate } from '../src/world/generate.js';
import { direction } from '../src/world/surface.js';
import { cellOf, walk } from '../src/world/lattice.js';
import { HAMMER } from '../src/data/kit.js';
import { LANDING } from '../src/data/landing.js';
import { begin, act } from '../src/sim/commands.js';
import { deposit } from '../src/sim/colony.js';
import { flow } from '../src/sim/flow.js';
import { progress, progressView } from '../src/sim/progression.js';

// Accelerate travel and harvesting, not recipes: only biome dust and earned
// salvage enter the system. Every processed good must come back on a belt.
test('small planet: Landing to Quarry with actual factory costs, flows and unlocks', t => {
  const state = begin(generate(0));
  const { world, colony, players } = state;
  const [p] = players;
  const home = world.sites[0].id;
  const [kiln, smelter, press] = [1, 2, 0].map(i => walk(world, cellOf(world, home), i, 24));
  const command = (type, args) => act(state, { type, id: p.id, ...args });
  const panel = () => progressView(state, p);
  const stock = item => colony.hub[item] || 0;
  p.p = direction(world, home);
  function harvest(tier, count) {
    assert.ok(tier <= colony.level + 1);
    const key = tier === 1 ? 'red' : 'iron';
    for (let id = 0; id < world.count && count; id++) {
      if (world.biome[id] !== tier || world.remaining[id] !== 65535 || world.flags[id]) continue;
      count--;
      world.remaining[id] = 0;
      state.completed.push(id);
      colony.finished++;
      const load = { cargo: { [key]: LANDING.kg }, tank: LANDING.kg };
      deposit(state, p, load, LANDING.deposit);
      assert.equal(load.tank, 0);
    }
    assert.equal(count, 0);
    command('step', { input: {}, ticks: 1 });
  }
  function unlock(name) {
    for (let i = 0; i < 20 && !colony.advancements.includes(name); i++) {
      const row = panel().advancements.find(a => a.command);
      assert.ok(row, `No advancement to reach ${name}`);
      command(row.command.type, row.command);
    }
    assert.ok(colony.advancements.includes(name), name);
  }
  function install(kind, { cell, heading }, input) {
    // Side on to the depot, so both belts have room to turn.
    command('build', { kind, cell, rotation: (heading + 4) % 6 });
    const obj = colony.buildings.at(-1);
    assert.ok(!obj.planned, kind);
    command('route', { from: 1, to: obj.id, filter: input });
    command('route', { from: obj.id, to: 1 });
    return obj;
  }
  let ticks = 0;
  function make(item, count) {
    const before = ticks;
    while (stock(item) < count && ticks - before < 700000) {
      ticks++;
      colony.ticks += LANDING.hz / 10;
      colony.time = colony.ticks / LANDING.hz;
      flow(state);
    }
    assert.ok(stock(item) >= count, `${item} stalled at ${stock(item)}: ${JSON.stringify(colony.hub)}`);
  }
  function deliver(level) {
    for (let i = 0; i < 3 && colony.level < level; i++) {
      command('project', { active: true });
      progress(state);
    }
    assert.equal(colony.level, level, JSON.stringify(panel().phase));
  }

  harvest(1, 600);
  unlock('kiln');
  command('equip', { tool: HAMMER });
  const oven = install('kiln', kiln, 'red');
  make('brick', 21000);
  deliver(1);
  assert.ok(p.owned.includes(4));
  command('remove', { ids: [oven.id] });
  harvest(2, 1300);
  unlock('smelter');
  install('smelter', smelter, 'iron');
  const mill = install('press', press, 'ingot');
  for (const [recipe, n] of [
    ['plate', 8000],
    ['gear', 7000],
    ['wire', 6000],
  ]) {
    command('configure', { target: mill.id, recipe });
    make(recipe, n);
  }
  deliver(2);
  assert.ok(p.owned.includes(8));
  t.diagnostic(`${ticks} factory ticks; all required bricks, plates, gears and wire delivered.`);
});
