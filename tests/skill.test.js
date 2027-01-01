import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LANDING } from '../src/data/landing.js';
import { CAVE, FLOW } from '../src/data/skill.js';
import { act, begin } from '../src/sim/commands.js';
import { caveArea, equipment } from '../src/sim/kit.js';
import { carried } from '../src/sim/slots.js';
import { generate } from '../src/world/generate.js';
import { neighbours } from '../src/world/grid.js';
import { direction, dot, mix, unit } from '../src/world/surface.js';

const planet = generate(0);
const { hz } = LANDING;

// An open stretch of one kind of dust, far from anything.
const open = (world, biome) =>
  world.biome.findIndex((b, id) => {
    if (id < 12) return false;
    const near = new Set([id, ...neighbours(world, id)]);
    for (const n of [...near]) for (const m of neighbours(world, n)) near.add(m);
    return [...near].every(
      n => world.biome[n] === biome && !world.features[n] && !world.flags[n] && world.remaining[n] === 65535,
    );
  });

function setup({ tool = 0, biome = 1, level = 0 } = {}) {
  const state = begin(structuredClone(planet), null, { testing: true });
  const { world, colony } = state;
  const [p] = state.players;
  colony.level = level;
  if (tool) {
    p.owned.push(tool);
    p.hotbar[p.slot] = tool;
    act(state, { id: 1, type: 'select', slot: p.slot });
  }
  p.backpack = Array(40).fill(null);
  const id = open(world, biome);
  const middle = direction(world, id);
  const north = unit(mix([0, 1, 0], middle, 1, -dot([0, 1, 0], middle)));
  const east = [
    middle[1] * north[2] - middle[2] * north[1],
    middle[2] * north[0] - middle[0] * north[2],
    middle[0] * north[1] - middle[1] * north[0],
  ];
  const at = (x, y) => unit(mix(mix(middle, east, 1, x / world.radius), north, 1, y / world.radius));
  const step = input => act(state, { id: 1, type: 'step', input, ticks: 1 });
  // Put the brush at a spot and sweep there for a tick, as if it had been walked to.
  function sweepAt(x, y, input = { sweep: true }) {
    p.p = at(x, y);
    p.forward = unit(mix(north, p.p, 1, -dot(north, p.p)));
    p.pitch = -1.5;
    p.altitude = p.velocity = 0;
    if (p.tank > 0.5 * equipment(colony, p).tank) {
      p.tank = 0;
      p.cargo = {};
    }
    return step(input);
  }
  function loop(radius, turns = 1, metres = 0.075) {
    const n = Math.ceil((2 * Math.PI * radius * turns) / metres);
    for (let i = 0; i <= n; i++) {
      const a = (i * metres) / radius;
      sweepAt(radius * Math.cos(a), radius * Math.sin(a));
    }
    for (let i = 0; i < 2 * CAVE.every; i++) step({});
  }
  return { state, world, colony, p, id, at, step, sweepAt, loop };
}

test('a loop around a whole region caves in, and every kilogram is accounted for', () => {
  const { state, world, colony, p, id, loop } = setup({ tool: 2 });
  const before = colony.finished;
  loop(7);
  const cave = state.events.find(event => event.type === 'cave');
  assert.ok(cave, 'nothing caved in');
  assert.ok(cave.kg > 100 && cave.kg < 200, `${cave.kg}`);
  assert.equal(world.remaining[id], 0);
  assert.ok(colony.finished > before);
  const waiting = colony.packages.reduce((n, pack) => n + (pack.contents.red || 0), 0);
  const held = (carried(p).red || 0) + waiting;
  assert.ok(Number.isInteger(held));
  assert.ok(Math.abs(held - cave.kg) <= 1.01, `${held} of ${cave.kg}`);
  assert.equal(p.tally.caveIns, 1);
});

test('what the backpack cannot hold waits in a package', () => {
  const { colony, p, loop } = setup({ tool: 2 });
  p.backpack = Array(3).fill(null);
  loop(7);
  assert.equal(carried(p).red >= 30, true);
  assert.ok(colony.packages.at(-1).contents.red > 50);
});

test('a small circle, an open curve and a loop that is too big all leave the dust standing', () => {
  for (const [radius, turns] of [
    [2, 1],
    [4.5, 1],
    [7, 0.8],
    [11, 1],
  ]) {
    const { state, loop } = setup({ tool: 1 });
    loop(radius, turns);
    assert.ok(!state.events.some(event => event.type === 'cave'), `${radius} m, ${turns} turns`);
  }
});

test('each rank brings down a larger patch, and a testing world can switch it off', () => {
  const { colony } = setup();
  const first = caveArea(colony);
  colony.research.cave = 10;
  assert.ok(caveArea(colony) > 2 * first);
  const big = setup({ tool: 1 });
  big.colony.research.cave = 10;
  big.loop(11);
  assert.ok(big.state.events.some(event => event.type === 'cave'));
  const off = setup({ tool: 1 });
  off.colony.without = ['cave'];
  off.loop(7);
  assert.ok(!off.state.events.some(event => event.type === 'cave'));
});

test('dust a brush cannot sweep holds a patch up', () => {
  const { state, world, id, loop } = setup({ tool: 1 });
  world.biome[id] = 2;
  loop(7);
  assert.ok(!state.events.some(event => event.type === 'cave'));
  assert.equal(world.remaining[id] > 50000, true);
});

test('flow builds in a smooth line, faster along a clean edge, and is lost by stopping', () => {
  const run = (rows, seconds) => {
    const { p, sweepAt } = setup({ tool: 2 });
    for (let row = 0; row < rows; row++) {
      p.flow = 0;
      p.stroke = null;
      for (let i = 0; i < seconds * hz; i++) sweepAt(row * 1.4, -9 + (i * 4.5) / hz);
    }
    return p.flow;
  };
  const open = run(1, 3.5);
  const edge = run(2, 3.5);
  assert.ok(open > 0.1 && open < 0.35, `${open}`);
  assert.ok(edge > 1.6 * open, `${edge} along an edge, ${open} in the open`);

  const { p, colony, step, sweepAt } = setup({ tool: 2 });
  const plain = equipment(colony, p).width;
  for (let i = 0; i < 3.5 * hz; i++) sweepAt(0, -9 + (i * 4.5) / hz);
  assert.ok(equipment(colony, p).width > plain);
  const had = p.flow;
  for (let i = 0; i < hz; i++) step({});
  assert.equal(p.flow, had);
  for (let i = 0; i < 6 * hz; i++) step({});
  assert.equal(p.flow, 0);
  assert.equal(equipment(colony, p).width, plain);
  p.flow = 1;
  assert.ok(Math.abs(equipment(colony, p).width / plain - 1 - FLOW.bonus) < 1e-9);
});

test('spinning on the spot is not flow', () => {
  const { p, sweepAt } = setup({ tool: 1 });
  p.flow = 0.8;
  for (let i = 0; i < 3 * hz; i++) sweepAt(0.8 * Math.cos(i / 12), 0.8 * Math.sin(i / 12));
  assert.ok(p.flow < 0.3, `${p.flow}`);
});

test('looking for cave-ins stays within the time a frame has', () => {
  // The smallest brush looks at the finest squares, and the highest rank looks furthest.
  for (const [tool, rank] of [
    [0, 0],
    [3, 11],
  ]) {
    const { colony, loop, p, sweepAt } = setup({ tool });
    colony.research.cave = rank;
    loop(9);
    const times = [];
    for (let i = 0; i < 40 * CAVE.every; i++) {
      p.tank = 0;
      const start = performance.now();
      sweepAt(12 + Math.floor(i / 60) * 0.5, (i % 60) * 0.08);
      times.push(performance.now() - start);
    }
    // One tick in every fifteen holds a look. Take a middling one, as test machines are busy.
    const look = times.sort((a, b) => b - a)[20];
    assert.ok(look < 4, `brush ${tool} at rank ${rank}: ${look} ms`);
  }
});
