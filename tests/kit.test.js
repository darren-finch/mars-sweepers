import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LANDING } from '../src/data/landing.js';
import { TOOLS } from '../src/data/kit.js';
import { generate } from '../src/world/generate.js';
import { neighbours, regionAt } from '../src/world/grid.js';
import { direction, dot } from '../src/world/surface.js';
import { begin, act, aim } from '../src/sim/commands.js';
import { equipment } from '../src/sim/kit.js';
import { brush } from '../src/sim/brush.js';

const planet = generate(0);
const hz = LANDING.hz;
function setup(level = 0) {
  const state = begin(structuredClone(planet));
  const {
    world,
    colony,
    players: [p],
  } = state;
  colony.level = level;
  const command = (type, args) => act(state, { id: p.id, type, ...args });
  const step = (input, ticks = 1) => command('step', { input, ticks });
  const visit = label => command('visit', { label });
  const equip = tool => {
    p.owned.push(tool);
    command('equip', { tool });
  };
  return { state, p, world, colony, command, step, visit, equip };
}

test('start with just a toothbrush; tools require ownership and research takes effect immediately', () => {
  const { command, colony, p, equip, world } = setup();
  assert.deepEqual(p.owned, [0]);
  assert.throws(() => command('equip', { tool: 1 }));
  colony.level = 3;
  equip(15);
  Object.assign(colony.research, { speed: 2, width: 1, tank: 3 });
  const kit = equipment(colony, p);
  assert.equal(kit.width, TOOLS[15].width * 1.06);
  assert.equal(kit.tank, 1600 * 1.6);
  assert.equal(kit.rate, 30 * 1.24);
  const distance = Math.acos(dot(p.p, aim(world, p))) * world.radius;
  assert.ok(Math.abs(distance - 25) < 0.001);
});

test('one rate budget per tick, +60% per tier, distinct cargo delivered to the hub', () => {
  const { state, world, colony, p, step, visit, equip } = setup(4);
  equip(19);
  const resources = ['red', 'iron', 'basalt', 'glassSand', 'frost'];
  for (let tier = 1; tier <= 5; tier++) {
    const id = world.biome.findIndex((b, i) => b === tier && !world.features[i] && world.remaining[i]);
    const kg = brush(state, p, direction(world, id));
    const expected = (70 / hz) * (1 + 0.6 * (5 - tier));
    assert.ok(Math.abs(kg - expected) < 0.001, `${tier}: ${kg} vs ${expected}`);
    assert.equal(p.cargo[resources[tier - 1]], kg);
  }
  const load = { ...p.cargo };
  visit('landfall');
  step({ move: 1, run: true }, 2.5 * hz);
  step({ interact: true }, hz);
  assert.equal(p.tank, 0);
  for (const key of resources) assert.equal(colony.hub[key], load[key]);
});

test('module swaps require a hub and spare slot; tether drains while working in range', () => {
  const { p, colony, command, visit, step } = setup(1);
  const slot = module => command('slot', { module });
  assert.throws(() => slot('tether'));
  p.abilities.push('tether', 'jets');
  slot('tether');
  assert.throws(() => slot('jets'));
  visit('dust');
  assert.throws(() => slot('tether'));
  step({ sweep: true });
  assert.ok(p.tank > 0);
  colony.level = 2;
  step({});
  assert.equal(p.tank, 0);
  assert.ok(colony.hub.red > 0);
});

test('vehicles use their own tank, one driver, automatic brushes and travel mode', () => {
  const { p, colony, command, visit, step, world } = setup();
  const car = { id: 32, kind: 'scuttle', mk: 1, driver: 2, tank: 0, cargo: {} };
  colony.vehicles.push(car);
  const drive = vehicle => command('drive', { vehicle });
  assert.throws(() => drive(car.id));
  car.driver = null;
  drive(car.id);
  assert.equal(car.driver, p.id);
  assert.equal(equipment(colony, p).tank, 600);
  assert.deepEqual(aim(world, p), aim(world, p, equipment(colony, p)));
  visit('dust');
  step({ move: 1, run: true }, 5);
  assert.equal(car.tank, 0);
  step({ move: 1 }, 10);
  assert.ok(car.tank > 0 && car.tank === car.cargo.red);
  assert.equal(p.tank, 0);
  drive(null);
  assert.equal(car.driver, null);
  assert.equal(p.vehicle, null);
});

test('hold jump for a single 40 m boost, then land under Mars gravity', () => {
  const { p, world, step, visit } = setup(1);
  p.modules.push('jets');
  visit('dust');
  const start = p.p;
  step({ jump: true, holdJump: true }, 3 * hz);
  assert.equal(p.altitude, 0);
  const distance = Math.acos(dot(start, p.p)) * world.radius;
  assert.ok(Math.abs(distance - 40) < 0.01, `boosted ${distance} m`);
});

test('a blower delivers forward to a hopper, never to a crate or the player tank', () => {
  const { p, colony, world, visit, step, equip } = setup();
  visit('dust');
  equip(20);
  const region = regionAt(world, ...aim(world, p));
  const add = kind => {
    const building = { kind, region, mk: 1, output: {}, input: {}, id: colony.buildings.length + 1 };
    colony.buildings.push(building);
    return building;
  };
  const hopper = add('hopper');
  const crate = add('crate');
  step({ sweep: true, yaw: Math.PI });
  assert.deepEqual(hopper.output, {});
  step({ sweep: true, yaw: Math.PI });
  assert.ok(hopper.output.red > 0);
  assert.deepEqual(crate.output, {});
  assert.equal(p.tank, 0);
});

test('tidy drone cleans the last fifth; heat aura works on foot and with brushes raised', () => {
  const { p, world, colony, command, step, visit, equip } = setup(4);
  equip(16);
  p.modules.push('drone');
  visit('dust');
  const id = regionAt(world, ...p.p);
  world.remaining[id] = 14000;
  step({});
  assert.equal(world.remaining[id], 14000);
  world.remaining[id] = 12000;
  step({});
  assert.equal(world.remaining[id], 0);
  p.modules.push('aura');
  visit('dust');
  assert.ok(step({ move: 1 }) > 0);
  visit('landfall');
  const car = { id: 12, kind: 'roller', mk: 3, driver: null, tank: 0, cargo: {} };
  colony.vehicles.push(car);
  command('drive', { vehicle: car.id });
  visit('dust');
  step({ move: 1, run: true }, 5);
  assert.ok(car.tank > 0);
});

test('ground pound lands, finishes once and awards salvage through the colony', () => {
  const { p, world, colony, visit, step, equip } = setup(2);
  equip(8);
  p.modules.push('pound');
  visit('dust');
  const id = regionAt(world, ...p.p);
  const before = colony.finished;
  step({ jump: true }, 10);
  step({ pound: true }, hz);
  assert.equal(p.altitude, 0);
  assert.equal(world.remaining[id], 0);
  assert.equal(colony.finished, before + 1);
  assert.equal(colony.hub.salvage, 1);
  assert.equal(p.cargo.red, LANDING.kg);
});

test('a large blast completes identically across a mid-flight save', () => {
  const { p, world, colony, step, visit, equip } = setup(4);
  p.specialMk.bomb = 5;
  colony.research.tuning = 6;
  equip(21);
  visit('dust');
  step({ sweep: true });
  assert.ok(p.shipment.pending.length > 0);
  const resumed = begin(structuredClone(world), structuredClone({ colony, players: [p] }));
  step({}, hz);
  act(resumed, { type: 'step', id: p.id, ticks: hz, input: {} });
  assert.equal(p.shipment.pending.length, 0);
  assert.deepEqual(resumed.world.remaining, world.remaining);
  assert.deepEqual(resumed.colony.hub, colony.hub);
  assert.equal(resumed.colony.finished, colony.finished);
});

test('vacuum bomb respects tier, ships directly, and cannot fire while recharging', () => {
  const { p, world, colony, visit, step, equip } = setup(1);
  equip(21);
  visit('dust');
  const id = regionAt(world, ...aim(world, p));
  const [other] = neighbours(world, id);
  world.biome[other] = 3;
  step({ sweep: true });
  assert.equal(world.remaining[id], 0);
  assert.equal(world.remaining[other], 65535);
  assert.equal(p.tank, 0);
  assert.ok(colony.hub.red >= LANDING.kg);
  const stock = colony.hub.red;
  step({ sweep: true, move: 1, run: true }, 10 * hz);
  assert.equal(colony.hub.red, stock);
});

test('sonic pulse needs a continuous two-second charge; recall returns to Landfall once', () => {
  const { p, world, visit, step, equip } = setup(3);
  equip(22);
  p.modules.push('recall');
  visit('dust');
  const id = regionAt(world, ...p.p);
  step({ sweep: true }, hz);
  step({});
  step({ sweep: true }, 2 * hz - 1);
  assert.equal(world.remaining[id], 65535);
  step({ sweep: true });
  assert.ok(world.remaining[id] < 65535);
  step({ recall: true });
  assert.ok(p.p[2] > Math.cos(LANDING.deposit / world.radius));
  visit('dust');
  step({ recall: true });
  assert.equal(regionAt(world, ...p.p), id);
});
