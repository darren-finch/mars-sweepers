import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flow, receive, statsView } from '../src/sim/flow.js';
import { RECIPES } from '../src/data/factory.js';

function factory(...kinds) {
  const buildings = kinds.map((kind, id) => ({
    id,
    kind,
    region: 0,
    mk: 1,
    recipe: 'auto',
    input: {},
    output: {},
  }));
  const colony = { hub: {}, buildings, belts: [], research: {}, layoutVersion: 0 };
  const world = { biome: [1], centres: [0, 0, 1] };
  const state = { world, colony };
  function connect(from, to, mk = 1, length = 1, filter = null) {
    const line = {
      id: buildings.length + colony.belts.length,
      from,
      to,
      mk,
      filter,
      segments: Array.from({ length }, () => ({})),
    };
    colony.belts.push(line);
    colony.layoutVersion++;
    return line;
  }
  return { state, buildings, colony, connect };
}

function run(state, ticks) {
  for (let i = 0; i < ticks; i++) flow(state);
}

function stock(b, item) {
  return (b.input[item] || 0) + (b.output[item] || 0);
}

function total({ colony }, item) {
  let n = colony.hub[item] || 0;
  for (const b of colony.buildings) n += stock(b, item);
  for (const belt of colony.belts) for (const s of belt.segments) n += s[item] || 0;
  return n;
}

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-7, `${actual} ≠ ${expected}`);

test('every belt grade moves one segment per tick and respects its capacity', () => {
  for (const [i, rate] of [15, 40, 100, 250, 600].entries()) {
    const { state, buildings, connect, colony } = factory('hub', 'crate');
    colony.hub.red = 2000;
    colony.hub.iron = 500;
    const line = connect(0, 1, i + 1, 3, 'red');
    run(state, 3);
    near(stock(buildings[1], 'red'), 0);
    for (const s of line.segments) near(s.red, rate / 10);
    run(state, 10);
    near(stock(buildings[1], 'red'), rate);
    near(total(state, 'red'), 2000);
    assert.equal(colony.hub.iron, 500);
    colony.research.belt = 1;
    run(state, 13);
    near(stock(buildings[1], 'red'), rate * (1 + 0.3 + 1.15));
  }
});

test('split evenly across open belts; keep all stock when one backs up', () => {
  const { state, buildings, connect, colony } = factory('hub', 'splitter', 'crate', 'crate', 'crate');
  colony.hub.red = 300;
  connect(0, 1);
  for (const id of [2, 3, 4]) connect(1, id);
  run(state, 12);
  for (const b of buildings.slice(2)) near(stock(b, 'red'), 5);
  receive(state, buildings[2], { iron: 4995 });
  run(state, 300);
  near(stock(buildings[2], 'red'), 5);
  near(stock(buildings[3], 'red'), stock(buildings[4], 'red'));
  near(total(state, 'red'), 300);
  assert.ok(statsView(state).flags.some(f => f.reason.toLowerCase().includes('blocked')));
});

test('filter, priority and merger route mixed inputs and overflow', () => {
  const { state, buildings, connect, colony } = factory(
    'hub',
    'filter',
    'priority',
    'crate',
    'crate',
    'merger',
    'crate',
  );
  buildings[1].filter = 'iron';
  colony.hub = { red: 10, iron: 40 };
  connect(0, 1, 2);
  connect(1, 2, 2);
  connect(1, 3);
  connect(2, 4);
  connect(2, 5, 2);
  connect(3, 5);
  connect(5, 6, 2);
  run(state, 50);
  near(stock(buildings[4], 'red'), 0);
  near(stock(buildings[4], 'iron'), 15 + 1.5);
  near(stock(buildings[6], 'iron'), 40 - stock(buildings[4], 'iron'));
  near(stock(buildings[6], 'red'), 10);
});

test('drop-offs leave excess and incompatible items in the tank', () => {
  const { state, buildings, connect, colony } = factory('crate', 'silo', 'hub');
  const cargo = { iron: 100, red: 100, frost: 1, brick: 100, wire: 1 };
  receive(state, buildings[0], cargo);
  assert.deepEqual(cargo, { wire: 1 });
  cargo.red = 5000;
  receive(state, buildings[0], cargo);
  assert.deepEqual(cargo, { wire: 1, red: 301 });
  receive(state, buildings[2], cargo);
  assert.deepEqual(colony.hub, { wire: 1, red: 301 });
  const bulk = { red: 99999, iron: 1 };
  buildings[1].mode = 'fill';
  connect(1, 2);
  receive(state, buildings[1], bulk);
  assert.deepEqual(bulk, { iron: 1 });
  run(state, 2);
  near(stock(buildings[1], 'red'), 99999);
  bulk.red = 10;
  receive(state, buildings[1], bulk);
  assert.deepEqual(bulk, { iron: 1, red: 9 });
  run(state, 2);
  assert.ok(colony.hub.red > 301);
});

test('every machine waits for its recipe, then consumes exactly one batch', () => {
  for (const [item, rule] of Object.entries(RECIPES)) {
    const {
      state,
      buildings: [b],
    } = factory(rule.machine);
    Object.assign(b, { recipe: item, input: { ...rule.inputs }, mk: rule.tier });
    const ticks = Math.ceil((rule.seconds * 10) / (1 + 0.5 * (rule.tier - 1)));
    run(state, ticks - 1);
    assert.deepEqual(b.output, {}, item);
    assert.deepEqual(b.input, rule.inputs, item);
    flow(state);
    near(b.output[item], rule.amount);
    for (const key in rule.inputs) near(b.input[key] || 0, 0);
  }
});

test('hub feeds a kiln, saves resume mid-craft and stats cover the last minute', () => {
  const { state, colony, connect } = factory('hub', 'kiln');
  colony.hub = { iron: 100, red: 1000 };
  connect(0, 1, 1, 1, 'red');
  connect(1, 0);
  run(state, 13);
  const copy = JSON.parse(JSON.stringify(state));
  for (const s of [state, copy]) run(s, 600);
  assert.deepEqual(copy, state);
  assert.equal(colony.hub.brick, 30);
  near(total(state, 'red') + total(state, 'brick') * 2, 1000);
  const stats = statsView(state).items;
  const product = stats.find(i => i.id === 'brick'),
    input = stats.find(i => i.id === 'red');
  assert.deepEqual(product.makers, [1]);
  assert.deepEqual(input.users, [1]);
  near(product.made, 30);
  near(input.used, 60);
  assert.ok(product.history.length > 0);
});

test('speed rewards, efficiency cap and storm traps affect real output', () => {
  const {
    state,
    buildings: [kiln, trap],
    colony,
  } = factory('kiln', 'trap');
  colony.research = { machine: 1, efficiency: 10, traps: 1 };
  colony.kilnBonus = colony.machineBonus = true;
  colony.weather = { axis: [0, 0, 1] };
  kiln.input.red = 3;
  run(state, 20);
  near(kiln.output.brick, 1);
  near(kiln.input.red, 1.5);
  near(trap.output.red, 2 * 0.3 * 3 * 1.25);
  run(state, 10);
  near(kiln.output.brick, 2);
});

test('reclaimer expands multi-output ingredients once and recovers half the raw cost', () => {
  const {
    state,
    buildings: [b],
  } = factory('reclaimer');
  b.mk = 2;
  b.input.motor = 1;
  run(state, 99);
  assert.deepEqual(b.output, {});
  flow(state);
  near(b.output.iron, ((4 + 1.5 + 1) * 3) / 2);
  near(stock(b, 'motor'), 0);
});

test('a shared feed does not strand other ingredients behind a full input', () => {
  const {
    state,
    buildings: [, press],
    colony,
    connect,
  } = factory('hub', 'press');
  Object.assign(press, { mk: 2, recipe: 'panel2' });
  Object.assign(colony.hub, { plate: 500, photocell: 120 });
  connect(0, 1, 1, 3);
  connect(1, 0);
  run(state, 300);
  assert.ok(colony.hub.panel2 >= 3);
  near(total(state, 'plate') + 2 * total(state, 'panel2'), 500);
  near(total(state, 'photocell') + total(state, 'panel2'), 120);
});

test('exact minute boundaries include the whole minute, keeping only ten completed minutes', () => {
  const { state } = factory('trap');
  run(state, 6600);
  const red = statsView(state).items.find(i => i.id === 'red');
  near(red.made, 18);
  assert.equal(red.history.length, 10);
  for (const [made, used] of red.history) {
    near(made, 18);
    near(used, 0);
  }
});
