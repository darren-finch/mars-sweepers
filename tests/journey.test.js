// A whole small planet, from the toothbrush to the ride home. Every unlock, delivery and
// pod ride is a real command. Only the sweeping and the factory are shortened: regions
// are cleared whole with the best tool owned, and goods cost exactly their recipes.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BASES } from '../src/data/colonies.js';
import { RECIPES } from '../src/data/factory.js';
import { ADVANCEMENTS, DUST, LEVELS, RESEARCH, TOOL_RESEARCH } from '../src/data/progression.js';
import { compress, restoreState, snapshotState } from '../src/save/pack.js';
import { clearRegions } from '../src/sim/brush.js';
import { tickColony } from '../src/sim/colony.js';
import { act, begin } from '../src/sim/commands.js';
import { homebound, isOnline } from '../src/sim/bases.js';
import { progressView } from '../src/sim/progression.js';
import { basePoint } from '../src/world/bases.js';
import { generate } from '../src/world/generate.js';
import { cellPoint } from '../src/world/lattice.js';
import { direction } from '../src/world/surface.js';

function contractor(world) {
  const state = begin(world);
  const { colony, players } = state;
  const [player] = players;
  colony.next = colony.nextLocalWeather = Infinity;
  const home = direction(world, world.sites[0].id);
  // The nearest dust of each kind first, as a player would.
  const beds = DUST.map(() => []);
  const near = Float64Array.from({ length: world.count }, (_, id) =>
    direction(world, id).reduce((sum, n, axis) => sum + n * home[axis], 0),
  );
  for (let id = 0; id < world.count; id++) if (world.remaining[id]) beds[world.biome[id] - 1].push(id);
  for (const bed of beds) bed.sort((a, b) => near[a] - near[b]);
  const events = [];
  const trips = { count: 0 };

  function tick() {
    state.stockChanged = true;
    tickColony(state);
    events.push(...state.events.splice(0));
  }
  function sweep(ids) {
    const load = { tank: 0, cargo: {} };
    clearRegions(state, ids, load, colony.level + 1, Infinity);
    for (const [item, kg] of Object.entries(load.cargo)) colony.hub[item] = (colony.hub[item] || 0) + kg;
    trips.count++;
    tick();
  }
  function fetch(item, amount) {
    const bed = beds[item === 'salvage' ? colony.level : DUST.indexOf(item)];
    while ((colony.hub[item] || 0) < amount) {
      assert.ok(bed?.length, `${LEVELS[colony.level]} ran out of ${item}`);
      sweep(bed.splice(-20));
    }
  }
  // Makes goods from raw materials, one recipe at a time.
  function supply(item, amount) {
    const recipe = RECIPES[item];
    if (!recipe) return fetch(item, amount);
    const short = amount - (colony.hub[item] || 0);
    if (short <= 0) return;
    const batches = Math.ceil(short / recipe.amount);
    // An ingredient can use up another, so ask again until all of them are there.
    const missing = () =>
      Object.entries(recipe.inputs).find(([id, n]) => (colony.hub[id] || 0) < n * batches);
    for (let next = missing(); next; next = missing()) supply(next[0], next[1] * batches);
    for (const [id, n] of Object.entries(recipe.inputs)) colony.hub[id] -= n * batches;
    colony.hub[item] = (colony.hub[item] || 0) + batches * recipe.amount;
  }
  function stock(cost) {
    const missing = () => Object.entries(cost).find(([id, n]) => (colony.hub[id] || 0) < n);
    for (let next = missing(); next; next = missing()) supply(...next);
  }
  function command(order) {
    act(state, { id: 1, ...order });
    events.push(...state.events.splice(0));
  }
  function goTo(site) {
    player.p = site ? basePoint(world, site, 0, 8) : [...home];
    player.forward = Math.abs(player.p[1]) > 0.99 ? [0, 0, 1] : [0, 1, 0];
  }
  return { state, player, events, trips, beds, tick, sweep, stock, command, goTo };
}

test('a small planet can be played from start to the promotion', async () => {
  const world = generate(0);
  const run = contractor(world);
  const { state, player, events, stock, command, goTo } = run;
  const { colony } = state;
  assert.deepEqual(player.owned, [0]);

  for (let level = 0; level < LEVELS.length; level++) {
    assert.equal(colony.level, level);
    // Everything on offer, in whatever order the offers open.
    for (;;) {
      const offers = progressView(state, player);
      const row = [...offers.advancements, ...offers.research.filter(r => r.tool != null)].find(r => !r.done);
      if (!row) break;
      const open = [...offers.advancements, ...offers.research].find(
        r => r.command && !r.done && (!r.ranks || r.rank < 1),
      );
      if (open) {
        stock(open.cost);
        goTo(open.base ?? 0);
        command(open.command);
        continue;
      }
      // Whatever is left can only be waiting for a base under the dust.
      const { site } = row.waits;
      assert.ok(site, `${row.name} is stuck behind ${row.waits.name}`);
      run.sweep(world.sites[site].regions);
      assert.ok(colony.basesFound.includes(site), BASES[site].name);
    }
    if (level === LEVELS.length - 1) break;
    command({ type: 'project', active: true });
    while (colony.level === level) {
      const { phase } = progressView(state, player);
      const left = Object.fromEntries(
        Object.entries(phase.cost).map(([item, n]) => [item, n - (phase.delivered[item] || 0)]),
      );
      stock(left);
      run.tick();
    }
  }

  assert.equal(colony.advancements.length >= ADVANCEMENTS.flat().filter(row => row.factory).length, true);
  for (const row of [...ADVANCEMENTS.flat(), ...TOOL_RESEARCH])
    if (row.tool != null) assert.ok(player.owned.includes(row.tool), row.name);
  for (const { key } of RESEARCH) assert.ok(colony.research[key] > 0, key);
  for (const site of [1, 2, 3]) assert.ok(isOnline(colony, site));

  // The unlocks leave most of the planet's dust for the factory.
  const share = colony.finished / world.count;
  assert.ok(share < 0.6, `${Math.round(share * 100)}% of the planet went on unlocks`);
  assert.equal(colony.promoted, null);

  const saved = await restoreState(await compress(snapshotState(state)));
  assert.deepEqual(saved.colony.advancements, colony.advancements);
  // Then the last region goes.
  for (const bed of run.beds) while (bed.length) run.sweep(bed.splice(-400));
  run.sweep(Array.from({ length: world.count }, (_, id) => id).filter(id => world.remaining[id]));
  command({ type: 'step', ticks: 10, input: {} });
  assert.equal(colony.finished, world.count);
  player.p = cellPoint(world, homebound(colony).cell);
  command({ type: 'flyHome' });
  assert.ok(colony.promoted);
  assert.equal(events.filter(event => event.type === 'flight').length, 1);
});
