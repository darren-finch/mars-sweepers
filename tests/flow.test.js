import { test } from 'node:test';
import assert from 'node:assert/strict';
import { beltView, crateSlots, emptySlots, flow, receive, siteView, statsView } from '../src/sim/flow.js';
import { RECIPES, SLOTS } from '../src/data/factory.js';

function factory(...kinds) {
  const buildings = kinds.map((kind, id) => ({
    id,
    kind,
    region: 0,
    mk: 1,
    recipe: 'auto',
    input: emptySlots(kind),
    output: {},
  }));
  const colony = { hub: {}, buildings, belts: [], research: {}, layoutVersion: 0 };
  const world = { biome: [1], centres: [0, 0, 1] };
  const state = { world, colony };
  function connect(from, to, mk = 1, length = 1, filter = null, slot = 0, port = null) {
    const line = {
      id: buildings.length + colony.belts.length,
      from,
      to,
      mk,
      filter,
      slot,
      port,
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
  return b.input.reduce((n, slot) => n + (slot[item] || 0), b.output[item] || 0);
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
  const shares = buildings.slice(2).map(b => stock(b, 'red'));
  assert.ok(Math.max(...shares) - Math.min(...shares) <= 1.5 + 1e-7);
  near(
    shares.reduce((n, v) => n + v, 0),
    15,
  );
  buildings[2].filterIn = 'red';
  const fill = 5000 - stock(buildings[2], 'red');
  receive(state, buildings[2], { red: fill });
  run(state, 300);
  near(stock(buildings[2], 'red'), 5000);
  assert.ok(Math.abs(stock(buildings[3], 'red') - stock(buildings[4], 'red')) <= 1.5 + 1e-7);
  near(total(state, 'red'), 300 + fill);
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

test('a crate has twenty slots of 250 kg, one kind of goods in each', () => {
  const { state, buildings } = factory('crate');
  const [crate] = buildings;
  const cargo = { iron: 260, red: 10 };
  receive(state, crate, cargo);
  assert.deepEqual(cargo, {});
  assert.deepEqual(crateSlots(crate.output), [
    { item: 'iron', n: 250 },
    { item: 'iron', n: 10 },
    { item: 'red', n: 10 },
  ]);
  // Seventeen free slots, plus the space left beside the first red dust.
  const more = { red: 5000 };
  receive(state, crate, more);
  near(more.red, 5000 - 17 * 250 - 240);
  assert.equal(crateSlots(crate.output).length, 20);
  const rest = { iron: 500, brick: 1 };
  receive(state, crate, rest);
  assert.deepEqual(rest, { iron: 260, brick: 1 });
});

test('crate filters choose what comes in and what leaves on the belt', () => {
  const { state, buildings, connect, colony } = factory('crate', 'hub');
  const [crate] = buildings;
  crate.filterIn = 'red';
  const cargo = { iron: 5, red: 5 };
  receive(state, crate, cargo);
  assert.deepEqual(cargo, { iron: 5 });
  Object.assign(crate, { filterIn: null, filterOut: 'iron' });
  receive(state, crate, cargo);
  connect(0, 1);
  run(state, 30);
  near(colony.hub.iron, 5);
  assert.equal(colony.hub.red, undefined);
  near(crate.output.red, 5);
});

test('a silo holds 100,000 kg of one item; filters and fill first both apply', () => {
  const { state, colony, buildings, connect } = factory('hub', 'silo');
  const [, silo] = buildings;
  silo.filterIn = 'red';
  const wrong = { iron: 5 };
  receive(state, silo, wrong);
  assert.deepEqual(wrong, { iron: 5 });
  silo.filterIn = null;
  const bulk = { red: 99999, iron: 1 };
  silo.mode = 'fill';
  connect(1, 0);
  receive(state, silo, bulk);
  assert.deepEqual(bulk, { iron: 1 });
  run(state, 2);
  near(stock(silo, 'red'), 99999);
  bulk.red = 10;
  receive(state, silo, bulk);
  assert.deepEqual(bulk, { iron: 1, red: 9 });
  silo.filterOut = 'iron';
  run(state, 3);
  assert.equal(colony.hub.red, undefined);
  silo.filterOut = 'red';
  run(state, 3);
  assert.ok(colony.hub.red > 0);
});

test('every machine waits for its recipe, then consumes exactly one batch', () => {
  for (const [item, rule] of Object.entries(RECIPES)) {
    const {
      state,
      buildings: [b],
    } = factory(rule.machine);
    // One ingredient to a slot, in the order the recipe lists them.
    const slots = emptySlots(rule.machine);
    Object.entries(rule.inputs).forEach(([key, n], i) => (slots[i][key] = n));
    const full = structuredClone(slots);
    Object.assign(b, { recipe: item, input: slots, mk: rule.tier });
    const ticks = Math.ceil((rule.seconds * 10) / (1 + 0.5 * (rule.tier - 1)));
    run(state, ticks - 1);
    assert.deepEqual(b.output, {}, item);
    assert.deepEqual(b.input, full, item);
    flow(state);
    near(b.output[item], rule.amount);
    assert.ok(b.input.every(slot => !Object.keys(slot).length));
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
  kiln.input[0].red = 3;
  run(state, 20);
  near(kiln.output.brick, 1);
  near(kiln.input[0].red, 1.5);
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
  b.input[0].motor = 1;
  run(state, 99);
  assert.deepEqual(b.output, {});
  flow(state);
  near(b.output.iron, ((4 + 1.5 + 1) * 3) / 2);
  near(stock(b, 'motor'), 0);
});

test('a panel press keeps leftover ingots and still waits for plates', () => {
  const { state, buildings, colony, connect } = factory('hub', 'press');
  const press = buildings[1];
  Object.assign(press, { mk: 2, recipe: 'panel2' });
  press.input[0].ingot = 22.5;
  press.input[1].photocell = 60;
  const feed = connect(0, null, 1, 3);
  const into = connect(feed.id, 1, 1, 3, null, 0, feed.segments.length - 1);
  feed.segments[0].ingot = 12;
  run(state, 20);
  assert.equal(press.reason, 'Starved of input');
  near(press.input[0].ingot, 22.5);
  assert.equal(press.input[0].plate, undefined);
  assert.ok(into.segments.at(-1).ingot > 0, 'ingots never reached the press input');
  assert.equal(press.output.panel2, undefined);
});

test('each belt only feeds its own slot, and a machine waits until every slot is stocked', () => {
  const { state, buildings, colony, connect } = factory('hub', 'press');
  const [, press] = buildings;
  Object.assign(press, { mk: 2, recipe: 'panel2' });
  Object.assign(colony.hub, { plate: 500, photocell: 120 });
  connect(0, 1, 1, 3);
  run(state, 300);
  near(press.input[0].plate, 60);
  assert.equal(press.input[0].photocell, undefined, 'photocells got into the plate slot');
  assert.equal(press.reason, 'Starved of input');
  connect(0, 1, 1, 3, null, 1);
  connect(1, 0);
  run(state, 300);
  assert.ok(colony.hub.panel2 >= 3);
  near(total(state, 'plate') + 2 * total(state, 'panel2'), 500);
  near(total(state, 'photocell') + total(state, 'panel2'), 120);
});

test('the rocket works makes a satellite from four separate slots', () => {
  assert.deepEqual([SLOTS.kiln, SLOTS.press, SLOTS.assembler, SLOTS.rocket], [1, 2, 3, 4]);
  const { state, buildings, colony, connect } = factory('hub', 'rocket');
  buildings[1].mk = 5;
  Object.assign(colony.hub, { circuit: 6, panel4: 6, core: 2, hydrogen: 20 });
  for (const slot of [0, 1, 2]) connect(0, 1, 1, 2, null, slot);
  run(state, 400);
  assert.equal(buildings[1].reason, 'Starved of input');
  connect(0, 1, 1, 2, null, 3);
  connect(1, 0);
  run(state, 400);
  near(colony.hub.satellite, 1);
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

test('joined belts fill to the last tile when the machine is full or cannot take the goods', () => {
  const { state, buildings, connect, colony } = factory('hub', 'kiln');
  const kiln = buildings[1];
  kiln.recipe = 'brick';
  kiln.input[0].red = 60;
  kiln.output.brick = 1000;
  colony.hub.red = 200;
  const first = connect(0, null, 1, 4);
  const last = connect(first.id, 1, 1, 4, null, 0, first.segments.length - 1);
  run(state, 20);
  assert.ok(
    last.segments.every(part => part.red > 0),
    'the last section stayed empty',
  );
  near(last.segments.at(-1).red, 1.5);
  assert.equal(kiln.input[0].red, 60);
  const wrong = factory('hub', 'kiln');
  const feed = wrong.connect(0, null, 1, 3);
  const into = wrong.connect(feed.id, 1, 1, 3, null, 0, feed.segments.length - 1);
  feed.segments[0].iron = 12;
  run(wrong.state, 20);
  assert.ok(into.segments.at(-1).iron > 0, 'iron never reached the kiln input');
  assert.equal(wrong.buildings[1].input[0].iron, undefined);
});

test('the live report has everything a panel and a look-at line show', () => {
  const { state, buildings, colony } = factory('hopper', 'press', 'crate');
  const [hopper, press, crate] = buildings;
  receive(state, hopper, { red: 420 });
  assert.equal(siteView(colony, hopper).output.red, 420);
  assert.equal(siteView(colony, hopper).input, undefined);
  Object.assign(press, { mk: 2, recipe: 'panel2' });
  press.input[0].plate = 6;
  run(state, 1);
  assert.equal(siteView(colony, press).reason, 'Starved of input');
  press.input[1].photocell = 3;
  run(state, 30);
  const view = siteView(colony, press);
  assert.equal(view.item, 'panel2');
  assert.equal(view.working, true);
  assert.ok(view.progress > 0 && view.progress < 1);
  near(view.perMinute, 60 / (8 / 1.5));
  assert.deepEqual(view.input, press.input);
  receive(state, crate, { iron: 5 });
  assert.deepEqual(siteView(colony, crate).output, { iron: 5 });
});

test('a splitter waits for cargo to arrive, then sends each load to one belt', () => {
  const { state, buildings, connect, colony } = factory('hub', 'splitter', 'crate', 'crate', 'crate');
  colony.hub.red = 1.5;
  const input = connect(0, 1, 1, 8);
  const outputs = [2, 3, 4].map(id => connect(1, id, 1, 4));
  run(state, 7);
  assert.ok(input.segments.some(part => part.red > 0));
  for (const line of outputs)
    assert.equal(
      line.segments.some(part => part.red > 0),
      false,
    );
  for (const b of buildings.slice(2)) near(stock(b, 'red'), 0);
  run(state, 8);
  const loaded = outputs.filter(line => line.segments.some(part => part.red > 0) || false);
  const delivered = buildings.slice(2).filter(b => stock(b, 'red') > 0);
  assert.equal(loaded.length + delivered.length, 1);
  near(total(state, 'red'), 1.5);
});

test('a store fills joined belts to the last tile even when the machine cannot take the goods', () => {
  const { state, buildings, connect, colony } = factory('hub', 'kiln');
  const kiln = buildings[1];
  kiln.recipe = 'brick';
  colony.hub.iron = 80;
  const first = connect(0, null, 1, 4);
  const last = connect(first.id, 1, 1, 4, null, 0, first.segments.length - 1);
  run(state, 30);
  assert.ok(
    last.segments.every(part => part.iron > 0),
    'the last section stayed empty',
  );
  near(last.segments.at(-1).iron, 1.5);
  assert.equal(kiln.input[0].iron, undefined);
  near(total(state, 'iron'), 80);
});

test('a merger sends goods the next machine cannot take to the last tile of its belt', () => {
  const { state, buildings, connect, colony } = factory('hub', 'merger', 'kiln');
  const kiln = buildings[2];
  kiln.recipe = 'brick';
  colony.hub.iron = 80;
  connect(0, 1, 1, 3);
  const out = connect(1, 2, 1, 6);
  run(state, 40);
  assert.ok(
    out.segments.every(part => part.iron > 0),
    'iron stopped in the merger instead of filling the belt',
  );
  near(out.segments.at(-1).iron, 1.5);
  assert.equal(kiln.input[0].iron, undefined);
  near(total(state, 'iron'), 80);
});

test('a merger waits for cargo to arrive before it feeds the output belt', () => {
  const { state, buildings, connect, colony } = factory('hub', 'merger', 'crate');
  colony.hub.red = 1.5;
  const input = connect(0, 1, 1, 8);
  const output = connect(1, 2, 1, 4);
  run(state, 7);
  assert.ok(input.segments.some(part => part.red > 0));
  assert.equal(
    output.segments.some(part => part.red > 0),
    false,
  );
  near(stock(buildings[2], 'red'), 0);
  run(state, 8);
  assert.ok(output.segments.some(part => part.red > 0) || stock(buildings[2], 'red') > 0);
  near(total(state, 'red'), 1.5);
});

test('a belt live report lists the goods on every segment', () => {
  const { colony, connect } = factory('hopper', 'kiln');
  const line = connect(0, 1, 1, 3);
  line.segments[0].red = 4;
  line.segments[2].brick = 2;
  const view = beltView(line);
  assert.equal(view.input, undefined);
  assert.deepEqual(view.output, { red: 4, brick: 2 });
  assert.equal(view.reason, '');
  line.reason = 'Blocked output';
  assert.equal(beltView(line).reason, 'Blocked output');
});

test('the player picks which of three outputs a filter or priority splitter favours', () => {
  for (const lane of [0, 1, 2]) {
    const { state, buildings, connect, colony } = factory('hub', 'filter', 'crate', 'crate', 'crate');
    buildings[1].filter = 'iron';
    buildings[1].lane = lane;
    colony.hub = { red: 30, iron: 30 };
    connect(0, 1, 2);
    for (const port of [0, 1, 2]) connect(1, 2 + port, 1, 1, null, 0, port);
    run(state, 400);
    for (const port of [0, 1, 2]) {
      const crate = buildings[2 + port];
      near(stock(crate, 'iron'), port === lane ? 30 : 0);
      if (port === lane) near(stock(crate, 'red'), 0);
    }
  }
  const { state, buildings, connect, colony } = factory('hub', 'priority', 'crate', 'crate', 'crate');
  buildings[1].lane = 2;
  colony.hub = { red: 10 };
  connect(0, 1);
  for (const port of [0, 1, 2]) connect(1, 2 + port, 1, 1, null, 0, port);
  run(state, 200);
  assert.deepEqual(
    [2, 3, 4].map(i => Math.round(stock(buildings[i], 'red'))),
    [0, 0, 10],
  );
});

