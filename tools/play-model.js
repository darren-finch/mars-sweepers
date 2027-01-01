// A whole game played by a model contractor, in steps of a few seconds. Unlike the
// budget route in balance-sim.js, work overlaps: the contractor sweeps or builds while
// robots sweep and machines run beside them. Unlocks, projects, prices, achievements and
// kit all go through the game's own code. Everything assumed is in MODEL.
import { achievementsFor, targetOf } from '../src/data/achievements.js';
import { BUILDINGS, FACTORY, RECIPES, buildCost } from '../src/data/factory.js';
import { KIT } from '../src/data/kit.js';
import { LANDING } from '../src/data/landing.js';
import { PLANETS } from '../src/data/planet.js';
import { POWER, drawOf } from '../src/data/power.js';
import { MODEL } from './model.js';
import { DUST, LEVELS, PROJECTS } from '../src/data/progression.js';
import { FLEET_COST, ROBOT, ROBOT_PARTS, ROBOTS } from '../src/data/robots.js';
import { equipment, tierBonus } from '../src/sim/kit.js';
import { upgradeCost } from '../src/sim/layout.js';
import { initProgress, progress, progressCommand, progressView, weight } from '../src/sim/progression.js';
import { robotPrice } from '../src/sim/robots.js';
import { count, measure } from '../src/sim/tally.js';
import { generate } from '../src/world/generate.js';

const mass = LANDING.kg * LANDING.finish;
const surveys = new Map();
// Achievements for exploring and odd jobs. The model never does them, so they are never
// counted as a next step, although a real player always has them to fall back on.
const UNSEEN = new Set(
  'within been sights lap markers allMarkers weather finds logs memos hubsJoined linked linkFar line charged allSol'.split(
    ' ',
  ),
);

// Regions and dust of each tier, and the share that no large rock stands on.
export function survey(size) {
  if (surveys.has(size)) return surveys.get(size);
  const world = generate(size);
  const regions = [0, 0, 0, 0, 0, 0];
  const open = [0, 0, 0, 0, 0, 0];
  for (let id = 0; id < world.count; id++) {
    if (!world.remaining[id]) continue;
    regions[world.biome[id]]++;
    if (world.features[id] !== 2) open[world.biome[id]]++;
  }
  const found = { count: world.count, yard: world.sites[0].regions.length, regions, open };
  surveys.set(size, found);
  return found;
}

export function harvestRate({ colony, players: [player] }, tier, roundTrip = MODEL.roundTrip) {
  const walk = LANDING.walk * (1 + KIT.servos * colony.research.servos);
  let best = 0;
  function consider(kit) {
    if (kit.mk < tier || !kit.tank || kit.special) return;
    const speed = kit.speed ?? walk;
    const rate = Math.min(kit.rate * tierBonus(kit.mk, tier), speed * kit.width);
    const emptiesItself = kit.shot || (player.modules.includes('tether') && !kit.kind);
    const trip = emptiesItself ? 0 : roundTrip / speed;
    best = Math.max(best, kit.tank / (trip + kit.tank / rate));
  }
  for (const tool of player.owned) consider(equipment(colony, { ...player, tool }));
  for (const { id } of colony.vehicles) consider(equipment(colony, { ...player, vehicle: id }));
  if (!best) throw new Error(`No kit can harvest ${DUST[tier - 1]}.`);
  return best;
}

// Kilograms a second from one robot, from the same sums its jobs are timed with.
export function robotRate(colony, kind, mk, tier, pace = 1) {
  if (tier > mk) return 0;
  const { rate, speed, tank, shot } = ROBOTS[kind];
  const { research } = colony;
  pace *= 1 + ROBOT.speedBonus * (research.robotSpeed || 0);
  const power = rate * tierBonus(mk, tier) * pace;
  const hop = Math.sqrt(LANDING.kg) / (speed * pace);
  if (shot) return mass / (Math.max(ROBOT.leastSweep, mass / power) + hop);
  const load = tank * (1 + ROBOT.tankBonus * (research.robotTank || 0));
  const haul = (2 * MODEL.haul * ROBOT.radius[mk]) / (speed * pace);
  return load / (load / power + haul + (load / mass) * hop + ROBOT.unloadSeconds);
}

// A panel's average over a whole sol, as a share of its best. The sun reaches full
// power at `fullSun`, and half of every sol is night.
const low = Math.asin(POWER.fullSun);
const SUNSHINE = ((2 * (1 - Math.cos(low))) / POWER.fullSun + Math.PI - 2 * low) / (2 * Math.PI);

const sum = list => list.reduce((a, b) => a + b, 0);
const weigh = cost => sum(Object.entries(cost).map(([item, n]) => n * weight(item)));
const times = (cost, n) => Object.fromEntries(Object.entries(cost).map(([item, k]) => [item, k * n]));

export function play(planet, skill = 'decent') {
  const size = PLANETS.findIndex(p => p.name.toLowerCase() === planet);
  const style = MODEL.players[skill];
  if (size < 0 || !style) throw new Error('Check the planet name and the kind of player.');
  const land = survey(size);
  const { step: dt } = MODEL;

  const player = { id: 1, tool: 0, specialMk: undefined };
  const colony = {
    hub: {},
    ticks: 0,
    time: 0,
    finished: land.yard,
    buildings: [{ kind: 'hub', site: 0 }],
    belts: [{ path: { length: 0 } }],
    robots: [],
    fleet: Object.fromEntries(Object.entries(ROBOTS).map(([kind, { mk }]) => [kind, mk])),
    production: { items: {} },
    basesFound: [],
    satellites: 0,
    founded: null,
    reached: {},
    earned: {},
    tally: {},
  };
  const empty = () => ({ done: [], total: [] });
  const state = {
    players: [player],
    colony,
    world: { size, count: land.count, sites: [{ regions: { length: land.yard } }] },
    // Only what achievements ask about. Sectors are not modelled, so they stay unearned.
    census: {
      biomes: { done: [0, land.yard, 0, 0, 0, 0], total: land.regions.slice() },
      sectors: empty(),
      rust: empty(),
      caps: empty(),
      north: [],
    },
    watch: { grids: new Map(), intake: [] },
    power: { grids: [{ made: 0, stored: 0, capacity: 0, members: [] }] },
  };
  state.census.biomes.total[1] += land.yard;
  initProgress(state);
  progressCommand(state, player, { type: 'project', active: true });
  const { hub } = colony;

  const left = land.regions.map(n => n * mass);
  const swept = [0, 0, 0, 0, 0, 0];
  const machines = {}; // kind: { n, mk, busy }
  const yard = { dock: { n: 0, mk: 1 }, catcher: { n: 0, mk: 3 }, solar: 0, array: 0, battery: 0 };
  const timeline = [];
  const levelHours = {};
  const rates = [];
  let seconds = 0,
    chores = 0,
    dockDust = 0,
    powered = 1,
    levelStart = 0,
    dustAtStart = sum(left),
    planned = 0,
    view = null,
    kit = [];

  /* Keeping track */

  const has = key => colony.advancements.includes(key);
  const own = kind => colony.robots.filter(r => r.kind === kind).length;
  const endgame = () => (colony.finished >= land.count * ROBOT.endgame ? 1 + ROBOT.endgameBonus : 1);
  function refresh() {
    view = progressView(state, player);
    kit = DUST.map((_, i) => (i <= colony.level ? harvestRate(state, i + 1) : 0));
  }
  function record(name, kind) {
    timeline.push({ name, kind, seconds, phase: kind === 'phase' });
  }

  function todo() {
    const lines = view.research.filter(r => r.ranks);
    return (
      view.advancements.filter(r => !r.done && !r.waits?.phase).length +
      view.research.filter(r => !r.ranks && !r.done).length +
      sum(lines.map(r => Math.max(0, r.cap - r.rank))) +
      view.upgrades.length
    );
  }

  // How far through this level the colony is, by raw dust delivered.
  function levelShare() {
    if (!view.phase) return 1 - sum(left) / dustAtStart;
    const phases = PROJECTS[colony.level].map(({ cost }) => weigh(cost));
    const { index, cost, delivered } = view.phase;
    const part = sum(
      Object.keys(cost).map(
        item =>
          ((delivered[item] || 0) / cost[item]) * weigh({ [item]: PROJECTS[colony.level][index].cost[item] }),
      ),
    );
    return (sum(phases.slice(0, index)) + part) / sum(phases);
  }

  /* Sweeping */

  function sweep(tier, kg) {
    kg = Math.min(kg, left[tier]);
    if (!(kg > 0)) return 0;
    const item = DUST[tier - 1];
    const before = Math.floor(swept[tier] / mass + 1e-6);
    swept[tier] += kg;
    left[tier] -= kg;
    if (left[tier] < 1e-6) left[tier] = 0;
    const regions = Math.floor(swept[tier] / mass + 1e-6) - before;
    hub[item] = (hub[item] || 0) + kg;
    hub.salvage = (hub.salvage || 0) + tier * regions;
    colony.finished += regions;
    state.census.biomes.done[tier] += regions;
    count(colony, 'swept', kg);
    count(colony, `swept ${item}`, kg);
    return kg;
  }

  // Robots go where they are aimed, but what lies around them is mixed.
  function shares(wants, mk) {
    const open = left.map((kg, tier) => (tier && tier <= Math.min(mk, colony.level + 1) ? kg : 0));
    const all = sum(open);
    if (!all) return open;
    const wanted = open.map((kg, tier) => Math.min(kg, wants[tier] || 0));
    const total = sum(wanted);
    return open.map(
      (kg, tier) =>
        (total ? (MODEL.aim * wanted[tier]) / total : 0) + ((total ? 1 - MODEL.aim : 1) * kg) / all,
    );
  }

  function robotsWork(wants) {
    let belts = 0;
    for (const kind in ROBOTS) {
      const byMk = [0, 0, 0, 0, 0, 0];
      for (const r of colony.robots) if (r.kind === kind) byMk[r.mk]++;
      let working = kind === 'orbital' ? 2 * colony.satellites : Infinity;
      if (kind === 'crumb') working = yard.dock.n * (ROBOT.slots[yard.dock.mk] + colony.research.docks);
      byMk.forEach((n, mk) => {
        n = Math.min(n, working);
        working -= n;
        if (!n) return;
        const pace = endgame() * (kind === 'crumb' ? powered : 1);
        shares(wants, mk).forEach((share, tier) => {
          if (!share) return;
          let kg = share * n * MODEL.busy * robotRate(colony, kind, mk, tier, pace) * dt;
          if (kind !== 'crumb') kg *= Math.min(1, catching());
          kg = sweep(tier, kg);
          belts += kg;
          if (kind === 'crumb') dockDust += kg;
          else count(colony, 'caught', kg / ROBOTS[kind].shot);
        });
      });
    }
    // Move a dock on once most of the dust it reaches has gone.
    const reach = MODEL.dockWork * Math.PI * ROBOT.radius[yard.dock.mk] ** 2;
    while (dockDust > reach) {
      dockDust -= reach;
      chores += MODEL.seconds.dock;
    }
    return belts;
  }

  // Capsules caught against capsules fired, when everything is running.
  function catching(extra = 0) {
    let fired = extra;
    for (const { kind, mk } of colony.robots)
      if (ROBOTS[kind].shot) fired += (60 * robotRate(colony, kind, mk, 1, endgame())) / ROBOTS[kind].shot;
    return fired ? (yard.catcher.n * ROBOT.catches.receiver[yard.catcher.mk]) / fired : Infinity;
  }

  /* Machines */

  const speedOf = (kind, mk) =>
    (1 + (mk - 1) * FACTORY.mkSpeed) *
    (1 + colony.research.machine * FACTORY.machineSpeed) *
    (colony.machineBonus ? 1 + FACTORY.machineBonus : 1) *
    (colony.kilnBonus && kind === 'kiln' && mk === 1 ? 1 + FACTORY.kilnBonus : 1) *
    powered;

  // Work through one order: use what is in the hub, make what can be made this step, and
  // add up what is still short. Higher orders keep what they will need.
  function make(item, n, now) {
    const take = Math.min(n, now.free[item] || 0);
    now.free[item] = (now.free[item] || 0) - take;
    n -= take;
    if (n <= 1e-9) return;
    const recipe = RECIPES[item];
    if (!recipe) {
      const tier = item === 'salvage' ? colony.level + 1 : DUST.indexOf(item) + 1;
      const kg = item === 'salvage' ? (n / tier) * mass : n;
      now.first ||= tier;
      now.wants[tier] += kg;
      return;
    }
    const { machine: kind, inputs, amount, tier } = recipe;
    const line = machines[kind];
    const saved = 1 - Math.min(FACTORY.maxEfficiency, colony.research.efficiency * FACTORY.efficiency);
    const cost = times(inputs, saved);
    const batches = n / amount;
    if (!line || line.mk < tier) now.missing ??= { kind, mk: tier };
    let can = 0;
    if (line && line.mk >= tier) {
      now.time[kind] ??= line.n * speedOf(kind, line.mk) * dt * MODEL.uptime;
      now.load[kind] = (now.load[kind] || 0) + batches * recipe.seconds;
      can = Math.min(batches, now.time[kind] / recipe.seconds);
      for (const [input, k] of Object.entries(cost)) can = Math.min(can, (now.free[input] || 0) / k);
      now.time[kind] -= can * recipe.seconds;
      line.used += can * recipe.seconds;
      for (const [input, k] of Object.entries(cost)) {
        hub[input] -= can * k;
        now.free[input] -= can * k;
      }
      hub[item] = (hub[item] || 0) + can * amount;
      (colony.production.items[item] ??= { total: 0 }).total += can * amount;
    }
    for (const [input, k] of Object.entries(cost)) make(input, (batches - can) * k, now);
  }

  /* What the contractor does next */

  const affordable = cost => Object.entries(cost).every(([item, n]) => (hub[item] || 0) >= n - 1e-6);
  function pay(cost) {
    for (const [item, n] of Object.entries(cost)) hub[item] = Math.max(0, hub[item] - n);
  }

  function buyRow(row, kind) {
    return {
      cost: row.cost,
      act() {
        if (row.base) colony.buildings.push({ kind: 'hub', site: row.base });
        progressCommand(state, player, row.command);
        if (row.ability && player.modules.length < colony.level) player.modules.push(row.ability);
        chores += MODEL.seconds.buy + (row.base ? MODEL.seconds.base : 0);
        record(row.ranks ? `${row.name} ${row.rank + 1}` : row.name, kind);
        refresh();
      },
    };
  }

  // Unlocks are bought in step with the project, the most useful first.
  function nextUnlock(share) {
    const open = [...view.advancements, ...view.research, ...view.upgrades].filter(r => r.command);
    const must = open.find(r => r.required);
    if (must) return buyRow(must, 'unlock');
    if (!open.length || 1 - todo() / planned > share * MODEL.pace + MODEL.lead) return null;
    const rank = r => {
      const i = MODEL.first.indexOf(r.key);
      return i < 0 ? MODEL.first.length : i;
    };
    open.sort((a, b) => rank(a) - rank(b) || weigh(a.cost) - weigh(b.cost));
    return buyRow(open[0], open[0].ranks ? 'research' : 'unlock');
  }

  function build(kind, n, mk, secs, done) {
    const cost = times(buildCost(kind, mk), n);
    const metres = MODEL.belt[kind] ?? (BUILDINGS[kind].category === 'Power' ? 0 : MODEL.belt.other);
    const red = (metres / 12) * buildCost('belt', 1).red * n;
    if (red) cost.red = (cost.red || 0) + red;
    return {
      cost,
      act() {
        for (let i = 0; i < n; i++) colony.buildings.push({ kind, mk });
        colony.belts[0].path.length += metres * n;
        chores += secs * n;
        done();
      },
    };
  }

  const cap = kind => Math.ceil((MODEL.machines[kind] ?? MODEL.machines.other)[size] * style.factory);
  function addMachine(kind, mk) {
    const line = machines[kind];
    if (line && line.mk < mk)
      return {
        cost: times(upgradeCost({ kind, mk: line.mk }), line.n),
        act() {
          line.mk++;
          chores += MODEL.seconds.upgrade * line.n;
        },
      };
    return build(kind, 1, mk, MODEL.seconds.machine, () => {
      if (line) line.n++;
      else machines[kind] = { n: 1, mk, used: 0, busy: 0 };
    });
  }

  function nextBuild(now, share) {
    const { level } = colony;
    const top = level + 1;
    const open = kind => has(BUILDINGS[kind].advancement);
    const { missing } = now;
    if (missing && open(missing.kind) && !(machines[missing.kind]?.mk >= missing.mk))
      return addMachine(missing.kind, machines[missing.kind] ? machines[missing.kind].mk + 1 : missing.mk);
    if (open('solar') && powered < 0.98) {
      const kind = top >= 4 && machines.assembler?.mk >= 4 ? 'array' : 'solar';
      const mk = kind === 'array' ? top : 2;
      if (yard.battery * MODEL.panelsEach < yard.solar + yard.array)
        return build('battery', 1, Math.max(2, top), MODEL.seconds.panel, () => yard.battery++);
      return build(kind, 1, mk, MODEL.seconds.panel, () => yard[kind]++);
    }
    // More of whatever is holding everything else up.
    const slow = Object.keys(now.load)
      .filter(kind => machines[kind].n < cap(kind))
      .map(kind => ({ kind, wait: now.load[kind] / (machines[kind].n * speedOf(kind, machines[kind].mk)) }))
      .sort((a, b) => b.wait - a.wait)[0];
    const machine = slow?.wait > MODEL.patience[size] * 60 && addMachine(slow.kind, machines[slow.kind].mk);

    const want = kind => {
      const at = l => MODEL.fleet[kind][l]?.[size] ?? 0;
      return Math.round(
        (at(level - 1) + (at(level) - at(level - 1)) * Math.min(1, share * MODEL.ramp)) * style.factory,
      );
    };
    let robot = null;
    if (open('dock')) robot = nextRobot(want, top);
    // Take turns, so neither one starves the other.
    return machine && robot
      ? colony.buildings.length % 2
        ? machine
        : robot
      : machine || robot || upgrades(top);
  }

  function nextRobot(want, top) {
    if (own('orbital') < want('orbital') && has('orbital')) {
      if (2 * colony.satellites <= own('orbital')) {
        if (!machines.rocket) return addMachine('rocket', 5);
        return { cost: { satellite: 1 }, act: () => colony.satellites++ };
      }
      if (catching(100) < 1) return catcher(top);
      return robots('orbital', 1);
    }
    if (own('mop') < want('mop') && has('mop')) return catching(20) < 1 ? catcher(top) : robots('mop', 1);
    for (const kind of ['crumb', 'mop']) {
      const mk = colony.fleet[kind];
      if (mk < top && own(kind) && FLEET_COST[kind][mk + 1])
        return {
          cost: FLEET_COST[kind][mk + 1],
          act() {
            colony.fleet[kind]++;
            record(`${ROBOTS[kind].name} Mk.${mk + 1}`, 'unlock');
          },
        };
      const old = colony.robots.filter(r => r.kind === kind && r.mk < mk).slice(0, ROBOT.bays);
      if (old.length)
        return {
          cost: times(ROBOT_PARTS[kind][old[0].mk + 1], old.length),
          act() {
            const from = old[0].mk;
            for (const r of old) if (r.mk === from) r.mk++;
            count(colony, 'refits', old.length);
          },
        };
    }
    if (own('crumb') < want('crumb')) {
      const slots = yard.dock.n * (ROBOT.slots[yard.dock.mk] + colony.research.docks);
      if (own('crumb') >= slots)
        return build('dock', 1, yard.dock.mk, MODEL.seconds.dock, () => yard.dock.n++);
      return robots('crumb', Math.min(4, slots - own('crumb')));
    }
    return null;
  }
  const catcher = top => {
    if (yard.catcher.mk < top && yard.catcher.n) return raise(yard.catcher, 'receiver');
    return build('receiver', 1, yard.catcher.mk, MODEL.seconds.catcher, () => yard.catcher.n++);
  };
  const raise = (line, kind) => ({
    cost: times(upgradeCost({ kind, mk: line.mk }), line.n),
    act() {
      line.mk++;
      chores += MODEL.seconds.upgrade * line.n;
    },
  });
  const robots = (kind, n) => ({
    cost: times(robotPrice(colony, kind), n),
    act() {
      for (let i = 0; i < n; i++) colony.robots.push({ kind, mk: colony.fleet[kind] });
    },
  });
  function upgrades(top) {
    if (yard.dock.n && yard.dock.mk < top) return raise(yard.dock, 'dock');
    if (yard.catcher.n && yard.catcher.mk < top) return raise(yard.catcher, 'receiver');
    const old = Object.keys(machines).find(kind => machines[kind].mk < top);
    return old ? addMachine(old, machines[old].mk + 1) : null;
  }

  function runPower() {
    let draw = yard.dock.n * drawOf('dock', yard.dock.mk);
    for (const [kind, line] of Object.entries(machines)) {
      line.busy = Math.min(1, line.used / (line.n * speedOf(kind, line.mk) * dt));
      line.used = 0;
      draw += line.n * drawOf(kind, line.mk) * Math.max(POWER.idle, line.busy);
    }
    const bonus =
      (1 + POWER.solarResearch * colony.research.solar) * (colony.solarBonus ? 1 + POWER.solarProject : 1);
    const peak =
      (yard.solar * POWER.panel[2] + yard.array * POWER.panel[Math.max(4, colony.level + 1)]) * bonus;
    const hubs = colony.buildings.filter(b => b.kind === 'hub').length;
    const made = hubs * POWER.hub + peak * SUNSHINE;
    state.power.grids[0].made = hubs * POWER.hub + peak;
    powered = draw ? Math.max(POWER.floor, Math.min(1, made / draw)) : 1;
  }

  function explore() {
    [1, 2, 3].forEach(site => {
      const tier = [0, 3, 4, 5][site];
      if (colony.basesFound.includes(site) || swept[tier] < MODEL.baseFound * land.regions[tier] * mass)
        return;
      colony.basesFound.push(site);
      refresh();
    });
  }

  function achievements() {
    for (const row of achievementsFor(world.size)) {
      if (
        UNSEEN.has(row.ask[0]) ||
        colony.earned[row.key] ||
        measure(state, player, row.ask) < targetOf(row, size) - 1e-6
      )
        continue;
      colony.earned[row.key] = true;
      hub.salvage = (hub.salvage || 0) + row.salvage;
      record(row.name, 'achievement');
    }
  }

  /* The game */

  refresh();
  planned = todo();
  while (!colony.founded) {
    if (seconds > MODEL.giveUp * MODEL.hours[size] * 3600)
      throw new Error(
        `Still at ${LEVELS[colony.level]} on ${planet} after ${(seconds / 3600).toFixed(0)} h.`,
      );
    seconds += dt;
    colony.time = seconds;
    const share = levelShare();
    const now = { free: { ...hub }, time: {}, load: {}, wants: [0, 0, 0, 0, 0, 0], first: 0, missing: null };

    // Everything wanted, in order. The project gets whatever is left.
    const reserved = {};
    let unlock = nextUnlock(share);
    if (unlock && affordable(unlock.cost)) {
      unlock.act();
      unlock = null;
      now.free = { ...hub };
    }
    const orders = [];
    if (unlock) orders.push(unlock);
    for (const { cost } of orders) for (const [item, n] of Object.entries(cost)) make(item, n, now);
    let next = nextBuild(state.last ?? now, share);
    // Building more than one thing a step is fine while there are hands and goods for it.
    for (let i = 0; next && chores < 2 * dt && i < 6; i++) {
      const spare = Object.entries(next.cost).every(([item, n]) => (now.free[item] || 0) >= n - 1e-6);
      if (!spare) break;
      pay(next.cost);
      for (const [item, n] of Object.entries(next.cost)) now.free[item] -= n;
      next.act();
      next = nextBuild(state.last ?? now, share);
    }
    if (next) {
      orders.push(next);
      for (const [item, n] of Object.entries(next.cost)) make(item, n, now);
    }
    for (const { cost } of orders)
      for (const [item, n] of Object.entries(cost)) reserved[item] = (reserved[item] || 0) + n;

    if (view.phase) {
      const { cost, paid, name } = view.phase;
      for (const [item, n] of Object.entries(cost)) make(item, n - (paid[item] || 0), now);
      const held = {};
      for (const [item, n] of Object.entries(reserved)) {
        held[item] = Math.min(n, hub[item] || 0);
        hub[item] -= held[item];
      }
      const { level, project } = colony;
      const { index } = project;
      progress(state);
      for (const [item, n] of Object.entries(held)) hub[item] += n;
      if (colony.level !== level || colony.project.index !== index) record(name, 'phase');
      if (colony.level !== level) {
        levelHours[LEVELS[level]] = (seconds - levelStart) / 3600;
        rates.push({ level: LEVELS[level], ...summary() });
        levelStart = colony.reached[colony.level] = seconds;
        dustAtStart = sum(left);
        if (colony.level < PROJECTS.length) progressCommand(state, player, { type: 'project', active: true });
        refresh();
        planned = todo();
      } else view = progressView(state, player);
    }
    state.last = now;

    const free = Math.max(0, dt - chores);
    chores = Math.max(0, chores - dt);
    if (free) {
      let tier = now.first && left[now.first] ? now.first : 0;
      if (!tier)
        tier = left.reduce(
          (best, kg, i) => (i && i <= colony.level + 1 && kg > (left[best] || 0) ? i : best),
          0,
        );
      if (tier) sweep(tier, free * style.coverage * kit[tier - 1]);
    }
    const belted = robotsWork(now.wants) / dt;
    state.watch.intake.push((state.watch.intake.at(-1) ?? 0) + 60 * belted);
    if (state.watch.intake.length > 61) state.watch.intake.shift();
    runPower();
    explore();
    if (Math.round(seconds / dt) % MODEL.checkEvery === 0) achievements();
    if (sum(left) < 1 && colony.buildings.some(b => b.site === 3)) colony.founded = { time: seconds };
  }
  achievements();
  levelHours[LEVELS[4]] = (seconds - levelStart) / 3600;
  rates.push({ level: LEVELS[4], ...summary() });

  function summary() {
    return {
      clean: 1 - sum(left) / sum(land.regions.map(n => n * mass)),
      robots: Object.fromEntries(Object.keys(ROBOTS).map(kind => [kind, own(kind)])),
      machines: Object.fromEntries(Object.entries(machines).map(([kind, { n }]) => [kind, n])),
      panels: yard.solar + yard.array,
      todo: todo(),
      powered,
    };
  }

  return { planet, skill, hours: seconds / 3600, levelHours, timeline, rates, swept, ...gaps(timeline) };
}

function longest(events) {
  let last = 0;
  let best = { seconds: 0 };
  for (const { seconds, name } of events) {
    if (seconds - last > best.seconds) best = { seconds: seconds - last, before: name, at: last };
    last = seconds;
  }
  return best;
}
const gaps = timeline => ({
  gap: longest(timeline),
  phaseGap: longest(timeline.filter(e => e.phase)),
});
