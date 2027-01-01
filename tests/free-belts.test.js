import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HAMMER } from '../src/data/kit.js';
import { generate } from '../src/world/generate.js';
import { cellOf, cellPoint, cellRing, walk } from '../src/world/lattice.js';
import { begin, act } from '../src/sim/commands.js';
import { beltView, flow, receive } from '../src/sim/flow.js';
import { beltClick, aimedMouth, docksOf, endsOf, mouthNear, placement, route } from '../src/sim/layout.js';
import { carried } from '../src/sim/slots.js';

const world = generate(0);
const home = cellOf(world, world.sites[0].id);
const along = metres => walk(world, home, 1, metres);
const apart = (a, b) => Math.hypot(...cellPoint(world, a).map((n, k) => n - cellPoint(world, b)[k]));
const at = (metres, side = 0) => {
  const { cell, heading } = along(metres);
  return side ? walk(world, cell, (heading + (side > 0 ? 1 : 4)) % 6, Math.abs(side)).cell : cell;
};

function setup() {
  const s = begin(structuredClone(world));
  const { colony } = s;
  s.players[0].owned.push(HAMMER);
  const send = (type, args) => act(s, { id: 1, type, ...args });
  send('equip', { tool: HAMMER });
  colony.level = 1;
  colony.advancements.push('logistics', 'splitter', 'filter', 'crate', 'kiln');
  colony.hub = { red: 5000, plate: 100, gear: 100, wire: 100 };
  s.world.remaining.fill(0);
  const build = (kind, metres, side = 0, options = {}) => {
    send('build', { kind, cell: at(metres, side), rotation: along(metres).heading, ...options });
    return colony.buildings.at(-1);
  };
  const line = args => {
    send('route', args);
    return colony.belts.at(-1);
  };
  const run = ticks => {
    for (let i = 0; i < ticks; i++) flow(s);
  };
  const total = key =>
    colony.buildings.reduce((x, b) => x + (b.output[key] ?? 0), 0) +
    colony.belts.reduce((x, b) => x + (beltView(b).output[key] ?? 0), 0);
  return { s, colony, send, build, line, run, total };
}

test('free belts reserve their own deck and reject solid, missing and out-of-range anchors', () => {
  const { s, line } = setup();
  const first = line({ fromCell: at(20), toCell: at(30) });
  assert.deepEqual([first.from, first.to], [null, null]);
  assert.equal(first.path.length, 11);
  const upper = line({ fromCell: at(20), toCell: at(30), deck: 2 });
  assert.deepEqual(upper.path, first.path);
  assert.ok(upper.decks.every(d => d === 2));
  for (const bad of [{ fromCell: home }, { fromCell: at(20) }, {}, { from: 333 }, { fromCell: -1 }])
    assert.ok(route(s, { ...bad, toCell: at(35) }).reason);
  assert.ok(route(s, { fromCell: at(32), toCell: at(35), deck: 5 }).reason);
  assert.ok(route(s, { fromCell: at(32), toCell: at(32) }).reason);
});

test('a hub pad pick fixes the exact mouth; a hall pick still chooses automatically', () => {
  const { s, colony, line } = setup();
  const hub = colony.buildings[0];
  const { inputs, outputs } = docksOf(s.world, hub);
  const fromCell = outputs[1].cell,
    toCell = inputs[1].cell;
  // A run may start on an input. Its goods still travel towards the hub.
  const inward = route(s, { from: 1, fromCell: toCell, toCell: at(30) });
  assert.deepEqual([inward.from, inward.to, inward.path.at(-1)], [null, 1, toCell]);
  assert.ok(route(s, { to: 1, toCell: fromCell, fromCell: at(30) }).reason);
  const a = line({ from: 1, fromCell, toCell: at(28, 5) });
  assert.equal(a.path[0], fromCell);
  assert.equal(endsOf(s.world, colony, a).from, outputs[1].inward);
  assert.ok(route(s, { from: 1, fromCell, toCell: at(35) }).reason);
  const b = line({ fromCell: at(28), to: 1, toCell });
  assert.equal(b.path.at(-1), toCell);
  assert.equal(endsOf(s.world, colony, b).to, inputs[1].inward);
  assert.ok(route(s, { fromCell: at(35), to: 1, toCell }).reason);
  const any = route(s, { from: 1, fromCell: hub.cell, toCell: at(35) });
  assert.ok(any.path && any.path[0] !== fromCell);
});

test('an open line holds its load, then feeds an extension one metre per tick', () => {
  const { colony, build, line, run, total, send } = setup();
  const hopper = build('hopper', 18);
  const crate = build('crate', 44);
  const middle = line({ fromCell: at(27), toCell: at(34) });
  const first = line({ from: hopper.id, to: middle.id });
  hopper.output.iron = 90;
  run(100);
  assert.equal(middle.segments.at(-1).iron, 1.5);
  assert.equal(total('iron'), 90);
  const final = line({ from: middle.id, to: crate.id });
  assert.equal(new Set(colony.belts.flatMap(b => b.path)).size, 23);
  run(final.path.length);
  assert.equal(crate.output.iron, undefined);
  run(1);
  assert.equal(crate.output.iron, 1.5);
  run(100);
  assert.equal(crate.output.iron, 90);
  assert.equal(total('iron'), 90);
  send('remove', { ids: [middle.id] });
  assert.deepEqual(colony.belts, [first, final]);
  assert.equal(first.to, null);
  assert.equal(final.from, null);
});

test('goods climb a ramp and keep moving onto the next belt', () => {
  const { colony, build, line, run } = setup();
  const hopper = build('hopper', 16);
  const crate = build('crate', 44);
  build('ramp', 24, 0, { deck: 1 });
  build('ramp', 34, 0, { deck: 1 });
  const climb = line({ from: hopper.id, toCell: at(28), start: 1, end: 2 });
  assert.ok(climb.path.includes(at(24)));
  const onward = line({ from: climb.id, to: crate.id, start: 2, end: 1 });
  assert.ok(onward.path.includes(at(34)));
  hopper.output.iron = 24;
  run(80);
  assert.ok(crate.output.iron > 0, 'goods never left the ramp');
  assert.equal(onward.from, climb.id);
});

test('a belt only leaves the end of a run and only joins at the start', () => {
  const { s, colony, build, line, run, total } = setup();
  const main = line({ fromCell: at(18), toCell: at(46) });
  assert.match(route(s, { from: main.id, fromCell: at(34), toCell: at(34, 10) }).reason, /end of the run/);
  assert.match(route(s, { fromCell: at(26, -10), to: main.id, toCell: at(26) }).reason, /at its start/);
  const spur = line({ from: main.id, toCell: at(46, 10) });
  const feed = line({ fromCell: at(18, -10), to: main.id });
  assert.ok(cellRing(world, at(46)).includes(spur.path[0]));
  assert.ok(cellRing(world, at(18)).includes(feed.path.at(-1)));
  feed.segments.at(-1).iron = 1;
  run(1);
  assert.equal(main.segments[0].iron, 1);
  const hopper = build('hopper', 18, -10, { rotation: (along(18).heading + 1) % 6 });
  hopper.output.iron = 30;
  run(80);
  assert.ok(beltView(spur).output.iron > 0 && beltView(main).output.iron > 0);
  assert.equal(total('iron'), 31);
});

test('dropping a splitter on a working run preserves the paid cost, cargo and actual ports', () => {
  const { s, colony, line, build, run, total } = setup();
  const hopper = build('hopper', 18);
  const crate = build('crate', 48);
  const branch = build('crate', 32, 13, { rotation: (along(32).heading + 1) % 6 });
  const original = line({ from: hopper.id, to: crate.id });
  const paid = original.cost.red;
  original.segments.forEach(part => (part.iron = 1));
  const loaded = total('iron');
  const preview = placement(s, 'splitter', at(32));
  assert.ok(preview.colors.every(c => c === 'green'));
  const splitter = build('splitter', 32, 0, { rotation: 0 });
  assert.equal(total('iron'), loaded);
  assert.equal(colony.belts.length, 2);
  assert.equal(
    colony.belts.reduce((n, b) => n + (b.cost.red || 0), 0),
    paid,
  );
  assert.ok(colony.belts.every(b => !b.path.some(c => splitter.cells.includes(c))));
  const docks = docksOf(s.world, splitter);
  assert.equal(original.path.at(-1), docks.inputs[0].cell);
  assert.equal(colony.belts[1].path[0], docks.outputs[0].cell);
  line({ from: splitter.id, to: branch.id });
  run(100);
  assert.equal(total('iron'), loaded);
  hopper.output.red = 90;
  run(200);
  assert.equal(crate.output.red, 45);
  assert.equal(branch.output.red, 45);
});

test('a splitter sends a belt from every output, and a merger takes a belt on every input', () => {
  const { s, colony, build, line } = setup();
  const splitter = build('splitter', 28);
  const split = docksOf(s.world, splitter);
  assert.equal(split.outputs.length, 3);
  for (const [port, dock] of split.outputs.entries()) {
    const dest = walk(world, dock.cell, dock.outward, 5).cell;
    const belt = line({ from: splitter.id, fromCell: dock.cell, toCell: dest });
    assert.equal(belt.path[0], dock.cell);
    assert.equal(belt.port, port);
  }
  assert.equal(colony.belts.filter(b => b.from === splitter.id).length, 3);
  assert.ok(route(s, { from: splitter.id, fromCell: splitter.cell, toCell: at(40) }).reason);

  const merger = build('merger', 44);
  const join = docksOf(s.world, merger);
  assert.equal(join.inputs.length, 3);
  for (const dock of join.inputs) {
    const start = walk(world, dock.cell, dock.outward, 5).cell;
    const belt = line({ fromCell: start, to: merger.id, toCell: dock.cell });
    assert.equal(belt.path.at(-1), dock.cell);
  }
  assert.equal(colony.belts.filter(b => b.to === merger.id).length, 3);
  assert.ok(route(s, { fromCell: at(52), to: merger.id, toCell: merger.cell }).reason);
  const out = line({
    from: merger.id,
    fromCell: join.outputs[0].cell,
    toCell: walk(world, join.outputs[0].cell, join.outputs[0].outward, 5).cell,
  });
  assert.equal(out.path[0], join.outputs[0].cell);
});

test('a merger combines two incoming lines without losing stock', () => {
  const { colony, line, build, run, total } = setup();
  const a = build('hopper', 18);
  const b = build('hopper', 32, -12, { rotation: (along(32).heading + 1) % 6 });
  const crate = build('crate', 48);
  const merger = build('merger', 32);
  line({ from: a.id, to: merger.id });
  line({ from: b.id, to: merger.id });
  line({ from: merger.id, to: crate.id });
  a.output.iron = b.output.plate = 90;
  assert.equal(colony.belts.filter(belt => belt.to === merger.id).length, 2);
  run(200);
  assert.equal(total('iron'), 90);
  assert.equal(total('plate'), 90);
  assert.deepEqual(crate.output, { iron: 90, plate: 90 });
});

for (const kind of ['filter', 'priority']) {
  test(`${kind} can replace a running belt on a raised deck without disturbing the lower one`, () => {
    const { colony, build, line, run, total } = setup();
    const lower = line({ fromCell: at(18), toCell: at(42) });
    const upper = line({ fromCell: at(18), toCell: at(42), deck: 2 });
    const snapshot = structuredClone(lower);
    upper.segments[0].iron = 1;
    const junction = build(kind, 30, 0, { deck: 2 });
    assert.deepEqual(lower, snapshot);
    const spur = line({ from: junction.id, toCell: at(30, 9), deck: 2 });
    assert.equal(spur.port, 1);
    run(100);
    const loaded = colony.belts.find(b => beltView(b).output.iron);
    assert.equal(loaded.port, kind === 'filter' ? 1 : 0);
    assert.equal(total('iron'), 1);
  });
}

test('a failed insertion is atomic, and a junction needs supplies before it takes the belt', () => {
  const { s, colony, line, build, send } = setup();
  const belt = line({ fromCell: at(18), toCell: at(44) });
  const paid = belt.cost.red;
  belt.segments.forEach(part => (part.iron = 1));
  const amount = belt.segments.length;
  const stock = { ...colony.hub };
  colony.hub = {};
  const before = structuredClone(colony);
  assert.throws(() => build('splitter', 30, 1), /taken/);
  assert.deepEqual(colony, before);
  assert.throws(() => build('splitter', 30), /supplies/);
  assert.deepEqual(colony, before);
  colony.hub = stock;
  const junction = build('splitter', 30);
  assert.equal(junction.planned, false);
  send('remove', { ids: [junction.id] });
  const recovered = item =>
    (carried(s.players[0])[item] ?? 0) + colony.packages.reduce((sum, p) => sum + (p.contents[item] ?? 0), 0);
  assert.equal(recovered('red'), paid + 12);
  assert.equal(recovered('iron'), amount);
});

test('moving a sender preserves the selected tap, and a resumed joined flow stays deterministic', () => {
  const { s, colony, line, build, send, run } = setup();
  const hopper = build('hopper', 24, -10, { rotation: (along(24).heading + 1) % 6 });
  const main = line({ fromCell: at(18), toCell: at(42) });
  const feed = line({ from: hopper.id, to: main.id });
  const kiln = build('kiln', 54);
  line({ from: main.id, to: kiln.id });
  send('move', { target: hopper.id, cell: at(24, -12), rotation: hopper.rotation });
  assert.equal(main.path[feed.slot], at(18));
  hopper.output = { iron: 5, red: 60 };
  run(20);
  const resumed = { world: s.world, colony: structuredClone(colony) };
  run(100);
  for (let i = 0; i < 100; i++) flow(resumed);
  assert.deepEqual(resumed.colony, colony);
  const iron =
    (hopper.output.iron ?? 0) +
    colony.belts.reduce((n, belt) => n + belt.segments.reduce((m, part) => m + (part.iron ?? 0), 0), 0);
  assert.equal(iron, 5);
  assert.equal(kiln.input[0].iron, undefined);
  assert.ok(kiln.output.brick > 0);
});

test('a receiving belt filter applies before a mixed load enters the connected run', () => {
  const { build, line, run } = setup();
  const hopper = build('hopper', 18);
  const crate = build('crate', 48);
  const first = line({ from: hopper.id, toCell: at(32) });
  line({ from: first.id, to: crate.id, filter: 'iron' });
  hopper.output = { red: 100, iron: 20 };
  run(100);
  assert.deepEqual(crate.output, { iron: 20 });
  assert.deepEqual(hopper.output, { red: 100 });
});

test('a belt can start on an input and finish on an output', () => {
  const { s, colony, build } = setup();
  const hopper = build('hopper', 18);
  const crate = build('crate', 36);
  const input = docksOf(s.world, crate).inputs[0];
  const output = docksOf(s.world, hopper).outputs[0];
  const plan = route(s, {
    from: crate.id,
    fromCell: input.cell,
    to: hopper.id,
    toCell: output.cell,
    start: 1,
    end: 1,
  });
  assert.ok(plan.path, plan.reason);
  const line = (() => {
    act(s, {
      id: 1,
      type: 'route',
      from: crate.id,
      fromCell: input.cell,
      to: hopper.id,
      toCell: output.cell,
      start: 1,
      end: 1,
    });
    return colony.belts.at(-1);
  })();
  assert.equal(line.from, hopper.id);
  assert.equal(line.to, crate.id);
});

test('a crate dropped on a belt splits the run and keeps the cargo', () => {
  const { s, colony, build, line, total } = setup();
  const hopper = build('hopper', 18);
  const crate = build('crate', 48);
  const original = line({ from: hopper.id, to: crate.id });
  original.segments.forEach(part => (part.iron = 1));
  const loaded = total('iron');
  const mid = original.path[Math.floor(original.path.length / 2)];
  const preview = placement(s, 'crate', mid, 0, { deck: 1 });
  assert.ok(preview.splice, preview.colors.join());
  act(s, { id: 1, type: 'build', kind: 'crate', cell: mid, rotation: 0 });
  assert.equal(colony.belts.length, 2);
  assert.equal(total('iron'), loaded);
});

test('a closed conveyor loop advances exactly one metre per tick without losing the load', () => {
  const { line, run, total } = setup();
  const a = line({ fromCell: at(20), toCell: at(38) });
  const b = line({ fromCell: at(38, 8), toCell: at(20, 8) });
  const c = line({ from: a.id, to: b.id });
  const d = line({ from: b.id, to: a.id });
  a.segments[0].red = 1;
  const loop = [a, c, b, d].flatMap(belt => belt.segments);
  for (let i = 1; i <= loop.length * 3; i++) {
    run(1);
    assert.equal(loop[i % loop.length].red, 1);
    assert.equal(total('red'), 1);
  }
});

test('looking at the back of a machine starts a belt at its input', () => {
  const { s, colony, build, send } = setup();
  const kiln = build('kiln', 36);
  const [input] = docksOf(s.world, kiln).inputs;
  const [output] = docksOf(s.world, kiln).outputs;
  // The eye lands on the walls, never on the port a metre outside them.
  const wall = dock =>
    cellPoint(
      world,
      kiln.cells.reduce((a, b) => (apart(b, dock.cell) < apart(a, dock.cell) ? b : a)),
    );
  assert.equal(aimedMouth(s, kiln, wall(input)).which, 'inputs');
  assert.equal(aimedMouth(s, kiln, wall(output)).which, 'outputs');
  assert.equal(
    mouthNear(s, cellPoint(world, input.cell), null, 1).b,
    kiln,
    'so does the ground in front of it',
  );

  // Out to open ground: the far end stays open, and goods run towards the kiln.
  const click = beltClick(s, { from: kiln.id, fromCell: input.cell, start: 1 });
  assert.ok(click.sink && click.dock);
  send('route', { from: kiln.id, fromCell: input.cell, start: 1, toCell: at(20), end: 1 });
  const belt = colony.belts.at(-1);
  assert.deepEqual([belt.from, belt.to], [null, kiln.id]);
  assert.equal(belt.path.at(-1), input.cell);
  assert.equal(
    beltClick(s, { from: kiln.id, fromCell: input.cell, start: 1 }).reason,
    'All inputs are connected.',
  );
});

test('a belt can start on one of Landfall’s inputs', () => {
  const { s, colony, build, send } = setup();
  const hopper = build('hopper', 30);
  const [input] = docksOf(s.world, colony.buildings[0]).inputs;
  const [output] = docksOf(s.world, hopper).outputs;
  send('route', { from: 1, fromCell: input.cell, to: hopper.id, toCell: output.cell, start: 1, end: 1 });
  const belt = colony.belts.at(-1);
  assert.deepEqual([belt.from, belt.to], [hopper.id, 1]);
});

test('a turned belt leaves the way it was pointed', () => {
  const { s } = setup();
  for (let heading = 0; heading < 6; heading++) {
    const { path, reason } = route(s, { fromCell: at(30), toCell: at(44), heading });
    assert.ok(path, reason);
    assert.equal(cellRing(world, path[0]).indexOf(path[1]), heading);
    assert.equal(path.at(-1), at(44));
  }
});

test('a slot never holds two ingredients, and what is left over goes in a package beside the machine', () => {
  const { s, colony, build, send, run } = setup();
  colony.advancements.push('smelter');
  Object.assign(colony.hub, { iron: 500, brick: 500 });
  const press = build('press', 30, 0, { mk: 2 });
  // Half an ingot is not enough for a batch, so plates are turned away until it is cleared out.
  receive(s, press, { ingot: 0.5 }, 0);
  const plates = { plate: 4 };
  receive(s, press, plates, 0);
  assert.deepEqual([press.input[0], plates], [{ ingot: 0.5 }, { plate: 4 }]);
  run(1);
  assert.deepEqual(press.input[0], {});
  assert.deepEqual(colony.packages.at(-1).contents, { ingot: 0.5 });
  receive(s, press, plates, 0);
  assert.deepEqual(press.input[0], { plate: 4 });

  // Making gears now: the plates have to go, and share the package.
  const packages = colony.packages.length;
  send('configure', { target: press.id, recipe: 'gear' });
  assert.deepEqual(press.input[0], {});
  assert.equal(colony.packages.length, packages);
  assert.deepEqual(colony.packages.at(-1).contents, { ingot: 0.5, plate: 4 });
  // The same goods stay when the new recipe takes them too.
  receive(s, press, { ingot: 5 }, 0);
  send('configure', { target: press.id, recipe: 'wire' });
  assert.deepEqual(press.input[0], { ingot: 5 });
});
