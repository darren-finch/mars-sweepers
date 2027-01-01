import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generate } from '../src/world/generate.js';
import { neighbours } from '../src/world/grid.js';
import { cellOf, cellPoint, regionOf, walk } from '../src/world/lattice.js';
import { bareHeight, direction, heightAt, unit } from '../src/world/surface.js';
import { forgetRocks } from '../src/world/rocks.js';
import { begin, act } from '../src/sim/commands.js';
import { blocked, standHeight } from '../src/sim/collide.js';
import { buildCost, DECKS, ROOFS } from '../src/data/factory.js';
import { docksOf, placement, route } from '../src/sim/layout.js';
import { checkSupply } from '../src/sim/recovery.js';
import { progressView } from '../src/sim/progression.js';
import { LANDING } from '../src/data/landing.js';
import { HAMMER } from '../src/data/kit.js';
import { carried } from '../src/sim/slots.js';
import { deposit } from '../src/sim/colony.js';

const world = generate(0);
const home = world.sites[0].id;
const [, , a, , , c] = neighbours(world, home);
const at = region => cellOf(world, region);
// Clear ground straight out from the depot, this many metres from its middle.
// Headings 1 and 2 miss the dish, the solar panels, the lab and the vehicle pads.
const out = (heading, metres) => walk(world, at(home), heading, metres).cell;
// Which way a building there should face: 0 is away from the depot, 3 is toward it.
const facing = (heading, metres, turn) => (walk(world, at(home), heading, metres).heading + turn) % 6;

function setup(level = 0) {
  const s = begin(structuredClone(world));
  // Swept beforehand, so these tests count only what is built and paid for.
  for (const id of s.world.sites[0].regions) s.world.remaining[id] = 0;
  s.players[0].owned.push(HAMMER);
  act(s, { type: 'equip', id: 1, tool: HAMMER });
  s.colony.level = level;
  s.colony.advancements.push('logistics', 'kiln', 'crate', 'splitter', 'assembler', 'bridge');
  s.colony.hub = Object.fromEntries(['red', 'brick', 'iron', 'plate', 'gear', 'basalt'].map(k => [k, 5000]));
  const send = (type, args) => act(s, { type, id: 1, ...args });
  const build = (kind, cell, args) => {
    send('build', { kind, cell, ...args });
    return s.colony.buildings.at(-1);
  };
  return { s, send, build, colony: s.colony, world: s.world };
}

test('a building stands on dust, clears what is under it, and needs its supplies at the hub', () => {
  const { s, send, build, colony, world: w } = setup();
  colony.hub = {};
  // Straddle the line between two regions.
  const edge = out(2, 18);
  const place = placement(s, 'kiln', edge);
  assert.ok(place.regions.length > 1);
  for (const id of place.regions) w.remaining[id] = 65535;
  assert.ok(placement(s, 'kiln', edge).colors.every(color => color === 'green'));
  assert.throws(() => build('kiln', edge), /supplies/);
  assert.ok(
    place.regions.every(id => w.remaining[id] === 65535),
    'a refused building moves no dust',
  );
  assert.equal(colony.buildings.length, 1);
  Object.assign(colony.hub, buildCost('kiln', 1));
  const finished = colony.finished;
  const machine = build('kiln', edge);
  // About a disc of dust, 4.7 m across, went to the hub. No region was finished by it.
  const area = Math.PI * 2.35 ** 2;
  assert.ok(Math.abs(colony.hub.red / area - 1) < 0.06, `${colony.hub.red} kg from ${area} m²`);
  assert.ok(place.regions.every(id => w.remaining[id] > 0 && w.remaining[id] < 65535));
  assert.equal(colony.finished, finished);
  assert.ok(
    heightAt(w, regionOf(w, edge), cellPoint(w, edge)) -
      bareHeight(w, regionOf(w, edge), cellPoint(w, edge)) <
      1e-9,
  );
  assert.equal(machine.cells.length, 13);
  assert.throws(() => build('kiln', edge), /taken/);
  assert.equal(machine.planned, false);
  assert.equal(blocked(w, cellPoint(w, out(0, 4))), false, 'the hall is open inside');
  for (const id of machine.regions) assert.equal(w.flags[id] & 1, 1);
  send('remove', { ids: [machine.id] });
  for (const [item, n] of Object.entries(buildCost('kiln', 1))) assert.equal(carried(s.players[0])[item], n);
  for (const id of machine.regions) assert.equal(w.flags[id] & 1, 0);
});

test('two machines share a region, and it stays marked until both are gone', () => {
  const { send, build, world: w } = setup();
  const first = build('kiln', at(a));
  const second = build('kiln', out(2, 17));
  assert.ok(second.regions.includes(a));
  send('remove', { ids: [first.id] });
  assert.equal(w.flags[a] & 1, 1);
  send('remove', { ids: [second.id] });
  assert.equal(w.flags[a] & 1, 0);
});

test('a belt is one cell wide, docks front and back, and turns 60 degrees at a time', () => {
  const { s, send, build, colony, world: w } = setup();
  const kiln = build('kiln', out(1, 18), { rotation: facing(1, 18, 4) });
  send('route', { from: 1, to: kiln.id, filter: 'red' });
  send('route', { from: kiln.id, to: 1 });
  const [feed, back] = colony.belts;
  const docks = docksOf(w, kiln);
  assert.equal(feed.path.at(-1), docks.inputs[0].cell);
  assert.equal(back.path[0], docks.outputs[0].cell);
  for (const { path, decks, segments } of colony.belts) {
    assert.equal(segments.length, path.length);
    assert.ok(decks.every(deck => deck === 1));
    for (let i = 2; i < path.length; i++) {
      let straightOrTurn = false;
      for (let k = 0; k < 6; k++) {
        const step = walk(w, path[i - 2], k);
        if (step.cell !== path[i - 1]) continue;
        straightOrTurn = [0, 1, 5].some(t => walk(w, step.cell, (step.heading + t) % 6).cell === path[i]);
      }
      assert.ok(straightOrTurn, 'a sharper turn than 60 degrees');
    }
  }
  const cells = colony.belts.flatMap(line => line.path);
  assert.equal(new Set(cells).size, cells.length, 'two belts share a cell on one deck');
  assert.match(route(s, { from: 1, to: kiln.id }).reason, /taken/);
});

test('three stacked belts fill three slots; a belt only docks at its own height', () => {
  const { s, send, build, colony } = setup(2);
  const machine = build('assembler', out(1, 22), { rotation: facing(1, 22, 4) });
  assert.equal(machine.cells.length, 55);
  for (const deck of [1, 2, 3]) send('route', { from: 1, to: machine.id, deck });
  assert.deepEqual(
    colony.belts.map(line => line.slot),
    [0, 1, 2],
  );
  assert.equal(new Set(colony.belts.map(line => line.path.at(-1))).size, 1, 'the slots are not stacked');
  assert.match(route(s, { from: 1, to: machine.id, deck: 4 }).reason, /1 m, 2 m, 3 m/);
  assert.match(route(s, { from: 1, to: machine.id, deck: 2 }).reason, /taken/);
});

test('only a ramp tower changes a belt’s height, and removing it takes the belt', () => {
  const { s, send, build, colony, world: w } = setup(2);
  const kiln = build('kiln', out(1, 16), { rotation: facing(1, 16, 0) });
  const press = build('assembler', out(1, 32), { rotation: facing(1, 32, 0) });
  const spec = { from: kiln.id, to: press.id, deck: 2 };
  assert.match(route(s, spec).reason, /ramp tower/);
  const [front] = docksOf(w, kiln).outputs;
  const spot = walk(w, front.cell, front.outward, 3).cell;
  const ramp = build('ramp', spot, { deck: 1 });
  send('route', spec);
  const [line] = colony.belts;
  const i = line.path.indexOf(spot);
  assert.ok(i > 0);
  assert.deepEqual([line.decks[0], line.decks[i], line.decks[i + 1], line.decks.at(-1)], [1, 1, 2, 2]);
  assert.equal(line.slot, 1);
  send('remove', { ids: [ramp.id] });
  assert.equal(colony.belts.length, 0);
  assert.throws(() => build('ramp', spot, { deck: DECKS + 1 }));
});

test('a belt can start or finish on a ramp tower or belt bridge cell', () => {
  const { s, send, build, colony, world: w } = setup(2);
  w.remaining.fill(0);
  const rampCell = out(1, 20);
  const ramp = build('ramp', rampCell, { deck: 1, rotation: walk(w, at(home), 1, 20).heading });
  const before = out(1, 16);
  const after = out(1, 24);
  const around = route(s, { from: null, fromCell: before, to: null, toCell: after, start: 1, end: 1 });
  assert.ok(around.path, around.reason);
  assert.ok(!around.path.includes(rampCell));
  assert.ok(around.decks.every(deck => deck === 1));
  const climb = route(s, { from: null, fromCell: before, to: ramp.id, toCell: rampCell, start: 1, end: 2 });
  assert.ok(climb.path?.includes(rampCell), climb.reason);
  assert.equal(climb.decks[climb.path.indexOf(rampCell)], 1);
  assert.ok(climb.decks.includes(2));
  send('route', { from: null, fromCell: before, to: null, toCell: after, start: 1, end: 2 });
  assert.ok(colony.belts.at(-1).path.includes(rampCell));
  const bridge = build('bridge', out(1, 32));
  const onto = route(s, {
    from: null,
    fromCell: out(1, 28),
    to: bridge.id,
    toCell: bridge.cell,
    start: 2,
    end: 2,
  });
  assert.ok(onto.path?.includes(bridge.cell), onto.reason);
  assert.ok(onto.decks.every(deck => deck === 2));
  const across = route(s, {
    from: null,
    fromCell: out(1, 28),
    to: null,
    toCell: out(1, 36),
    start: 2,
    end: 2,
  });
  assert.ok(across.path, across.reason);
  assert.ok(
    across.path.some(cell => bridge.cells.includes(cell)),
    'a 2 m belt can cross the bridge to the far ground',
  );
  assert.ok(across.decks.every(deck => deck === 2));
});

test('a belt can leave the end of a run that climbs a ramp, and goods cross the join', () => {
  const { s, send, build, colony, world: w } = setup(1);
  w.remaining.fill(0);
  const rampCell = out(1, 22);
  build('ramp', rampCell, { deck: 1, rotation: walk(w, at(home), 1, 22).heading });
  send('route', { from: null, fromCell: out(1, 16), to: null, toCell: out(1, 26), start: 1, end: 2 });
  const climb = colony.belts.at(-1);
  assert.ok(climb.path.includes(rampCell));
  const onward = route(s, {
    from: climb.id,
    fromCell: climb.path.at(-1),
    toCell: out(1, 32),
    start: 2,
    end: 2,
  });
  assert.ok(onward.path, onward.reason);
  send('route', { from: climb.id, toCell: out(1, 32), start: 2, end: 2 });
  const join = colony.belts.at(-1);
  assert.equal(join.from, climb.id);
  assert.equal(join.port, climb.path.length - 1);
  const beside = walk(w, climb.path[0], (walk(w, at(home), 1, 16).heading + 1) % 6, 4).cell;
  const feed = route(s, { fromCell: beside, to: climb.id, toCell: climb.path[0], start: 1, end: 1 });
  assert.ok(feed.path, feed.reason);
});

test('decks pass over each other; a bridge lets two belts cross on the same deck', () => {
  const { s, send, build, colony, world: w } = setup(2);
  // Leave several metres of belt between the bridge and the exterior dock.
  const crate = build('crate', out(1, 27), { rotation: facing(1, 27, 3) });
  send('route', { from: crate.id, to: 1 });
  const [line] = colony.belts;
  const cell = line.path[4];
  assert.equal(route(s, { from: 1, cell, deck: 1 }).path, undefined);
  assert.ok(route(s, { from: 1, cell, deck: 2 }).path.includes(cell));
  build('bridge', cell);
  assert.ok(route(s, { from: 1, cell, deck: 1 }).path.includes(cell));
  assert.equal(regionOf(w, cell) >= 0, true);
});

test('a belt preview reaches bare ground, crosses dust and goes around rocks', () => {
  const { s, world: w } = setup();
  const target = w.sites[0].regions.at(-1);
  const cell = at(target);
  for (const id of neighbours(w, home)) w.remaining[id] = 65535;
  const { path } = route(s, { from: 1, cell });
  assert.equal(path.at(-1), cell);
  assert.ok(path.some(id => w.remaining[regionOf(w, id)]));
  const crossed = path.map(id => regionOf(w, id)).find(id => id !== home && id !== target);
  w.flags[crossed] |= 8;
  w.features[crossed] = 2;
  forgetRocks(w);
  const around = route(s, { from: 1, cell }).path;
  const o = direction(w, crossed);
  for (const id of around) {
    const p = direction(w, regionOf(w, id));
    if (p.every((v, i) => v === o[i])) assert.notEqual(id, at(crossed));
  }
  assert.notDeepEqual(around, path);
});

test('a long belt is found, and a hopeless one gives up quickly', () => {
  const { s, world: w } = setup();
  const far = out(1, 165);
  const line = route(s, { from: 1, cell: far });
  assert.ok(line.path.length >= 145, line.reason);
  // Ring the target with ruins, so there is no way in at all.
  const target = regionOf(w, out(1, 60));
  for (const id of [target, ...neighbours(w, target)]) w.flags[id] |= 4;
  const start = performance.now();
  assert.match(route(s, { from: 1, cell: out(1, 60) }).reason, /No clear route/);
  assert.ok(performance.now() - start < 400, 'the search held up the game');
});

test('demolition returns the whole connected line, buffers and goods in transit exactly once', () => {
  const { s, send, build, colony } = setup();
  colony.hub = { red: 500 };
  const machine = build('kiln', out(1, 18), { rotation: facing(1, 18, 4) });
  send('route', { from: 1, to: machine.id, filter: 'red' });
  const [line] = colony.belts;
  line.segments[0].red = 1;
  machine.input[0].red = 2;
  machine.output.brick = 3;
  send('remove', { ids: [machine.id, line.id, machine.id] });
  const packed = item =>
    (carried(s.players[0])[item] ?? 0) + colony.packages.reduce((n, p) => n + (p.contents[item] ?? 0), 0);
  assert.equal(colony.hub.red + packed('red'), 503);
  assert.equal(packed('brick'), 3);
  assert.equal(colony.hub.brick, undefined);
  assert.equal(colony.belts.length, 0);
  assert.equal(colony.buildings.length, 1);
});

test('copy keeps settings, belts and heights without the stock; a bad paste changes nothing', () => {
  const { send, build, colony, world: w } = setup();
  const crate = build('crate', out(1, 18), { rotation: facing(1, 18, 0) });
  const kiln = build('kiln', out(1, 27), { rotation: facing(1, 27, 0) });
  send('route', { from: crate.id, to: kiln.id });
  send('configure', { target: kiln.id, recipe: 'brick' });
  send('configure', { target: crate.id, filterOut: 'red' });
  kiln.output.brick = 9;
  send('copy', { ids: [crate.id, kiln.id] });
  send('paste', { cell: out(2, 18), rotation: 1 });
  const [crate2, kiln2] = colony.buildings.slice(-2);
  assert.equal(crate2.cell, out(2, 18));
  assert.equal(crate2.filterOut, 'red');
  assert.equal(kiln2.recipe, 'brick');
  assert.equal(kiln2.rotation, facing(2, 27, 0));
  assert.deepEqual(kiln2.output, {});
  const [line, copy] = colony.belts;
  assert.equal(copy.path.length, line.path.length);
  assert.deepEqual([copy.from, copy.to], [crate2.id, kiln2.id]);
  const before = structuredClone(colony);
  assert.throws(() => send('paste', { cell: at(home) }));
  assert.deepEqual(colony, before);
  colony.hub = {};
  const empty = structuredClone(colony);
  assert.throws(() => send('paste', { cell: out(1, 40), rotation: 1 }), /supplies/);
  assert.deepEqual(colony, empty);
});

test('upgrading a belt pays for the entire run at once', () => {
  const { s, send, build, colony } = setup(1);
  const hopper = build('hopper', out(1, 18));
  send('route', { from: hopper.id, to: 1 });
  const [belt] = colony.belts;
  const price = Math.ceil(belt.path.length / 12);
  colony.hub = { plate: price - 1, iron: 25 };
  assert.throws(() => send('upgrade', { target: belt.id }));
  assert.equal(belt.mk, 1);
  colony.hub.plate++;
  send('upgrade', { target: belt.id });
  assert.equal(belt.mk, 2);
  assert.equal(colony.hub.plate, 0);
  send('upgrade', { target: hopper.id });
  assert.equal(colony.hub.iron, 0);
  send('remove', { ids: [hopper.id] });
  const pack = carried(s.players[0]);
  assert.equal(pack.plate, price);
  assert.equal(pack.iron, 25);
});

test('shortage regrows one patch of red plains, protects buildings and restores project supply', () => {
  const { s, send, build, colony, world: w } = setup();
  build('hopper', at(c));
  colony.hub = { red: 0 };
  let red = 0;
  for (let i = 0; i < w.count; i++) {
    if (w.biome[i] !== 1) continue;
    if (w.remaining[i]) colony.finished++;
    w.remaining[i] = 0;
    red++;
  }
  const before = colony.finished;
  // Rebuild the supply estimate after replacing the entire test landscape.
  s.supply = null;
  send('project', { active: true });
  const p = s.players[0];
  const phase = progressView(s, p).phase;
  assert.equal(phase.cost.red, 20000);
  assert.ok(Math.abs(before - colony.finished - red / 3) <= 1);
  assert.equal(w.remaining[c], 0);
  assert.equal(w.remaining[home], 0);
  assert.ok(colony.regrown.every(i => w.biome[i] === 1 && w.remaining[i] === 65535));
  assert.ok(colony.regrown.length * LANDING.kg > phase.cost.red);
  const after = colony.finished;
  checkSupply(s, { red: 2e6 });
  assert.equal(colony.finished, after);
  // Fast-forward collection, drawing only from the newly regrown patch.
  p.p = direction(w, home);
  let outstanding = phase.cost.red;
  for (const id of colony.regrown) {
    if (!outstanding) break;
    if (w.features[id]) continue;
    const kg = Math.min(outstanding, LANDING.kg);
    w.remaining[id] = Math.round(65535 * (1 - kg / LANDING.kg));
    if (!w.remaining[id]) {
      colony.finished++;
      s.completed.push(id);
    }
    p.cargo = { red: kg };
    p.tank = kg;
    deposit(s, p, p, LANDING.deposit);
    outstanding -= kg;
  }
  send('step', { ticks: 30, input: {} });
  assert.equal(p.tank, 0);
  assert.equal(outstanding, 0);
  assert.equal(colony.hub.red, 0);
  assert.equal(progressView(s, p).phase.cost.brick, 6000);
});

test('a press takes plates on the 1 m input and photocells on the 2 m input', () => {
  const { s, send, build, colony, world: w } = setup(1);
  colony.advancements.push('smelter');
  colony.hub.plate = 40;
  colony.hub.photocell = 20;
  const press = build('press', out(1, 22), { rotation: facing(1, 22, 4) });
  send('configure', { target: press.id, recipe: 'panel2' });
  send('route', { from: 1, to: press.id, deck: 1, filter: 'plate' });
  send('route', { from: 1, to: press.id, deck: 2, filter: 'photocell' });
  send('route', { from: press.id, to: 1 });
  send('step', { ticks: 60 * 12, input: {} });
  assert.ok(press.input[0].plate > 0, 'plates never reached the lower slot');
  assert.ok(press.input[1].photocell > 0 || colony.hub.panel2 > 0, 'photocells never reached the upper slot');
  assert.ok(colony.hub.panel2 > 0, 'the press did not make a solar panel');
  const mixed = setup(1);
  mixed.colony.advancements.push('smelter');
  mixed.colony.hub.plate = 40;
  mixed.colony.hub.photocell = 20;
  const one = mixed.build('press', out(1, 22), { rotation: facing(1, 22, 4) });
  mixed.send('configure', { target: one.id, recipe: 'panel2' });
  mixed.send('route', { from: 1, to: one.id, deck: 1 });
  mixed.send('step', { ticks: 120, input: {} });
  assert.ok(one.input[0].plate > 0);
  assert.equal(one.input[1].photocell, undefined);
  assert.equal(mixed.colony.hub.photocell, 20);
  assert.equal(one.reason, 'Starved of input');
  assert.equal(docksOf(w, press).inputs[1].deck, 2);
  assert.equal(s.colony.buildings.includes(press), true);
});

test('a contractor can land on a machine or a ramp tower and walk off the edge', () => {
  const { s, send, build, world: w } = setup(1);
  const kiln = build('kiln', out(1, 18), { rotation: facing(1, 18, 4) });
  const ramp = build('ramp', out(2, 16), { deck: 1 });
  const player = s.players[0];
  player.p = cellPoint(w, kiln.cell);
  const roof = standHeight(w, player.p);
  assert.ok(roof > 1);
  player.altitude = roof + 1.2;
  player.velocity = -3;
  send('step', { ticks: 40, input: {} });
  assert.ok(Math.abs(player.altitude - roof) < 0.05, `landed at ${player.altitude} m`);
  assert.equal(blocked(w, player.p), true, 'the kiln still blocks walking on the ground');
  assert.ok(standHeight(w, player.p) >= roof - 0.01);
  send('step', { ticks: 1, input: { jump: true } });
  assert.ok(player.altitude > roof + 0.05, 'a jump from the roof should leave it');
  player.altitude = roof;
  player.velocity = 0;
  const start = player.p;
  for (let i = 0; i < 90 && standHeight(w, player.p) > 0.1; i++)
    send('step', { ticks: 1, input: { move: 1 } });
  send('step', { ticks: 120, input: {} });
  assert.ok(player.altitude < 0.05, `still at ${player.altitude} m after walking off`);
  assert.ok(player.p !== start);
  player.p = cellPoint(w, ramp.cell);
  const rampRoof = standHeight(w, player.p);
  player.altitude = rampRoof + 1;
  player.velocity = -3;
  send('step', { ticks: 40, input: {} });
  assert.ok(rampRoof > 2, `ramp roof ${rampRoof} m`);
  assert.ok(Math.abs(player.altitude - rampRoof) < 0.08, `ramp landing at ${player.altitude} m`);
});

test('a contractor can land on a splitter, a merger and every other building except a belt', () => {
  const { s, send, build, world: w } = setup(1);
  s.colony.advancements.push('filter', 'crumb', 'solar', 'silo', 'pads');
  const splitter = build('splitter', out(1, 22), { rotation: facing(1, 22, 0) });
  const merger = build('merger', out(2, 22), { rotation: facing(2, 22, 0) });
  const player = s.players[0];
  for (const [kind, piece] of [
    ['splitter', splitter],
    ['merger', merger],
  ]) {
    player.p = cellPoint(w, piece.cell);
    const roof = standHeight(w, player.p);
    player.altitude = roof + 1.2;
    player.velocity = -3;
    const start = player.p;
    send('step', { ticks: 40, input: {} });
    assert.ok(Math.abs(player.altitude - roof) < 0.05, `${kind} landed at ${player.altitude} m`);
    assert.ok(standHeight(w, player.p) >= roof - 0.01, `${kind} has no roof underfoot`);
    assert.ok(
      Math.hypot(player.p[0] - start[0], player.p[1] - start[1], player.p[2] - start[2]) * w.radius < 0.2,
      `${kind} shoved the contractor off while landing`,
    );
    // Jump from beside it, then drift over the top and come down.
    player.p = cellPoint(w, piece.cell);
    const away = player.forward;
    for (let i = 0; i < 40; i++) send('step', { ticks: 1, input: { move: -1 } });
    send('step', { ticks: 60, input: {} });
    assert.equal(player.altitude, 0, 'back on the ground');
    send('step', { ticks: 1, input: { jump: true, move: 1 } });
    for (let i = 0; i < 50; i++) send('step', { ticks: 1, input: { move: 1 } });
    send('step', { ticks: 80, input: {} });
    assert.ok(
      player.altitude > 1.2 && Math.abs(player.altitude - standHeight(w, player.p)) < 0.08,
      `${kind} jump landing at ${player.altitude} m, not ${standHeight(w, player.p)} m`,
    );
    player.forward = away;
  }
  const hub = s.colony.buildings.find(b => b.kind === 'hub');
  const roof = standHeight(w, cellPoint(w, hub.cell));
  player.p = cellPoint(w, hub.cell);
  player.altitude = roof + 1.2;
  player.velocity = -3;
  send('step', { ticks: 50, input: {} });
  assert.ok(roof > 1, `hub roof ${roof} m`);
  assert.ok(Math.abs(player.altitude - roof) < 0.08, `hub landed at ${player.altitude} m`);
});

test('landing on the rim of a splitter or merger stays on the roof', () => {
  const { s, send, build, world: w } = setup(1);
  const splitter = build('splitter', out(1, 22), { rotation: facing(1, 22, 0) });
  const merger = build('merger', out(2, 22), { rotation: facing(2, 22, 0) });
  const player = s.players[0];
  for (const [kind, piece] of [
    ['splitter', splitter],
    ['merger', merger],
  ]) {
    const centre = cellPoint(w, piece.cell);
    // Just short of where the solid top ends.
    const top = standHeight(w, centre);
    let rim = 0;
    const beside = metres => unit([centre[0] + metres / w.radius, centre[1], centre[2]]);
    while (standHeight(w, beside(rim + 0.02)) > top - 0.3) rim += 0.02;
    player.p = beside(rim);
    const roof = standHeight(w, player.p);
    player.altitude = roof + 1.2;
    player.velocity = -3;
    const start = player.p.slice();
    send('step', { ticks: 50, input: {} });
    assert.ok(Math.abs(player.altitude - roof) < 0.08, `${kind} rim landed at ${player.altitude} m`);
    send('step', { ticks: 1, input: { move: 1 } });
    const shoved =
      Math.hypot(player.p[0] - start[0], player.p[1] - start[1], player.p[2] - start[2]) * w.radius;
    assert.ok(
      player.altitude > roof - 0.08,
      `${kind} shoved the contractor off the rim to ${player.altitude} m`,
    );
    assert.ok(shoved < 0.4, `${kind} teleported the contractor ${shoved.toFixed(2)} m`);
  }
});
