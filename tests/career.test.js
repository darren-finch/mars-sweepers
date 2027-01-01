// What a signed-in contractor's record says about one world, and what it leaves out.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ACCOUNT_ACHIEVEMENTS } from '../src/data/account.js';
import { DEEDS } from '../src/data/achievements.js';
import { STACK } from '../src/data/inventory.js';
import { TOOLS } from '../src/data/kit.js';
import { LANDING } from '../src/data/landing.js';
import { STATIONS } from '../src/data/scenery.js';
import { PLAIN } from '../src/data/skins.js';
import { compress, restoreState, snapshotState } from '../src/save/pack.js';
import { tickAchievements } from '../src/sim/achievements.js';
import { careerReport, noteEarned } from '../src/sim/career.js';
import { act, begin, enlist, tick } from '../src/sim/commands.js';
import { createObserver } from '../src/sim/snapshot.js';
import { generate } from '../src/world/generate.js';
import { unit } from '../src/world/surface.js';

const { hz, sol } = LANDING;
const world = generate(0);
const TARGETS = Object.fromEntries(
  ACCOUNT_ACHIEVEMENTS.filter(row => row.category === 'mystery').map(row => [row.key, row.n]),
);
const storm = { axis: [0, 0, 1] }; // Right over Landfall.

function setup({ account = 'ann', ...meta } = {}) {
  const state = begin(structuredClone(world), null, { run: 'run-1', ...meta });
  return game(state, account);
}
function game(state, account) {
  const { colony } = state;
  colony.next = colony.nextLocalWeather = colony.memos.next = Infinity;
  const player = state.players[0];
  const g = {
    state,
    colony,
    player,
    send: (type, args) => act(state, { type, id: player.id, ...args }),
    sign: (to, more) => g.send('account', { account: to, ...more }),
    step: (ticks, input = {}) => g.send('step', { ticks, input }),
    // Only the counting, so hours of waiting take no time.
    wait(seconds, each = () => {}) {
      for (let i = 0; i < seconds * 4; i++) {
        colony.ticks += hz / 4;
        colony.time = colony.ticks / hz;
        each(i / 4);
        tickAchievements(state);
      }
    },
    stand(p) {
      player.p = unit([...p]);
    },
    // Out of Landfall towards this side, all the way around and home again.
    lap([x, y], from = 0, to = 80) {
      const way = Math.sign(to - from) || 1;
      for (let i = from; i !== to + way; i += way) {
        const angle = (i / 80) * 2 * Math.PI;
        g.stand([x * Math.sin(angle), y * Math.sin(angle), Math.cos(angle)]);
        g.wait(0.25);
      }
    },
    // Turn the sky to where the sun stands at this angle from noon over Landfall.
    sun(angle) {
      const now = (colony.time / sol) * 2 * Math.PI + LANDING.initialSunAngle;
      colony.skyOffset = ((angle - now) / (2 * Math.PI)) * sol;
    },
    report: (who = player.account) => careerReport(state, who),
    mystery: key => g.report()?.mystery[key] ?? 0,
  };
  if (account) g.sign(account);
  return g;
}
const reload = async state =>
  begin(
    ...(await restoreState(await compress(snapshotState(state))).then(saved => [
      saved.world,
      { ...saved, worldId: state.worldId },
    ])),
  );
const crumb = id => ({ id, kind: 'crumb', mk: 1 });
const belt = (metres, load = { red: 1 }) => ({
  id: 900 + metres,
  kind: 'belt',
  from: 1,
  to: 2,
  mk: 1,
  path: Array(metres).fill(0),
  segments: [{}, load],
});
const circumference = Math.ceil(2 * Math.PI * world.radius);

/* Who and when */

test('a report has the agreed shape, and only for someone signed in', () => {
  const g = setup();
  g.wait(3);
  assert.deepEqual(g.report(), {
    run: 'run-1',
    size: 0,
    seconds: 3,
    kg: 0,
    regions: 0,
    weather: 0,
    dusts: [],
    senior: 0,
    earned: [],
    mystery: { quietSol: 3 },
  });
  assert.equal(careerReport(g.state, 'bob'), null);
  assert.equal(careerReport(g.state, undefined), null);
  assert.equal(setup({ account: null }).report(), null);
});

test('real sweeping counts only while signed in, to the kilogram', () => {
  const g = setup({ account: null });
  g.send('visit', { label: 'dust' });
  g.step(40, { sweep: true, move: 1 });
  const before = g.colony.tally.swept;
  assert.ok(before > 0);
  g.player.tank = 0; // The toothbrush is soon full.
  g.sign('ann');
  assert.equal(g.report().kg, 0);
  g.step(50, { sweep: true, move: 1 });
  const during = g.colony.tally.swept - before;
  g.sign(null);
  g.player.tank = 0;
  g.step(50, { sweep: true, move: 1 });
  assert.ok(g.colony.tally.swept > before + during);
  const ann = g.report('ann');
  assert.ok(during > 0 && Math.abs(ann.kg - during) < 1e-6);
  assert.ok(Math.abs(ann.seconds - 50 / hz) < 1e-9);
  assert.deepEqual(ann.dusts, [1]);
});

test('each account has its own career, and picks it up again later', () => {
  const g = setup();
  g.colony.finished += 3;
  g.colony.swept = 40; // Robots count as well.
  g.wait(2);
  g.sign('bob');
  g.colony.finished += 5;
  g.wait(2);
  assert.deepEqual([g.report().regions, g.report().kg], [5, 0]);
  g.sign('ann');
  g.colony.finished += 1;
  g.wait(1);
  assert.deepEqual([g.report().regions, g.report().kg, g.report().seconds], [4, 40, 3]);
  assert.equal(g.report('bob').regions, 5);
});

test('signing in sets the suit, in a pod too, and signing out takes it off', () => {
  const g = setup();
  assert.deepEqual([g.player.account, g.player.skin, g.player.dev], ['ann', PLAIN, false]);
  g.player.ride = { left: 100 };
  g.sign('ann', { skin: 'lostSock', developer: true });
  assert.deepEqual([g.player.skin, g.player.dev], ['lostSock', true]);
  g.sign('ann', { skin: 'developer', tester: true });
  assert.deepEqual([g.player.dev, g.player.tester], [false, true]);
  g.sign('ann', { skin: 'toString' });
  assert.equal(g.player.skin, PLAIN);
  g.player.suit = 'standard';
  g.sign(null);
  assert.ok(
    !('account' in g.player) && !('skin' in g.player) && !('dev' in g.player || 'tester' in g.player),
  );
  assert.equal(g.player.suit, 'standard');
});

test('changing a skin does not interrupt anything', () => {
  const g = setup();
  g.wait(30);
  g.sign('ann', { skin: 'firstBroom' });
  g.wait(30);
  assert.equal(g.mystery('quietSol'), 60);
});

test('creative and testing worlds earn nothing', () => {
  const creative = setup({ creative: true });
  creative.wait(3);
  assert.deepEqual([creative.report(), creative.colony.careers], [null, {}]);
  assert.equal(creative.player.skin, PLAIN);
  const testing = setup();
  testing.wait(3);
  testing.colony.testing = true;
  testing.colony.finished += 9;
  testing.wait(3);
  assert.equal(testing.report(), null);
  assert.equal(testing.colony.careers.ann.regions, 0);
});

test('world achievements go to whoever was here, and personal ones to whoever did them', () => {
  const g = setup();
  g.colony.tally = { swept: 1 };
  g.wait(2);
  assert.deepEqual(g.report().earned, ['firstSweep']);
  g.sign('bob');
  g.player.owned.push(1);
  g.wait(2);
  assert.deepEqual([g.report().earned, g.report('ann').earned], [['approved'], ['firstSweep']]);
});

test('a co-op crew each have their own career, and nobody is sent one', () => {
  const g = setup();
  const bob = { id: 2, account: 'bob' };
  enlist(g.state, bob);
  g.colony.finished += 2;
  bob.owned.push(1);
  g.wait(2);
  assert.deepEqual([g.report().regions, g.report('bob').regions], [2, 2]);
  assert.ok(g.report('bob').earned.includes('approved') && !g.report().earned.includes('approved'));
  // Bob goes home for a while.
  g.state.players.pop();
  g.colony.finished += 7;
  g.wait(10);
  assert.deepEqual([g.report().regions, g.report('bob').regions], [9, 2]);
  enlist(g.state, bob);
  g.colony.finished += 1;
  g.wait(1);
  assert.deepEqual([g.report().regions, g.report('bob').regions, g.report('bob').seconds], [10, 3, 3]);
  // Ten seconds away are no part of his quiet day.
  assert.ok(g.report('bob').mystery.quietSol <= 2);
  const seen = createObserver()(g.state, bob, { full: true, watch: 'achievements' });
  assert.ok(!('careers' in seen.colony) && !('run' in seen.colony));
  assert.ok(!JSON.stringify(seen).includes('streaks'));
});

test('careers and the run survive a save, and carry on without a break', async () => {
  const g = setup();
  g.colony.swept = 2;
  g.wait(20);
  g.step(30);
  const before = g.report();
  const loaded = game(await reload(g.state), null);
  assert.equal(loaded.colony.run, 'run-1');
  assert.deepEqual(loaded.report('ann'), before);
  // The browser's worker signs everyone out as a world opens, until the page speaks up.
  loaded.sign(null);
  loaded.sign('ann');
  loaded.step(30);
  loaded.wait(10);
  assert.equal(loaded.report().seconds, 31);
  assert.equal(loaded.mystery('quietSol'), 31);
  assert.equal(loaded.report().kg, 2);
});

test('starting over is a new run, and an older save is named after its world', () => {
  const fresh = run => begin(structuredClone(world), null, { worldId: 'w1', run }).colony.run;
  assert.equal(fresh('a'), 'a');
  assert.equal(fresh('b'), 'b');
  const { state, colony } = setup();
  delete colony.run;
  delete colony.careers;
  const old = begin(state.world, { ...state, worldId: 'size-0' }, { run: 'c' });
  assert.equal(old.colony.run, 'size-0');
  assert.deepEqual(old.colony.careers, {});
});

test('the promotion counts for everyone who was here for the flight home', () => {
  const g = setup();
  g.colony.promoted = null;
  g.wait(1);
  assert.equal(g.report().senior, 0);
  g.colony.promoted = { time: 1, by: 1 };
  assert.equal(g.report().senior, 1);
  g.sign('late');
  g.wait(2);
  assert.equal(g.report().senior, 0);
});

/* The mysteries */

test('every mystery starts at nothing and has a target', () => {
  assert.equal(Object.keys(TARGETS).length, 12);
  const g = setup();
  assert.deepEqual(g.report().mystery, {});
});

test('coldCoffee: a cup at Landfall while the storm is over it', () => {
  const g = setup();
  const { x, z } = STATIONS.find(station => station.id === 'brew');
  g.stand([-x / world.radius, z / world.radius, 1]);
  g.send('brew');
  g.colony.weather = { axis: [0, 0, -1] };
  g.send('brew');
  assert.equal(g.mystery('coldCoffee'), 0);
  g.colony.weather = storm;
  g.send('brew');
  assert.equal(g.mystery('coldCoffee'), 1);
});

test('otherWay: the second lap has to set off the other way', () => {
  const g = setup();
  g.lap([0, 1]);
  g.wait(2);
  assert.ok('lap' in g.player.earned);
  g.lap([0, 1]);
  g.lap([1, 0]);
  assert.equal(g.mystery('otherWay'), 0);
  g.lap([0, -1]);
  assert.equal(g.mystery('otherWay'), 1);
});

test('otherWay: half of it signed out is not a lap', () => {
  const g = setup();
  g.lap([0, 1]);
  g.lap([0, -1], 0, 30);
  g.sign(null);
  g.lap([0, -1], 31, 40);
  g.sign('ann');
  g.lap([0, -1], 41, 80);
  assert.equal(g.mystery('otherWay'), 0);
});

test('poleNight: there from dusk to dawn, with no help from the bunk', () => {
  const dusk = Math.PI / 2;
  const g = setup();
  g.stand([0, 1, 0]);
  g.sun(dusk + 0.5); // Arriving after dark.
  g.wait(sol / 2);
  assert.equal(g.mystery('poleNight'), 0);
  g.sun(dusk - 0.05);
  g.wait(60);
  g.sun(3 * dusk + 0.1); // Somebody slept.
  g.wait(5);
  assert.equal(g.mystery('poleNight'), 0);
  g.sun(dusk - 0.05);
  g.wait(100);
  g.stand([0, 1, 0.1]); // A walk.
  g.wait(1);
  g.stand([0, 1, 0]);
  g.wait(sol / 2);
  assert.equal(g.mystery('poleNight'), 0);
  g.sun(dusk - 0.05);
  g.wait(sol / 2 + 20);
  assert.equal(g.mystery('poleNight'), 1);
});

test('fullTanks: every tank, and no room in the backpack', () => {
  const g = setup();
  const { player } = g;
  player.owned = [0, 1, 20]; // The leaf blower has no tank.
  player.tank = TOOLS[0].tank;
  player.backpack = player.backpack.map(() => ({ item: 'red', n: STACK }));
  g.wait(1);
  assert.equal(g.mystery('fullTanks'), 0);
  player.tanks[1] = { cargo: {}, tank: TOOLS[1].tank };
  player.backpack[3].n = STACK - 1;
  g.wait(1);
  assert.equal(g.mystery('fullTanks'), 0);
  player.backpack[3] = null;
  g.wait(1);
  assert.equal(g.mystery('fullTanks'), 0);
  player.backpack[3] = 1; // A tool fills a slot too.
  g.wait(1);
  assert.equal(g.mystery('fullTanks'), 1);
});

test('oneColleague: only with exactly one Crumb', () => {
  const g = setup();
  const work = robots => {
    g.colony.robots = robots;
    g.wait(1);
    g.colony.finished += 30;
    g.wait(1);
  };
  work([]);
  work([crumb(1), crumb(2)]);
  assert.equal(g.mystery('oneColleague'), 0);
  work([crumb(1), { id: 2, kind: 'mop', mk: 3 }]);
  assert.equal(g.mystery('oneColleague'), 30);
  work([crumb(1)]);
  assert.equal(g.mystery('oneColleague'), 50);
});

test('quietSol: any word from Ledger starts the day again', () => {
  const g = setup();
  g.wait(100);
  g.send('heard');
  g.wait(50);
  assert.equal(g.mystery('quietSol'), 100);
  g.wait(100);
  g.colony.memos.read.push('memo');
  g.wait(200); // The first second is when it is noticed.
  assert.equal(g.mystery('quietSol'), 199);
  noteEarned(g.state, g.state.players, 'ten');
  g.wait(sol - 5);
  assert.equal(g.mystery('quietSol'), sol - 5);
  g.wait(20);
  assert.equal(g.mystery('quietSol'), TARGETS.quietSol);
});

test('lastLight: the last region goes while the sun is going down here', () => {
  const finish = (angle, p = [0, 0, 1]) => {
    const g = setup();
    g.stand(p);
    g.colony.finished = world.count - 1;
    g.wait(1);
    g.sun(angle);
    g.colony.finished++;
    g.wait(1);
    return g.mystery('lastLight');
  };
  assert.equal(finish(0), 0); // Noon.
  assert.equal(finish(Math.PI / 2 - 0.15), 1); // Sunset.
  assert.equal(finish(-Math.PI / 2 + 0.15), 0); // Sunrise is just as low.
  assert.equal(finish(Math.PI), 0);
  assert.equal(finish(Math.PI - 0.15, [1, 0, 0]), 1); // Later, further west.
});

test('frostBrush: toothbrush regions after Frostline and after the first grind', () => {
  const g = setup();
  g.player.tally = { toothbrush: 100 };
  g.colony.level = 4;
  g.wait(2);
  g.player.tally.toothbrush = 151;
  g.wait(2);
  assert.ok('purist' in g.player.earned);
  assert.equal(g.mystery('frostBrush'), 0);
  g.player.tally.toothbrush += 60;
  g.wait(2);
  assert.equal(g.mystery('frostBrush'), 60);
  g.player.tally.toothbrush += 100;
  g.wait(2);
  assert.equal(g.mystery('frostBrush'), 150);
});

test('stormHose: a minute of the high rate, inside a storm, with the lights on', () => {
  const pour = rate => () => {
    g.colony.tally = { ...g.colony.tally, intake: (g.colony.tally?.intake || 0) + rate / 4 };
  };
  const g = setup();
  g.wait(70, pour(1100));
  assert.equal(g.mystery('stormHose'), 0);
  g.colony.weather = { ...storm, start: g.colony.ticks };
  g.wait(30, pour(1100));
  const half = g.mystery('stormHose');
  assert.ok(half >= 28 && half <= 30, half);
  g.state.power = { grids: [{ id: 1, wanted: 10, share: 0.5, panels: 0 }] };
  g.wait(2, pour(1100));
  g.state.power = null;
  g.wait(40, pour(1100));
  assert.ok(g.mystery('stormHose') < TARGETS.stormHose);
  g.wait(25, pour(1100));
  assert.equal(g.mystery('stormHose'), TARGETS.stormHose);
  const slow = setup();
  slow.colony.weather = { ...storm, start: 0 };
  slow.wait(100, () => (slow.colony.tally = { intake: (slow.colony.tally?.intake || 0) + 900 / 4 }));
  assert.equal(slow.mystery('stormHose'), 0);
});

test('lateBelt: a planet of moving goods for a sol, after the promotion', () => {
  const g = setup();
  g.colony.belts = [belt(circumference)];
  g.wait(20);
  assert.equal(g.mystery('lateBelt'), 0);
  g.colony.promoted = { time: 1, by: 1 };
  g.wait(100);
  assert.equal(g.mystery('lateBelt'), 100);
  // A hiccup is forgiven. A stoppage is not.
  g.colony.belts = [belt(circumference, {})];
  g.wait(5);
  g.colony.belts = [belt(circumference)];
  g.wait(100);
  assert.equal(g.mystery('lateBelt'), 200);
  g.colony.belts = [belt(circumference - 10)];
  g.wait(DEEDS.pause + 5);
  g.colony.belts = [belt(circumference)];
  g.wait(300);
  assert.equal(g.mystery('lateBelt'), 300);
  g.wait(sol - 300);
  assert.equal(g.mystery('lateBelt'), TARGETS.lateBelt);
});

test('skyShift: an Orbital sweeper on a satellite, all through one storm', () => {
  const during = (type, { satellites = 1, late = 0, account = 'ann' } = {}) => {
    const g = setup({ account });
    g.colony.satellites = satellites;
    g.colony.robots = [{ id: 1, kind: 'orbital', mk: 5, job: { type } }];
    g.wait(1);
    g.colony.weather = { ...storm, start: g.colony.ticks };
    g.wait(late);
    if (late) g.sign('ann');
    g.wait(LANDING.duration - late);
    assert.equal(g.mystery('skyShift'), 0);
    g.colony.weather = null;
    g.wait(1);
    return g.mystery('skyShift');
  };
  assert.equal(during('sweep'), 1);
  assert.equal(during('idle'), 0);
  assert.equal(during('sweep', { satellites: 0 }), 0);
  assert.equal(during('sweep', { late: 30, account: null }), 0);
});

test('fiveWeathers: one from each biome inside a sol, caught by this contractor', () => {
  const g = setup();
  const pass = (biome, caught = true) => {
    g.colony.localWeather = { biome };
    g.wait(1);
    if (caught) g.player.weatherCaught = (g.player.weatherCaught || 0) + 1;
    g.colony.localWeather = null;
    g.wait(1);
  };
  pass(1, false);
  pass(1);
  pass(1);
  assert.deepEqual([g.mystery('fiveWeathers'), g.report().weather], [1, 2]);
  pass(2);
  pass(3);
  g.wait(sol + 1);
  pass(4);
  pass(5);
  assert.equal(g.mystery('fiveWeathers'), 3);
  for (const biome of [1, 2, 3]) pass(biome);
  assert.equal(g.mystery('fiveWeathers'), 5);
  assert.equal(g.report().weather, 9);
});

test('counting costs next to nothing, even with a big fleet', () => {
  const g = setup();
  const turns = [{ player: g.player, input: {}, pressed: false }];
  g.colony.robots = [];
  for (let i = 0; i < hz; i++) tick(g.state, turns);
  const robots = Array.from({ length: 2000 }, (_, id) => crumb(id));
  g.colony.robots = robots;
  const start = performance.now();
  for (let i = 0; i < 100; i++) g.report();
  assert.ok((performance.now() - start) / 100 < 1);
});
