// Every achievement, earned in a test save, and the rules around rewards and sharing.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  ACHIEVEMENTS,
  achievementsFor,
  CATEGORIES,
  DEEDS,
  PAINTS,
  SUITS,
  targetOf,
} from '../src/data/achievements.js';
import { ITEMS } from '../src/data/factory.js';
import { TOOLS } from '../src/data/kit.js';
import { LANDING } from '../src/data/landing.js';
import { PERCENT } from '../src/data/percent.js';
import { ADVANCEMENTS, RESEARCH } from '../src/data/progression.js';
import { compress, restoreState, snapshotState } from '../src/save/pack.js';
import { SAVE_VERSION, upgrade } from '../src/save/migrate.js';
import {
  achievementsView,
  canUse,
  featuredView,
  isEarned,
  tickAchievements,
} from '../src/sim/achievements.js';
import { touch } from '../src/sim/brush.js';
import { act, begin, enlist } from '../src/sim/commands.js';
import { measure } from '../src/sim/tally.js';
import { achievementText } from '../src/ui/goal.js';
import { generate } from '../src/world/generate.js';
import { cellOf } from '../src/world/lattice.js';
import { direction, unit } from '../src/world/surface.js';

const { hz, sol } = LANDING;
const world = generate(0);
const byKey = Object.fromEntries(ACHIEVEMENTS.map(row => [row.key, row]));

function setup(meta) {
  const state = begin(structuredClone(world), null, meta);
  const { colony } = state;
  colony.next = colony.nextLocalWeather = Infinity;
  state.events.length = 0;
  const player = state.players[0];
  let id = 1000;
  const game = {
    state,
    colony,
    player,
    // Only the achievements, so hours of waiting take no time.
    wait(seconds, each = () => {}) {
      for (let i = 0; i < seconds * 4; i++) {
        colony.ticks += hz / 4;
        colony.time = colony.ticks / hz;
        each(i / 4);
        tickAchievements(state);
      }
    },
    put(kind, extra = {}) {
      const region = state.world.sites[0].id;
      const b = { id: id++, kind, mk: 1, region, cell: cellOf(state.world, region), output: {}, ...extra };
      colony.buildings.push(b);
      colony.layoutVersion++;
      return b;
    },
    belt(from, to, metres = 1) {
      const b = { id: id++, kind: 'belt', from, to, mk: 1, path: Array(metres).fill(0), segments: [] };
      colony.belts.push(b);
      colony.layoutVersion++;
      return b;
    },
    clean(test) {
      for (let r = 0; r < world.count; r++) {
        if (!state.world.remaining[r] || !test(r)) continue;
        state.world.remaining[r] = 0;
        colony.finished++;
      }
      state.census = null;
    },
    stand(p) {
      player.p = unit([...p]);
    },
    earned: key => isEarned(state, player, byKey[key]),
  };
  return game;
}

const north = r => world.centres[3 * r + 1] > 0;
const own = (list, make) => Array.from({ length: list }, (_, i) => make(i));
const tools = mk => TOOLS.flatMap((tool, i) => (tool.mk === mk ? [i] : []));
const rank =
  n =>
  ({ colony }) => {
    for (const { key } of RESEARCH) colony.research[key] = 0;
    colony.research.speed = n;
  };
const level =
  n =>
  ({ colony, wait }) => {
    wait(1);
    colony.level = n;
  };
const robots =
  (kind, n, mk = 1) =>
  ({ colony }) => {
    colony.robots = own(n, id => ({ id, kind, mk }));
  };
const tally =
  (key, n) =>
  ({ colony }) => {
    colony.tally = { ...colony.tally, [key]: n };
  };
const mine =
  (key, n) =>
  ({ player }) => {
    player.tally = { ...player.tally, [key]: n };
  };
const made =
  item =>
  ({ colony }) => {
    colony.production = {
      ticks: 0,
      items: { [item]: { total: 1, seconds: [], history: [], current: [0, 0] } },
    };
  };
const site = n => world.sites[n].id;
const finished = share => game => game.clean(r => r % 100 < share);
const count =
  n =>
  ({ colony }) => {
    colony.finished = n + colony.yard;
  };
const at =
  (...places) =>
  ({ stand, wait }) => {
    for (const p of places) {
      stand(p);
      wait(1);
    }
  };
const base = n => at(direction(world, site(n)));
const grid = view => ({
  id: 7,
  panels: 2,
  lit: 2,
  wanted: 10,
  share: 1,
  made: 20,
  stored: 0,
  capacity: 0,
  ...view,
});
const power =
  (...views) =>
  ({ state }) => {
    state.power = { grids: views.map(grid), dark: 0 };
  };
const link =
  (a, b) =>
  ({ put }) => {
    const target = put('receiver', { region: b, cell: cellOf(world, b) });
    put('launcher', { region: a, cell: cellOf(world, a), link: target.id });
  };
// Six machines in a row, each running for this share of its ticks.
function runLine(game, busy, seconds) {
  const line = own(6, () => game.put('kiln', { lastRecipe: 'brick' }));
  for (let i = 1; i < 6; i++) game.belt(line[i - 1].id, line[i].id);
  game.wait(seconds, () => line.forEach(b => (b.ran = (b.ran || 0) + 2.5 * busy)));
  return line;
}
const intake =
  rate =>
  ({ colony, wait }) =>
    wait(62, () => {
      colony.tally = { ...colony.tally, intake: (colony.tally?.intake || 0) + rate / 4 };
    });

const HOW = {
  firstSweep: tally('swept', 1),
  cleanSlate: count(1),
  ten: count(10),
  plots: count(100),
  watch: count(1000),
  district: count(10000),
  oneSmall: finished(2),
  tenSmall: finished(11),
  quarterSmall: finished(26),
  halfSmall: finished(51),
  threeSmall: finished(76),
  spotlessSmall: game => game.clean(() => true),
  sector: game => game.clean(r => world.sector[r] === 3),
  sectors: game => game.clean(r => world.sector[r] < 10),
  north: game => game.clean(r => world.centres[3 * r + 1] > -0.2),
  marker: at(direction(world, 2)),
  allMarkers: at(...own(12, i => direction(world, i))),
  red: game => game.clean(r => world.biome[r] === 1 && r % 5 === 0),
  iron: tally('swept iron', 1),
  basalt: tally('swept basalt', 1),
  glass: tally('swept glassSand', 1),
  frost: tally('swept frost', 1),
  tourist: ({ player }) => (player.been = Object.fromEntries(own(5, i => [`dust${i + 1}`, 0]))),
  rockGarden: at(
    ...[3, 4, 5].map(kind =>
      direction(
        world,
        world.featureIds.find(id => world.features[id] === 2 && world.biome[id] === kind),
      ),
    ),
  ),
  notRed: game => game.clean(r => world.biome[r] === 1),
  ironCurtain: game => game.clean(r => world.biome[r] === 2),
  noFrost: game => game.clean(r => world.biome[r] === 5 && north(r)),
  lap: ({ stand, wait }) => {
    for (let i = 0; i <= 80; i++) {
      const angle = (i / 80) * 2 * Math.PI;
      stand([0, Math.sin(angle), Math.cos(angle)]);
      wait(0.25);
    }
  },
  northStar: at([0, 1, 0]),
  poles: at([0, 1, 0], [0, -1, 0]),
  upsideDown: base(4),
  westFound: ({ colony }) => (colony.basesFound = [1]),
  westOnline: ({ put }) => put('hub', { site: 1 }),
  eastFound: ({ colony }) => (colony.basesFound = [2]),
  eastOnline: ({ put }) => put('hub', { site: 2 }),
  vaultFound: ({ colony }) => (colony.basesFound = [3]),
  vaultOnline: ({ put }) => put('hub', { site: 3 }),
  commuter: mine('rides', 10),
  corners: game => {
    game.colony.basesFound = [1, 2, 3];
    at(...[0, 1, 2, 3].map(n => direction(world, site(n))))(game);
  },
  approved: ({ player }) => player.owned.push(1),
  ...Object.fromEntries(
    [1, 2, 3, 4, 5].map(mk => [
      `kit${mk}`,
      ({ player }) => (player.owned = [0, ...tools(mk).filter(Boolean)]),
    ]),
  ),
  boom: mine('bombed', 50),
  blown: mine('blown', 2000),
  wheels: ({ colony }) => (colony.vehicles = [{ id: 1, kind: 'dash' }]),
  pool: ({ colony }) => (colony.vehicles = own(6, id => ({ id, kind: 'dash' }))),
  skim: mine('plowed', 1000),
  bigIron: mine('titan', 1),
  crumb: robots('crumb', 1),
  squad: robots('crumb', 25),
  army: robots('crumb', 100),
  swarm: robots('crumb', 400),
  refit: tally('refits', 1),
  artRobots: robots('crumb', 12, 5),
  mother: robots('mop', 1),
  bullseye: tally('caught', 5000),
  eye: ({ colony }) => (colony.satellites = 1),
  janitor: robots('orbital', 1),
  belt: ({ belt }) => belt(1, 2),
  brick: made('brick'),
  ingot: made('ingot'),
  splitter: ({ put }) => put('splitter'),
  sorted: ({ put }) => put('filter'),
  mile: ({ belt }) => belt(1, 2, 1600),
  beltPlanet: ({ belt }) => belt(1, 2, Math.ceil(2 * Math.PI * world.radius)),
  motor: made('motor'),
  circuit: made('circuit'),
  concrete: made('concrete'),
  ratio: game => runLine(game, 1, 12 * 60),
  bottleneck: ({ put, wait }) => {
    const b = put('kiln', { lastRecipe: 'brick' });
    wait(35);
    wait(12, () => (b.ran = (b.ran || 0) + 1));
  },
  steady: intake(101),
  firehose: intake(1001),
  light: ({ put }) => put('solar'),
  nightShift: game => {
    power({})(game);
    game.wait(5);
    power({ lit: 0 })(game);
    game.wait(sol / 2);
    power({})(game);
  },
  charged: power({ stored: 3, capacity: 3 }),
  gridLock: ({ put }) => put('hub', { site: 1 }), // Landfall's own hub is on the same spot.
  neverSets: game => {
    power({ lit: 1 })(game);
    game.wait(sol + 2);
  },
  stormProof: game => {
    power({})(game);
    game.colony.weather = { start: 0 };
    game.wait(20);
    game.colony.weather = null;
  },
  plant: power({ made: 1000 }),
  powerPlanet: power({ made: 30000 }, { id: 8, made: 20000 }),
  longShot: link(site(0), site(0)),
  horizon: link(site(0), site(1)),
  airMail: ({ colony }) => (colony.launched = 10000),
  foundry: level(1),
  quarry: level(2),
  glassworks: level(3),
  frostline: level(4),
  founding: ({ put }) => put('earth'),
  scholar: rank(10),
  professor: rank(60),
  early: level(1),
  ticked: ({ colony }) => (colony.advancements = ADVANCEMENTS.flat().map(row => row.key)),
  junk: ({ colony }) => (colony.finds.found = [0]),
  lostFound: ({ colony }) => (colony.finds.found = own(20, i => i)),
  diary: ({ colony }) => (colony.logs = [0]),
  fullStory: ({ colony }) => (colony.logs = own(24, i => i)),
  memos: ({ colony }) => (colony.memos.read = own(50, i => `memo${i}`)),
  chaser: ({ player }) => (player.weatherCaught = 10),
  purist: mine('toothbrush', 150),
};

test('there are 114 achievements, all readable, and every prize can be won', () => {
  assert.equal(ACHIEVEMENTS.length, 114);
  assert.equal(new Set(ACHIEVEMENTS.map(row => row.key)).size, 114);
  assert.equal(new Set(ACHIEVEMENTS.map(row => row.name)).size, 114);
  const sizes = Object.keys(CATEGORIES).map(key => ACHIEVEMENTS.filter(row => row.category === key).length);
  assert.deepEqual(sizes, [29, 10, 12, 12, 10, 14, 11, 9, 7]);
  for (const row of ACHIEVEMENTS) {
    assert.ok(row.salvage > 0 && row.level >= 0 && row.level <= 4, row.key);
    for (const size of [0, 1, 2]) {
      assert.ok(targetOf(row, size) > 0, row.key);
      const { title, text } = achievementText(row, targetOf(row, size) / 2, size);
      assert.ok(title && !/[{}]|undefined|NaN/.test(title + text), `${title} ${text}`);
    }
  }
  const prizes = field => new Set(ACHIEVEMENTS.map(row => row[field]).filter(Boolean));
  assert.deepEqual([...prizes('suit'), 'standard'].sort(), Object.keys(SUITS).sort());
  assert.deepEqual([...prizes('paint'), 'standard'].sort(), Object.keys(PAINTS).sort());
});

// The plan's own table is the list, so a name can only be wrong in one place.
test('every displayed name is the one in plan 28', () => {
  const plan = readFileSync(new URL('../plan/28-alpha-profile.md', import.meta.url), 'utf8');
  const from = plan.indexOf('**World achievements (100)**');
  const table = plan.slice(from, plan.indexOf('**Account achievements (55)**'));
  const names = [...table.matchAll(/^\| (?:\d+ \| )?`(\w+)` \|(.*)\|\s*$/gm)].map(([, key, cells]) => [
    key,
    cells.split('|').at(-2).trim(),
  ]);
  assert.equal(names.length, 118);
  for (const [key, name] of names)
    if (!['quarter', 'half', 'three', 'spotless'].includes(key)) assert.equal(byKey[key]?.name, name, key);
});

test('a planet only offers the percentages of its own size', () => {
  for (const size of [0, 1, 2]) {
    const rows = achievementsFor(size);
    assert.equal(rows.length, 102);
    assert.deepEqual(
      rows.filter(row => row.size !== undefined).map(row => row.key),
      PERCENT.filter(row => row.size === size).map(row => row.key),
    );
  }
  const { state, colony, player, wait, clean } = setup();
  clean(() => true);
  wait(2);
  assert.ok('spotlessSmall' in colony.earned);
  assert.ok(!Object.keys(colony.earned).some(key => /(Medium|Large)$/.test(key)));
  assert.ok(!achievementsView(state, player).some(({ key }) => /(Medium|Large)$/.test(key)));
  assert.ok(canUse(state, player, 'paint', 'parade'));
});

test('the old shared percentages become this size’s own, and pay nothing again', async () => {
  const { state, colony, player, clean } = setup();
  clean(r => r % 100 < 51);
  // Everything it can earn, apart from the percentages, so only those can pay.
  colony.earned = Object.fromEntries(ACHIEVEMENTS.map(row => [row.key, 5]));
  for (const { key } of PERCENT) delete colony.earned[key];
  Object.assign(colony.earned, { oneSmall: 5, tenSmall: 5, quarter: 7, half: 8 });
  player.earned = { ...colony.earned };
  player.feature = { keys: ['three', 'lap', 'spotless'], at: 0 };
  const salvage = (colony.hub.salvage = 1000);
  const loaded = begin(...(await reload(state)));
  assert.deepEqual([loaded.colony.earned.quarterSmall, loaded.colony.earned.halfSmall], [7, 8]);
  assert.ok(!('quarter' in loaded.colony.earned) && !('half' in loaded.colony.earned));
  // The one for ten regions is somebody else.
  assert.equal(loaded.colony.earned.ten, 5);
  assert.deepEqual(loaded.players[0].feature.keys, ['threeSmall', 'lap', 'spotlessSmall']);
  for (let i = 0; i < 8; i++) {
    loaded.colony.ticks += hz / 4;
    tickAchievements(loaded);
  }
  assert.equal(loaded.colony.hub.salvage, salvage);
  assert.equal(loaded.version, SAVE_VERSION);
});

test('a new colony has earned nothing', () => {
  const { wait, state, colony, player } = setup();
  wait(3);
  assert.deepEqual([colony.earned, player.earned], [{}, {}]);
  assert.equal(state.events.length, 0);
});

test('every achievement can be earned in a save', () => {
  assert.deepEqual(
    Object.keys(HOW).sort(),
    achievementsFor(0)
      .map(row => row.key)
      .sort(),
  );
  for (const [key, how] of Object.entries(HOW)) {
    const game = setup();
    how(game);
    game.wait(3);
    assert.ok(game.earned(key), `${key}: ${measure(game.state, game.player, byKey[key].ask)}`);
    const news = game.state.events.filter(e => e.type === 'achieved' && e.key === key);
    assert.equal(news.length, 1, key);
    assert.equal(news[0].player, byKey[key].mine ? game.player.id : undefined, key);
    assert.ok(game.colony.hub.salvage >= byKey[key].salvage);
  }
});

test('close is not enough', () => {
  const near = {
    ten: count(9),
    spotlessSmall: game => game.clean(r => r !== 20000),
    purist: mine('toothbrush', 149),
    notRed: finished(99),
    lap: ({ stand, wait }) => {
      // Out to the far side and back the same way.
      for (const i of [...own(41, i => i), ...own(41, i => 40 - i)]) {
        const angle = (i / 80) * 2 * Math.PI;
        stand([0, Math.sin(angle), Math.cos(angle)]);
        wait(0.25);
      }
    },
    corners: at(...[0, 1, 2, 3].map(n => direction(world, site(n)))), // Still buried.
    ratio: game => runLine(game, 0.9, 12 * 60),
    bottleneck: ({ put, wait }) => {
      const b = put('kiln'); // Never worked, so it was never stuck.
      wait(35);
      wait(12, () => (b.ran = (b.ran || 0) + 1));
    },
    nightShift: game => {
      power({ lit: 0, share: 0.4 })(game);
      game.wait(sol / 2);
      power({})(game);
    },
    neverSets: game => {
      power({ lit: 1 })(game);
      game.wait(sol - 20);
      power({ lit: 1, share: 0.9 })(game);
      game.wait(1);
      power({ lit: 1 })(game);
      game.wait(40);
    },
    stormProof: game => {
      power({})(game);
      game.colony.weather = { start: 0 };
      game.wait(20);
      power({ share: 0.5 })(game);
      game.wait(1);
      power({})(game);
      game.colony.weather = null;
    },
    charged: power({ stored: 2.9, capacity: 3 }),
    artRobots: robots('crumb', 9, 5),
    early: ({ colony, wait }) => {
      colony.ticks = hz * 60 * 46;
      colony.time = colony.ticks / hz;
      level(1)({ colony, wait });
    },
  };
  for (const [key, how] of Object.entries(near)) {
    const game = setup();
    how(game);
    game.wait(3);
    assert.ok(!game.earned(key), key);
  }
});

test('a pod or a trip home does not count towards a lap', () => {
  const { stand, wait, player } = setup();
  stand([0, 0.001, 1]);
  wait(1);
  stand([0, 1, -0.2]);
  player.ride = { left: 1 };
  wait(1);
  player.ride = null;
  for (let i = 45; i <= 80; i++) {
    const angle = (i / 80) * 2 * Math.PI;
    stand([0, Math.sin(angle), Math.cos(angle)]);
    wait(0.25);
  }
  assert.ok(!player.earned.lap);
});

test('visits only count together inside one sol', () => {
  const { stand, wait, earned } = setup();
  stand([0, 1, 0]);
  wait(1);
  stand([0, 0, 1]);
  wait(sol + 5);
  stand([0, -1, 0]);
  wait(1);
  assert.ok(earned('northStar') && !earned('poles'));
});

test('real sweeping, a real brush and a real finish are what is counted', () => {
  const { state, colony, player } = setup();
  act(state, { type: 'visit', id: player.id, label: 'dust' });
  const step = (ticks, input = {}) => act(state, { type: 'step', id: player.id, ticks, input });
  step(40, { sweep: true, move: 1 });
  assert.ok(Math.abs(colony.tally.swept - player.tank) < 1e-6 && player.tank > 1);
  assert.equal(colony.tally['swept red'], colony.tally.swept);
  assert.ok(player.been.dust1 >= 0);
  // A trace of dust everywhere nearby, so the next touch of the brush finishes a region.
  for (const region of [...state.world.masks.keys()]) touch(state, region).fill(1);
  Object.assign(player, { tank: 0, cargo: {} });
  step(30, { sweep: true, move: 1 });
  step(70);
  assert.ok(player.tally.toothbrush >= 1);
  assert.ok('cleanSlate' in colony.earned && 'firstSweep' in colony.earned);
  // Each finished region pays its own salvage, and each achievement pays once.
  const prizes = Object.keys(colony.earned).reduce((n, key) => n + byKey[key].salvage, 0);
  assert.equal(colony.hub.salvage, colony.finished - colony.yard + prizes);
});

test('personal ones are each contractor’s own, but pay the colony once', () => {
  const { state, colony, player, wait } = setup();
  const other = { id: 2 };
  enlist(state, other);
  player.owned.push(1);
  wait(2);
  assert.ok('approved' in player.earned && !('approved' in other.earned));
  const paid = colony.hub.salvage;
  other.owned.push(1);
  state.events.length = 0;
  wait(2);
  assert.ok('approved' in other.earned);
  assert.equal(colony.hub.salvage, paid);
  const [event] = state.events.filter(e => e.type === 'achieved');
  assert.deepEqual([event.player, event.salvage], [2, 0]);
});

test('the goal card shows three, replaces an earned one and says so', () => {
  const { state, colony, player, wait } = setup();
  wait(2);
  const first = featuredView(state, player).map(row => row.key);
  assert.equal(first.length, DEEDS.featured);
  assert.deepEqual(first, ['firstSweep', 'cleanSlate', 'approved']);
  assert.equal(state.events.length, 0);
  colony.tally = { swept: 1 };
  wait(2);
  const next = featuredView(state, player).map(row => row.key);
  assert.equal(next.length, DEEDS.featured);
  assert.ok(!next.includes('firstSweep') && next.includes('cleanSlate'));
  const assigned = state.events.filter(e => e.type === 'assigned');
  assert.equal(assigned.length, 1);
  assert.ok(next.includes(assigned[0].key) && assigned[0].player === player.id);
  // Nothing from a later colony level, and nothing that can no longer be earned.
  colony.ticks += DEEDS.early[0] * 60 * hz;
  wait(2);
  for (const { key } of featuredView(state, player)) assert.ok(byKey[key].level === 0 && key !== 'early');
  assert.ok(achievementsView(state, player).find(row => row.key === 'early').late);
});

test('suit colours and depot paint have to be earned', () => {
  const { state, colony, player, wait } = setup();
  const pick = (type, key) => act(state, { type, id: player.id, key });
  assert.throws(() => pick('wear', 'gold'), /Earn/);
  assert.throws(() => pick('paint', 'foundry'), /Earn/);
  assert.throws(() => pick('wear', 'toString'), /Choose/);
  colony.buildings.push({ kind: 'earth', planned: false, regions: [], cells: [], input: [], output: {} });
  wait(2);
  pick('wear', 'gold');
  assert.equal(player.suit, 'gold');
  pick('wear', 'standard');
  assert.ok(!canUse(state, player, 'paint', 'glass'));
  colony.level = 3;
  wait(2);
  pick('paint', 'glass');
  assert.equal(colony.paint, 'glass');
});

test('creative worlds earn nothing and wear everything', () => {
  const { state, colony, player, wait } = setup({ creative: true });
  wait(5);
  assert.deepEqual([colony.earned, featuredView(state, player), state.events], [{}, [], []]);
  act(state, { type: 'wear', id: player.id, key: 'sock' });
  assert.equal(player.suit, 'sock');
});

test('testing worlds earn nothing either', () => {
  const { state, colony, wait } = setup();
  colony.testing = true;
  colony.level = 4;
  wait(5);
  assert.deepEqual([colony.earned, featuredView(state, state.players[0])], [{}, []]);
});

test('a version 13 save is paid for what it had already done, once and quietly', async () => {
  const { state, colony, player, wait } = setup();
  colony.level = 1;
  colony.ticks = 60 * hz * 60;
  colony.time = colony.ticks / hz;
  player.owned.push(1);
  delete colony.earned;
  delete colony.reached;
  delete player.earned;
  const salvage = colony.hub.salvage || 0;
  const loaded = begin(state.world, upgrade({ ...state, version: 13 }));
  assert.equal(loaded.version, SAVE_VERSION);
  assert.deepEqual(Object.keys(loaded.colony.earned).sort(), ['approved', 'foundry']);
  assert.equal(loaded.colony.hub.salvage, salvage + byKey.approved.salvage + byKey.foundry.salvage);
  assert.equal(loaded.events.length, 0);
  assert.match(loaded.notice, /2 achievements/);
  // An hour is too late for the early one, and nobody knows when it happened.
  assert.ok(achievementsView(loaded, loaded.players[0]).find(row => row.key === 'early').late);
  wait(1);
  const again = begin(...(await reload(loaded)));
  assert.deepEqual(again.colony.earned, loaded.colony.earned);
  assert.equal(again.colony.hub.salvage, loaded.colony.hub.salvage);
});

async function reload(state) {
  const saved = await restoreState(await compress(snapshotState(state)));
  return [saved.world, saved];
}

test('the running totals of clean ground match a fresh count', () => {
  const { state, colony, player } = setup();
  measure(state, player, ['bestSector']);
  act(state, { type: 'visit', id: player.id, label: 'dust' });
  colony.level = 4;
  colony.creative = false;
  Object.assign(player, { modules: ['pound'], readyAt: {}, tool: 19, owned: [0, 19] });
  const step = (ticks, input = {}) => act(state, { type: 'step', id: player.id, ticks, input });
  step(10, { jump: true });
  step(60, { pound: true });
  assert.ok(colony.finished > colony.yard + 3);
  const asks = [['biome', 1], ['biomeShare', 1], ['bestSector'], ['north'], ['frostCap'], ['sectors']];
  const running = asks.map(ask => measure(state, player, ask));
  state.census = null;
  assert.deepEqual(
    asks.map(ask => measure(state, player, ask)),
    running,
  );
  assert.ok(ITEMS.salvage);
});
