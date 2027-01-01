import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ACHIEVEMENTS } from '../src/data/achievements.js';
import { LANDING } from '../src/data/landing.js';
import { JETS, KIT, TOOLS, VEHICLES } from '../src/data/kit.js';
import { park } from '../src/sim/fleet.js';
import { generate } from '../src/world/generate.js';
import { neighbours, regionAt } from '../src/world/grid.js';
import { direction, dot, unit } from '../src/world/surface.js';
import { begin, act, aim } from '../src/sim/commands.js';
import { standHeight } from '../src/sim/collide.js';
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
  // Hand the player a tool directly. Taking one from the rack is tested on its own.
  const equip = tool => {
    p.owned.push(tool);
    p.hotbar[p.slot] = tool;
    command('select', { slot: p.slot });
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
    const id = world.biome.findIndex(
      (b, i) => i > 11 && b === tier && !world.features[i] && !world.flags[i] && world.remaining[i],
    );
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

const gap = (world, a, b) => Math.hypot(...a.map((v, i) => v - b[i])) * world.radius;
function fleet(kinds) {
  const game = setup(4);
  const { colony, world } = game;
  kinds.forEach((kind, i) => {
    const vehicle = { id: i + 1, kind, mk: 4, driver: null, tank: 0, cargo: {} };
    colony.vehicles.push(vehicle);
    park(game.state, vehicle);
  });
  const stand = v => {
    game.p.p = unit(v.p.map((n, i) => n + (i === 1 ? (VEHICLES[v.kind].size + 1.5) / world.radius : 0)));
  };
  return { ...game, stand, cars: colony.vehicles };
}

test('bought vehicles take their own pads and never overlap', () => {
  const { p, world, colony, command, cars, visit } = fleet(['hauler', 'roller', 'scuttle']);
  visit('landfall');
  Object.assign(colony.hub, { brick: 450, salvage: 10 });
  colony.vehicles.length = 2;
  p.owned.push(3);
  command('advance', { key: 'scuttle' });
  assert.equal(cars.length, 3);
  for (const a of cars)
    for (const b of cars)
      if (a !== b)
        assert.ok(
          gap(world, a.p, b.p) >= VEHICLES[a.kind].size + VEHICLES[b.kind].size,
          `${a.kind} on ${b.kind}`,
        );
});

test('recall brings a vehicle back with its dust, uses a free pad and refuses one with a driver', () => {
  const { p, world, command, visit, step, stand, cars } = fleet(['hauler', 'roller']);
  const [hauler, roller] = cars;
  const drive = vehicle => command('drive', { vehicle });
  assert.throws(() => drive(hauler.id), /Walk up/);
  stand(hauler);
  drive(hauler.id);
  assert.throws(() => command('recallVehicle', { vehicle: hauler.id }), /driving/);
  visit('dust');
  step({ move: 1 }, 30);
  assert.ok(hauler.tank > 0);
  const { tank } = hauler;
  drive(null);
  assert.ok(gap(world, hauler.p, p.p) > VEHICLES.hauler.size, 'the driver is standing inside the vehicle');
  assert.throws(() => command('recallVehicle', { vehicle: hauler.id }), /Landfall/);
  // Leave the roller across the hauler's old pad.
  visit('landfall');
  stand(roller);
  drive(roller.id);
  drive(null);
  visit('landfall');
  command('recallVehicle', { vehicle: hauler.id });
  assert.equal(hauler.tank, tank);
  assert.ok(gap(world, hauler.p, roller.p) >= VEHICLES.hauler.size + VEHICLES.roller.size);
  assert.throws(() => command('recallVehicle', { vehicle: 99 }));
});

test('vehicles use their own tank, one driver, automatic brushes and travel mode', () => {
  const { p, colony, command, visit, step, world, stand, cars } = fleet(['scuttle']);
  const [car] = cars;
  car.mk = 1;
  const drive = vehicle => command('drive', { vehicle });
  stand(car);
  car.driver = 2;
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

test('a parked vehicle is solid', () => {
  const { p, step, world, cars } = fleet(['roller']);
  const [car] = cars;
  p.p = unit(car.p.map((n, i) => n + (i === 1 ? 7 / world.radius : 0)));
  p.forward = [0, -1, 0];
  step({ move: 1 }, 3 * hz);
  assert.ok(gap(world, p.p, car.p) > VEHICLES.roller.size * 0.85);
});

test('a contractor can land on a parked vehicle', () => {
  const { p, step, world, cars } = fleet(['roller']);
  const [car] = cars;
  const roof = VEHICLES.roller.roof;
  p.p = [...car.p];
  p.altitude = roof + 1.2;
  p.velocity = -3;
  step({}, 50);
  assert.ok(Math.abs(p.altitude - roof) < 0.08, `landed at ${p.altitude} m`);
  assert.ok(standHeight(world, p.p) >= roof - 0.01);
});

const metres = (world, a, b) => Math.acos(Math.min(1, dot(a, b))) * world.radius;

test('jump jets climb to their ceiling, steer, run dry and land softly', () => {
  const { p, world, step, visit, colony } = setup(1);
  p.modules.push('jets');
  visit('dust');
  const start = p.p;
  step({ jump: true, holdJump: true }, 4 * hz);
  assert.ok(p.altitude > 17 && p.altitude < JETS.height + 1, `${p.altitude} m up`);
  assert.ok(metres(world, start, p.p) < 0.01, 'climbing alone goes nowhere');
  // Steering in the air is quicker than walking, and works in any direction.
  step({ holdJump: true, strafe: 1 }, hz);
  assert.ok(Math.abs(metres(world, start, p.p) - JETS.air) < 0.1);
  // A full tank does not last for ever.
  let ran = 0;
  while (p.fuel && ran++ < 20 * hz) step({ holdJump: true });
  assert.equal(p.fuel, 0);
  step({ holdJump: true }, hz);
  assert.ok(p.altitude < JETS.height);
  step({}, 12 * hz);
  assert.equal(p.altitude, 0);
  assert.equal(p.fuel, 1);
  // Research goes higher.
  colony.research.jets = 2;
  step({ jump: true, holdJump: true }, 6 * hz);
  assert.ok(p.altitude > JETS.height * 1.25);
});

test('H holds a height, the move keys still work, and H again lets go', () => {
  const { p, world, step, visit } = setup(1);
  p.modules.push('jets');
  visit('dust');
  step({ hover: true });
  assert.equal(p.hovering, false, 'nothing to hover over from the ground');
  step({ jump: true, holdJump: true }, 2 * hz);
  step({ hover: true });
  step({}, hz);
  const { altitude, p: from } = p;
  step({ move: 1 }, 3 * hz);
  assert.ok(p.hovering && Math.abs(p.altitude - altitude) < 0.01, `${altitude} m became ${p.altitude} m`);
  assert.ok(metres(world, from, p.p) > 3 * JETS.air - 0.5);
  assert.ok(p.fuel > 0.5, 'hovering is cheap');
  step({ hover: true });
  step({}, 0.5 * hz);
  assert.ok(!p.hovering && p.altitude < altitude);
  // Falling is never faster than the glide while there is fuel.
  assert.ok(p.velocity >= -JETS.glide);
});

test('a ground pound works from a hover, and nobody lands inside a rock', () => {
  const { p, world, step, visit, equip } = setup(3);
  equip(15); // Big enough to hold a whole region.
  p.modules.push('jets', 'pound');
  visit('dust');
  step({ jump: true, holdJump: true }, 2 * hz);
  step({ hover: true });
  step({ pound: true });
  assert.ok(p.pounding && !p.hovering);
  step({}, 2 * hz);
  assert.ok(!p.altitude && p.tank > 0, 'the landing swept dust');
  const rock = world.features.findIndex((f, i) => f === 2 && world.biome[i] === 1);
  p.p = direction(world, rock);
  Object.assign(p, { altitude: 15, velocity: 0, fuel: 1, hovering: false });
  step({}, 8 * hz);
  const roof = standHeight(world, p.p);
  assert.ok(roof > 1, `rock roof ${roof} m`);
  assert.ok(Math.abs(p.altitude - roof) < 0.08, `landed at ${p.altitude} m, not on the rock`);
  assert.ok(metres(world, p.p, direction(world, rock)) < 0.2, 'the landing slid off the rock');
});

test('a ground pound onto a roof or a rock ends there, and leaves you free to walk', () => {
  const { p, world, step } = setup(3);
  p.modules.push('jets', 'pound');
  const rock = world.features.findIndex((f, i) => f === 2 && world.biome[i] === 1);
  for (const spot of [unit([5 / world.radius, 3 / world.radius, 1]), direction(world, rock)]) {
    const roof = standHeight(world, spot);
    assert.ok(roof > 1);
    p.readyAt = {};
    Object.assign(p, { p: spot, altitude: roof + 6, velocity: 0, fuel: 1 });
    p.forward = unit([0, 1, 0].map((v, i) => v - spot[i] * spot[1]));
    step({ pound: true });
    assert.ok(p.pounding);
    step({}, 2 * hz);
    assert.ok(!p.pounding && p.altitude > 1, 'landed on top');
    const from = [...p.p];
    step({ move: 1 }, hz);
    assert.ok(metres(world, p.p, from) > 1, 'free to walk');
  }
});

test('Back to Landfall works from a roof, in the air and at the wheel', () => {
  const { p, colony, world, step, command } = setup(3);
  const home = () => {
    command('home');
    assert.ok(metres(world, p.p, [0, 0, 1]) < 40 && !p.altitude && p.vehicle == null && !p.pounding);
    const from = [...p.p];
    step({ move: 1 }, hz);
    assert.ok(metres(world, p.p, from) > 1);
  };
  Object.assign(p, { p: unit([0.5, 0.5, 1]), altitude: 9, velocity: -3, pounding: true });
  home();
  colony.vehicles = [
    { kind: 'scuttle', id: 1, mk: 1, driver: null, tank: 5, cargo: { red: 5 }, p: p.p, forward: p.forward },
  ];
  command('drive', { vehicle: 1 });
  step({ move: 1 }, 3 * hz);
  const [vehicle] = colony.vehicles;
  home();
  assert.ok(vehicle.driver == null && vehicle.p && vehicle.tank >= 5, 'the vehicle keeps its load');
});

test('the leaf blower icon and help text describe a hopper delivery', async () => {
  const { toolIcon, describeSlot } = await import('../src/ui/icons.js');
  const picture = toolIcon(20);
  assert.match(picture, /#f2b632/);
  assert.match(picture, /#b4481f/);
  assert.doesNotMatch(picture, /M10 4h22l-8 18h-6Z/);
  assert.match(describeSlot(20).help, /hopper or Landfall within 60 m/);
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
  const car = { id: 12, kind: 'roller', mk: 3, driver: null, tank: 0, cargo: {}, p: p.p, forward: p.forward };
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
  const prizes = ACHIEVEMENTS.reduce((n, row) => n + (row.key in colony.earned ? row.salvage : 0), 0);
  assert.equal(colony.hub.salvage, 1 + prizes);
  assert.equal(p.cargo.red, LANDING.kg);
});

// A bomb only goes off within reach of somewhere that takes dust.
const nearHub = (colony, region) =>
  colony.buildings.push({ kind: 'hub', region, site: 1, id: 90, input: {}, output: {} });

test('a large blast completes identically across a mid-flight save', () => {
  const { p, world, colony, step, visit, equip } = setup(4);
  p.specialMk.bomb = 5;
  colony.research.tuning = 6;
  equip(21);
  visit('dust');
  nearHub(colony, regionAt(world, ...aim(world, p)));
  step({ sweep: true });
  step({}, KIT.bombFuse * hz);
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
  // Nowhere in range could take the dust.
  colony.buildings.length = 0;
  step({ sweep: true }, 2 * hz);
  assert.equal(world.remaining[id], 65535);
  assert.equal(p.readyAt?.bomb, undefined);
  nearHub(colony, id);
  step({ sweep: true });
  assert.equal(world.remaining[id], 65535);
  step({}, KIT.bombFuse * hz);
  assert.equal(world.remaining[id], 0);
  assert.equal(world.remaining[other], 65535);
  assert.equal(p.tank, 0);
  assert.ok(colony.hub.red >= LANDING.kg);
  const stock = colony.hub.red;
  step({ sweep: true, move: 1, run: true }, 10 * hz);
  assert.equal(colony.hub.red, stock);
});

test('a vacuum bomb fills the nearest hopper, then ships the rest to the hub', () => {
  const { p, world, colony, visit, step, equip } = setup(1);
  equip(21);
  visit('dust');
  const id = regionAt(world, ...aim(world, p));
  const hopper = { kind: 'hopper', region: id, mk: 1, output: {}, input: {}, id: 99, planned: false };
  colony.buildings.push(hopper);
  nearHub(colony, id);
  step({ sweep: true });
  step({}, KIT.bombFuse * hz);
  assert.equal(world.remaining[id], 0);
  assert.equal(hopper.output.red, 1000);
  assert.ok(colony.hub.red > 0);
  assert.equal(p.shipment.tank, 0);
  step({}, 20 * hz);
  visit('pentagon');
  const next = regionAt(world, ...aim(world, p));
  const before = world.remaining[next];
  nearHub(colony, next);
  step({ sweep: true });
  step({}, KIT.bombFuse * hz);
  assert.ok(before > 0);
  assert.equal(world.remaining[next], 0);
});

test('sonic pulse needs a continuous two-second charge', () => {
  const { p, world, visit, step, equip } = setup(3);
  equip(22);
  visit('dust');
  const id = regionAt(world, ...p.p);
  step({ sweep: true }, hz);
  step({});
  step({ sweep: true }, 2 * hz - 1);
  assert.equal(world.remaining[id], 65535);
  step({ sweep: true });
  assert.ok(world.remaining[id] < 65535);
});
