import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, begin } from '../src/sim/commands.js';
import { inventoryView, packSeconds } from '../src/sim/inventory.js';
import { carried, rackOf } from '../src/sim/slots.js';
import { generate } from '../src/world/generate.js';
import { cellOf, cellPoint, walk } from '../src/world/lattice.js';
import { FACTORY } from '../src/data/factory.js';
import { PACKS, STACK } from '../src/data/inventory.js';
import { HAMMER, TOOLS } from '../src/data/kit.js';
import { LANDING } from '../src/data/landing.js';

const world = generate(0);
const home = world.sites[0].id;
// Building spots around the depot, clear of its dish and solar panels.
const spot = (heading, metres) => walk(world, cellOf(world, home), heading, metres);
const [a, b, c] = [spot(1, 18), spot(2, 18), spot(0, 24)].map(s => s.cell);
const sideways = (spot(1, 18).heading + 4) % 6;
const total = bag => Object.values(bag).reduce((n, v) => n + v, 0);
const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-6, `${x} is not ${y}`);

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
  const load = cargo => {
    p.cargo = cargo;
    p.tank = total(cargo);
  };
  return { state, colony: state.colony, p, send, step, station, load };
}

function builder() {
  const game = setup();
  // Swept beforehand, so moving a kiln does not also bring in dust.
  for (const id of game.state.world.sites[0].regions) game.state.world.remaining[id] = 0;
  game.p.owned.push(HAMMER);
  game.send('equip', { tool: HAMMER });
  game.colony.advancements.push('logistics', 'crate', 'kiln');
  game.colony.hub.red = 1000;
  return game;
}

test('no proximity unloading or tap deposits; one hold unloads the tank and every capsule once', () => {
  const { state, p, colony, step, station, load } = setup();
  load({ red: 12.25 });
  p.backpack[0] = { item: 'gear', n: 3 };
  p.hotbar[1] = { item: 'iron', n: 10 };
  station();
  step();
  step({ interact: true }, 10);
  step();
  assert.equal(colony.hub.red, 0);
  step({ interact: true });
  assert.equal(colony.hub.red, 12.25);
  assert.equal(colony.hub.gear, 3);
  assert.equal(colony.hub.iron, 10);
  assert.equal(p.tank, 0);
  assert.deepEqual(carried(p), {});
  assert.deepEqual(p.hotbar, [0, null]);
  assert.equal(state.events.filter(e => e.type === 'deposit').length, 1);
});

test('empty hands and the hammer cannot sweep; clearing a slot never loses a tool', () => {
  const { p, send, step } = setup();
  p.owned.push(1, HAMMER);
  send('unequip', { slot: 0 });
  assert.equal(p.tool, null);
  assert.equal(p.backpack[0], 0);
  send('visit', { label: 'dust' });
  assert.equal(step({ sweep: true }), 0);
  assert.throws(() => send('equip', { tool: 2, slot: 0 }));
  assert.throws(() => send('equip', { tool: 1, slot: 9 }));
  p.hotbar[0] = HAMMER;
  send('select', { slot: 0 });
  assert.equal(step({ sweep: true }), 0);
  p.backpack.fill({ item: 'gear', n: 1 });
  assert.throws(() => send('unequip', { slot: 0 }), /full/);
  assert.equal(p.tool, HAMMER);
});

test('the shop rack takes a tool back with its dust, and only works at a hub', () => {
  const { p, send, station, load } = setup();
  p.owned.push(1);
  assert.deepEqual(rackOf(p), [1]);
  send('visit', { label: 'dust' });
  assert.throws(() => send('equip', { tool: 1 }), /shop/);
  assert.throws(
    () => send('moveItem', { from: { place: 'hotbar', index: 0 }, to: { place: 'rack' } }),
    /shop/,
  );
  station();
  load({ red: 7 });
  send('moveItem', { from: { place: 'hotbar', index: 0 }, to: { place: 'rack' } });
  assert.equal(p.tool, null);
  assert.deepEqual(rackOf(p), [0, 1]);
  send('equip', { tool: 1 });
  send('equip', { tool: 0 });
  assert.equal(p.tank, 7);
  assert.deepEqual(rackOf(p), []);
});

test('every tool keeps its own tank, wherever it is stored', () => {
  const { p, send, step, load } = setup();
  p.owned.push(1);
  send('equip', { tool: 1, slot: 1 });
  load({ red: 7.5, iron: 2 });
  send('select', { slot: 0 });
  assert.equal(p.tank, 0);
  send('visit', { label: 'dust' });
  const kg = step({ sweep: true });
  assert.ok(kg > 0);
  near(p.tank, kg);
  assert.deepEqual(p.tanks[1], { cargo: { red: 7.5, iron: 2 }, tank: 9.5 });
  send('moveItem', { from: { place: 'hotbar', index: 1 } });
  assert.equal(p.backpack[0], 1);
  send('moveItem', { from: { place: 'backpack', index: 0 }, to: { place: 'hotbar', index: 0 } });
  assert.equal(p.tool, 1);
  assert.equal(p.tank, 9.5);
  assert.deepEqual(p.cargo, { red: 7.5, iron: 2 });
  near(p.tanks[0].tank, kg);
});

test('packing makes whole 1 kg capsules, keeps dust types apart and leaves the rest in the tool', () => {
  const { state, p, send, step, load } = setup();
  // Q starts it, and a second later the capsules are there.
  const pack = () => {
    send('pack');
    step();
  };
  assert.throws(() => send('pack'));
  load({ red: 12.4, iron: 3.7, basalt: 0.6 });
  pack();
  assert.deepEqual(p.backpack.slice(0, 4), [
    { item: 'red', n: STACK },
    { item: 'red', n: 2 },
    { item: 'iron', n: 3 },
    null,
  ]);
  near(p.tank, 1.7);
  assert.throws(() => send('pack'), /1 kg/);
  assert.equal(state.events.filter(e => e.type === 'pack').length, 1);

  p.backpack.fill({ item: 'gear', n: STACK });
  p.hotbar[1] = { item: 'red', n: 8 };
  load({ red: 5 });
  pack();
  assert.equal(p.hotbar[1].n, STACK);
  near(p.tank, 3);
  assert.throws(() => send('pack'), /room/);
  near(p.tank, 3);
});

test('a brush filled by sweeping packs its full weight', () => {
  const { p, send, step } = setup();
  send('visit', { label: 'dust' });
  for (let i = 0; i < 200 && p.tank < TOOLS[0].tank - 0.001; i++) step({ sweep: true, move: 0.3 }, 10);
  assert.ok(p.tank > TOOLS[0].tank - 0.001, `only ${p.tank} kg`);
  send('pack');
  step();
  assert.equal(total(carried(p)), TOOLS[0].tank);
});

test('packing takes the whole tank after a short delay, and research shortens it', () => {
  const { state, colony, p, send, step, load } = setup();
  assert.deepEqual(
    TOOLS.slice(0, 4).map(tool => tool.tank),
    [2, 8, 20, 45],
  );
  assert.equal(packSeconds(colony), 0.8);
  // An older save can hold more than fits now. It keeps that dust, and packs it in one go.
  load({ red: 25 });
  assert.equal(step({ sweep: true }), 0);
  assert.equal(p.tank, 25);
  send('pack');
  step({}, 47);
  assert.equal(p.tank, 25);
  assert.ok(inventoryView(state, p).packing > 0.9);
  step({}, 1);
  assert.equal(p.tank, 0);
  assert.equal(carried(p).red, 25);

  // Another tool in hand gives up on it.
  p.owned.push(1);
  load({ red: 2 });
  send('pack');
  send('equip', { tool: 1 });
  step();
  assert.equal(p.packing, null);
  assert.equal(p.tanks[0].tank, 2);

  colony.research.packing = 5;
  assert.ok(packSeconds(colony) < 0.4);
  colony.research.packing = 99;
  assert.ok(packSeconds(colony) > 0.1);
});

test('stacks move, merge, split and swap without gaining or losing anything', () => {
  const { p, send } = setup();
  const at = (place, index) => ({ place, index });
  p.backpack[0] = { item: 'red', n: 8 };
  p.backpack[1] = { item: 'red', n: 7 };
  send('moveItem', { from: at('backpack', 0), to: at('backpack', 1) });
  assert.deepEqual(p.backpack.slice(0, 2), [
    { item: 'red', n: 5 },
    { item: 'red', n: 10 },
  ]);
  send('moveItem', { from: at('backpack', 1), to: at('backpack', 2), amount: 4 });
  assert.equal(p.backpack[1].n, 6);
  assert.equal(p.backpack[2].n, 4);
  p.backpack[3] = { item: 'gear', n: 1 };
  assert.throws(() => send('moveItem', { from: at('backpack', 1), to: at('backpack', 3), amount: 2 }));
  assert.throws(() => send('moveItem', { from: at('backpack', 1), to: at('backpack', 4), amount: -2 }));
  assert.throws(() => send('moveItem', { from: at('backpack', 9), to: at('hotbar', 1) }));
  assert.throws(() => send('moveItem', { from: at('backpack', 1), to: at('hotbar', 7) }));
  send('moveItem', { from: at('backpack', 3), to: at('hotbar', 0) });
  assert.equal(p.tool, null);
  assert.equal(p.backpack[3], 0);
  send('moveItem', { from: at('backpack', 0) });
  assert.deepEqual(p.hotbar[1], { item: 'red', n: 5 });
  assert.deepEqual(carried(p), { red: 15, gear: 1 });
});

test('dropped capsules can be picked up again, in part when there is little room', () => {
  const { state, p, colony, send } = setup();
  assert.throws(() => send('drop'));
  assert.throws(() => send('pickUp'));
  p.hotbar[1] = { item: 'red', n: 9 };
  send('select', { slot: 1 });
  send('drop');
  assert.equal(p.hotbar[1], null);
  assert.deepEqual(colony.packages[0].contents, { red: 9 });
  p.hotbar[1] = { item: 'red', n: 6 };
  p.backpack.fill({ item: 'gear', n: STACK });
  send('pickUp');
  assert.equal(p.hotbar[1].n, STACK);
  assert.deepEqual(colony.packages[0].contents, { red: 5 });
  assert.ok(inventoryView(state, p).blocked);
  assert.throws(() => send('pickUp'), /full/);
  p.backpack[0] = null;
  send('pickUp');
  assert.deepEqual(p.backpack[0], { item: 'red', n: 5 });
  assert.equal(colony.packages.length, 0);
});

test('bag upgrades add slots, charge the hub once and keep the contents', () => {
  const { state, p, colony, send } = setup();
  colony.hub.red = 200;
  p.backpack[9] = { item: 'red', n: 2 };
  const { packUpgrade, slotUpgrade } = inventoryView(state, p);
  for (const [part, { slots }] of [
    ['pack', packUpgrade],
    ['slots', slotUpgrade],
  ]) {
    send('upgradeBag', { part, rank: slots });
    assert.throws(() => send('upgradeBag', { part, rank: slots }));
  }
  assert.equal(colony.hub.red, 200 - packUpgrade.cost.red - slotUpgrade.cost.red);
  assert.equal(p.backpack.length, 20);
  assert.equal(p.hotbar.length, slotUpgrade.slots);
  assert.deepEqual(p.backpack[9], { item: 'red', n: 2 });
});

test('demolition overflow becomes a package that survives a reload', () => {
  const { state, p, colony, send } = builder();
  send('build', { kind: 'crate', cell: a });
  const crate = colony.buildings.at(-1);
  const space = PACKS[0].slots * STACK;
  crate.output.brick = 2 * space;
  send('remove', { ids: [crate.id, crate.id] });
  assert.equal(colony.packages.length, 1);
  const [parcel] = colony.packages;
  assert.equal(carried(p).brick + parcel.contents.brick, 2 * space);
  assert.equal((carried(p).red || 0) + (parcel.contents.red || 0), 25);
  const resumed = begin(structuredClone(state.world), JSON.parse(JSON.stringify({ players: [p], colony })));
  assert.deepEqual(resumed.colony.packages, colony.packages);
  assert.deepEqual(resumed.players[0].backpack, p.backpack);
});

test('building needs the hammer in hand, not just on the rack', () => {
  const { send, colony } = builder();
  send('equip', { tool: 0 });
  assert.throws(() => send('build', { kind: 'crate', cell: a }), /hammer/);
  send('equip', { tool: HAMMER });
  send('build', { kind: 'crate', cell: a });
  assert.equal(colony.buildings.length, 2);
});

test('a hopper empties every tool tank and the backpack, and keeps what will not fit', () => {
  const { state, p, colony, send, step, load } = builder();
  send('build', { kind: 'hopper', cell: a, rotation: sideways });
  const hopper = colony.buildings.at(-1);
  send('route', { from: hopper.id, to: 1 });
  send('equip', { tool: 0 });
  p.p = cellPoint(state.world, a);
  p.owned.push(1);
  p.tanks[1] = { cargo: { iron: 4 }, tank: 4 };
  p.backpack[0] = { item: 'red', n: 6 };
  p.backpack[1] = { item: 'gear', n: 2 };
  p.hotbar[1] = { item: 'brick', n: 3 };
  load({ red: 5.5 });
  const stock = { ...colony.hub };
  assert.equal(inventoryView(state, p).action.label, 'Deposit at the hopper');
  step({ interact: true });
  assert.equal(p.tank, 0);
  assert.deepEqual(p.tanks, {});
  assert.deepEqual(carried(p), {});
  assert.deepEqual(p.backpack.slice(0, 2), [null, null]);
  step({}, 6 * LANDING.hz);
  near(colony.hub.red, stock.red + 11.5);
  near(colony.hub.iron, 4);
  assert.equal(colony.hub.gear, 2);
  assert.equal(colony.hub.brick, 3);

  // A full hopper takes what it can. Capsules stay whole, and the rest stays with you.
  hopper.output = { red: FACTORY.hopperCapacity - 2.4 };
  colony.belts.length = 0;
  colony.layoutVersion++;
  p.backpack[0] = { item: 'red', n: 5 };
  load({ red: 1 });
  step();
  step({ interact: true });
  near(total(hopper.output), FACTORY.hopperCapacity - 0.4);
  assert.equal(p.tank, 0);
  assert.deepEqual(p.backpack[0], { item: 'red', n: 4 });
  assert.equal(state.notice, 'Not everything fit. The rest stayed with you.');
});

test('a storage crate still takes only the tank of the tool in hand', () => {
  const { state, p, colony, send, step, load } = builder();
  send('build', { kind: 'crate', cell: a });
  const crate = colony.buildings.at(-1);
  send('equip', { tool: 0 });
  p.p = cellPoint(state.world, a);
  p.owned.push(1);
  p.tanks[1] = { cargo: { iron: 4 }, tank: 4 };
  p.backpack[0] = { item: 'red', n: 6 };
  load({ red: 5 });
  step({ interact: true });
  near(crate.output.red, 5);
  assert.equal(p.tank, 0);
  assert.equal(p.tanks[1].tank, 4);
  assert.deepEqual(p.backpack[0], { item: 'red', n: 6 });
});

test('the hub station empties every tool tank as well as the backpack', () => {
  const { colony, p, step, station, load } = setup();
  p.owned.push(1);
  p.tanks[1] = { cargo: { iron: 3 }, tank: 3 };
  p.backpack[0] = { item: 'red', n: 2 };
  load({ red: 4 });
  station();
  step({ interact: true });
  assert.equal(colony.hub.red, 6);
  assert.equal(colony.hub.iron, 3);
  assert.deepEqual(p.tanks, {});
  assert.equal(p.tank, 0);
});

test('moving a building keeps its id, stock, settings and belts, or changes nothing', () => {
  const { state, colony, send } = builder();
  send('build', { kind: 'kiln', cell: a, rotation: sideways });
  const kiln = colony.buildings.at(-1);
  send('route', { from: 1, to: kiln.id, filter: 'red' });
  send('configure', { target: kiln.id, recipe: 'brick' });
  const [belt] = colony.belts;
  kiln.input[0].red = 5;
  belt.segments[0].red = 1;
  const red = () => colony.hub.red + belt.cost.red;
  const before = red();
  const move = (cell, rotation = sideways) => send('move', { target: kiln.id, cell, rotation });
  const old = structuredClone(colony);
  assert.throws(() => move(cellOf(world, home)));
  assert.throws(() => send('move', { target: 1, cell: c, rotation: 0 }));
  assert.deepEqual(colony, old);

  // Further out needs a longer belt. An empty hub cannot pay for it.
  const { path } = belt;
  const far = spot(1, 32).cell;
  const stock = colony.hub.red;
  colony.hub.red = 0;
  assert.throws(() => move(far), /supplies/);
  assert.equal(kiln.cell, a);
  assert.deepEqual(belt.path, path);
  colony.hub.red = stock;
  move(far, 4);
  assert.equal(kiln.cell, far);
  assert.equal(kiln.rotation, 4);
  assert.equal(kiln.recipe, 'brick');
  assert.equal(kiln.input[0].red, 5);
  assert.ok(belt.path.length > path.length);
  assert.equal(belt.segments.length, belt.path.length);
  assert.equal(
    belt.segments.reduce((n, part) => n + total(part), 0),
    1,
  );
  near(red(), before);
  // A nudge onto its own old footprint is fine.
  move(walk(world, far, 0, 1).cell, 4);
  move(a);
  assert.deepEqual(belt.path, path);
  near(red(), before);
  send('build', { kind: 'crate', cell: b });
  assert.throws(() => move(b), /taken/);
});

test('a crate trades whole stacks with the backpack, follows its filter and needs you close by', () => {
  const { state, p, colony, send } = builder();
  send('build', { kind: 'crate', cell: a });
  const crate = colony.buildings.at(-1);
  p.p = cellPoint(state.world, a);
  p.backpack[0] = { item: 'red', n: 6 };
  p.backpack[1] = { item: 'gear', n: 4 };
  send('configure', { target: crate.id, filterIn: 'red' });
  send('store', { target: crate.id });
  assert.deepEqual(crate.output, { red: 6 });
  assert.deepEqual(carried(p), { gear: 4 });
  assert.throws(() => send('store', { target: crate.id }), /fits/);
  crate.output.red = 300.5;
  send('take', { target: crate.id, item: 'red', amount: STACK });
  assert.equal(crate.output.red, 290.5);
  send('take', { target: crate.id });
  // Two tools and the gears keep their slots. The half kilogram stays behind.
  assert.equal(carried(p).red, (PACKS[0].slots + p.hotbar.length - 3) * STACK);
  assert.equal(crate.output.red % 1, 0.5);
  assert.throws(() => send('take', { target: crate.id }), /full/);
  p.p = cellPoint(state.world, b);
  assert.throws(() => send('take', { target: crate.id }), /closer/);
  assert.throws(() => send('store', { target: 1 }), /crate or silo/);
});

test('a panel changes settings without the hammer, but only from close by', () => {
  const { state, p, colony, send } = builder();
  send('build', { kind: 'kiln', cell: a });
  const kiln = colony.buildings.at(-1);
  send('equip', { tool: 0 });
  p.p = cellPoint(state.world, b);
  assert.throws(() => send('configure', { target: kiln.id, recipe: 'brick' }), /hammer/);
  p.p = cellPoint(state.world, a);
  send('configure', { target: kiln.id, recipe: 'brick' });
  assert.equal(kiln.recipe, 'brick');
  assert.throws(() => send('remove', { ids: [kiln.id] }), /hammer/);
});
