// The owner's testing worlds: campaign order kept, every gate open. See plan 27.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ITEMS } from '../src/data/factory.js';
import { ADVANCEMENTS, PROJECTS, PROJECT_SCALE, STARTERS, TOOL_RESEARCH } from '../src/data/progression.js';
import { TOOLS } from '../src/data/kit.js';
import { PHASES } from '../src/data/testing.js';
import { compress, restoreState, snapshotState } from '../src/save/pack.js';
import { homebound, isOnline } from '../src/sim/bases.js';
import { act, begin } from '../src/sim/commands.js';
import { phaseIndex } from '../src/sim/testing.js';
import { generate } from '../src/world/generate.js';

const open = (meta = { testing: true }) => begin(generate(0), null, meta);
const order = (state, what, more) => act(state, { type: 'test', id: 1, what, ...more });
const play = (state, ticks = 90) => act(state, { type: 'step', id: 1, ticks });

async function reload(state) {
  const saved = await restoreState(await compress(snapshotState(state)), { worldId: 'test' });
  return begin(saved.world, saved);
}

test('a testing world starts like a contract, and only it can skip', () => {
  const state = open(),
    contract = open({});
  assert.equal(state.colony.testing, true);
  assert.equal(contract.colony.testing, undefined);
  assert.deepEqual(state.players[0].owned, contract.players[0].owned);
  assert.deepEqual([state.colony.level, state.colony.finished], [0, contract.colony.finished]);
  assert.throws(() => order(contract, 'level'), /testing world/);
  assert.throws(() => order(open({ creative: true }), 'jump', { to: 'clean' }), /testing world/);
  assert.throws(() => order(state, 'nonsense'), /Unknown/);
  assert.throws(() => order(state, 'jump', { to: 'venus' }), /Choose a phase/);
});

for (const [index, { key, name, level }] of PHASES.entries()) {
  if (!index) continue;
  test(`a testing world can jump from Landing to ${name}, play on and load again`, async () => {
    const state = open();
    order(state, 'jump', { to: key });
    const check = ({ world, colony, players: [player] }) => {
      assert.equal(phaseIndex({ world, colony }), index);
      assert.equal(colony.level, level);
      const full = index > 4 ? level + 1 : level;
      for (const row of ADVANCEMENTS.slice(0, full).flat()) {
        if (row.rocket && index < 6) continue;
        assert.ok(colony.advancements.includes(row.key) || row.tool != null || row.ability, row.key);
        if (row.tool != null) assert.ok(player.owned.includes(row.tool), row.key);
        if (row.ability) assert.ok(player.abilities.includes(row.ability), row.key);
        if (row.vehicle)
          assert.ok(
            colony.vehicles.some(v => v.kind === row.vehicle),
            row.key,
          );
        if (row.base) assert.ok(isOnline(colony, row.base), row.key);
      }
      for (const row of TOOL_RESEARCH)
        if (TOOLS[row.tool].mk <= full) assert.ok(player.owned.includes(row.tool), row.key);
      for (const tool of STARTERS.slice(0, level + 1)) assert.ok(player.owned.includes(tool));
      // Nothing from the phases still to come.
      if (index < 5)
        for (const row of ADVANCEMENTS[level]) assert.ok(!colony.advancements.includes(row.key), row.key);
      assert.equal(!!homebound(colony), index >= 6);
      assert.equal(colony.finished === world.count, index >= 5);
      assert.equal(!!colony.promoted, index === 7);
      assert.deepEqual(colony.earned, {});
      assert.deepEqual(player.earned, {});
      assert.ok(player.modules.length <= level);
    };
    check(state);
    play(state);
    check(state);
    const again = await reload(state);
    assert.equal(again.colony.testing, true);
    check(again);
    play(again);
    check(again);
  });
}

test('the rocket phase leaves you at the hatch, and it flies', () => {
  const state = open();
  order(state, 'jump', { to: 'rocket' });
  act(state, { type: 'flyHome', id: 1 });
  assert.ok(state.colony.promoted);
  assert.ok(state.events.some(event => event.type === 'flight' && event.first));
});

test('each phase can be filled, granted or finished one step at a time', () => {
  const state = open();
  const { colony, players } = state;
  const [player] = players;
  order(state, 'advancement');
  assert.deepEqual(colony.advancements, ['hammer']);
  assert.ok(player.hotbar.includes(23) || player.backpack.includes(23));
  order(state, 'fill');
  const [first] = PROJECTS[0];
  for (const [item, n] of Object.entries(first.cost)) assert.ok(colony.hub[item] >= n * PROJECT_SCALE[0]);
  assert.equal(colony.project.index, 0, 'the owner still presses the button');
  order(state, 'phase');
  assert.equal(colony.project.index, 1);
  assert.ok(colony.smelterRevealed);
  order(state, 'grant');
  assert.equal(colony.level, 0);
  for (const row of ADVANCEMENTS[0]) assert.ok(colony.advancements.includes(row.key), row.key);
  assert.throws(() => order(state, 'advancement'), /finished/);
  for (let level = 1; level < 5; level++) {
    order(state, 'level');
    assert.equal(colony.level, level);
    play(state, 30);
  }
  assert.throws(() => order(state, 'level'), /last level/);
  assert.throws(() => order(state, 'phase'), /complete/);
  assert.throws(() => order(state, 'jump', { to: 'quarry' }), /Start it over/);
  // Every later advancement can be finished alone, buried bases included.
  for (let n = 0; n < ADVANCEMENTS[4].length; n++) order(state, 'advancement');
  for (const row of ADVANCEMENTS.flat()) assert.ok(colony.advancements.includes(row.key), row.key);
  order(state, 'fill');
  for (const item of Object.keys(colony.hub)) assert.ok(item in ITEMS && colony.hub[item] >= 0, item);
});

test('skipping raises no banners, and the story rocket can stand early', () => {
  const state = open();
  order(state, 'level');
  assert.ok(!state.events.some(event => ['level', 'bought', 'goal', 'ready'].includes(event.kind)));
  order(state, 'raise');
  assert.ok(homebound(state.colony));
  assert.equal(state.colony.level, 1);
});

test('the same skips give the same world', () => {
  const run = () => {
    const state = open();
    order(state, 'jump', { to: 'glassworks' });
    play(state, 60);
    const { colony, players } = state;
    return JSON.stringify([colony, players]);
  };
  assert.equal(run(), run());
});
