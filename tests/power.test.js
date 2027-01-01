import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FACTORY } from '../src/data/factory.js';
import { HAMMER } from '../src/data/kit.js';
import { LANDING } from '../src/data/landing.js';
import { drawOf, LAUNCHER, POWER } from '../src/data/power.js';
import { upgrade } from '../src/save/migrate.js';
import { tickColony } from '../src/sim/colony.js';
import { act, begin } from '../src/sim/commands.js';
import { settle } from '../src/sim/construction.js';
import { topMk } from '../src/sim/layout.js';
import { linkProblem, targetsFor } from '../src/sim/launchers.js';
import {
  capacityOf,
  feedsOf,
  linksAt,
  gridsOf,
  groundMetres,
  powerView,
  sunlight,
} from '../src/sim/power.js';
import { FLAGS, generate } from '../src/world/generate.js';
import { regionAt } from '../src/world/grid.js';
import { cellAt, cellOf, cellPoint, regionOf, siteOf, walk } from '../src/world/lattice.js';
import { direction, unit } from '../src/world/surface.js';

const world = generate(0);
const home = direction(world, world.sites[0].id);

function setup() {
  const s = begin(structuredClone(world));
  s.colony.level = 4;
  s.colony.next = s.colony.nextLocalWeather = Infinity;
  return s;
}
// A place this many metres from another, along one bearing.
function away(from, metres, bearing = 0) {
  const r = metres / world.radius;
  const side = unit([from[2], 0, -from[0]]);
  const up = [
    from[1] * side[2] - from[2] * side[1],
    from[2] * side[0] - from[0] * side[2],
    from[0] * side[1] - from[1] * side[0],
  ];
  const ahead = side.map((n, i) => n * Math.cos(bearing) + up[i] * Math.sin(bearing));
  return from.map((n, i) => n * Math.cos(r) + ahead[i] * Math.sin(r));
}
function put(s, kind, p, mk = 2, extra = {}) {
  const { colony } = s;
  const cell = cellAt(s.world, p);
  const region = regionOf(s.world, cell);
  const b = {
    id: colony.nextId++,
    kind,
    mk,
    cell,
    region,
    regions: [region],
    cells: [cell],
    rotation: 0,
    input: ['smelter', 'press'].includes(kind) ? [{}] : [],
    output: {},
    cost: {},
    planned: false,
    ...extra,
  };
  colony.buildings.push(b);
  colony.layoutVersion++;
  settle(s);
  return b;
}
function run(s, seconds, each) {
  for (let i = 0; i < seconds * LANDING.hz; i++) {
    s.colony.ticks++;
    s.colony.time = s.colony.ticks / LANDING.hz;
    tickColony(s);
    if (i % 30 === 29) each?.(i);
  }
}
// Stop the clock at noon over a place.
function noon(s, p) {
  const bright = [];
  for (let t = 0; t < 2 * LANDING.sol; t++) if (sunlight({ time: t }, p) === 1) bright.push(t);
  const start = bright.find(t => t > 0 && !bright.includes(t - 1));
  s.colony.skyOffset = start + LANDING.sol / 6 - s.colony.ticks / LANDING.hz;
}

test('the hub powers machines within 60 m, and pylons carry it further', () => {
  const s = setup();
  const near = put(s, 'press', away(home, 40)),
    far = put(s, 'press', away(home, 95));
  run(s, 1);
  assert.equal(near.power, 1);
  assert.equal(far.power, 0);
  put(s, 'pylon', away(home, 58));
  run(s, 1);
  assert.equal(far.power, 1, 'one pylon reaches from the hub to the machine');
});

test('a machine with no power stops and says so, and Mk.1 kilns need none', () => {
  const s = setup();
  const lost = put(s, 'smelter', away(home, 150), 2, { input: [{ iron: 60 }] });
  const kiln = put(s, 'kiln', away(home, 170), 1, { input: [{ red: 60 }] });
  run(s, 12);
  assert.equal(lost.reason, 'No power');
  assert.equal(lost.output.ingot, undefined);
  assert.ok(kiln.output.brick > 0);
  assert.equal(drawOf('kiln', 1), 0);
  assert.ok(drawOf('kiln', 2) > 0);
});

test('panels follow the sun at their own place, and storms cut them by 70%', () => {
  const s = setup();
  const far = home.map(n => -n);
  const here = put(s, 'solar', home),
    there = put(s, 'solar', far);
  noon(s, home);
  run(s, 1);
  assert.ok(Math.abs(here.made - POWER.panel[2]) < 0.01, `${here.made} kW at noon`);
  assert.equal(there.made, 0, 'nothing on the night side');
  s.colony.weather = { axis: home, end: Infinity };
  const calm = sunlight({ time: s.colony.time, skyOffset: s.colony.skyOffset }, home);
  assert.ok(Math.abs(sunlight(s.colony, home) - 0.3 * calm) < 1e-9);
});

test('a brownout slows every machine on the grid by the same share', () => {
  const s = setup();
  const machines = [];
  for (let i = 0; i < 8; i++)
    machines.push(put(s, 'smelter', away(home, 30 + 2 * i, i), 2, { input: [{ iron: 60 }] }));
  run(s, 1);
  const wanted = machines.length * drawOf('smelter', 2);
  assert.ok(wanted > POWER.hub);
  for (const b of machines) assert.ok(Math.abs(b.power - POWER.hub / wanted) < 1e-9, `${b.power}`);
  run(s, 6);
  const made = machines.map(b => b.progress + (b.output.ingot || 0));
  assert.ok(
    made.every(n => n > 0 && Math.abs(n - made[0]) < 1e-6),
    'slowed, not stopped',
  );
});

test('batteries fill from spare power, carry a grid through the night and hold no more than they can', () => {
  const s = setup();
  const p = away(home, 300);
  put(s, 'pylon', p);
  const bank = put(s, 'battery', away(p, 8), 5);
  const panel = put(s, 'array', away(p, 14), 5);
  const load = put(s, 'smelter', away(p, 20, 2), 2, { input: [{ iron: 60 }] });
  noon(s, p);
  run(s, 60);
  assert.ok(bank.charge > 0.5 && bank.charge <= capacityOf(s.colony, 5));
  s.colony.skyOffset += LANDING.sol / 2;
  const before = bank.charge;
  load.input[0].iron = 60;
  run(s, 5);
  assert.equal(panel.made, 0);
  assert.equal(load.power, 1);
  assert.ok(bank.charge < before);
  bank.charge = 0;
  run(s, 1);
  assert.equal(load.power, POWER.floor, 'an empty night still trickles');
});

test('a grid of towers around the planet stays powered through a whole sol', () => {
  const s = setup();
  const around = 2 * Math.PI * world.radius;
  const count = Math.ceil(around / 950);
  const machines = [];
  for (let i = 0; i < count; i++) {
    const a = (2 * Math.PI * i) / count;
    const p = [Math.sin(a), 0, Math.cos(a)];
    put(s, 'tower', p, 4);
    for (let k = 0; k < 3; k++) put(s, 'array', away(p, 14 + 5 * k, 1), 4);
    machines.push(put(s, 'smelter', away(p, 25, 4), 2, { input: [{}] }));
  }
  const { of } = gridsOf(s.world, s.colony);
  assert.equal(new Set(machines.map(b => of.get(b.id))).size, 1, 'all one grid');
  let least = 1;
  run(s, LANDING.sol, () => {
    for (const b of machines) {
      b.input[0].iron = 60;
      b.output = {};
      least = Math.min(least, b.power);
    }
  });
  assert.equal(least, 1);
  assert.ok(powerView(s).made > powerView(s).wanted);
});

test('grids are the same however the list is ordered, and split when a pylon goes', () => {
  const s = setup();
  const p = away(home, 400);
  const middle = put(s, 'pylon', away(p, 36));
  put(s, 'pylon', p);
  put(s, 'pylon', away(p, 72));
  put(s, 'solar', away(p, 5, 1));
  const user = put(s, 'press', away(p, 80));
  noon(s, p);
  run(s, 1);
  assert.equal(user.power, 1);
  assert.equal(linksAt(s.world, s.colony, 'press', away(p, 40))[0].b.id, middle.id);
  assert.deepEqual(linksAt(s.world, s.colony, 'press', away(p, 300)), []);
  s.colony.buildings = s.colony.buildings.filter(b => b !== middle);
  s.colony.layoutVersion++;
  run(s, 1);
  assert.equal(user.power, 0);
});

test('pylons and towers may stand over dust, and never shelter it', () => {
  const s = setup();
  s.colony.advancements.push('solar', 'tower');
  Object.assign(s.colony.hub, { iron: 999, wire: 999, frame: 99, circuit: 99, panel2: 99 });
  s.players[0].owned.push(HAMMER);
  act(s, { type: 'equip', id: 1, tool: HAMMER });
  let region = 0;
  for (let metres = 200; !region; metres += 9) {
    const id = regionAt(s.world, ...away(home, metres));
    const flags = FLAGS.large | FLAGS.ruin | FLAGS.colony;
    if (id > 11 && s.world.remaining[id] && !(s.world.flags[id] & flags)) region = id;
  }
  const cell = cellOf(s.world, region);
  act(s, { type: 'build', id: 1, kind: 'pylon', mk: 2, cell });
  assert.equal(s.colony.buildings.at(-1).planned, false);
  assert.ok(!(s.world.flags[region] & FLAGS.building));
  assert.throws(() => act(s, { type: 'build', id: 1, kind: 'solar', mk: 2, cell }), /taken|Finish/);
  assert.throws(() => act(s, { type: 'build', id: 1, kind: 'pylon', mk: 3, cell }), /Unavailable/);
});

test('a static fence without power lets the dust in', () => {
  const s = setup();
  const p = away(home, 500);
  const fence = put(s, 'fence', p, 3);
  assert.ok(s.world.flags[fence.region] & FLAGS.fenced);
  run(s, 1);
  assert.ok(!(s.world.flags[fence.region] & FLAGS.fenced));
  put(s, 'pylon', away(p, 8));
  put(s, 'battery', away(p, 14), 2, { charge: 1 });
  run(s, 1);
  assert.ok(s.world.flags[fence.region] & FLAGS.fenced);
});

/* Launchers */

function pair(s, metres, mk, target = 'receiver', to = 3) {
  const p = away(home, 30);
  const from = put(s, 'launcher', p, mk, { output: { plate: 2 * LAUNCHER.payload[mk] } });
  const end = put(s, target, away(p, metres), to);
  from.link = end.id;
  return [from, end];
}

test('a Mk.5 launcher reaches the far side of the planet', () => {
  const s = setup();
  const far = Math.PI * world.radius - 5;
  const [from, end] = pair(s, far, 5);
  assert.ok(groundMetres(world, cellPoint(world, from.cell), cellPoint(world, end.cell)) > 2000);
  run(s, 3);
  assert.equal(end.output.plate, 1600);
  assert.equal(from.output.plate, undefined);
  assert.equal(s.shots.at(-1).by, from.id);
  assert.equal(linkProblem(s.world, { ...from, mk: 4 }, end)?.includes('reaches 2000 m'), true);
});

test('launchers keep to their rate, slow down in a brownout and stop with no power', () => {
  const s = setup();
  const [from, end] = pair(s, 200, 2);
  const feed = () => (from.output.plate = 200);
  run(s, 60, feed);
  const kg = LAUNCHER.rate[2] * LAUNCHER.payload[2];
  assert.ok(Math.abs(end.output.plate - kg) <= 2 * LAUNCHER.payload[2], `${end.output.plate} of ${kg}`);
  for (let i = 0; i < 8; i++) put(s, 'smelter', away(home, 24 + i, i), 2, { input: [{ iron: 60 }] });
  end.output = {};
  run(s, 60, feed);
  assert.ok(end.output.plate < 0.8 * kg);
  const off = setup();
  const [lost] = pair(off, 200, 2);
  lost.cell = cellAt(off.world, away(home, 260));
  off.colony.layoutVersion++;
  run(off, 1);
  assert.equal(lost.reason, 'No power');
});

test('a small remainder is sent after a wait, and a full receiver loses nothing', () => {
  const s = setup();
  const [from, end] = pair(s, 200, 2);
  from.output = { gear: 7 };
  run(s, LAUNCHER.patience + 2);
  assert.equal(end.output.gear, 7);
  end.output = { gear: FACTORY.receiverCapacity - 50 };
  from.output = { gear: 200 };
  run(s, 5);
  assert.equal(from.reason, 'Receiver full');
  assert.equal(from.output.gear + end.output.gear, FACTORY.receiverCapacity + 150);
});

test('a link goes to a receiver or a catcher hopper in range, by command', () => {
  const s = setup();
  const { colony, players } = s;
  const p = away(home, 30);
  const from = put(s, 'launcher', p),
    good = put(s, 'receiver', away(p, 250)),
    far = put(s, 'receiver', away(p, 700)),
    catcher = put(s, 'hopper', away(p, 100), 3),
    plain = put(s, 'hopper', away(p, 110), 2);
  players[0].owned.push(HAMMER);
  act(s, { type: 'equip', id: 1, tool: HAMMER });
  const link = to => act(s, { type: 'link', id: 1, target: from.id, to });
  link(good.id);
  assert.equal(from.link, good.id);
  link(catcher.id);
  assert.equal(from.link, catcher.id);
  assert.throws(() => link(far.id), /700|70\d m away/);
  assert.throws(() => link(plain.id), /Mk\.3/);
  assert.deepEqual(
    targetsFor(s.world, colony, from).map(t => t.id),
    [catcher.id, good.id],
  );
  act(s, { type: 'remove', id: 1, ids: [catcher.id] });
  assert.equal(from.link, null);
  link(good.id);
  link(null);
  assert.equal(from.link, null);
});

test('launchers past Mk.3 wait for the long-range advancement', () => {
  const { colony } = setup();
  assert.equal(topMk(colony, 'launcher'), 3);
  colony.advancements.push('longRange');
  assert.equal(topMk(colony, 'launcher'), 5);
  assert.equal(topMk(colony, 'pylon'), 2);
});

test('an older factory is given the parts to power itself', () => {
  const s = setup();
  put(s, 'smelter', away(home, 200));
  put(s, 'press', away(home, 210));
  s.version = 11;
  s.colony.hub = {};
  upgrade(s);
  assert.ok(s.colony.advancements.includes('solar'));
  assert.ok(s.colony.hub.panel2 >= 2 && s.colony.hub.iron > 0 && s.colony.hub.wire > 0);
  const fresh = setup();
  fresh.version = 11;
  upgrade(fresh);
  assert.ok(!fresh.colony.advancements.includes('solar'));
});

test('the same colony gives the same power twice', () => {
  const totals = [0, 1].map(() => {
    const s = setup();
    pair(s, 150, 3);
    put(s, 'solar', away(home, 20, 2));
    put(s, 'battery', away(home, 28, 3));
    run(s, 90);
    return JSON.stringify([powerView(s), s.colony.buildings.map(b => [b.power, b.charge, b.output])]);
  });
  assert.equal(totals[0], totals[1]);
});

test('looking at a machine shows what joins it to the grid, and looking at a pylon shows the whole grid', () => {
  const b = (id, kind, mk, metres, extra = {}) => {
    const cell = walk(world, cellOf(world, world.sites[0].id), 0, metres).cell;
    return { id, kind, mk, cell, cells: [cell], region: 0, rotation: 0, input: [], output: {}, ...extra };
  };
  const colony = {
    layoutVersion: 1,
    buildings: [
      b(1, 'hub', 1, 0),
      b(2, 'smelter', 2, 30),
      b(3, 'pylon', 2, 45),
      b(4, 'solar', 2, 60),
      b(5, 'press', 2, 70),
      b(6, 'smelter', 2, 200), // Out of everyone's reach.
      b(7, 'smelter', 2, 40, { planned: true }),
    ],
  };
  const pairs = id =>
    feedsOf(world, colony, id)
      .map(({ a, b }) => [a.id, b.id].sort((x, y) => x - y).join('>'))
      .sort();
  // A machine shows only what it is joined to. The smelter stands between the hub and the pylon.
  assert.deepEqual(pairs(2), ['1>2', '2>3']);
  assert.deepEqual(pairs(5), ['3>5']);
  assert.deepEqual(pairs(3), ['1>2', '2>3', '3>4', '3>5']);
  assert.deepEqual(pairs(4), pairs(3));
  assert.deepEqual(pairs(1), pairs(3));
  assert.deepEqual(pairs(6), []);
  assert.deepEqual(pairs(7), []);
  assert.deepEqual(pairs(99), []);

  // What a new building would join, before it is paid for.
  const at = metres => siteOf(world, b(0, 'pylon', 2, metres));
  const links = (kind, metres, options) =>
    linksAt(world, colony, kind, at(metres), options).map(link => [link.b.id, link.live]);
  assert.deepEqual(links('press', 80), [[3, true]]);
  assert.deepEqual(links('press', 130), []);
  assert.deepEqual(links('pylon', 185), [[6, false]]);
  assert.deepEqual(links('bridge', 45), []);
  // Carried away, the pylon joins nothing, so what it held together is three grids again.
  assert.deepEqual(links('pylon', 50, { moving: 3 }).sort(), [
    [2, true],
    [4, true],
    [5, false],
  ]);
});

test('names are kept plain, and launchers and names take orders from anywhere', () => {
  const s = setup();
  const from = put(s, 'launcher', away(home, 300)),
    to = put(s, 'receiver', away(home, 420)),
    kiln = put(s, 'kiln', away(home, 200));
  // No hammer in hand, and nowhere near.
  const name = (target, text) => act(s, { type: 'name', id: 1, target, text });
  act(s, { type: 'link', id: 1, target: from.id, to: to.id });
  assert.equal(from.link, to.id);
  name(to.id, '  Iron   <b>works</b> & "co" ');
  assert.equal(to.label, 'Iron bworksb co');
  name(to.id, 'Мойка №1, née Überlauf and a good deal more');
  assert.ok([...to.label].length <= 24 && to.label.startsWith('Мойка 1, née'));
  name(to.id, ' <> ');
  assert.equal(to.label, null);
  assert.throws(() => name(to.id, 5), /Type a name/);
  assert.throws(() => name(kiln.id, 'Oven'), /cannot have a name/);
  assert.throws(() => name(999, 'Nobody'));
  // Everything else still needs the hammer.
  assert.throws(() => act(s, { type: 'remove', id: 1, ids: [kiln.id] }), /hammer/);
});
