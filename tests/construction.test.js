import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generate } from '../src/world/generate.js';
import { neighbours } from '../src/world/grid.js';
import { direction } from '../src/world/surface.js';
import { begin, act } from '../src/sim/commands.js';
import { buildCost } from '../src/data/factory.js';
import { checkSupply } from '../src/sim/recovery.js';
import { progressView } from '../src/sim/progression.js';
import { LANDING } from '../src/data/landing.js';
import { HAMMER } from '../src/data/kit.js';
import { carried } from '../src/sim/slots.js';
import { deposit } from '../src/sim/colony.js';

const world = generate(0);
function setup() {
  const s = begin(structuredClone(world));
  s.players[0].owned.push(HAMMER);
  act(s, { type: 'equip', id: 1, tool: HAMMER });
  s.colony.advancements.push('logistics', 'kiln', 'crate');
  return s;
}
const run = (s, type, args) => act(s, { type, id: 1, ...args });
const home = world.sites[0].id;
const [a, b, c] = neighbours(world, home);

test('footprints need clean land; plans reserve space but only paid machines work', () => {
  const s = setup();
  const cmd = { kind: 'kiln', region: a };
  s.world.remaining[a] = 1;
  assert.throws(() => run(s, 'build', cmd));
  s.world.remaining[a] = 0;
  run(s, 'build', cmd);
  assert.throws(() => run(s, 'build', cmd));
  const machine = s.colony.buildings.at(-1);
  assert.ok(machine.planned);
  Object.assign(s.colony.hub, buildCost('kiln', 1));
  run(s, 'step', { ticks: 6, input: {} });
  assert.equal(machine.planned, false);
  run(s, 'remove', { ids: [machine.id] });
  for (const [item, n] of Object.entries(buildCost('kiln', 1))) assert.equal(carried(s.players[0])[item], n);
  assert.equal(s.world.flags[a] & 1, 0);
});

test('demolition returns the whole connected line, buffers and goods in transit exactly once', () => {
  const s = setup();
  const { colony } = s;
  colony.hub.red = 500;
  run(s, 'build', { kind: 'kiln', region: a });
  const machine = colony.buildings.at(-1);
  run(s, 'route', { from: 1, to: machine.id, filter: 'red' });
  const line = colony.belts[0];
  assert.deepEqual(line.path, [home, a]);
  line.segments[0].red = 1;
  machine.input.red = 2;
  machine.output.brick = 3;
  run(s, 'remove', { ids: [machine.id, line.id, machine.id] });
  assert.equal(colony.hub.red + carried(s.players[0]).red, 503);
  assert.equal(carried(s.players[0]).brick, 3);
  assert.equal(colony.hub.brick, undefined);
  assert.equal(colony.belts.length, 0);
  assert.equal(colony.buildings.length, 1);
});

test('copy preserves machine settings without duplicating stock; invalid paste is atomic', () => {
  const s = setup();
  const { colony } = s;
  colony.hub.red = 500;
  run(s, 'build', { kind: 'kiln', region: a });
  const machine = colony.buildings.at(-1);
  run(s, 'configure', { target: machine.id, recipe: 'brick' });
  machine.output.brick = 9;
  run(s, 'copy', { ids: [machine.id] });
  run(s, 'paste', { region: b });
  const clone = colony.buildings.at(-1);
  assert.equal(clone.region, b);
  assert.equal(clone.recipe, 'brick');
  assert.notEqual(clone.id, machine.id);
  assert.deepEqual(clone.output, {});
  const before = structuredClone(colony);
  assert.throws(() => run(s, 'paste', { region: home }));
  assert.deepEqual(colony, before);
});

test('belt routing crosses dust on stilts and upgrades an entire run atomically', () => {
  const s = setup();
  const { colony, world: w } = s;
  colony.level = 1;
  colony.hub.red = 500;
  // Use the far edge of the plaza as a second clean island.
  const dest = w.sites[0].regions.at(-1);
  for (const id of neighbours(w, home)) w.remaining[id] = 65535;
  w.flags[a] |= 8;
  run(s, 'build', { kind: 'hopper', region: dest });
  const hopper = colony.buildings.at(-1);
  run(s, 'route', { from: hopper.id, to: 1 });
  const belt = colony.belts[0];
  assert.ok(!belt.path.includes(a));
  assert.ok(belt.path.some(id => w.remaining[id]));
  assert.equal(belt.segments.length, belt.path.length - 1);
  const upgrade = { target: belt.id };
  colony.hub.plate = belt.segments.length - 1;
  assert.throws(() => run(s, 'upgrade', upgrade));
  assert.equal(belt.mk, 1);
  colony.hub.plate++;
  run(s, 'upgrade', upgrade);
  assert.equal(belt.mk, 2);
  assert.equal(colony.hub.plate, 0);
  const red = colony.hub.red;
  colony.hub.iron = 25;
  run(s, 'upgrade', { target: hopper.id });
  assert.equal(colony.hub.red, red);
  assert.equal(colony.hub.iron, 0);
  run(s, 'remove', { ids: [hopper.id] });
  const pack = carried(s.players[0]);
  assert.equal(colony.hub.red + pack.red, 500);
  assert.equal(pack.plate, belt.segments.length);
  assert.equal(pack.iron, 25);
});

test('shortage regrows one patch of red plains, protects buildings and restores project supply', () => {
  const s = setup();
  const { colony, world: w } = s;
  colony.hub.red = 500;
  run(s, 'build', { kind: 'hopper', region: c });
  colony.hub.red = 0;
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
  run(s, 'project', { active: true });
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
  run(s, 'step', { ticks: 30, input: {} });
  assert.equal(p.tank, 0);
  assert.equal(outstanding, 0);
  assert.equal(colony.hub.red, 0);
  assert.equal(progressView(s, p).phase.cost.brick, 6000);
});
