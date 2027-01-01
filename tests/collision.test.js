import test from 'node:test';
import assert from 'node:assert/strict';
import { LANDING } from '../src/data/landing.js';
import { DOMES } from '../src/data/domes.js';
import { SOLIDS } from '../src/data/shapes.js';
import { BUILDINGS, isFixed } from '../src/data/factory.js';
import { act, begin, predict } from '../src/sim/commands.js';
import { blocked, clearAhead, standHeight } from '../src/sim/collide.js';
import { depotPoint } from '../src/sim/fleet.js';
import { basePoint } from '../src/world/bases.js';
import { generate } from '../src/world/generate.js';
import { pieceFrom, topAt } from '../src/world/hull.js';
import { rockSolid } from '../src/world/rocks.js';
import { domeAt } from '../src/world/solids.js';
import { regionAt } from '../src/world/grid.js';
import { bareHeight, cross, direction, dot, mix, unit, walkingHeight } from '../src/world/surface.js';

const world = generate(0);
const fresh = () => begin(structuredClone(world), null, { creative: true });
const step = (s, input = {}, ticks = 1) => act(s, { type: 'step', id: 1, ticks, input });
const toward = (p, to) => unit(mix(to, p, 1, -dot(p, to)));

function drop(s, p, height = 1.5, look = [0, 0, 1]) {
  const [player] = s.players;
  player.p = p;
  player.forward = toward(p, Math.abs(dot(p, look)) > 0.9999 ? [0, 1, 0] : look);
  player.modules = [];
  player.altitude = standHeight(s.world, p) + height;
  player.velocity = -1;
  step(s, {}, 120);
  return player;
}

test('every measured shape is a proper solid, and every building has one', () => {
  for (const [kind, { size }] of Object.entries(BUILDINGS)) {
    if (kind === 'belt' || isFixed(kind)) continue;
    assert.ok(SOLIDS[kind]?.length, `${kind} has no shape. Run npm run shapes.`);
    assert.ok(size > 0);
  }
  for (const [name, rows] of Object.entries(SOLIDS))
    for (const row of rows) {
      const n = row.split(' ').map(v => Number(v) / 100);
      const corners = Array.from({ length: n.length / 3 }, (_, i) => n.slice(3 * i, 3 * i + 3));
      const piece = pieceFrom(corners);
      assert.ok(piece.over.length && piece.under.length && piece.reach > 0, `${name}: ${row}`);
      for (const [x, y, z] of corners) assert.ok(y <= topAt(piece, x, z) + 0.03, name);
    }
});

test("Landfall's dome carries people at the height it is drawn, from the rim to the top", () => {
  const s = fresh();
  for (const [x, z] of [
    [0, 0],
    [5.5, 0.4],
    [-7.6, 2],
    [9.1, 0.9],
  ]) {
    const p = depotPoint(s.world, x, z);
    const player = drop(s, p);
    const drawn = domeAt(DOMES.landfall, x, z);
    const height = player.altitude + walkingHeight(s.world, player.p);
    assert.ok(height > drawn - 0.15, `${height} m at ${x}, ${z}, drawn at ${drawn} m`);
    assert.equal(player.velocity, 0);
    assert.ok(!blocked(s.world, player.p, player.altitude));
  }
});

test('walking across the dome follows the roof and never falls through', () => {
  const s = fresh();
  const player = drop(s, depotPoint(s.world, 8.6, 1), 0.6, [1, 0, 0]);
  let highest = 0,
    crossed = false;
  for (let i = 0; i < 60 * 9 && !crossed; i++) {
    const [x, z] = [-player.p[0] * s.world.radius, player.p[1] * s.world.radius];
    const away = Math.hypot(x, z);
    crossed = x < -9.6;
    if (away < 9.2)
      assert.ok(
        player.altitude > domeAt(DOMES.landfall, x, z) - 0.3,
        `${player.altitude} m at ${x.toFixed(1)}, ${z.toFixed(1)}`,
      );
    highest = Math.max(highest, player.altitude);
    // Around the masts rather than into them.
    step(s, { move: 1, strafe: i % 90 > 70 ? 0.6 : 0 });
  }
  assert.ok(crossed, 'reached the other side');
  assert.ok(highest > 7);
  step(s, {}, 240);
  assert.ok(player.altitude < 0.5, 'and stepped off the far eaves');
});

test('nobody inside the hall can rise through the roof or the walls', () => {
  const s = fresh();
  const [player] = s.players;
  player.p = depotPoint(s.world, 4, 4.6);
  player.forward = toward(player.p, depotPoint(s.world, 30, 30));
  player.altitude = player.velocity = 0;
  player.modules = ['jets'];
  step(s, { jump: true, holdJump: true });
  for (let i = 0; i < 400; i++) {
    step(s, { holdJump: true, move: 1 });
    const away = Math.hypot(player.p[0], player.p[1]) * s.world.radius;
    assert.ok(away < 9 && player.altitude + LANDING.head < 7.8, `${away} m out, ${player.altitude} m up`);
  }
});

test('a restored base has a roof to land on', () => {
  const s = fresh();
  for (const site of [1, 2, 3]) {
    const { id, regions } = s.world.sites[site];
    for (const region of regions) s.world.remaining[region] = 0;
    s.colony.buildings = [
      ...s.colony.buildings,
      { ...s.colony.buildings[0], id: 900 + site, site, region: id, regions: [id] },
    ];
  }
  act(s, { type: 'visit', id: 1, label: 'landfall' });
  return import('../src/sim/collide.js').then(({ setSolids }) => {
    setSolids(s.world, s.colony.buildings);
    for (const site of [1, 2, 3])
      for (const [x, z] of [
        [0, 0],
        [3.5, 1],
        [-4.6, 2],
      ]) {
        const player = drop(s, basePoint(s.world, site, x, z));
        assert.ok(player.altitude > domeAt(DOMES.base, x, z) - 0.15, `${site}: ${player.altitude} m`);
      }
  });
});

test('the starter solar tables stop people and can be stood on', () => {
  const s = fresh();
  for (const z of [9, 13]) {
    const p = depotPoint(s.world, -13, z);
    assert.ok(blocked(s.world, p));
    const player = drop(s, p);
    assert.ok(player.altitude > 1.3 && player.altitude < 1.9, `${player.altitude} m`);
    const bare = bareHeight(s.world, regionAt(s.world, ...p), p);
    assert.equal(walkingHeight(s.world, p), bare, 'no dust under it');
  }
  // Walk into one from the hall.
  const [player] = s.players;
  player.p = depotPoint(s.world, -13, 4);
  player.forward = toward(player.p, depotPoint(s.world, -13, 9));
  player.altitude = player.velocity = 0;
  step(s, { move: 1 }, 240);
  const z = player.p[1] * s.world.radius;
  assert.ok(z < 8.2, `walked to ${z} m`);
});

test('a large rock of every biome is solid all the way through and holds people on top', () => {
  const s = fresh();
  for (let biome = 1; biome < 6; biome++) {
    const id = world.features.findIndex((f, i) => f === 2 && i > 11 && world.biome[i] === biome);
    const solid = rockSolid(s.world, id);
    // The middle of every piece tall enough to matter is inside the rock.
    let held = 0;
    for (const piece of solid.pieces) {
      if (piece.lo > 0.3 || piece.hi < 0.8) continue;
      const p = unit(
        solid.up.map((v, i) => v + (solid.x[i] * piece.x + solid.z[i] * piece.z) / s.world.radius),
      );
      assert.ok(blocked(s.world, p), `biome ${biome}`);
      const player = drop(s, p);
      const drawn = Math.max(...solid.pieces.map(q => q.hi));
      const height = player.altitude + walkingHeight(s.world, player.p) - s.world.height[id];
      assert.ok(height < drawn + 0.05, `biome ${biome}: ${height} of ${drawn} m`);
      assert.ok(!blocked(s.world, player.p, player.altitude));
      // Nobody balances on the tip of a crystal beside a taller one.
      if (player.altitude > 0.6) held++;
    }
    assert.ok(held, `biome ${biome}`);
  }
});

test('walking at a rock from every side never leaves anyone inside it', () => {
  const s = fresh();
  const [player] = s.players;
  player.modules = [];
  for (let biome = 1; biome < 6; biome++) {
    const id = world.features.findIndex((f, i) => f === 2 && i > 11 && world.biome[i] === biome);
    const o = direction(world, id);
    const x = toward(o, [0.3, 1, 0.2]);
    const y = cross(o, x);
    for (let k = 0; k < 10; k++) {
      const a = (k * Math.PI) / 5;
      const from = unit(o.map((v, i) => v + ((x[i] * Math.cos(a) + y[i] * Math.sin(a)) * 11) / world.radius));
      player.p = from;
      player.forward = toward(from, o);
      player.altitude = player.velocity = 0;
      for (let i = 0; i < 200; i++) {
        step(s, { move: 1, strafe: Math.sin(i / 9) * 0.5, jump: i % 50 === 0 });
        assert.ok(!blocked(s.world, player.p, player.altitude), `biome ${biome}, side ${k}, tick ${i}`);
      }
    }
  }
});

test('someone caught where nothing can free them is sent home, and only the server decides it', t => {
  const s = fresh();
  const id = s.world.featureIds.find(
    id => s.world.features[id] === 2 && blocked(s.world, rockSolid(s.world, id).up),
  );
  const [player] = s.players;
  player.p = rockSolid(s.world, id).up;
  player.forward = toward(player.p, [0, 0, 1]);
  player.altitude = player.velocity = 0;
  // Every rock lets go of people sooner than this, so take the easier ways out away.
  const { easeOut, liftOut } = LANDING;
  Object.assign(LANDING, { easeOut: [], liftOut: 0 });
  t.after(() => Object.assign(LANDING, { easeOut, liftOut }));
  assert.ok(blocked(s.world, player.p, 0));
  const guess = structuredClone(player);
  predict(s, guess, {}, 200);
  assert.ok(dot(guess.p, player.p) > Math.cos(20 / s.world.radius), 'a browser never sends anyone home');
  step(s, {}, 200);
  assert.ok(dot(player.p, [0, 0, 1]) > Math.cos(60 / s.world.radius), 'back at Landfall');
  assert.equal(s.notice, 'You were stuck, so you were sent back to Landfall.');
  assert.ok(s.events.some(e => e.type === 'rescued'));
  assert.ok(!blocked(s.world, player.p, player.altitude));
});

test('the camera stops at the ground, a wall and a dome, and is free in the open', () => {
  const s = fresh();
  const at = (p, height) => p.map(v => v * (s.world.radius + walkingHeight(s.world, p) + height));
  const hall = depotPoint(s.world, 0, 0);
  const from = at(hall, 1.6);
  assert.ok(clearAhead(s.world, from, hall, 40, 0.25) < 12, 'goes out through the roof');
  assert.ok(
    clearAhead(
      s.world,
      from,
      hall.map(v => -v),
      5,
      0.25,
    ) < 1.6,
    'goes under the floor',
  );
  const walls = Array.from({ length: 16 }, (_, i) => {
    const way = toward(
      hall,
      depotPoint(s.world, Math.sin((i * Math.PI) / 8) * 9, Math.cos((i * Math.PI) / 8) * 9),
    );
    return clearAhead(s.world, from, way, 30, 0.25);
  });
  assert.ok(walls.filter(d => d < 14).length >= 8, `walls at ${walls.map(d => d.toFixed(1))}`);
  const open = depotPoint(s.world, 60, 60);
  assert.equal(clearAhead(s.world, at(open, 6), open, 3, 0.25), 3);
});
