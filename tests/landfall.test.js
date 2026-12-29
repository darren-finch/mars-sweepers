import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEPOT, STATIONS } from '../src/data/scenery.js';
import { LANDING } from '../src/data/landing.js';
import { HAMMER } from '../src/data/kit.js';
import { generate } from '../src/world/generate.js';
import { depotDocks } from '../src/world/depot.js';
import { cellPoint, walk } from '../src/world/lattice.js';
import { begin, act } from '../src/sim/commands.js';
import { docksOf, route } from '../src/sim/layout.js';
import { SAVE_VERSION, upgrade } from '../src/save/migrate.js';

const small = generate(0);
for (const size of [0, 1, 2]) {
  test(`planet ${size}: six pairs of accessible exterior docks, no route through the hall`, () => {
    const s = begin(size ? generate(size) : structuredClone(small));
    const { world, colony } = s;
    const hub = colony.buildings[0];
    const { inputs, outputs } = docksOf(world, hub);
    assert.equal(inputs.length, 6);
    assert.equal(outputs.length, 6);
    const used = new Set();
    for (const dock of [...inputs, ...outputs]) {
      const back = walk(world, dock.cell, dock.inward).cell;
      for (const cell of [dock.cell, back]) {
        assert.ok(!used.has(cell));
        used.add(cell);
        const p = cellPoint(world, cell);
        const x = -p[0] * world.radius,
          z = p[1] * world.radius;
        assert.ok(Math.hypot(x, z) > DEPOT.indoors);
        assert.ok(DEPOT.solids.every(o => Math.hypot(x - o.x, z - o.z) > o.r));
      }
      assert.ok(
        [0, 1, 5].some(turn => {
          const { cell } = walk(world, dock.cell, (dock.outward + turn) % 6);
          const p = cellPoint(world, cell);
          return DEPOT.solids.every(
            o => Math.hypot(-p[0] * world.radius - o.x, p[1] * world.radius - o.z) > o.r,
          );
        }),
      );
    }
    const inside = walk(world, hub.cell, 1, 4).cell;
    assert.ok(!route(s, { from: 1, cell: inside }).path);
    s.players[0].owned.push(HAMMER);
    colony.advancements.push('hammer', 'logistics');
    colony.hub.red = 500;
    act(s, { id: 1, type: 'equip', tool: HAMMER });
    for (const dock of inputs) {
      const fromCell = walk(world, dock.cell, dock.outward, 12).cell;
      act(s, { id: 1, type: 'route', fromCell, to: 1, toCell: dock.cell });
      const line = colony.belts.at(-1);
      assert.equal(line.path.at(-1), dock.cell);
      for (const cell of line.path) {
        const [x, z] = cellPoint(world, cell);
        assert.ok(Math.hypot(x, z) * world.radius > DEPOT.indoors);
      }
      line.segments[0].iron = 1;
    }
    const fromCell = walk(world, hub.cell, 1, 31).cell;
    assert.match(route(s, { fromCell, to: 1 }).reason, /inputs are connected/);
    act(s, { id: 1, type: 'step', ticks: 2 * LANDING.hz });
    assert.equal(colony.hub.iron, 6);
  });
}

test('version 9: reroute a loaded hub belt, refund a stranded one exactly once', () => {
  const s = begin(structuredClone(small));
  const { world, colony, players } = s;
  const hub = colony.buildings[0];
  const spot = walk(world, hub.cell, 1, 24);
  players[0].owned.push(HAMMER);
  colony.advancements.push('hammer', 'logistics');
  colony.hub.red = 100;
  act(s, { id: 1, type: 'equip', tool: HAMMER });
  act(s, { id: 1, type: 'build', kind: 'hopper', cell: spot.cell, rotation: (spot.heading + 3) % 6 });
  const old = {
    id: 3,
    kind: 'belt',
    from: 2,
    to: 1,
    mk: 1,
    planned: false,
    cost: { red: 4 },
    path: [spot.cell, walk(world, hub.cell, 1, 2).cell],
    decks: [1, 1],
    segments: [{ iron: 2 }, { iron: 3 }],
  };
  colony.belts.push(old, { ...structuredClone(old), id: 4 });
  colony.nextId = 5;
  s.version = 9;
  upgrade(s);
  assert.equal(s.version, SAVE_VERSION);
  assert.equal(colony.belts.length, 1);
  assert.ok(docksOf(world, hub).inputs.some(d => d.cell === old.path.at(-1)));
  assert.equal(old.segments.length, old.path.length);
  assert.equal(
    old.segments.reduce((n, bag) => n + (bag.iron ?? 0), 0),
    5,
  );
  upgrade(s);
  assert.deepEqual(
    colony.packages.map(pack => pack.contents),
    [{ red: 4, iron: 5 }],
  );
});

test('version 9 keeps a pre-existing machine clear of new cabinets across reloads', () => {
  const s = begin(structuredClone(small));
  const cell = [...depotDocks(s.world).cabinets.keys()][2];
  s.colony.buildings.push({ kind: 'ramp', cell, cells: [cell], id: 2, deck: 1 });
  s.version = 9;
  upgrade(s);
  const moved = depotDocks(s.world);
  assert.ok(!moved.cabinets.has(cell) && !moved.mouths.has(cell));
  assert.equal(moved.cabinets.size, 12);
  const loaded = upgrade({ world: structuredClone(small), colony: s.colony, version: s.version });
  assert.deepEqual(depotDocks(loaded.world).inputs, moved.inputs);
});

test('coffee is temporary, and the bunk advances the sky without advancing production', () => {
  const s = begin(structuredClone(small));
  const p = s.players[0];
  const use = type => act(s, { id: 1, type });
  function standAt(id) {
    const { x, z } = STATIONS.find(station => station.id === id);
    p.p = [-x / small.radius, z / small.radius, Math.sqrt(1 - (x * x + z * z) / small.radius ** 2)];
  }
  assert.throws(() => use('brew'));
  standAt('brew');
  use('brew');
  assert.equal(p.coffeeUntil, LANDING.coffeeSeconds);
  standAt('bed');
  s.colony.weather = { axis: p.p };
  use('bed');
  assert.match(s.notice, /storm/i);
  s.colony.weather = null;
  use('bed');
  assert.ok(s.colony.skyOffset > 0);
  assert.equal(s.colony.ticks, 0);
  assert.equal(p.coffeeUntil, 0);
});
