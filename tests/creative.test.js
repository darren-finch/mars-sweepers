import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BUILDINGS, ITEMS, isFixed } from '../src/data/factory.js';
import { HAMMER, MONITOR, TOOLS, VEHICLES } from '../src/data/kit.js';
import { LANDING } from '../src/data/landing.js';
import { ADVANCEMENTS, RESEARCH } from '../src/data/progression.js';
import { generate } from '../src/world/generate.js';
import { cellOf, walk } from '../src/world/lattice.js';
import { begin, act } from '../src/sim/commands.js';
import { unlocked } from '../src/sim/layout.js';

test('autosave overwrites the current world every five minutes', () => {
  assert.equal(LANDING.autosave, 300);
});

test('a creative world unlocks every tool, vehicle, building and research line', () => {
  const world = generate(0);
  const s = begin(world, null, { creative: true, worldId: 'creative-test', name: 'Test yard' });
  const { colony, players } = s;
  const player = players[0];
  assert.equal(colony.creative, true);
  assert.equal(colony.level, 4);
  assert.equal(s.worldId, 'creative-test');
  for (const row of ADVANCEMENTS.flat()) assert.ok(colony.advancements.includes(row.key), row.key);
  for (const line of RESEARCH) assert.equal(colony.research[line.key], line.ranks, line.key);
  for (let id = 0; id < TOOLS.length; id++) assert.ok(player.owned.includes(id), TOOLS[id].name);
  assert.ok(player.owned.includes(HAMMER) && player.owned.includes(MONITOR));
  for (const kind of Object.keys(VEHICLES))
    assert.ok(
      colony.vehicles.some(v => v.kind === kind),
      kind,
    );
  for (const item of Object.keys(ITEMS)) assert.ok(colony.hub[item] > 0, item);
  for (const kind of Object.keys(BUILDINGS)) {
    if (isFixed(kind)) continue;
    assert.equal(unlocked(colony, kind), true, kind);
  }
  player.owned.push(HAMMER);
  act(s, { type: 'equip', id: 1, tool: HAMMER });
  const home = cellOf(world, world.sites[0].id);
  const cell = walk(world, home, 1, 48).cell;
  world.remaining.fill(0);
  act(s, { type: 'build', id: 1, kind: 'rocket', cell, mk: 5 });
  assert.equal(colony.buildings.at(-1).kind, 'rocket');
  assert.equal(colony.buildings.at(-1).mk, 5);
});
