import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ITEMS } from '../src/data/factory.js';
import { HAMMER, KIT, MONITOR } from '../src/data/kit.js';
import { initProgress, progress, progressCommand, progressView, required } from '../src/sim/progression.js';

function setup(size = 0) {
  const state = { world: { size }, colony: { hub: {} }, players: [{ id: 1 }] };
  initProgress(state);
  const [player] = state.players;
  const view = () => progressView(state, player);
  function send(command) {
    assert.ok(progressCommand(state, player, command));
    progress(state);
  }
  return { state, player, view, send, colony: state.colony };
}

test('new contractors start with one brush; existing kit survives initialisation', () => {
  const { state, player, view, send, colony } = setup();
  assert.deepEqual(player.owned, [0]);
  assert.equal(progressCommand(state, player, { type: 'build' }), false);
  const first = view().advancements[0];
  assert.throws(() => send(first.command));
  assert.deepEqual(colony.hub, {});
  assert.throws(() => send({ type: 'advance', key: 'kiln' }));
  colony.hub.red = first.cost.red - 1;
  assert.throws(() => send({ ...first.command, cost: {} }));
  colony.hub.red = first.cost.red;
  send(first.command);
  assert.deepEqual(player.owned, [0, HAMMER]);
  assert.equal(colony.hub.red, 0);
  assert.throws(() => send(first.command));
  const old = { id: 2, owned: [0, 1, 2, 3] };
  state.players.push(old);
  initProgress(state);
  assert.deepEqual(old.owned, [0, 1, 2, 3]);
  assert.deepEqual(player.owned, [0, HAMMER]);
  assert.equal(view().advancements.find(a => a.key === 'scrubber').command.type, 'advance');
});

test('a project shares the goods in the hub, and only uses them when a whole phase is ready', () => {
  const { state, colony, view, send } = setup();
  const initial = required(state);
  colony.hub.red = 500;
  progress(state);
  assert.equal(colony.hub.red, 500);
  send({ type: 'project', active: true });
  // Counted, but still there to build with.
  assert.equal(view().phase.delivered.red, 500);
  assert.equal(colony.hub.red, 500);
  assert.equal(required(state).red, initial.red);
  colony.hub.red -= 200;
  progress(state);
  assert.equal(view().phase.delivered.red, 300);
  colony.hub.red = 20050;
  progress(state);
  assert.equal(colony.hub.red, 50);
  assert.equal(colony.smelterRevealed, true);
  assert.ok(!colony.advancements.includes('smelter'));
  assert.equal(view().advancements.find(a => a.key === 'smelter').command, null);
  assert.equal(view().phase.cost.brick, 6000);
  colony.hub.brick = 6000;
  progress(state);
  assert.equal(colony.kilnBonus, true);
  send({ type: 'pauseItem', item: 'brick' });
  assert.throws(() => send({ type: 'pauseItem', item: 'red' }));
  Object.assign(colony.hub, { brick: 4001, salvage: 70 });
  progress(state);
  initProgress(state);
  assert.deepEqual(view().phase.paused, ['brick']);
  assert.equal(colony.hub.brick, 4001);
  assert.equal(colony.hub.salvage, 70, 'nothing leaves while one item is held');
  send({ type: 'project', active: false });
  send({ type: 'pauseItem', item: 'brick' });
  assert.equal(colony.level, 0);
  send({ type: 'project', active: true });
  assert.equal(colony.hub.brick, 1);
  assert.equal(colony.hub.salvage, 10);
  assert.equal(colony.level, 1);
  assert.equal(view().phase.active, false);
  assert.deepEqual(state.players[0].owned, [0, 4]);
});

test('research is capped, shared and charged from the hub only once per command', () => {
  const { state, colony, send, view } = setup();
  const line = () => view().research.find(r => r.key === 'width');
  assert.equal(line().cap, 2);
  for (let i = 0; i < 2; i++) {
    Object.assign(colony.hub, line().cost);
    const { command } = line();
    send(command);
    assert.equal(colony.research.width, i + 1);
    assert.throws(() => send(command));
  }
  assert.equal(line().command, null);
  colony.level = 1;
  assert.equal(line().cap, 4);
  Object.assign(colony.hub, { iron: 60000, brick: 10000, plate: 8000, gear: 4000 });
  send({ type: 'project', active: true });
  progress(state);
  assert.equal(line().cap, 5);
});

test('all twenty-one research lines respect their starting level and final caps', () => {
  const { colony, view } = setup();
  const ranks = () =>
    Object.fromEntries(
      view()
        .research.filter(r => r.ranks)
        .map(r => [r.key, r.cap]),
    );
  assert.equal(ranks().jets, undefined);
  colony.level = 1;
  assert.equal(ranks().jets, 1);
  assert.equal(ranks().tuning, undefined);
  colony.level = 2;
  assert.equal(ranks().tuning, 2);
  colony.level = 4;
  colony.capBonus = true;
  assert.deepEqual(ranks(), {
    speed: 16,
    flow: 11,
    cave: 11,
    width: 11,
    tank: 16,
    packing: 6,
    servos: 11,
    jets: 5,
    tuning: 6,
    docks: 11,
    engines: 16,
    belt: 11,
    machine: 16,
    efficiency: 5,
    traps: 5,
    robotSpeed: 16,
    robotTank: 11,
    capsule: 9,
    solar: 9,
    battery: 9,
    fence: 3,
  });
});

test('all kit and blueprints unlock in order; Mk upgrades are separate purchases', () => {
  const { state, colony, player, view, send } = setup();
  // Restoring a base on a real planet is tested in colonies.test.js.
  colony.basesFound = [1, 2, 3];
  colony.buildings = [1, 2, 3].map(site => ({ kind: 'hub', site }));
  for (let level = 0; level <= 4; level++) {
    assert.equal(colony.level, level);
    assert.ok(player.owned.includes(4 * level));
    for (let i = 0; i < 50; i++) {
      const { advancements, research, upgrades } = view();
      const row = [...advancements, ...research.filter(r => r.tool != null), ...upgrades].find(
        r => r.command,
      );
      if (!row) break;
      for (const key in row.cost) assert.ok(ITEMS[key] && row.cost[key] > 0);
      Object.assign(colony.hub, row.cost);
      send(row.command);
      assert.throws(() => send(row.command));
    }
    assert.ok(colony.vehicles.every(v => v.mk === level + 1));
    assert.equal(player.specialMk.blower, level + 1);
    if (level) assert.equal(player.specialMk.bomb, level + 1);
    for (let i = 0; i < 3 && view().phase; i++) {
      Object.assign(colony.hub, view().phase.cost);
      send({ type: 'project', active: true });
    }
  }
  assert.deepEqual(
    player.owned.toSorted((a, b) => a - b),
    Array.from({ length: 27 }, (_, i) => i),
  );
  assert.deepEqual(player.abilities.toSorted(), KIT.modules.toSorted());
  assert.ok(player.modules.length <= colony.level);
  assert.deepEqual(
    colony.vehicles.map(v => v.kind),
    ['scuttle', 'dash', 'quad', 'roller', 'plow', 'hauler', 'crab', 'skimmer', 'titan'],
  );
  assert.equal(colony.machineBonus, true);
  assert.equal(colony.solarBonus, true);
  assert.deepEqual(colony.markedBiomes, [3, 4, 5]);
  assert.equal(view().phase, null);
  assert.deepEqual(required(state), {});
  assert.throws(() => send({ type: 'project', active: true }));
});

test('only project deliveries scale with planet size', () => {
  const planets = [0, 1, 2].map(i => setup(i).view());
  assert.deepEqual(
    planets.map(p => p.phase.cost.red),
    [20000, 80000, 280000],
  );
  assert.equal(planets[2].advancements[0].cost.red, planets[0].advancements[0].cost.red);
});

test('the lab keeps blueprints and research; tools, modules and vehicles belong to the shop', () => {
  const { colony, view } = setup();
  colony.level = 4;
  const { advancements, research } = view();
  const lab = [...advancements, ...research].filter(r => !r.kit).map(r => r.key);
  const shop = [...advancements, ...research].filter(r => r.kit).map(r => r.key);
  for (const key of ['logistics', 'kiln', 'smelter', 'assembler', 'speed', 'belt'])
    assert.ok(lab.includes(key), key);
  for (const key of ['hammer', 'monitor', 'scrubber', 'tether', 'scuttle', 'magSweeper', 'plasma'])
    assert.ok(shop.includes(key), key);
  // Jump jets are both a suit module and a research line. Nothing else is in both.
  assert.deepEqual(
    shop.filter(key => lab.includes(key)),
    ['jets'],
  );
});

test('the resource monitor costs 50 kg of red dust on Landing and goes on the hotbar', () => {
  const { player, colony, view, send } = setup();
  Object.assign(player, {
    hotbar: [0, null, null],
    backpack: [null],
    tanks: {},
    slot: 0,
    tool: 0,
    cargo: {},
    tank: 0,
  });
  const row = () => view().advancements.find(r => r.key === 'monitor');
  assert.deepEqual(row().cost, { red: 50 });
  assert.equal(row().command, null);
  assert.deepEqual(row().waits, { name: 'Build hammer', cost: { red: 20 }, kit: true });
  colony.hub.red = 70;
  send({ type: 'advance', key: 'hammer' });
  send(row().command);
  assert.equal(colony.hub.red, 0);
  assert.deepEqual(player.hotbar, [0, HAMMER, MONITOR]);
});

test('a level gift waits on the shop rack instead of landing on the hotbar', () => {
  const { player, colony, view, send } = setup();
  Object.assign(player, {
    hotbar: [0, null],
    backpack: [null],
    tanks: {},
    slot: 0,
    tool: 0,
    cargo: {},
    tank: 0,
  });
  for (let i = 0; i < 3; i++) {
    Object.assign(colony.hub, view().phase.cost);
    send({ type: 'project', active: true });
  }
  assert.equal(colony.level, 1);
  assert.ok(player.owned.includes(4));
  assert.deepEqual(player.hotbar, [0, null]);
});
