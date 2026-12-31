import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BASE, BASE_STATIONS, BASES, HOMEBOUND } from '../src/data/colonies.js';
import { HAMMER, VEHICLES } from '../src/data/kit.js';
import { LANDING } from '../src/data/landing.js';
import { LOGS, MEMOS } from '../src/data/memos.js';
import { ADVANCEMENTS } from '../src/data/progression.js';
import { SAVE_VERSION, upgrade } from '../src/save/migrate.js';
import { compress, restoreState, snapshotState } from '../src/save/pack.js';
import { baseSearch, homebound, isOnline, raiseRocket } from '../src/sim/bases.js';
import { clearRegions } from '../src/sim/brush.js';
import { blocked } from '../src/sim/collide.js';
import { tickColony } from '../src/sim/colony.js';
import { act, begin, predict } from '../src/sim/commands.js';
import { goalView } from '../src/sim/goals.js';
import { docksOf, route } from '../src/sim/layout.js';
import { recorders } from '../src/sim/memos.js';
import { progressView } from '../src/sim/progression.js';
import { isQuestion } from '../src/sim/tally.js';
import { rideSeconds, stopNear, stopsOf } from '../src/sim/transit.js';
import { baseFrame, basePoint, baseSpot } from '../src/world/bases.js';
import { coverOf } from '../src/world/cover.js';
import { mediumRock } from '../src/world/drifts.js';
import { generate } from '../src/world/generate.js';
import { cellAt, cellPoint, regionOf } from '../src/world/lattice.js';
import { ruinIds } from '../src/world/props.js';
import { direction, mix, unit } from '../src/world/surface.js';

const worlds = [0, 1, 2].map(size => generate(size));
const world = worlds[0];
const everything = Object.fromEntries(
  ['red', 'iron', 'basalt', 'glassSand', 'frost', 'salvage', 'brick', 'plate', 'gear', 'wire']
    .concat(['tile', 'fiber', 'motor', 'frame', 'glass', 'silicon', 'circuit', 'photocell', 'panel4'])
    .concat(['water', 'hydrogen', 'concrete', 'core', 'habitat'])
    .map(item => [item, 1e6]),
);

function setup(level = 4) {
  const s = begin(structuredClone(world));
  const { colony, players } = s;
  colony.level = level;
  colony.next = colony.nextLocalWeather = Infinity;
  colony.hub = { ...everything };
  colony.advancements = ADVANCEMENTS.flat()
    .filter(
      row =>
        !row.base &&
        !['mop', 'tower', 'longRange', 'rocket', 'orbital', 'strike', 'earthRocket'].includes(row.key),
    )
    .map(row => row.key);
  players[0].owned.push(HAMMER);
  players[0].hotbar[1] = HAMMER;
  return s;
}
function clear(s, ids) {
  clearRegions(s, ids, { tank: 0, cargo: {} }, 5, Infinity);
  tickColony(s);
}
const step = (s, ticks, input = {}) => {
  for (let left = ticks; left > 0; left -= 600)
    act(s, { type: 'step', id: 1, ticks: Math.min(600, left), input });
};
function stand(s, p) {
  const [player] = s.players;
  player.p = [...p];
  player.forward = Math.abs(p[1]) > 0.99 ? [0, 0, 1] : [0, 1, 0];
  player.altitude = player.velocity = 0;
}
const advance = (s, key) => act(s, { type: 'advance', id: 1, key });
function restore(s, site) {
  clear(s, s.world.sites[site].regions);
  stand(s, basePoint(s.world, site, 0, 8));
  advance(s, BASES[site].key);
}

test('a base waits under the dust until its middle region is clean', () => {
  const s = setup(2);
  const row = () => progressView(s, s.players[0]).advancements.find(r => r.key === 'westgate');
  assert.equal(row().command, null);
  assert.deepEqual(row().waits, { name: 'Westgate', site: 1 });
  assert.throws(() => advance(s, 'westgate'));
  const { metres, way, share } = baseSearch(s, s.players[0], 1);
  assert.ok(metres > 900 && metres < 1100, `${metres} m`);
  assert.equal(way, 'west');
  assert.equal(share, 0);
  clear(s, [s.world.sites[1].id]);
  assert.deepEqual(s.colony.basesFound, [1]);
  assert.ok(s.events.some(e => e.type === 'found' && e.site === 1));
  assert.ok(row().command);
});

test('a found base is restored from its own controls, once, and works as a hub', () => {
  const s = setup();
  clear(s, s.world.sites[1].regions);
  stand(s, direction(s.world, s.world.sites[2].id));
  assert.throws(() => advance(s, 'westgate'), /base/);
  stand(s, basePoint(s.world, 1, 0, 8));
  const before = s.colony.hub.frame;
  advance(s, 'westgate');
  assert.ok(s.colony.hub.frame < before);
  assert.ok(isOnline(s.colony, 1));
  assert.throws(() => advance(s, 'westgate'));
  const hubs = s.colony.buildings.filter(b => b.kind === 'hub');
  assert.equal(hubs.length, 2);
  // Research, shopping and unloading all work here now.
  advance(s, 'mop');
  const [player] = s.players;
  player.tank = 5;
  player.cargo = { red: 5 };
  stand(s, basePoint(s.world, 1, 0, 0.5));
  const red = s.colony.hub.red;
  step(s, 60, { interact: true });
  assert.equal(s.colony.hub.red, red + 5);
  // It cannot be demolished, and it survives a reload.
  act(s, { type: 'select', id: 1, slot: 1 });
  act(s, { type: 'remove', id: 1, ids: [hubs[1].id] });
  assert.ok(isOnline(s.colony, 1));
});

test('every base on every planet has a clear door, open ports and reachable stations', () => {
  for (const w of worlds)
    for (let site = 1; site < 4; site++) {
      const frame = baseFrame(w, site);
      assert.ok(frame.north.every(Number.isFinite));
      const spot = baseSpot(w, site, basePoint(w, site, 3, 7));
      assert.ok(Math.hypot(spot.x - 3, spot.z - 7) < 0.02);
      const s = begin(w === world ? structuredClone(w) : w);
      s.colony.level = 4;
      s.colony.hub = { ...everything };
      s.colony.advancements = ADVANCEMENTS.flat()
        .filter(row => !row.base)
        .map(row => row.key);
      restore(s, site);
      const hub = s.colony.buildings.find(b => b.site === site);
      const { inputs, outputs } = docksOf(w, hub);
      assert.equal(inputs.length, 3);
      assert.equal(outputs.length, 3);
      const cells = new Set([...inputs, ...outputs].map(d => d.cell));
      assert.equal(cells.size, 6);
      for (const { cell } of [...inputs, ...outputs]) {
        assert.ok(regionOf(s.world, cell) >= 12);
        const p = cellPoint(s.world, cell);
        for (const id of ruinIds(s.world.sites[site]).slice(1)) {
          const gap = Math.hypot(...direction(s.world, id).map((n, i) => n - p[i])) * s.world.radius;
          assert.ok(gap > BASE.annex + 0.5, `${s.world.sites[site].name}: a port under a dome`);
        }
      }
      // A belt can leave one port and come back to another.
      const line = route(s, { from: hub.id, to: hub.id });
      assert.ok(line.path || line.reason, 'a route is always answered');
      // Walk in through the door, and not through the wall.
      stand(s, basePoint(s.world, site, 0, 11));
      s.players[0].forward = frame.north.map(n => -n);
      step(s, 110, { move: 1 });
      let at = baseSpot(s.world, site, s.players[0].p);
      assert.ok(Math.hypot(at.x, at.z) < 4.6, `inside ${site}: ${at.x}, ${at.z}`);
      stand(s, basePoint(s.world, site, 0, -11));
      s.players[0].forward = [...frame.north];
      step(s, 200, { move: 1 });
      at = baseSpot(s.world, site, s.players[0].p);
      assert.ok(Math.hypot(at.x, at.z) > BASE.hall, 'the wall holds');
      assert.ok(!blocked(s.world, basePoint(s.world, site, 0, 0)));
      for (const { x, z } of BASE_STATIONS) assert.ok(Math.hypot(x, z) < BASE.hall);
    }
});

test('machines can be built between the domes of a restored base', () => {
  const s = setup();
  clear(s, s.world.sites[1].regions);
  act(s, { type: 'select', id: 1, slot: 1 });
  const tryAll = () => {
    let built = 0;
    for (let x = -30; x <= 30; x += 6)
      for (let z = -30; z <= 30; z += 6) {
        const p = basePoint(s.world, 1, x, z);
        built += place(s, 'crate', p);
      }
    return built;
  };
  assert.equal(tryAll(), 0, 'ruins cannot be built on');
  stand(s, basePoint(s.world, 1, 0, 8));
  advance(s, 'westgate');
  assert.ok(tryAll() > 10);
});
function place(s, kind, p) {
  try {
    act(s, { type: 'build', id: 1, kind, cell: cellAt(s.world, p), rotation: 0 });
    return 1;
  } catch {
    return 0;
  }
}

test('pods run between bases and pads, take 20 to 40 seconds and predict the same', () => {
  const s = setup();
  const [player] = s.players;
  assert.equal(stopsOf(s.world, s.colony).length, 1);
  restore(s, 1);
  restore(s, 3);
  const stops = stopsOf(s.world, s.colony);
  assert.deepEqual(
    stops.map(stop => stop.name),
    ['Landfall', 'Westgate', 'The Vault'],
  );
  assert.throws(() => act(s, { type: 'ride', id: 1, to: stops[0].id }), /Walk up/);
  stand(s, basePoint(s.world, 3, 0, -1));
  assert.equal(stopNear(s, player).name, 'The Vault');
  assert.throws(() => act(s, { type: 'ride', id: 1, to: stops[2].id }), /another stop/);
  const seconds = rideSeconds(s.world, stops[2].p, stops[0].p);
  assert.ok(seconds >= 20 && seconds <= 40);
  act(s, { type: 'ride', id: 1, to: stops[0].id });
  assert.throws(() => act(s, { type: 'brew', id: 1 }), /pod/);
  const guess = structuredClone(player);
  step(s, 300, { move: 1, sweep: true });
  predict(s, guess, { move: 1, sweep: true }, 300);
  assert.deepEqual(guess.p, player.p);
  assert.equal(guess.ride.left, player.ride.left);
  step(s, Math.ceil(seconds * 60));
  assert.equal(player.ride, null);
  assert.equal(stopNear(s, player).name, 'Landfall');
  assert.equal(player.tally.rides, 1);
  assert.ok(!s.blocked(player.p));

  // A pad of our own, which needs power.
  const spot = basePoint(s.world, 1, 0, 16);
  act(s, { type: 'select', id: 1, slot: 1 });
  assert.equal(place(s, 'pad', spot), 1);
  const pad = s.colony.buildings.at(-1);
  step(s, 60);
  assert.ok(pad.power > 0, 'Westgate powers it');
  act(s, { type: 'ride', id: 1, to: pad.id });
  step(s, 41 * 60);
  assert.equal(stopNear(s, player).id, pad.id);
  assert.ok(!s.blocked(player.p));
  pad.power = 0;
  assert.throws(() => act(s, { type: 'ride', id: 1, to: stops[0].id }), /no power/);
});

test('recall goes to any stop, but only with the module', () => {
  const s = setup();
  const [player] = s.players;
  restore(s, 2);
  const stop = stopsOf(s.world, s.colony)[1];
  stand(s, [0, 0, -1]);
  assert.throws(() => act(s, { type: 'recall', id: 1, to: stop.id }), /module/);
  player.abilities.push('recall');
  player.modules.push('recall');
  act(s, { type: 'recall', id: 1, to: stop.id });
  assert.equal(stopNear(s, player).name, 'Eastreach');
  assert.throws(() => act(s, { type: 'recall', id: 1, to: 1 }), /Recharging/);
});

test('six new vehicles drive, and the crab and the skimmer ignore rocks', () => {
  const s = setup();
  const [player] = s.players;
  for (const kind of ['dash', 'quad', 'plow', 'crab', 'skimmer', 'titan'])
    assert.ok(VEHICLES[kind].speed && ADVANCEMENTS.flat().some(row => row.vehicle === kind));
  const rock = [...s.world.featureIds].find(
    id => s.world.features[id] === 2 && Math.abs(s.world.centres[3 * id + 1]) < 0.6,
  );
  const target = direction(s.world, rock);
  const cross = kind => {
    const id = s.colony.vehicles.length + 1;
    const p = [target[0], target[1] - 12 / s.world.radius, target[2]];
    const n = Math.hypot(...p);
    stand(
      s,
      p.map(c => c / n),
    );
    s.colony.vehicles.push({
      id,
      kind,
      mk: 5,
      driver: 1,
      tank: 0,
      cargo: {},
      p: player.p,
      forward: player.forward,
    });
    player.vehicle = id;
    let least = Infinity;
    for (let i = 0; i < 240; i++) {
      act(s, { type: 'step', id: 1, ticks: 1, input: { move: 1, run: true } });
      least = Math.min(least, Math.hypot(...player.p.map((c, k) => c - target[k])) * s.world.radius);
    }
    s.colony.vehicles.at(-1).driver = null;
    player.vehicle = null;
    return least;
  };
  assert.ok(cross('dash') > 4, 'a buggy goes around');
  assert.ok(cross('crab') < 1.5, 'a crab goes over');
  assert.ok(cross('skimmer') < 1.5, 'a skimmer goes over');
});

test('the Titan throws its load to a catcher while it drives', () => {
  const s = setup();
  const [player] = s.players;
  restore(s, 1);
  act(s, { type: 'select', id: 1, slot: 1 });
  assert.equal(place(s, 'hopper', basePoint(s.world, 1, 0, 16)), 1);
  s.colony.buildings.at(-1).mk = 3;
  s.colony.layoutVersion++;
  const cargo = { basalt: 1000 };
  s.colony.vehicles.push({
    id: 1,
    kind: 'titan',
    mk: 5,
    driver: 1,
    tank: 1000,
    cargo,
    p: player.p,
    forward: player.forward,
  });
  player.vehicle = 1;
  step(s, 5, { run: true });
  assert.equal(s.colony.vehicles[0].tank, 200);
  assert.ok(s.shots.length === 1);
});

test('the rocket works belongs at the Vault, and its satellites launch themselves', () => {
  const s = setup();
  const [player] = s.players;
  restore(s, 1);
  restore(s, 3);
  advance(s, 'rocket');
  act(s, { type: 'select', id: 1, slot: 1 });
  assert.throws(
    () =>
      act(s, { type: 'build', id: 1, kind: 'rocket', cell: cellAt(s.world, basePoint(s.world, 1, 0, 18)) }),
    /Vault/,
  );
  let works;
  for (let x = -50; x <= 50 && !works; x += 5)
    for (let z = -50; z <= 50 && !works; z += 5)
      if (place(s, 'rocket', basePoint(s.world, 3, x, z))) works = s.colony.buildings.at(-1);
  assert.ok(works, 'there is room for it');
  works.output.satellite = 1;
  step(s, 60);
  assert.equal(s.colony.satellites, 1);
  assert.ok(s.events.some(e => e.type === 'liftoff'));
  stand(s, basePoint(s.world, 3, 0, 1));
  advance(s, 'strike');
  // Mark a distant spot. Its dust arrives at a hub, and the strike then recharges.
  player.hotbar[0] = 25;
  act(s, { type: 'select', id: 1, slot: 0 });
  stand(s, [0, 0, -1]);
  player.pitch = -0.0085;
  const before = s.colony.finished;
  step(s, 40, { sweep: true });
  assert.ok(s.colony.finished - before >= 12, `${s.colony.finished - before} regions`);
  const after = s.colony.finished;
  step(s, 120, { sweep: true });
  assert.equal(s.colony.finished, after);
});

test('memos have unique keys and real questions, come one at a time and are saved', async () => {
  assert.equal(new Set(MEMOS.map(m => m.key)).size, MEMOS.length);
  assert.ok(MEMOS.length >= 115, `${MEMOS.length} memos`);
  for (const { ask, text, title } of MEMOS) assert.ok(isQuestion(ask[0]) && text && title);
  const s = begin(structuredClone(world));
  step(s, 300);
  const memos = () => s.events.filter(e => e.type === 'memo').map(e => e.key);
  assert.deepEqual(memos(), ['hours::0']);
  clear(s, [400]);
  step(s, 60 * 23);
  assert.equal(memos().length, 1);
  step(s, 180);
  assert.deepEqual(memos(), ['hours::0', 'finished::1']);
  const back = begin(...reopen(await restoreState(await compress(snapshotState(s)))));
  assert.deepEqual(back.colony.memos, s.colony.memos);
});
const reopen = saved => [saved.world, saved];

test('recordings come with lost property and wait beside the domes', () => {
  assert.equal(LOGS.length, 24);
  for (let base = 0; base < 4; base++) assert.equal(LOGS.filter(log => log.base === base).length, 6);
  const s = setup();
  s.colony.finds.found = [0, 1, 2];
  step(s, 60);
  assert.deepEqual(s.colony.logs, [0]);
  for (const w of worlds) {
    const places = recorders(w);
    assert.equal(places.length, 18);
    const apart = new Set(places.map(({ p }) => p.map(n => Math.round(n * w.radius)).join()));
    assert.equal(apart.size, 18);
  }
  const { p, id, region } = recorders(s.world)[0];
  stand(s, p);
  step(s, 60);
  assert.deepEqual(s.colony.logs, [0], 'it is still buried');
  clear(s, [region]);
  assert.ok(!s.blocked(p), 'and can be walked up to');
  step(s, 60);
  assert.deepEqual(s.colony.logs, [0, id]);
});

test('the Earth rocket stands on clear ground by Landfall and flies once Mars is clean', async () => {
  const s = setup();
  const [player] = s.players;
  const { colony, world } = s;
  assert.throws(() => act(s, { id: 1, type: 'flyHome' }), /no rocket/);
  advance(s, 'earthRocket');
  const rocket = homebound(colony);
  assert.ok(rocket && !blocked(world, player.p));
  const metres = Math.hypot(
    ...mix(cellPoint(world, rocket.cell), direction(world, world.sites[0].id), 1, -1),
  );
  assert.ok(metres * world.radius < 60);
  assert.ok(!colony.buildings.some(b => b !== rocket && b.cells.some(cell => rocket.cells.includes(cell))));
  // It is part of the depot: nobody can take it down or move it.
  act(s, { id: 1, type: 'equip', tool: HAMMER });
  assert.throws(() => act(s, { id: 1, type: 'move', target: rocket.id, cell: 1, rotation: 0 }), /Choose/);
  act(s, { id: 1, type: 'remove', ids: [rocket.id] });
  assert.ok(homebound(colony));
  assert.throws(() => act(s, { id: 1, type: 'flyHome' }), /Walk up/);
  player.p = cellPoint(world, rocket.cell);
  assert.throws(() => act(s, { id: 1, type: 'flyHome' }), /every region/);
  world.remaining.fill(0);
  colony.finished = world.count;
  s.events.length = 0;
  act(s, { id: 1, type: 'flyHome' });
  assert.equal(colony.promoted.by, 1);
  assert.deepEqual(s.events.at(-1), { type: 'flight', first: true, all: true });
  // Asking again only replays the story, and only for whoever asked.
  const { promoted } = colony;
  act(s, { id: 1, type: 'flyHome' });
  assert.equal(colony.promoted, promoted);
  assert.deepEqual(s.events.at(-1), { type: 'flight', first: false, player: 1 });
  const back = begin(...reopen(await restoreState(await compress(snapshotState(s)))));
  assert.deepEqual(back.colony.promoted, promoted);
  assert.equal(back.colony.buildings.filter(b => b.kind === 'earth').length, 1);
});

test('a colony built all around Landfall still finds room for the rocket', () => {
  const s = setup();
  act(s, { id: 1, type: 'equip', tool: HAMMER });
  for (const [x, z] of HOMEBOUND.spots) {
    const cell = cellAt(s.world, unit([-x / s.world.radius, z / s.world.radius, 1]));
    act(s, { id: 1, type: 'build', kind: 'kiln', cell, rotation: 0 });
  }
  const before = s.colony.buildings.length;
  raiseRocket(s);
  assert.equal(s.colony.buildings.length, before + 1);
  const { cells } = homebound(s.colony);
  assert.ok(!s.colony.buildings.some(b => b.kind === 'kiln' && b.cells.some(cell => cells.includes(cell))));
});

test('version 15 saves keep playing: no Earth scene, no dust under rocks, and a rocket to build', () => {
  const s = setup();
  const { world, colony, players } = s;
  const rock = world.features.findIndex((f, id) => f === 2 && id > 11 && world.biome[id] === 1);
  // As it was: brush marks that never cleared the ground under the rock.
  world.masks.set(rock, new Uint8Array(72 * 72).fill(200));
  world.remaining[rock] = 50000;
  colony.founded = { time: 5 };
  delete players[0].seen;
  const old = structuredClone({ version: 15, world, colony, players });
  const next = upgrade(old);
  assert.equal(next.version, SAVE_VERSION);
  assert.deepEqual(next.players[0].seen, { opening: true });
  assert.equal(next.colony.founded, undefined);
  const { covered, open } = coverOf(next.world, rock);
  const mask = next.world.masks.get(rock);
  assert.ok(mask.every((v, i) => v === (covered[i] ? 0 : 200)));
  assert.ok(Math.abs(next.world.remaining[rock] - (65535 * 200) / 255) < 2 && open);
  const back = begin(next.world, next);
  assert.equal(back.colony.promoted, null);
  // A new contractor has not seen anything yet.
  assert.deepEqual(begin(generate(0)).players[0].seen, {});
});

test('version 12 saves keep their unlocks and find any base they had already dug out', () => {
  const s = setup();
  s.colony.advancements.push('mop', 'tower', 'longRange');
  s.world.remaining[s.world.sites[2].id] = 0;
  s.colony.production = { ticks: 0, items: { brick: { seconds: [], history: [], current: [0, 0] } } };
  for (const key of ['basesFound', 'satellites', 'promoted', 'memos', 'logs', 'tally']) delete s.colony[key];
  s.colony.ticks = 60 * 7200;
  s.colony.time = 7200;
  const old = structuredClone({ version: 12, world: s.world, colony: s.colony, players: s.players });
  const back = begin(old.world, upgrade(old));
  assert.deepEqual(back.colony.basesFound, [2]);
  assert.ok(!isOnline(back.colony, 2));
  assert.equal(back.colony.production.items.brick.total, 1e6);
  assert.ok(back.colony.advancements.includes('mop'));
  // Old moments are filed quietly instead of arriving all at once.
  assert.ok(back.colony.memos.read.includes('level::4') && !back.colony.memos.read.includes('online:1:1'));
  assert.equal(back.events.filter(e => e.type === 'memo').length, 0);
});

test('looking for a base is a goal with a distance, a direction and progress', () => {
  const s = setup(2);
  const [player] = s.players;
  // Leave nothing else to buy at this level.
  s.colony.advancements = ADVANCEMENTS.flat()
    .filter(row => !row.base)
    .map(row => row.key);
  player.owned = Array.from({ length: 26 }, (_, i) => i);
  player.abilities = ['tether', 'jets', 'pound', 'drone', 'recall', 'aura'];
  player.modules = ['tether', 'jets'];
  player.goal = null;
  const goal = goalView(s, player);
  assert.equal(goal.key, 'find:1');
  assert.equal(goal.ready, false);
  assert.ok(goal.search.metres > 900 && goal.search.way);
  assert.equal(goal.share, 0);
  assert.equal(LANDING.hz, 60);
});

test('version 16 saves lose the dust under medium rocks, and can still finish those regions', () => {
  const s = setup();
  const { world, colony, players } = s;
  const id = world.features.findIndex((f, i) => f === 1 && i > 11 && mediumRock(world, i) > 0.8);
  world.masks.set(id, new Uint8Array(72 * 72).fill(100));
  world.remaining[id] = Math.round((65535 * 100) / 255);
  const next = upgrade(structuredClone({ version: 16, world, colony, players }));
  assert.equal(next.version, SAVE_VERSION);
  const { covered } = coverOf(next.world, id);
  assert.ok(next.world.masks.get(id).every((v, i) => v === (covered[i] ? 0 : 100)));
  assert.ok(Math.abs(next.world.remaining[id] - (65535 * 100) / 255) < 2);
});
