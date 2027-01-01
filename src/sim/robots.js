// The robot fleet. Every robot works through timed jobs: drive, sweep, unload, refit.
// Nothing happens between the start and the end of a job except dust coming up, so a
// robot on the far side of Mars and one at the player's feet run the same sums. The
// only difference is that nearby robots cut real brush marks as they go.
import { RAW_DUST } from '../data/kit.js';
import { LANDING } from '../data/landing.js';
import { FLEET_COST, ROBOT, ROBOT_PARTS, ROBOTS } from '../data/robots.js';
import { siteOf } from '../world/lattice.js';
import { cross, direction, dot, unit } from '../world/surface.js';
import { regionAt } from '../world/grid.js';
import { clearCells, patchesOf, regionKg, settleRegion, stripsFor } from './brush.js';
import { receive, record, room } from './flow.js';
import { tierBonus } from './kit.js';
import { metresBetween, nearest, route } from './paths.js';
import { cellsDone, metresPerCell, progressOf, robotSpot, stripSpot } from './robot-motion.js';
import { count } from './tally.js';

const { hz } = LANDING;
const seconds = n => Math.max(1, Math.round(n * hz));
const mass = stock => Object.values(stock).reduce((sum, n) => sum + n, 0);

export function initRobots({ colony }) {
  colony.robots ??= [];
  colony.nextRobot ??= 1;
  colony.fleet ??= {};
  for (const kind in ROBOTS) colony.fleet[kind] ??= ROBOTS[kind].mk;
  colony.fleetAuto ??= true;
}

/* Who is where */

// Looked up from the lists whenever they change, never saved.
const indexes = new WeakMap();
function indexOf(state) {
  const { colony, world } = state;
  let index = indexes.get(colony);
  if (index?.version === colony.layoutVersion && index.count === colony.robots.length) return index;
  const standing = colony.buildings.filter(b => !b.planned);
  const place = b => ({ b, p: siteOf(world, b) });
  index = {
    version: colony.layoutVersion,
    count: colony.robots.length,
    hubs: standing.filter(b => b.kind === 'hub'),
    docks: new Map(standing.filter(b => b.kind === 'dock').map(b => [b.id, b])),
    beacons: standing.filter(b => b.kind === 'beacon').map(place),
    catchers: standing.filter(b => b.kind === 'hopper' && ROBOT.catches[b.mk]).map(place),
    crews: new Map(),
    claims: new Map(),
  };
  for (const robot of colony.robots) {
    if (robot.dock != null && !index.docks.has(robot.dock)) robot.dock = null;
    if (robot.dock != null) index.crews.set(robot.dock, (index.crews.get(robot.dock) ?? 0) + 1);
    if (robot.target != null) index.claims.set(robot.target, robot.id);
  }
  indexes.set(colony, index);
  return index;
}

export const slotsOf = (colony, dock) => ROBOT.slots[dock.mk] + (colony.research.docks || 0);

function assign(state, robot, dock) {
  const { crews } = indexOf(state);
  if (robot.dock != null) crews.set(robot.dock, crews.get(robot.dock) - 1);
  robot.dock = dock?.id ?? null;
  if (dock) crews.set(dock.id, (crews.get(dock.id) ?? 0) + 1);
}

function claim(state, robot, region) {
  const { claims } = indexOf(state);
  if (robot.target != null && claims.get(robot.target) === robot.id) claims.delete(robot.target);
  robot.target = region;
  if (region != null) claims.set(region, robot.id);
}

/* What robots can do */

const endgame = ({ world, colony }) =>
  colony.finished >= world.count * ROBOT.endgame ? 1 + ROBOT.endgameBonus : 1;

function pace(state, robot) {
  const { colony } = state;
  const dock = robot.dock != null && indexOf(state).docks.get(robot.dock);
  const power = dock ? (dock.power ?? 1) : 1;
  return (1 + ROBOT.speedBonus * (colony.research.robotSpeed || 0)) * endgame(state) * Math.max(0.05, power);
}

const tankOf = (colony, { kind }) =>
  ROBOTS[kind].tank
    ? ROBOTS[kind].tank * (1 + ROBOT.tankBonus * (colony.research.robotTank || 0))
    : ROBOTS[kind].shot * ROBOT.hold;

export const rangeOf = (colony, { kind, mk }) =>
  ROBOTS[kind].range *
  (1 + ROBOT.rangeMk) ** (mk - ROBOTS[kind].mk) *
  (1 + ROBOT.rangeResearch * (colony.research.capsule || 0));

/* Work */

// How many regions around a dock still need doing. Counting them all is slow enough
// to be worth remembering for a few seconds, and it is saved so a reload agrees.
const reaches = new WeakMap();
function reachOf(world, dock) {
  const old = reaches.get(dock);
  if (old?.mk === dock.mk && old.region === dock.region) return old.regions;
  const regions = [];
  const limit = Math.cos(ROBOT.radius[dock.mk] / world.radius);
  const p = direction(world, dock.region);
  nearest(
    world,
    dock.region,
    id => {
      regions.push(id);
      return false;
    },
    { inside: id => dot(direction(world, id), p) >= limit, limit: Infinity },
  );
  reaches.set(dock, { mk: dock.mk, region: dock.region, regions });
  return regions;
}

export function workAt({ world, colony }, dock) {
  if (dock.work && colony.ticks < dock.work.until) return dock.work;
  const work = { until: colony.ticks + seconds(ROBOT.rest), byTier: [0, 0, 0, 0, 0, 0] };
  for (const id of reachOf(world, dock)) if (world.remaining[id]) work.byTier[world.biome[id]]++;
  dock.work = work;
  return work;
}
// A dock may be told which dusts to go for, as a list of tiers. Nothing chosen means all.
const wants = (dock, tier) => !dock.dusts || dock.dusts.includes(tier);
const openFor = (state, dock, mk) =>
  workAt(state, dock).byTier.reduce((sum, n, tier) => sum + (tier <= mk && wants(dock, tier) ? n : 0), 0);

// The nearest dock with a free slot, preferring one with work for this robot.
function findDock(state, robot, needWork = false) {
  const { world, colony } = state;
  const { docks, crews } = indexOf(state);
  let best = null,
    score = Infinity;
  for (const dock of docks.values()) {
    if (dock.id === robot.dock || (crews.get(dock.id) ?? 0) >= slotsOf(colony, dock)) continue;
    const open = openFor(state, dock, robot.mk);
    // Leave a dock alone when the crew it has already covers what is left.
    const busy = open > (crews.get(dock.id) ?? 0);
    if (needWork && !busy) continue;
    const far = metresBetween(world, robot.at, dock.region) + (busy ? 0 : 1e6);
    if (far >= score) continue;
    score = far;
    best = dock;
  }
  return best;
}

function findWork(state, robot) {
  const { world, colony } = state;
  const { docks, claims, beacons, catchers } = indexOf(state);
  const dock = robot.kind === 'crumb' ? docks.get(robot.dock) : null;
  const suits = id =>
    world.remaining[id] > 0 &&
    world.biome[id] <= robot.mk &&
    !claims.has(id) &&
    (!dock || wants(dock, world.biome[id]));
  const travel = path => (ROBOTS[robot.kind].hover ? [robot.at, path.at(-1)] : path);
  let inside = null;
  if (dock) {
    const limit = Math.cos(ROBOT.radius[dock.mk] / world.radius);
    const p = direction(world, dock.region);
    inside = id => dot(direction(world, id), p) >= limit;
  } else if (catchers.length) {
    const limit = Math.cos((0.95 * rangeOf(colony, robot)) / world.radius);
    inside = id => {
      const p = direction(world, id);
      return catchers.some(c => dot(c.p, p) >= limit);
    };
  }
  // Beacons come first, nearest first.
  const calls = beacons
    .filter(({ b }) => !inside || inside(b.region))
    .sort((a, b) => metresBetween(world, a.b.region, robot.at) - metresBetween(world, b.b.region, robot.at));
  for (const { b, p } of calls) {
    const limit = Math.cos(ROBOT.beacon / world.radius);
    const found = nearest(world, b.region, id => suits(id) && (!inside || inside(id)), {
      inside: id => dot(direction(world, id), p) >= limit,
    });
    if (found) return travel(route(world, robot.at, found.at(-1), colony.layoutVersion));
  }
  if (robot.kind === 'crumb') return nearest(world, robot.at, suits, { inside, limit: Infinity });
  const limit = ROBOTS[robot.kind].hover ? Infinity : 8000;
  const near = nearest(world, robot.at, id => suits(id) && (!inside || inside(id)), { limit });
  if (near) return travel(near);
  if (!inside) return null;
  // Nothing close by. Try around each hopper before giving up.
  for (const { b } of catchers) {
    const found = nearest(world, b.region, id => suits(id) && inside(id), { limit });
    if (found) return travel(route(world, robot.at, found.at(-1), colony.layoutVersion));
  }
  return null;
}

/* Jobs */

// Where the robot really is right now. Each job begins there, so nothing ever jumps.
// Seven decimals are about a millimetre.
const tidy = p => p.map(n => Math.round(n * 1e7) / 1e7);
const here = ({ world, colony }, robot) => tidy(robotSpot(world, robot, colony.ticks));
const apart = ({ radius }, a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * radius;

// A spot of its own to stand in around a dock or a base, so a crew never stacks up.
function parkingSpot({ world, colony }, robot, region) {
  const { docks, hubs } = indexOf({ world, colony });
  const dock = docks.get(robot.dock);
  const atDock = dock?.region === region;
  const metres =
    (atDock ? ROBOT.park[robot.kind] : hubs.some(b => b.region === region) ? ROBOT.hubPark : 0) +
    (robot.id % 3) * 0.5;
  const up = atDock ? siteOf(world, dock) : direction(world, region);
  const side = unit(Math.abs(up[1]) > 0.99 ? cross([1, 0, 0], up) : cross([0, 1, 0], up));
  const front = cross(up, side);
  const angle = robot.id * 2.4;
  const [x, z] = [Math.cos(angle), Math.sin(angle)].map(n => (n * metres) / world.radius);
  return tidy(unit(up.map((n, k) => n + side[k] * x + front[k] * z)));
}

function start(state, robot, job, length) {
  const now = state.colony.ticks;
  if (job.type !== 'drive' && job.type !== 'sweep') job.p = here(state, robot);
  robot.job = { ...job, start: now, end: now + length };
  robot.due = robot.job.end;
  robot.rev = (robot.rev || 0) + 1;
}

function wait(state, robot, note, length = ROBOT.rest) {
  claim(state, robot, null);
  // Spread the retries out, so a whole fleet never looks for work on one tick.
  const ticks = seconds(length) + (robot.id % 37);
  if (robot.job?.type === 'idle' && robot.note === note) {
    robot.due = state.colony.ticks + ticks;
    return;
  }
  robot.note = note;
  start(state, robot, { type: 'idle' }, ticks);
}

function drive(state, robot, path, then) {
  const { world } = state;
  robot.note = '';
  const goal = path.at(-1);
  const from = here(state, robot);
  const to = then === 'sweep' ? firstDust(state, robot, goal) : parkingSpot(state, robot, goal);
  let metres = path.length < 3 ? apart(world, from, to) : 0;
  if (path.length > 2) {
    metres = apart(world, from, direction(world, path[1])) + apart(world, direction(world, path.at(-2)), to);
    for (let i = 2; i < path.length - 1; i++) metres += metresBetween(world, path[i - 1], path[i]);
  }
  const job = { type: 'drive', path, then, from, to };
  if (metres < 0.5) {
    robot.at = goal;
    robot.job = { ...job, start: state.colony.ticks, end: state.colony.ticks };
    return arrive(state, robot);
  }
  start(state, robot, job, seconds(metres / travel(state, robot)));
}
const travel = (state, robot) => ROBOTS[robot.kind].speed * pace(state, robot);

// The place in a region where a robot would start sweeping.
function firstDust(state, { kind }, region) {
  const [k] = stripsFor(state, kind, region, regionKg(state, region), 1);
  return tidy(stripSpot(state.world, kind, region, k));
}

function sweep(state, robot, region) {
  const { world, colony } = state;
  const { rate, shot } = ROBOTS[robot.kind];
  const tier = world.biome[region];
  const kg = regionKg(state, region);
  if (!(kg > 0) || tier > robot.mk) return choose(state, robot);
  const space = tankOf(colony, robot) - robot.tank;
  if (space < 1) return deliver(state, robot);
  let power = rate * tierBonus(robot.mk, tier) * pace(state, robot);
  if (shot) {
    const slow = !catcherFor(state, robot, region);
    if (slow) power *= ROBOT.stranded;
    robot.note = slow ? 'No hopper in range' : '';
  } else robot.note = '';
  const share = Math.min(1, space / kg);
  const strips = stripsFor(state, robot.kind, region, kg, share);
  const metres = metresPerCell(robot.kind);
  const dusty = patchesOf(state, robot.kind, region, strips, ROBOT.bare / metres, ROBOT.patches);
  // Sweep each patch as fast as its dust allows, and drive over the bare ground between.
  const speed = travel(state, robot);
  const spot = k => stripSpot(world, robot.kind, region, k);
  const from = here(state, robot);
  let time = 0,
    stand = from;
  const patches = dusty.map(patch => {
    const t0 = time + apart(world, stand, spot(patch.k0)) / speed;
    time = t0 + Math.max(patch.kg / power, ((patch.k1 - patch.k0) * metres) / speed);
    stand = spot(patch.k1);
    return [patch.k0, patch.k1, Math.round(t0 * hz), Math.round(time * hz)];
  });
  const k0 = dusty[0]?.k0 ?? strips[0];
  robot.at = region;
  start(
    state,
    robot,
    { type: 'sweep', region, from, patches, k0, k1: strips[1], k: k0, kg, left: world.remaining[region] },
    seconds(Math.max(ROBOT.leastSweep, time)),
  );
}

// Take up the dust between where the brushes were and where they are now.
function gather(state, robot, now) {
  const { colony } = state;
  const { job } = robot;
  const k = cellsDone(job, now);
  if (k <= job.k) return;
  const kg = clearCells(state, robot.kind, job, k, isNear(state, job.region, ROBOT.detail));
  job.k = k;
  if (!kg) return;
  const item = RAW_DUST[state.world.biome[job.region]];
  robot.cargo[item] = (robot.cargo[item] || 0) + kg;
  robot.tank += kg;
  colony.swept = (colony.swept || 0) + kg;
}

function isNear({ world, players }, region, metres) {
  const limit = 1 - (metres / world.radius) ** 2 / 2;
  const { centres } = world;
  const i = 3 * region;
  return players.some(({ p }) => p[0] * centres[i] + p[1] * centres[i + 1] + p[2] * centres[i + 2] > limit);
}

/* Firing capsules */

// A hopper catches so many capsules a minute, saved up for a few seconds at most.
export function refill(colony, b) {
  const perTick = ROBOT.catches[b.mk] / (60 * hz);
  const most = Math.max(2, ROBOT.catches[b.mk] / 12);
  b.catch ??= { n: most, at: colony.ticks };
  b.catch.n = Math.min(most, b.catch.n + (colony.ticks - b.catch.at) * perTick);
  b.catch.at = colony.ticks;
  return b.catch;
}

function catcherFor(state, robot, region, item) {
  const { world, colony } = state;
  const { catchers } = indexOf(state);
  const { shot } = ROBOTS[robot.kind];
  const p = direction(world, region);
  const limit = Math.cos(rangeOf(colony, robot) / world.radius);
  let best = null,
    most = limit;
  for (const c of catchers) {
    const near = dot(c.p, p);
    if (near < most) continue;
    if (item && (refill(colony, c.b).n < 1 || room(c.b, item) < shot || c.b.power < 0.05)) continue;
    most = near;
    best = c.b;
  }
  return best;
}

function fire(state, robot, all = false) {
  const { world, colony } = state;
  const { shot } = ROBOTS[robot.kind];
  for (const item of Object.keys(robot.cargo)) {
    while (robot.cargo[item] >= (all ? 1e-6 : shot)) {
      const target = catcherFor(state, robot, robot.at, item);
      if (!target) return false;
      const load = { [item]: Math.min(shot, robot.cargo[item]) };
      const kg = load[item];
      receive(state, target, load);
      const taken = kg - (load[item] || 0);
      if (taken <= 0) return false;
      target.catch.n--;
      count(colony, 'caught');
      record(colony.production, item, taken, 0);
      robot.cargo[item] -= taken;
      robot.tank = Math.max(0, robot.tank - taken);
      if (robot.cargo[item] <= 1e-6) delete robot.cargo[item];
      launch(state, robotSpot(world, robot, colony.ticks), siteOf(world, target), item);
    }
  }
  if (!Object.keys(robot.cargo).length) robot.tank = 0;
  return true;
}

// Throw part of someone else's load to the nearest catcher with room. Returns the
// kilograms that left.
export function throwLoad(state, p, cargo, item, shot, range) {
  const { world, colony } = state;
  const limit = Math.cos(range / world.radius);
  let best = null,
    most = limit;
  for (const c of indexOf(state).catchers) {
    const near = dot(c.p, p);
    if (near < most || refill(colony, c.b).n < 1 || room(c.b, item) < shot) continue;
    most = near;
    best = c.b;
  }
  if (!best) return 0;
  const load = { [item]: shot };
  receive(state, best, load);
  const taken = shot - (load[item] || 0);
  best.catch.n--;
  cargo[item] -= taken;
  if (cargo[item] <= 1e-6) delete cargo[item];
  launch(state, p, siteOf(world, best), item);
  return taken;
}

// Remember recent shots so nearby screens can draw them. Never saved.
export function launch(state, from, to, item, high = 0, by = null) {
  const shots = (state.shots ??= []);
  state.shotCount = (state.shotCount ?? 0) + 1;
  shots.push({ n: state.shotCount, from, to, item, high, by, tick: state.colony.ticks });
  if (shots.length > 80) shots.shift();
}

/* Decisions */

function nearestHub(state, robot) {
  const { hubs } = indexOf(state);
  return hubs.reduce((a, b) =>
    metresBetween(state.world, robot.at, b.region) < metresBetween(state.world, robot.at, a.region) ? b : a,
  );
}
const goTo = (state, robot, region, then) =>
  drive(
    state,
    robot,
    ROBOTS[robot.kind].hover
      ? [robot.at, region]
      : route(state.world, robot.at, region, state.colony.layoutVersion),
    then,
  );

function deliver(state, robot) {
  claim(state, robot, null);
  if (robot.kind !== 'crumb') {
    if (fire(state, robot)) return choose(state, robot);
    return wait(state, robot, 'No hopper has room', 1);
  }
  const dock = indexOf(state).docks.get(robot.dock);
  goTo(state, robot, dock?.region ?? nearestHub(state, robot).region, dock ? 'dock' : 'hub');
}

function choose(state, robot) {
  const { colony } = state;
  claim(state, robot, null);
  if (robot.refit) {
    if (robot.tank > 0 && robot.kind === 'crumb') return deliver(state, robot);
    return goTo(state, robot, nearestHub(state, robot).region, 'refit');
  }
  if (robot.kind === 'crumb') {
    const { docks } = indexOf(state);
    if (!docks.has(robot.dock)) {
      const dock = findDock(state, robot);
      if (!dock) {
        const hub = nearestHub(state, robot);
        if (robot.at !== hub.region || robot.tank > 0) return goTo(state, robot, hub.region, 'hub');
        return wait(state, robot, 'Waiting for a dock');
      }
      assign(state, robot, dock);
      return goTo(state, robot, dock.region, 'dock');
    }
  }
  if (robot.tank >= tankOf(colony, robot) * 0.95) return deliver(state, robot);
  if (robot.kind === 'orbital' && !beamed(colony, robot)) return wait(state, robot, 'Needs a satellite');
  const quiet = robot.kind === 'crumb' && indexOf(state).docks.get(robot.dock);
  const path = quiet && !openFor(state, quiet, robot.mk) ? null : findWork(state, robot);
  if (path) {
    claim(state, robot, path.at(-1));
    return drive(state, robot, path, 'sweep');
  }
  if (robot.tank > 0) {
    if (robot.kind === 'crumb') return deliver(state, robot);
    if (!fire(state, robot, true)) return wait(state, robot, 'No hopper has room', 2);
  }
  if (robot.kind === 'crumb') {
    const { stay } = indexOf(state).docks.get(robot.dock);
    const better = colony.fleetAuto && !stay && findDock(state, robot, true);
    if (better) {
      assign(state, robot, better);
      return goTo(state, robot, better.region, 'dock');
    }
    const dock = indexOf(state).docks.get(robot.dock);
    if (robot.at !== dock.region) return goTo(state, robot, dock.region, 'dock');
  }
  wait(state, robot, 'Nothing left to sweep');
}

// Each satellite carries two sweepers. The first ones bought keep their beam.
function beamed(colony, robot) {
  const most = 2 * (colony.satellites || 0);
  let n = 0;
  for (const other of colony.robots) {
    if (other.kind !== 'orbital') continue;
    if (other === robot) return n < most;
    n++;
  }
  return false;
}

function unload(state, robot) {
  const { colony } = state;
  const { docks, hubs } = indexOf(state);
  const dock = docks.get(robot.dock);
  const docked = dock?.region === robot.at;
  const hub = !docked && hubs.find(b => b.region === robot.at);
  const store = docked ? dock.output : hub ? colony.hub : null;
  if (!store) return choose(state, robot);
  let space = hub ? Infinity : ROBOT.buffer[dock.mk] - mass(dock.output);
  for (const item of Object.keys(robot.cargo)) {
    const n = Math.min(space, robot.cargo[item]);
    if (n <= 0) continue;
    store[item] = (store[item] || 0) + n;
    record(colony.production, item, n, 0);
    space -= n;
    robot.cargo[item] -= n;
    if (robot.cargo[item] <= 1e-6) delete robot.cargo[item];
  }
  robot.tank = mass(robot.cargo);
  if (hub) state.stockChanged = true;
  if (robot.tank > 0) return wait(state, robot, 'The dock is full', 1);
  choose(state, robot);
}

function arrive(state, robot) {
  const { then, path } = robot.job;
  robot.at = path.at(-1);
  if (then === 'sweep') return sweep(state, robot, robot.target);
  if (then === 'refit') return start(state, robot, { type: 'refit' }, seconds(ROBOT.refitSeconds));
  if (robot.tank > 0) return start(state, robot, { type: 'unload' }, seconds(ROBOT.unloadSeconds));
  choose(state, robot);
}

function finishJob(state, robot) {
  const { job } = robot;
  switch (job.type) {
    case 'drive':
      return arrive(state, robot);
    case 'unload':
      return unload(state, robot);
    case 'refit':
      robot.mk = robot.refit;
      robot.refit = 0;
      count(state.colony, 'refits');
      return choose(state, robot);
    case 'sweep':
      settleRegion(state, job.region);
      if (ROBOTS[robot.kind].shot && !fire(state, robot) && robot.tank >= tankOf(state.colony, robot) - 1)
        return wait(state, robot, 'No hopper has room', 1);
      return choose(state, robot);
    default:
      // A robot that was waiting to empty itself tries that again first.
      if (robot.tank > 0 && robot.kind === 'crumb') {
        const dock = indexOf(state).docks.get(robot.dock);
        if (dock?.region === robot.at) return unload(state, robot);
      }
      return choose(state, robot);
  }
}

// Send robots for new parts a few at a time, as the hub can pay for them.
function sendForRefits(state) {
  const { colony } = state;
  let away = 0;
  const due = [];
  for (const robot of colony.robots) {
    if (robot.refit) away++;
    else if (robot.mk < colony.fleet[robot.kind]) due.push(robot);
  }
  for (const robot of due) {
    if (away >= ROBOT.bays) return;
    const parts = ROBOT_PARTS[robot.kind][robot.mk + 1];
    if (Object.entries(parts).some(([item, n]) => (colony.hub[item] || 0) < n)) continue;
    for (const [item, n] of Object.entries(parts)) colony.hub[item] -= n;
    robot.refit = robot.mk + 1;
    away++;
  }
}

// Call a Crumb away to another dock. It finishes the region it is sweeping first.
function post(state, robot, dock) {
  assign(state, robot, dock);
  if (robot.job.type !== 'drive' && robot.job.type !== 'idle') return;
  stopHere(state, robot);
  claim(state, robot, null);
  goTo(state, robot, dock.region, 'dock');
}

// Someone else finished the region a robot is driving to or sweeping. Look for more dust
// from right here, instead of carrying on over clean ground.
function turnBack(state, robot) {
  stopHere(state, robot);
  choose(state, robot);
}
function stopHere(state, robot) {
  const { world, colony } = state;
  const { job } = robot;
  if (job.type !== 'drive') return;
  const p = here(state, robot);
  robot.at = ROBOTS[robot.kind].hover
    ? regionAt(world, ...p)
    : job.path[Math.round(progressOf(job, colony.ticks) * (job.path.length - 1))];
}

const watchEvery = hz / 5; // Close robots cut their marks this often.
export function tickRobots(state) {
  const { colony } = state;
  const { robots, ticks } = colony;
  if (!robots.length) return;
  colony.production ??= { ticks: 0, items: {} };
  if (ticks % hz === 0) sendForRefits(state);
  const watching = ticks % watchEvery === 0;
  for (const robot of robots) {
    if (ticks >= robot.due) {
      if (robot.job.type === 'sweep') gather(state, robot, ticks);
      finishJob(state, robot);
    } else if (watching) {
      const { type, then, region } = robot.job;
      const goal = type === 'sweep' ? region : type === 'drive' && then === 'sweep' ? robot.target : null;
      if (goal === null) continue;
      if (!state.world.remaining[goal]) turnBack(state, robot);
      else if (type === 'sweep' && isNear(state, region, ROBOT.near)) gather(state, robot, ticks);
    }
  }
}

/* Buying and orders */

export function robotPrice(colony, kind) {
  const cost = {};
  for (let mk = ROBOTS[kind].mk; mk <= colony.fleet[kind]; mk++)
    for (const [item, n] of Object.entries(ROBOT_PARTS[kind][mk])) cost[item] = (cost[item] || 0) + n;
  return cost;
}
export const canBuyRobot = (colony, kind) =>
  !!ROBOTS[kind] && (colony.creative || colony.advancements.includes(ROBOTS[kind].advancement));

function pay(hub, cost) {
  if (Object.entries(cost).some(([item, n]) => (hub[item] || 0) < n))
    throw new Error('More supplies needed at the hub.');
  for (const [item, n] of Object.entries(cost)) hub[item] -= n;
}

export function addRobot(state, kind) {
  const { colony } = state;
  const robot = {
    id: colony.nextRobot++,
    kind,
    mk: colony.fleet[kind],
    dock: null,
    at: indexOf(state).hubs[0].region,
    target: null,
    tank: 0,
    cargo: {},
    refit: 0,
    note: '',
    rev: 0,
    due: colony.ticks + 1,
  };
  robot.job = { type: 'idle', start: colony.ticks, end: robot.due, p: parkingSpot(state, robot, robot.at) };
  colony.robots.push(robot);
  return robot;
}

function dockFor(state, id) {
  const dock = indexOf(state).docks.get(id);
  if (!dock) throw new Error('Choose a robot dock.');
  return dock;
}

export function robotCommand(state, command) {
  const { colony } = state;
  const { type, kind } = command;
  switch (type) {
    case 'buyRobot': {
      const count = command.count ?? 1;
      if (!canBuyRobot(colony, kind)) throw new Error('Unlock this robot at the research lab first.');
      if (!Number.isInteger(count) || count < 1 || count > 50) throw new Error('Choose how many robots.');
      const cost = robotPrice(colony, kind);
      for (const item in cost) cost[item] *= count;
      pay(colony.hub, cost);
      for (let i = 0; i < count; i++) addRobot(state, kind);
      const { name, plural } = ROBOTS[kind];
      state.notice =
        count === 1 ? `A new ${name} reports for duty.` : `${count} new ${plural} report for duty.`;
      return true;
    }
    case 'upgradeFleet': {
      const mk = colony.fleet[kind] + 1;
      const cost = FLEET_COST[kind]?.[mk];
      if (!canBuyRobot(colony, kind) || !cost || mk > colony.level + 1)
        throw new Error('That upgrade is unavailable.');
      pay(colony.hub, cost);
      colony.fleet[kind] = mk;
      return true;
    }
    case 'fleetAuto':
      colony.fleetAuto = command.on === true;
      return true;
    case 'dockDusts': {
      const dock = dockFor(state, command.dock);
      const tiers = command.tiers ?? null;
      const known = RAW_DUST.map((_, tier) => tier).filter(tier => RAW_DUST[tier]);
      if (tiers !== null && (!Array.isArray(tiers) || !tiers.length || tiers.some(t => !known.includes(t))))
        throw new Error('Choose at least one kind of dust.');
      dock.dusts = tiers && known.some(t => !tiers.includes(t)) ? known.filter(t => tiers.includes(t)) : null;
      // Anyone on the way to a dust that is no longer wanted turns round.
      for (const robot of colony.robots) {
        if (robot.dock !== dock.id) continue;
        const { type, then } = robot.job;
        if (type === 'idle') robot.due = Math.min(robot.due, colony.ticks + 1 + (robot.id % 37));
        else if (type === 'drive' && then === 'sweep' && !wants(dock, state.world.biome[robot.target]))
          turnBack(state, robot);
      }
      return true;
    }
    case 'dockStay':
      dockFor(state, command.dock).stay = command.on === true;
      return true;
    case 'bringCrew': {
      // Call Crumbs from another dock, or the ones with no dock at all, and keep them here.
      const dock = dockFor(state, command.dock);
      const from = command.from == null ? null : dockFor(state, command.from).id;
      const count = command.count ?? 1;
      if (!Number.isInteger(count) || count < 1 || from === dock.id)
        throw new Error('Choose how many Crumbs.');
      const free = slotsOf(colony, dock) - (indexOf(state).crews.get(dock.id) ?? 0);
      if (free < 1) throw new Error('This dock is full. Upgrade it, or send some Crumbs away first.');
      const far = robot => metresBetween(state.world, robot.at, dock.region);
      const crew = colony.robots
        .filter(r => r.kind === 'crumb' && r.dock === from)
        .sort((a, b) => (b.job.type === 'idle') - (a.job.type === 'idle') || far(a) - far(b) || a.id - b.id)
        .slice(0, Math.min(free, count));
      if (!crew.length) throw new Error('There are no Crumbs there to call.');
      for (const robot of crew) post(state, robot, dock);
      dock.stay = true;
      state.notice =
        crew.length === 1 ? '1 Crumb is on its way here.' : `${crew.length} Crumbs are on their way here.`;
      return true;
    }
    case 'moveCrew': {
      // Send the idle robots at one dock to wherever there is work.
      const idle = colony.robots.filter(
        r => r.dock === command.dock && r.job.type === 'idle' && !(r.tank > 0),
      );
      let moved = 0;
      for (const robot of idle) {
        const dock = findDock(state, robot, true);
        if (!dock) break;
        assign(state, robot, dock);
        goTo(state, robot, dock.region, 'dock');
        moved++;
      }
      if (!moved) throw new Error('No other dock has work and a free slot.');
      state.notice = moved === 1 ? '1 Crumb is on its way.' : `${moved} Crumbs are on their way.`;
      return true;
    }
    default:
      return false;
  }
}

/* What screens need to know */

const DOING = { drive: 'working', sweep: 'working', unload: 'working', refit: 'refitting', idle: 'idle' };

export function fleetView(state) {
  const { colony } = state;
  const { docks, crews } = indexOf(state);
  const kinds = {};
  for (const kind in ROBOTS)
    kinds[kind] = {
      open: canBuyRobot(colony, kind),
      price: robotPrice(colony, kind),
      top: colony.fleet[kind],
      next:
        colony.fleet[kind] <= colony.level && FLEET_COST[kind][colony.fleet[kind] + 1]
          ? FLEET_COST[kind][colony.fleet[kind] + 1]
          : null,
      byMk: [0, 0, 0, 0, 0, 0],
      total: 0,
      working: 0,
      idle: 0,
      refitting: 0,
      notes: {},
    };
  const idleAt = new Map();
  for (const robot of colony.robots) {
    const row = kinds[robot.kind];
    row.total++;
    row.byMk[robot.mk]++;
    row[DOING[robot.job.type]]++;
    if (robot.note) row.notes[robot.note] = (row.notes[robot.note] || 0) + 1;
    if (robot.job.type === 'idle') idleAt.set(robot.dock, (idleAt.get(robot.dock) || 0) + 1);
  }
  return {
    auto: colony.fleetAuto,
    strays: colony.robots.filter(r => r.kind === 'crumb' && r.dock == null).length,
    satellites: colony.satellites || 0,
    kinds,
    docks: [...docks.values()].map(b => ({
      id: b.id,
      region: b.region,
      mk: b.mk,
      crew: crews.get(b.id) ?? 0,
      slots: slotsOf(colony, b),
      idle: idleAt.get(b.id) ?? 0,
      open: openFor(state, b, colony.fleet.crumb),
      dusts: b.dusts ?? null,
      byTier: workAt(state, b).byTier,
      stay: !!b.stay,
      held: mass(b.output),
      buffer: ROBOT.buffer[b.mk],
      reason: b.reason || '',
    })),
  };
}

// Tells one screen about the robots around it. A job is sent when it changes, and the
// screen works out the movement in between by itself.
export function robotReporter() {
  let last, known, shot;
  return (state, player) => {
    const { world, colony } = state;
    if (last !== colony) {
      last = colony;
      known = new Map();
      shot = state.shotCount ?? 0;
    }
    const near = [],
      gone = [];
    const limit = 1 - (ROBOT.near / world.radius) ** 2 / 2;
    const { centres } = world;
    const [x, y, z] = player.p;
    for (const robot of colony.robots) {
      const i = 3 * robot.at;
      let close = x * centres[i] + y * centres[i + 1] + z * centres[i + 2] > limit;
      if (!close && robot.job.type === 'drive') {
        // A long drive may start far away and pass right by.
        const j = 3 * robot.job.path.at(-1);
        close = x * centres[j] + y * centres[j + 1] + z * centres[j + 2] > limit;
        if (!close && robot.job.path.length > 40) {
          const p = robotSpot(world, robot, colony.ticks);
          close = x * p[0] + y * p[1] + z * p[2] > limit;
        }
      }
      const seen = known.get(robot.id);
      if (!close) {
        if (seen === undefined) continue;
        known.delete(robot.id);
        gone.push(robot.id);
      } else if (seen !== robot.rev) {
        known.set(robot.id, robot.rev);
        const { type, start, end, path, from, to, p, region, patches, k0, k1 } = robot.job;
        const { id, kind, mk, at, dock, note } = robot;
        near.push({
          id,
          kind,
          mk,
          at,
          dock,
          note,
          job: { type, start, end, path, from, to, p, region, patches, k0, k1 },
        });
      }
    }
    const shots = (state.shots ?? []).filter(
      s => s.n > shot && (dot(s.from, player.p) > limit || dot(s.to, player.p) > limit),
    );
    shot = state.shotCount ?? 0;
    return near.length || gone.length || shots.length ? { near, gone, shots } : null;
  };
}

// For the orbit map: the region each robot is in, with its kind in the lowest digit.
const kindIds = Object.keys(ROBOTS);
export const robotDots = ({ colony }) => colony.robots.map(r => r.at * 4 + kindIds.indexOf(r.kind));
