import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, begin } from '../src/sim/commands.js';
import { inventoryView } from '../src/sim/inventory.js';
import { generate } from '../src/world/generate.js';
import { LANDING } from '../src/data/landing.js';
import { upgrade } from '../src/save/migrate.js';

const world = generate(0);
function setup() {
  const state = begin(structuredClone(world));
  const p = state.players[0];
  const send = (type, args = {}) => act(state, { id: p.id, type, ...args });
  const step = (input = {}, ticks = LANDING.hz) => send('step', { input, ticks });
  const station = () => {
    send('visit', { label: 'landfall' });
    step({ move: 1, run: true }, Math.round(2.5 * LANDING.hz));
    assert.ok(inventoryView(state, p).atHub);
  };
  return { state, colony: state.colony, p, send, step, station };
}

test('no proximity unloading or tap deposits; hold transfers both tank and pack once', () => {
  const { p, colony, step, station } = setup();
  p.cargo.red = p.tank = 12.25;
  p.backpack.gear = 3;
  station();
  step();
  step({ interact: true }, 10);
  step();
  assert.equal(colony.hub.red, 0);
  step({ interact: true });
  assert.equal(colony.hub.red, 12.25);
  assert.equal(colony.hub.gear, 3);
  assert.equal(p.tank, 0);
  assert.deepEqual(p.backpack, {});
});

test('empty hands cannot sweep, hotbar swaps and clearing leave ownership intact', () => {
  const { p, send, step } = setup();
  p.owned.push(1);
  send('unequip', { slot: 0 });
  assert.equal(p.tool, null);
  send('visit', { label: 'dust' });
  assert.equal(step({ sweep: true }), 0);
  assert.throws(() => send('equip', { tool: 2, slot: 0 }));
  assert.throws(() => send('equip', { tool: 1, slot: 9 }));
  send('equip', { tool: 1, slot: 0 });
  send('equip', { tool: 0, slot: 1 });
  send('equip', { tool: 1, slot: 1 });
  assert.deepEqual(p.hotbar, [0, 1]);
  send('unequip', { slot: 1 });
  assert.deepEqual(p.owned, [0, 1]);
  send('equip', { tool: 1, slot: 1 });
  assert.ok(step({ sweep: true }) > 0);
});

test('withdraw, drop, pack and unpack respect reach, type, capacity and paid upgrades', () => {
  const { state, p, colony, send, station } = setup();
  colony.hub.red = 2000;
  const move = (action, amount, item = 'red') => send('transfer', { action, item, amount });
  assert.throws(() => move('withdraw', 10));
  station();
  assert.throws(() => move('withdraw', -1));
  move('withdraw', 25);
  move('unpack', 20);
  move('pack', 5);
  assert.equal(p.tank, 15);
  assert.equal(p.backpack.red, 10);
  move('drop', 3);
  assert.equal(colony.packages[0].contents.red, 3);
  assert.equal(p.backpack.red, 7);
  assert.throws(() => move('unpack', 1, 'gear'));
  const { packUpgrade, slotUpgrade, capacity } = inventoryView(state, p);
  assert.ok(packUpgrade.capacity > capacity);
  for (const [part, rank] of [
    ['pack', packUpgrade.capacity],
    ['slots', slotUpgrade.slots],
  ]) {
    send('upgradeBag', { part, rank });
    assert.throws(() => send('upgradeBag', { part, rank }));
  }
  assert.equal(colony.hub.red, 1975 - packUpgrade.cost.red - slotUpgrade.cost.red);
  assert.equal(p.hotbar.length, slotUpgrade.slots);
  assert.equal(inventoryView(state, p).capacity, packUpgrade.capacity);
});

test('overflow survives reload and repeated partial pickup without loss', () => {
  const { state, p, colony, send, step, station } = setup();
  p.hammer = true;
  colony.advancements.push('crate');
  colony.hub.red = 25;
  const { capacity } = inventoryView(state, p);
  send('build', { kind: 'crate', region: state.world.sites[0].regions[1] });
  const crate = colony.buildings.at(-1);
  crate.output.brick = 2 * capacity;
  send('remove', { ids: [crate.id, crate.id] });
  assert.equal(inventoryView(state, p).used, capacity);
  assert.equal(colony.packages.length, 1);
  assert.equal(colony.packages[0].contents.brick, capacity + 25);
  assert.equal(colony.hub.red, 0);
  const pos = p.p;
  station();
  step({ interact: true });
  step();
  p.p = pos;
  step({ interact: true });
  assert.equal(p.backpack.brick, capacity);
  assert.equal(colony.packages[0].contents.brick, 25);
  const resumed = begin(structuredClone(state.world), JSON.parse(JSON.stringify({ players: [p], colony })));
  assert.deepEqual(resumed.colony.packages, colony.packages);
  station();
  step({ interact: true });
  step();
  p.p = pos;
  step({ interact: true });
  assert.equal(colony.packages.length, 0);
  assert.equal(colony.hub.brick + p.backpack.brick, 2 * capacity);
  assert.equal(colony.hub.red, 25);
});

test('version 5 migrates only the held tool onto the bar and keeps the full collection', () => {
  const old = {
    version: 5,
    colony: {},
    players: [{ id: 1, tool: 3, owned: [0, 1, 2, 3], tank: 13, cargo: { red: 13 } }],
  };
  const {
    players: [p],
    colony,
  } = upgrade(old);
  assert.deepEqual(p.hotbar, [3, null]);
  assert.equal(p.owned.length, 4);
  assert.equal(p.tank, 13);
  assert.deepEqual(colony.packages, []);
});
