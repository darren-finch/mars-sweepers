import { openShare, patchesOf, regionKg, stripsFor, touch } from '../src/sim/brush.js';
import { coverOf } from '../src/world/cover.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LANDING } from '../src/data/landing.js';
import { ROBOT, ROBOT_PARTS, ROBOTS } from '../src/data/robots.js';
import { compress, restoreState, snapshotState } from '../src/save/pack.js';
import { upgrade } from '../src/save/migrate.js';
import { drift } from '../src/sim/brush.js';
import { tickColony } from '../src/sim/colony.js';
import { act, begin } from '../src/sim/commands.js';
import { settle } from '../src/sim/construction.js';
import { metresBetween, route } from '../src/sim/paths.js';
import { robotSpot, sweepOrder } from '../src/sim/robot-motion.js';
import { addRobot, fleetView, rangeOf, robotReporter, slotsOf, tickRobots } from '../src/sim/robots.js';
import { FLAGS, generate } from '../src/world/generate.js';
import { neighbours } from '../src/world/grid.js';
import { cellOf } from '../src/world/lattice.js';
import { direction, dot } from '../src/world/surface.js';

const world = generate(0);
const home = world.sites[0].id;
const antipode = world.sites.reduce((a, b) =>
  dot(direction(world, b.id), direction(world, home)) < dot(direction(world, a.id), direction(world, home))
    ? b
    : a,
).id;

function setup({ far = false, level = 0 } = {}) {
  const s = begin(structuredClone(world));
  const { colony } = s;
  colony.level = level;
  colony.advancements.push('crumb', 'mop', 'orbital');
  // Only robots move dust in these tests.
  colony.next = colony.nextLocalWeather = Infinity;
  if (far) s.players[0].p = direction(s.world, antipode);
  return s;
}

// Put a finished building down without walking there with a hammer.
function put(s, kind, region = home, mk = 1) {
  const { colony } = s;
  const cell = cellOf(s.world, region);
  const b = {
    id: colony.nextId++,
    kind,
    mk,
    region,
    regions: [region],
    cell,
    cells: [cell],
    rotation: 0,
    input: [],
    output: {},
    cost: {},
    planned: false,
  };
  colony.buildings.push(b);
  colony.layoutVersion++;
  settle(s);
  return b;
}
function add(s, kind, count, mk = ROBOTS[kind].mk) {
  s.colony.fleet[kind] = Math.max(s.colony.fleet[kind], mk);
  return Array.from({ length: count }, () => Object.assign(addRobot(s, kind), { mk }));
}
function run(s, seconds, each) {
  for (let i = 0; i < seconds * LANDING.hz; i++) {
    s.colony.ticks++;
    tickColony(s);
    each?.(i);
  }
}
const mass = stock => Object.values(stock).reduce((a, b) => a + b, 0);
const held = s => s.colony.robots.reduce((n, r) => n + r.tank, 0);

test('one sweep order covers every brush cell once', () => {
  for (const kind in ROBOTS) {
    const order = sweepOrder(kind);
    assert.equal(new Set(order).size, LANDING.maskSize ** 2);
  }
});

test('routes are connected, reach the far side and avoid large rocks', () => {
  const path = route(world, home, antipode);
  assert.equal(path[0], home);
  assert.equal(path.at(-1), antipode);
  for (let i = 1; i < path.length; i++) assert.ok(neighbours(world, path[i - 1]).includes(path[i]));
  let metres = 0;
  for (let i = 1; i < path.length; i++) metres += metresBetween(world, path[i - 1], path[i]);
  assert.ok(metres < 1.45 * Math.PI * world.radius, `${metres} m`);
  const rocks = path.filter(id => world.features[id] === 2).length;
  assert.ok(rocks < path.length * 0.05, `${rocks} rocks`);
  // The same question always gets the same answer.
  assert.deepEqual(route(world, home, antipode), path);
});

test('Crumbs sweep around their dock and every kilogram is accounted for', () => {
  const s = setup({ far: true });
  const dock = put(s, 'dock');
  add(s, 'crumb', 8);
  const before = s.world.remaining.slice();
  run(s, 240);
  let kg = 0;
  for (let id = 0; id < s.world.count; id++)
    kg += ((before[id] - s.world.remaining[id]) / 65535) * LANDING.kg * openShare(s.world, id);
  assert.ok(kg > 1000, `${kg} kg`);
  assert.ok(Math.abs(kg / s.colony.swept - 1) < 0.02, `${kg} kg gone, ${s.colony.swept} kg swept`);
  assert.ok(Math.abs(s.colony.swept - mass(dock.output) - held(s)) < 0.01);
  assert.equal(s.colony.robots.filter(r => r.dock === dock.id).length, 8);
  assert.ok(s.colony.hub.salvage > 0, 'finished regions earn salvage');
  const { radius } = s.world;
  for (let id = 0; id < s.world.count; id++)
    if (s.world.remaining[id] !== before[id])
      assert.ok(metresBetween(s.world, id, dock.region) < ROBOT.radius[1] + 0.01 * radius);
});

test('a dock with a blocked output stops its Crumbs, and an open one lets them carry on', () => {
  const s = setup({ far: true });
  const dock = put(s, 'dock');
  add(s, 'crumb', 8);
  run(s, 900);
  assert.ok(mass(dock.output) <= ROBOT.buffer[1] + 1e-6);
  assert.ok(mass(dock.output) > ROBOT.buffer[1] - 1);
  assert.equal(dock.reason, 'Blocked output');
  assert.ok(s.colony.robots.every(r => r.job.type === 'idle' && r.note === 'The dock is full'));
  const before = s.colony.swept;
  run(s, 60);
  assert.equal(s.colony.swept, before);
  dock.output = {};
  run(s, 120);
  assert.ok(s.colony.swept > before);
});

test('a dock takes only as many Crumbs as it has slots; the rest wait at the hub', () => {
  const s = setup({ far: true });
  const dock = put(s, 'dock');
  add(s, 'crumb', 11);
  run(s, 20);
  const crew = () => s.colony.robots.filter(r => r.dock === dock.id).length;
  assert.equal(crew(), 8);
  assert.equal(s.colony.robots.filter(r => r.note === 'Waiting for a dock').length, 3);
  s.colony.research.docks = 2;
  assert.equal(slotsOf(s.colony, dock), 10);
  run(s, 20);
  assert.equal(crew(), 10);
  // Taking the dock away frees everyone.
  s.colony.buildings.pop();
  s.colony.layoutVersion++;
  run(s, 200);
  assert.equal(crew(), 0);
  assert.equal(held(s), 0);
});

test('nearby and far-away robots do the same work', () => {
  const kg = [false, true].map(far => {
    const s = setup({ far });
    const dock = put(s, 'dock', home, 5);
    add(s, 'crumb', 12);
    run(s, 600, () => {
      dock.output = {};
    });
    return s.colony.swept;
  });
  assert.ok(Math.abs(kg[0] / kg[1] - 1) < 0.1, `near ${kg[0]} kg, far ${kg[1]} kg`);
});

test('a contractor who arrives mid-job sees the strips already swept', () => {
  const s = setup({ far: true });
  // Beyond Landfall's yard, where a region is dust from edge to edge.
  for (const id of s.world.sites[0].regions) s.world.remaining[id] = 0;
  put(s, 'dock');
  const [robot] = add(s, 'crumb', 1);
  while (robot.job.type !== 'sweep') run(s, 0.1);
  run(s, 20);
  const { region } = robot.job;
  assert.equal(s.world.masks.has(region), false);
  s.players[0].p = direction(s.world, region);
  run(s, 0.5);
  const mask = s.world.masks.get(region);
  const covered = coverOf(s.world, region)?.covered;
  const open = mask.filter((_, i) => !covered?.[i]);
  const share = open.reduce((n, v) => n + (v ? 0 : 1), 0) / open.length;
  assert.ok(share > 0.25 && share < 0.45, `${share} swept`);
  const p = robotSpot(s.world, robot, s.colony.ticks);
  assert.ok(Math.acos(Math.min(1, dot(p, direction(s.world, region)))) * s.world.radius < 8);
});

test('a robot with little room goes on where it stopped, instead of over bare ground', () => {
  const s = setup();
  const region = s.world.biome.findIndex(
    (tier, id) => id > 5000 && tier === 1 && !s.world.features[id] && !s.world.flags[id],
  );
  const order = sweepOrder('crumb');
  const mask = touch(s, region);
  for (let n = 0; n < 2000; n++) mask[order[n]] = 0;
  s.world.remaining[region] = Math.round((65535 * (order.length - 2000)) / order.length);
  const [from, to] = stripsFor(s, 'crumb', region, regionKg(s, region), 0.25);
  assert.equal(from, 2000);
  assert.ok(Math.abs(to - from - 0.25 * (order.length - 2000)) < 3);
});

test('no two robots sweep one region, and none sweeps dust above its Mk', () => {
  const s = setup({ far: true, level: 4 });
  put(s, 'dock', home, 5);
  add(s, 'crumb', 24);
  run(s, 200, i => {
    if (i % 60) return;
    const targets = s.colony.robots.map(r => r.target).filter(id => id != null);
    assert.equal(new Set(targets).size, targets.length);
    for (const id of targets) assert.equal(s.world.biome[id], 1);
  });
});

test('a priority beacon calls robots over before nearer work', () => {
  const s = setup({ far: true });
  put(s, 'dock');
  let spot = home;
  while (metresBetween(s.world, spot, home) < 200)
    spot = neighbours(s.world, spot).reduce((a, b) =>
      metresBetween(s.world, a, home) > metresBetween(s.world, b, home) ? a : b,
    );
  put(s, 'beacon', spot);
  const robots = add(s, 'crumb', 6);
  run(s, 30);
  for (const r of robots) assert.ok(metresBetween(s.world, r.target, spot) < ROBOT.beacon + 1);
});

test('idle Crumbs move to a dock with work, or stay when told to', () => {
  const s = setup({ far: true });
  const first = put(s, 'dock');
  for (let id = 0; id < s.world.count; id++)
    if (metresBetween(s.world, id, home) < ROBOT.radius[1] + 20) s.world.remaining[id] = 0;
  let spot = home;
  while (metresBetween(s.world, spot, home) < 500)
    spot = neighbours(s.world, spot).reduce((a, b) =>
      metresBetween(s.world, a, home) > metresBetween(s.world, b, home) ? a : b,
    );
  s.colony.fleetAuto = false;
  const robots = add(s, 'crumb', 4);
  run(s, 30);
  assert.ok(robots.every(r => r.dock === first.id && r.job.type === 'idle'));
  const second = put(s, 'dock', spot);
  run(s, 30);
  assert.ok(robots.every(r => r.dock === first.id));
  act(s, { type: 'moveCrew', id: 1, dock: first.id });
  assert.ok(robots.every(r => r.dock === second.id));
  assert.throws(() => act(s, { type: 'moveCrew', id: 1, dock: first.id }), /No other dock/);
});

test('Mother Mops fire at hoppers Mk.3 and stop when none has room', () => {
  const s = setup({ far: true, level: 2 });
  add(s, 'mop', 2);
  const small = put(s, 'hopper', home, 2);
  run(s, 200);
  assert.equal(mass(small.output), 0);
  assert.ok(held(s) > 0);
  assert.ok(s.colony.robots.every(r => r.note));
  const catcher = put(s, 'hopper', home, 3);
  const before = s.colony.swept;
  run(s, 120, () => {
    catcher.output = {};
  });
  assert.ok(s.colony.swept - before > 2000);
  assert.ok(s.shots.length && s.shots.length <= 80);
  run(s, 400);
  assert.equal(mass(catcher.output), 1000);
  assert.ok(s.colony.robots.every(r => r.tank <= ROBOTS.mop.shot * ROBOT.hold + 1));
  assert.ok(rangeOf(s.colony, { kind: 'mop', mk: 4 }) > rangeOf(s.colony, { kind: 'mop', mk: 3 }));
});

test('a hopper only catches so many capsules a minute', () => {
  const s = setup({ far: true, level: 4 });
  s.colony.advancements.push('crumb');
  const catcher = put(s, 'hopper', home, 3);
  add(s, 'mop', 40, 5);
  let caught = 0;
  run(s, 60, () => {
    catcher.output = {};
  });
  run(s, 60, () => {
    caught += mass(catcher.output);
    catcher.output = {};
  });
  const most = ROBOT.catches[3] * ROBOTS.mop.shot;
  assert.ok(caught > 0.8 * most && caught < 1.15 * most, `${caught} kg`);
});

test('buying has a flat price, and a fleet refits itself as parts arrive', () => {
  const s = setup({ level: 1 });
  const { colony } = s;
  const dock = put(s, 'dock');
  const flowing = () => (dock.output = {});
  const buy = (args = {}) => act(s, { type: 'buyRobot', id: 1, kind: 'crumb', ...args });
  assert.throws(() => buy(), /supplies/);
  Object.assign(colony.hub, { brick: 4000, red: 9000, salvage: 400, gear: 400, plate: 600, wire: 1000 });
  buy();
  const paid = 4000 - colony.hub.brick;
  buy({ count: 10 });
  assert.equal(4000 - colony.hub.brick, 11 * paid);
  assert.throws(() => buy({ count: 0.5 }), /how many/);
  assert.throws(() => act(s, { type: 'buyRobot', id: 1, kind: 'toString' }), /Unlock/);
  act(s, { type: 'upgradeFleet', id: 1, kind: 'crumb' });
  assert.throws(() => act(s, { type: 'upgradeFleet', id: 1, kind: 'crumb' }), /unavailable/);
  colony.hub.gear = 3 * ROBOT_PARTS.crumb[2].gear;
  const mk2 = () => colony.robots.filter(r => r.mk === 2).length;
  run(s, 300, flowing);
  assert.equal(mk2(), 3);
  assert.ok(colony.hub.gear < ROBOT_PARTS.crumb[2].gear);
  colony.hub.gear = 400;
  run(s, 400, flowing);
  assert.equal(mk2(), 11);
  assert.equal(fleetView(s).kinds.crumb.byMk[2], 11);
});

test('a fence keeps storm dust off', () => {
  const s = setup();
  const [id] = neighbours(s.world, home).filter(n => n !== home);
  const outside = s.world.biome.findIndex(
    (tier, n) => n > 12 && metresBetween(s.world, n, home) > 200 && !(s.world.flags[n] & 1),
  );
  s.world.remaining[id] = s.world.remaining[outside] = 30000;
  const fence = put(s, 'fence');
  assert.ok(s.world.flags[id] & FLAGS.fenced);
  drift(s, id, 1);
  drift(s, outside, 1);
  assert.equal(s.world.remaining[id], 30000);
  assert.ok(s.world.remaining[outside] > 30000);
  s.colony.buildings.splice(s.colony.buildings.indexOf(fence), 1);
  settle(s);
  assert.ok(!(s.world.flags[id] & FLAGS.fenced));
});

test('a save in the middle of a job carries on exactly as if nothing happened', async () => {
  const s = setup({ far: true });
  put(s, 'dock');
  add(s, 'crumb', 6);
  run(s, 100);
  const saved = await compress(snapshotState(s));
  const loaded = await restoreState(saved);
  const again = begin(loaded.world, loaded);
  run(s, 200);
  run(again, 200);
  assert.deepEqual(
    JSON.parse(JSON.stringify(again.colony.robots)),
    JSON.parse(JSON.stringify(s.colony.robots)),
  );
  assert.deepEqual(again.world.remaining, s.world.remaining);
});

test('a version 10 save opens with an empty fleet', () => {
  const s = begin(structuredClone(world));
  delete s.colony.robots;
  delete s.colony.fleet;
  delete s.colony.nextRobot;
  s.version = 10;
  upgrade(s);
  assert.deepEqual(s.colony.robots, []);
  assert.equal(s.colony.fleet.crumb, 1);
});

test('a screen hears about a robot once for each job', () => {
  const s = setup();
  put(s, 'dock');
  add(s, 'crumb', 3);
  const report = robotReporter();
  assert.equal(report(s, s.players[0]).near.length, 3);
  assert.equal(report(s, s.players[0]), null);
  s.players[0].p = direction(s.world, antipode);
  assert.equal(report(s, s.players[0]).gone.length, 3);
});

test('robots alone finish every region of red dust on the small planet', () => {
  const s = setup({ far: true });
  const { world: w, colony } = s;
  // Docks all over the red plains, close enough together to overlap.
  const docks = [];
  const reach = Math.cos((0.8 * ROBOT.radius[5]) / w.radius);
  for (let id = 12; id < w.count; id++) {
    if (w.biome[id] !== 1 || w.features[id] || w.flags[id]) continue;
    const p = direction(w, id);
    if (docks.some(q => dot(p, q) > reach)) continue;
    docks.push(p);
    w.remaining[id] = 0;
    put(s, 'dock', id, 5);
  }
  // One quick crew at each dock, working at ten times the usual pace.
  colony.research.robotSpeed = 90;
  colony.research.robotTank = 50;
  for (const b of colony.buildings.filter(b => b.kind === 'dock'))
    for (const r of add(s, 'crumb', 20)) Object.assign(r, { dock: b.id, at: b.region });
  colony.layoutVersion++;
  const red = () => w.biome.reduce((n, tier, id) => n + (tier === 1 && w.remaining[id] ? 1 : 0), 0);
  let left = red();
  for (let minutes = 0; left && minutes < 240; minutes++) {
    for (let i = 0; i < 60 * LANDING.hz; i++) {
      colony.ticks++;
      tickRobots(s);
      if (i % 60 === 0) for (const b of colony.buildings) if (b.kind === 'dock') b.output = {};
    }
    left = red();
  }
  assert.equal(left, 0);
});

test('2,000 Crumbs stay inside the simulation budget', () => {
  const s = setup();
  const spots = [];
  for (let id = 12; spots.length < 90 && id < world.count; id += 7) {
    if (s.world.features[id] || s.world.flags[id] || s.world.biome[id] !== 1) continue;
    if (spots.some(other => metresBetween(s.world, id, other) < 90)) continue;
    spots.push(id);
    put(s, 'dock', id, 5);
  }
  add(s, 'crumb', 2000);
  s.colony.robots.forEach((r, i) => {
    const b = s.colony.buildings[1 + (i % spots.length)];
    Object.assign(r, { dock: b.id, at: b.region });
  });
  s.colony.layoutVersion++;
  run(s, 60);
  const times = [];
  for (let i = 0; i < 1800; i++) {
    s.colony.ticks++;
    const start = performance.now();
    tickColony(s);
    times.push(performance.now() - start);
  }
  times.sort((a, b) => a - b);
  const mean = times.reduce((a, b) => a + b, 0) / times.length;
  assert.ok(mean < 1.5, `${mean} ms a tick on average`);
  assert.ok(
    times[Math.floor(times.length * 0.99)] < 8,
    `${times[Math.floor(times.length * 0.99)]} ms at worst`,
  );
});

test('a robot never jumps, and only drives faster than it sweeps when it is on its way to dust', () => {
  const s = setup();
  put(s, 'dock', home, 5);
  const crew = add(s, 'crumb', 6);
  const last = new Map();
  let most = 0;
  run(s, 400, () => {
    for (const robot of crew) {
      const p = robotSpot(s.world, robot, s.colony.ticks);
      const old = last.get(robot.id);
      if (old) most = Math.max(most, Math.hypot(...p.map((n, k) => n - old[k])) * s.world.radius);
      last.set(robot.id, p);
    }
  });
  // Five metres a second is 8 cm a tick. Corners are cut, so allow a little more.
  assert.ok(most < 0.25, `a Crumb moved ${most.toFixed(2)} m in one tick`);
});

test('a nearly clean region is swept patch by patch, not from end to end', () => {
  const s = setup();
  const region = s.world.biome.findIndex(
    (tier, id) => id > 5000 && tier === 1 && !s.world.features[id] && !s.world.flags[id],
  );
  const order = sweepOrder('crumb');
  const mask = touch(s, region).fill(0);
  for (const from of [600, 4200]) for (let n = 0; n < 60; n++) mask[order[from + n]] = 255;
  s.world.remaining[region] = Math.round((65535 * 120) / order.length);
  const patches = patchesOf(s, 'crumb', region, [600, order.length], 60, 24);
  assert.deepEqual(
    patches.map(({ k0, k1 }) => [k0, k1]),
    [
      [600, 660],
      [4200, 4260],
    ],
  );
});

test('a robot turns round at once when someone else cleans the region it is heading for', () => {
  const s = setup();
  put(s, 'dock');
  const [robot] = add(s, 'crumb', 1);
  while (robot.job.then !== 'sweep' || robot.job.end - s.colony.ticks < 30) run(s, 0.05);
  const goal = robot.target;
  s.world.remaining[goal] = 0;
  const before = robotSpot(s.world, robot, s.colony.ticks);
  run(s, 0.3);
  assert.notEqual(robot.target, goal);
  assert.ok(robot.target === null || s.world.remaining[robot.target] > 0);
  const after = robotSpot(s.world, robot, s.colony.ticks);
  assert.ok(Math.hypot(...after.map((n, k) => n - before[k])) * s.world.radius < 3);
});

test('a dock can be told which dusts to sweep, and its Crumbs go to the nearest of them', () => {
  const s = setup({ far: true, level: 1 });
  const dock = put(s, 'dock');
  const near = id => metresBetween(s.world, id, home);
  // Iron sand on one side of the dock, red dust everywhere else.
  for (let id = 0; id < s.world.count; id++)
    if (near(id) < ROBOT.radius[1]) s.world.biome[id] = direction(s.world, id)[0] > 0.06 ? 2 : 1;
  const robots = add(s, 'crumb', 6, 2);
  run(s, 20);
  assert.ok(robots.every(r => s.world.biome[r.target ?? r.at] === 1));
  const order = tiers => act(s, { type: 'dockDusts', id: 1, dock: dock.id, tiers });
  order([2]);
  run(s, 1);
  // Those on the way turned round at once. Any at work finish the region first.
  for (const r of robots)
    if (r.job.type === 'drive' && r.job.then === 'sweep') assert.equal(s.world.biome[r.target], 2);
  run(s, 150);
  const before = s.world.remaining.slice();
  run(s, 60);
  for (let id = 0; id < s.world.count; id++)
    if (s.world.remaining[id] < before[id]) assert.equal(s.world.biome[id], 2);
  assert.ok(robots.some(r => r.job.type === 'sweep'));
  const [row] = fleetView(s).docks;
  assert.deepEqual(row.dusts, [2]);
  // Both, then all of them, which is the same as never having chosen.
  order([1, 2]);
  assert.deepEqual(dock.dusts, [1, 2]);
  order([1, 2, 3, 4, 5]);
  assert.equal(dock.dusts, null);
  for (const bad of [[], [0], [6], 'red', [1.5]]) assert.throws(() => order(bad), /at least one/);
});

test('Crumbs can be called to a dock, and stay there when the work runs out', () => {
  const s = setup({ far: true });
  const first = put(s, 'dock');
  const robots = add(s, 'crumb', 8);
  run(s, 40);
  let spot = home;
  while (metresBetween(s.world, spot, home) < 120)
    spot = neighbours(s.world, spot).reduce((a, b) =>
      metresBetween(s.world, a, home) > metresBetween(s.world, b, home) ? a : b,
    );
  const second = put(s, 'dock', spot);
  const call = more => act(s, { type: 'bringCrew', id: 1, dock: second.id, from: first.id, ...more });
  call({ count: 3 });
  const crew = dock => robots.filter(r => r.dock === dock.id).length;
  assert.deepEqual([crew(first), crew(second)], [5, 3]);
  const swept = s.colony.swept;
  run(s, 200, () => {
    first.output = {};
    second.output = {};
  });
  assert.ok(s.colony.swept > swept);
  assert.deepEqual([crew(first), crew(second)], [5, 3]);
  // Everything round it is clean now. They wait, until they are told they may leave.
  for (let id = 0; id < s.world.count; id++)
    if (metresBetween(s.world, id, spot) < ROBOT.radius[1] + 20) s.world.remaining[id] = 0;
  run(s, 60);
  assert.equal(crew(second), 3);
  assert.throws(() => call({ from: second.id }), /how many/);
  assert.throws(() => call({ count: 0 }), /how many/);
  call({ count: 50 });
  assert.equal(crew(second), 8);
  assert.throws(() => call({ count: 1 }), /full|no Crumbs/);
});
