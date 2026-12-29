import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, begin } from '../src/sim/commands.js';
import { inventoryView } from '../src/sim/inventory.js';
import { carried, rackOf } from '../src/sim/slots.js';
import { generate } from '../src/world/generate.js';
import { neighbours } from '../src/world/grid.js';
import { FACTORY } from '../src/data/factory.js';
import { PACKS, STACK } from '../src/data/inventory.js';
import { HAMMER, TOOLS } from '../src/data/kit.js';
import { LANDING } from '../src/data/landing.js';
import { SAVE_VERSION, upgrade } from '../src/save/migrate.js';

const world = generate(0);
const home = world.sites[0].id;
const [a, b, c, d] = neighbours(world, home);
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
  send('equip', { tool: HAMMER, slot: 0 });
  assert.equal(step({ sweep: true }), 0);
  p.backpack.fill({ item: 'gear', n: 1 });
  send('unequip', { slot: 0 });
  assert.deepEqual(rackOf(p), [0, 1, HAMMER]);
  send('equip', { tool: 1, slot: 0 });
  send('equip', { tool: 0, slot: 1 });
  send('equip', { tool: 1, slot: 1 });
  assert.deepEqual(p.hotbar, [0, 1]);
  assert.ok(step({ sweep: true }) > 0);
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
  const { state, p, send, load } = setup();
  assert.throws(() => send('pack'));
  load({ red: 12.4, iron: 3.7, basalt: 0.6 });
  send('pack');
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
  send('pack');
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
  assert.equal(total(carried(p)), TOOLS[0].tank);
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
  send('build', { kind: 'crate', region: a });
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
  assert.throws(() => send('build', { kind: 'crate', region: a }), /hammer/);
  send('equip', { tool: HAMMER });
  send('build', { kind: 'crate', region: a });
  assert.equal(colony.buildings.length, 2);
});

test('a hopper empties every tool tank and the backpack, and keeps what will not fit', () => {
  const { state, p, colony, send, step, load } = builder();
  send('build', { kind: 'hopper', region: a });
  const hopper = colony.buildings.at(-1);
  send('route', { from: hopper.id, to: 1 });
  send('equip', { tool: 0 });
  p.p = [0, 1, 2].map(i => state.world.centres[3 * a + i]);
  p.owned.push(1);
  p.tanks[1] = { cargo: { iron: 4 }, tank: 4 };
  p.backpack[0] = { item: 'red', n: 6 };
  p.backpack[1] = { item: 'gear', n: 2 };
  p.hotbar[1] = { item: 'brick', n: 3 };
  load({ red: 5.5 });
  const stock = { ...colony.hub };
  assert.equal(inventoryView(state, p).action.label, 'Deposit at hopper');
  step({ interact: true });
  assert.equal(p.tank, 0);
  assert.deepEqual(p.tanks, {});
  assert.deepEqual(carried(p), {});
  assert.deepEqual(p.backpack.slice(0, 2), [null, null]);
  for (let i = 0; i < 40; i++) step({}, 3);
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
  send('build', { kind: 'crate', region: a });
  const crate = colony.buildings.at(-1);
  send('equip', { tool: 0 });
  p.p = [0, 1, 2].map(i => state.world.centres[3 * a + i]);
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

test('version 7 packagers become hoppers, with their stock and belts kept', () => {
  const { version, colony } = upgrade({
    version: 7,
    colony: {
      buildings: [
        { id: 1, kind: 'hub', region: home },
        { id: 2, kind: 'packager', region: a, output: { red: 4.2 }, mk: 1 },
      ],
      belts: [{ id: 3, kind: 'belt', from: 2, to: 1, path: [a, home] }],
    },
    players: [
      {
        id: 1,
        p: [0, 0, 1],
        owned: [0],
        tool: 0,
        hotbar: [0, null],
        tanks: {},
        backpack: [],
        packRank: 0,
        beltRank: 0,
      },
    ],
  });
  assert.equal(version, SAVE_VERSION);
  assert.equal(colony.buildings[1].kind, 'hopper');
  assert.deepEqual(colony.buildings[1].output, { red: 4.2 });
  assert.equal(colony.belts[0].from, 2);
});

test('moving a building keeps its id, stock, settings and belts, or changes nothing', () => {
  const { state, colony, send } = builder();
  send('build', { kind: 'kiln', region: a });
  const kiln = colony.buildings.at(-1);
  send('route', { from: 1, to: kiln.id, filter: 'red' });
  send('configure', { target: kiln.id, recipe: 'brick' });
  const [belt] = colony.belts;
  Object.assign(kiln.input, { red: 5 });
  belt.segments[0].red = 1;
  const red = () => colony.hub.red + belt.cost.red;
  const before = red();
  const move = (region, rotation = 0) => send('move', { target: kiln.id, region, rotation });
  const old = structuredClone(colony);
  assert.throws(() => move(home));
  assert.throws(() => send('move', { target: 1, region: c, rotation: 0 }));
  assert.deepEqual(colony, old);

  // A second ring region needs a longer belt. An empty hub cannot pay for it.
  const far = neighbours(state.world, c).find(
    id => id !== home && !neighbours(state.world, home).includes(id) && !state.world.remaining[id],
  );
  const stock = colony.hub.red;
  colony.hub.red = 0;
  assert.throws(() => move(far), /supplies/);
  assert.equal(kiln.region, a);
  assert.deepEqual(belt.path, [home, a]);
  colony.hub.red = stock;
  move(far, 2);
  assert.equal(kiln.region, far);
  assert.equal(kiln.rotation, 2);
  assert.equal(kiln.recipe, 'brick');
  assert.equal(kiln.input.red, 5);
  assert.equal(belt.path.at(-1), far);
  assert.equal(belt.segments.length, belt.path.length - 1);
  assert.equal(
    belt.segments.reduce((n, part) => n + total(part), 0),
    1,
  );
  near(red(), before);
  assert.equal(state.world.flags[a] & 1, 0);
  assert.equal(state.world.flags[far] & 1, 1);
  move(d);
  assert.deepEqual(belt.path, [home, d]);
  near(red(), before);
  send('build', { kind: 'crate', region: b });
  assert.throws(() => move(b), /taken/);
});

function version6(player, colony = {}) {
  return {
    version: 6,
    colony: { packages: [], nextPackage: 1, ...colony },
    players: [
      {
        id: 1,
        p: [0, 0, 1],
        owned: [0, 1],
        packRank: 0,
        beltRank: 0,
        tank: 0,
        cargo: {},
        backpack: {},
        ...player,
      },
    ],
  };
}

test('version 6 bags become capsules, the tank stays with its tool and the hammer joins the hotbar', () => {
  const { version, colony, players } = upgrade(
    version6({
      tool: 1,
      hotbar: [1, null],
      hammer: true,
      tank: 8.5,
      cargo: { red: 8.5 },
      backpack: { red: 23 },
    }),
  );
  const [p] = players;
  assert.equal(version, SAVE_VERSION);
  assert.deepEqual(p.hotbar, [1, HAMMER]);
  assert.equal(p.tool, 1);
  assert.equal(p.tank, 8.5);
  assert.deepEqual(carried(p), { red: 23 });
  assert.equal(p.backpack.length, PACKS[0].slots);
  assert.ok(p.owned.includes(HAMMER));
  assert.ok(!('hammer' in p));
  assert.deepEqual(colony.packages, []);
});

test('version 6 overflow, large bags and dust carried with empty hands all survive', () => {
  const { colony, players } = upgrade(
    version6({
      tool: null,
      hotbar: [null, null],
      hammer: true,
      packRank: 5,
      tank: 6,
      cargo: { red: 6 },
      backpack: { red: 900, gear: 12 },
    }),
  );
  const [p] = players;
  assert.equal(p.packRank, PACKS.length - 1);
  assert.equal(p.backpack.length, PACKS.at(-1).slots);
  assert.equal(p.tool, HAMMER);
  assert.equal(p.tank, 0);
  assert.deepEqual(p.tanks[1], { cargo: { red: 6 }, tank: 6 });
  const [parcel] = colony.packages;
  assert.equal(carried(p).red + (parcel.contents.red || 0), 900);
  assert.equal((carried(p).gear || 0) + (parcel.contents.gear || 0), 12);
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
