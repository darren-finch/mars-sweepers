import { SCENES } from '../data/story.js';
import { LANDING as rules } from '../data/landing.js';
import { CREATIVE, JETS, KIT, RAW_DUST, TOOLS, VEHICLES } from '../data/kit.js';
import { ITEMS } from '../data/factory.js';
import { ADVANCEMENTS, RESEARCH, STARTERS } from '../data/progression.js';
import { stash } from './slots.js';
import { BASE } from '../data/colonies.js';
import { DOMES } from '../data/domes.js';
import { DOOR, HALL, STATIONS } from '../data/scenery.js';
import { basePoint, baseSpot } from '../world/bases.js';
import { domeAt } from '../world/solids.js';
import { LOOK_METRES } from '../data/interface.js';
import { FLAGS } from '../world/generate.js';
import { regionAt, neighbours } from '../world/grid.js';
import { direction, unit, cross, dot, mix } from '../world/surface.js';
import { brush, clearRegions, drift, preparePulse, rings } from './brush.js';
import { carrierOf, equipment, radiusBonus, ready, recharge, slot, tierBonus } from './kit.js';
import { colonyCommand, deposit, depositSpot, initColony, ship, tickColony } from './colony.js';
import { handleGoods, keepPacking } from './inventory.js';
import { block, blocked, openBases, roomAbove, standHeight } from './collide.js';
import { flyHome, initBases, tickBases } from './bases.js';
import { initMemos, tickMemos } from './memos.js';
import { joinEmote, keepEmote, playEmote, stopsEmote } from './emotes.js';
import { count } from './tally.js';
import { dressCommand, initAchievements, tickAchievements } from './achievements.js';
import { noteWork } from './deeds.js';
import { hearLedger, noteDeed, settleCareers, signIn, startCareer } from './career.js';
import {
  catchStorm,
  coatsOut,
  fireGrapple,
  postTank,
  reelIn,
  runPacker,
  shadowPoint,
  sheltered,
  skate,
  trailWire,
} from './modules.js';
import { caveIn, markCut, trackFlow } from './skill.js';
import { ride, rideOn } from './transit.js';
import { drive, initFleet, park } from './fleet.js';
import { throwLoad } from './robots.js';
import { initFinds, updateFinds } from './finds.js';
import { colonyRandom as random, updateLocalWeather } from './local-weather.js';
import { SAVE_VERSION } from '../save/migrate.js';

const dt = 1 / rules.hz;
const rotate = (p, t, angle) => mix(p, t, Math.cos(angle), Math.sin(angle));
const tangent = (p, d) => unit(mix(d, p, 1, -dot(d, p)));
const clamp = (v, min, max) => Math.min(max, Math.max(v, min));

function schedule(colony) {
  colony.next = colony.time + rules.stormMin + random(colony) * (rules.stormMax - rules.stormMin);
}

function applyCreative(state) {
  const { colony, players } = state;
  colony.creative = true;
  colony.satellites = CREATIVE.satellites;
  colony.level = CREATIVE.level;
  colony.advancements = ADVANCEMENTS.flat().map(row => row.key);
  colony.research = Object.fromEntries(RESEARCH.map(line => [line.key, line.ranks]));
  colony.hub = Object.fromEntries(Object.keys(ITEMS).map(item => [item, CREATIVE.stock]));
  colony.smelterRevealed = true;
  colony.capBonus = true;
  colony.kilnBonus = true;
  colony.machineBonus = true;
  colony.solarBonus = true;
  colony.markedBiomes = [3, 4, 5];
  colony.project = { index: 0, active: false, delivered: {}, paused: [] };
  colony.vehicles = Object.keys(VEHICLES).map((kind, i) => ({
    id: i + 1,
    kind,
    mk: VEHICLES[kind].mk,
    driver: null,
    tank: 0,
    cargo: {},
  }));
  for (const vehicle of colony.vehicles) park(state, vehicle);
  players.forEach(outfit);
}

function outfit(player) {
  player.owned = TOOLS.map((_, id) => id);
  player.abilities = [...KIT.modules];
  player.modules = KIT.modules.slice(0, CREATIVE.level);
  player.specialMk = { blower: 5, bomb: 5, pulse: 5 };
  for (const id of player.owned) stash(player, id);
}

export function begin(world, saved, meta = {}) {
  world.masks ??= new Map();
  const supply = new Float64Array(RAW_DUST.length);
  let finished = 0;
  for (let i = 0; i < world.count; i++) {
    if (!world.remaining[i]) finished++;
    // Count a guaranteed minimum while the arrays are already hot. Regions
    // with boulders need the more expensive precise check only at shortage.
    else if (world.features[i] !== 2 && !(world.flags[i] & FLAGS.colony))
      supply[world.biome[i]] += (world.remaining[i] * rules.kg) / 65535;
  }
  const colony = saved?.colony ?? {
    time: 0,
    ticks: 0,
    hub: { red: 0 },
    finished,
    rng: world.seed >>> 0,
    weather: null,
  };
  // How much was clean on the first day. Older worlds began with a swept plaza.
  colony.yard ??= saved ? world.sites[0].regions.length : finished;
  const players = saved?.players ?? meta.players ?? [{ id: 1, tool: 0, owned: [0], tank: 0, cargo: {} }];
  if (!saved) {
    schedule(colony);
    // A co-op world opens with nobody in it yet.
    if (players.length) visit(world, players[0], 'landfall');
  }
  const state = {
    version: SAVE_VERSION,
    world,
    colony,
    supply,
    players,
    samples: new Map(),
    changed: new Set(),
    completed: [],
    events: [],
    worldId: saved?.worldId ?? meta.worldId ?? meta.id ?? `size-${world.size}`,
    worldName: saved?.worldName ?? meta.name ?? meta.worldName ?? null,
  };
  // Tells two worlds apart on an account, even when one was started over in the same place.
  colony.run ??= (saved ? null : meta.run) ?? String(state.worldId);
  if (!saved && meta.testing) colony.testing = true;
  initColony(state);
  if (!saved && (meta.creative || colony.creative)) applyCreative(state);
  // Kept as a function so the saved state stays plain data.
  Object.defineProperty(state, 'blocked', { value: p => blocked(world, p) });
  initFleet(state);
  initFinds(state);
  initBases(state);
  initMemos(state);
  initAchievements(state);
  for (const player of players) {
    player.charge ??= 0;
    player.seen ??= {};
    player.emote = null;
    player.vehicleKind = carrierOf(colony, player).kind ?? null;
  }
  return state;
}

function weather(state) {
  const { world, colony } = state;
  if (colony.time >= colony.next) {
    const y = 2 * random(colony) - 1,
      angle = 2 * Math.PI * random(colony),
      r = Math.sqrt(1 - y * y);
    colony.weather = { y, r, angle, start: colony.ticks };
    count(colony, 'storms');
    schedule(colony);
  }
  const front = colony.weather;
  if (!front) return;
  const span = rules.duration * rules.hz,
    tick = colony.ticks - front.start;
  if (tick >= span) {
    colony.weather = null;
    return;
  }
  const longitude = front.angle + (rules.stormTravel * tick) / span;
  front.axis = [front.r * Math.sin(longitude), front.y, front.r * Math.cos(longitude)];
  const coats = coatsOut(state);
  // Visit each id at most once per crossing. This bounds work per tick
  // even after thousands of partially swept regions, including after load.
  for (let id = tick; id < world.count; id += span) {
    if (world.remaining[id] === 65535 || !world.remaining[id]) continue;
    const p = direction(world, id);
    if (dot(p, front.axis) > rules.stormDot && !(coats.length && sheltered(state, p, coats)))
      drift(state, id, random(colony) * rules.drift);
  }
}

function place(player, p, forward, pitch) {
  player.p = unit(p);
  player.forward = tangent(player.p, forward);
  player.pitch = pitch;
  player.altitude = player.velocity = 0;
  player.pounding = player.hovering = player.burning = false;
  player.reel = null;
}

// Inspection locations are selected from the generated world, never
// by recolouring a scene or changing the player's progress.
function visit(world, player, label) {
  const north = [0, 1, 0],
    base = [0, 0, 1];
  if (label === 'landfall') {
    place(player, rotate(base, north, rules.spawn / world.radius), [0, -1, 0], 0.04);
    return;
  }
  let target;
  if (label === 'dust') {
    for (let d = 65; d < 140; d += 3) {
      const id = regionAt(world, ...rotate(base, north, d / world.radius));
      if (world.biome[id] === 1 && !world.features[id] && world.remaining[id]) {
        target = direction(world, id);
        break;
      }
    }
  } else if (label === 'pentagon') {
    const id = Array.from({ length: 12 }, (_, i) => i).find(i => Math.abs(world.centres[3 * i + 1]) < 0.9);
    target = direction(world, id);
  } else if (label === 'edge') {
    for (let i = 12; i < world.count; i++) {
      if (world.biome[i] !== 3 || world.features[i]) continue;
      const j = neighbours(world, i).find(j => world.biome[j] !== 3 && !world.features[j]);
      if (j !== undefined) {
        target = unit(mix(direction(world, i), direction(world, j), 1, 1));
        break;
      }
    }
  } else throw new Error('Unknown survey point');
  if (!target) throw new Error('No survey point found');
  const forward = tangent(target, north);
  const distance = label === 'dust' ? 1.65 : label === 'edge' ? 5 : 9;
  place(player, rotate(target, forward, -distance / world.radius), forward, label === 'dust' ? -0.8 : -0.35);
}

// Whether a round wall stops someone here. Over the eaves there is only the roof, and
// that is a floor like any other. `d` is metres from the middle of the hall.
const underRoof = (dome, d, altitude) =>
  altitude < (domeAt(dome, 0, Math.min(d, 0.99 * dome.rings[0][0])) ?? 0) - rules.body;

const atDoor = (x, z) => (z > 0 && Math.abs(x) < rules.doorway) || Math.abs(z) < rules.doorway;
const atBaseDoor = ({ x, z }) => z > 0 && Math.abs(x) < BASE.door;

// How high someone in a doorway can rise before the lintel stops them.
function underLintel(world, p) {
  const [x, z] = [p[0] * world.radius, p[1] * world.radius];
  if (p[2] > 0.99 && Math.abs(Math.hypot(x, z) - HALL) < rules.wallClearance && atDoor(x, z))
    return DOOR - rules.head;
  for (const site of openBases(world)) {
    const spot = baseSpot(world, site, p);
    if (spot && Math.abs(Math.hypot(spot.x, spot.z) - BASE.hall) < BASE.wall && atBaseDoor(spot))
      return BASE.lintel - rules.head;
  }
  return Infinity;
}

function depotWall(p, next, radius, altitude) {
  if (next[2] < 0.99) return next;
  const x = next[0] * radius,
    z = next[1] * radius;
  const d = Math.hypot(x, z);
  if (Math.abs(d - HALL) >= rules.wallClearance) return next;
  if (atDoor(x, z) && altitude <= DOOR - rules.head) return next;
  if (!underRoof(DOMES.landfall, d, altitude)) return next;
  const outside = Math.hypot(p[0], p[1]) * radius > HALL;
  const limit = HALL + (outside ? 1 : -1) * rules.wallClearance;
  const s = limit / (d * radius);
  return [x * s, z * s, Math.sqrt(1 - (limit / radius) ** 2)];
}

// The same idea for a restored base: one round wall with a doorway to its north.
function baseWall(world, p, next, altitude) {
  for (const site of openBases(world)) {
    const spot = baseSpot(world, site, next);
    if (!spot) continue;
    const { x, z } = spot;
    const d = Math.hypot(x, z);
    if (Math.abs(d - BASE.hall) >= BASE.wall) continue;
    if (atBaseDoor(spot) && altitude <= BASE.lintel - rules.head) continue;
    if (!underRoof(DOMES.base, d, altitude)) continue;
    const was = baseSpot(world, site, p);
    const outside = !was || Math.hypot(was.x, was.z) > BASE.hall;
    const s = (BASE.hall + (outside ? 1 : -1) * BASE.wall) / d;
    return basePoint(world, site, x * s, z * s);
  }
  return next;
}
const walls = (world, p, next, altitude) =>
  baseWall(world, p, depotWall(p, next, world.radius, altitude), altitude);

// Parallel transport the heading with each great-circle step. No
// latitude singularity. Terrain height never blocks; solid things do.
function walk(world, player, input, speed = rules.walk, solid = true) {
  const { move = 0, strafe = 0 } = input;
  const length = Math.hypot(move, strafe);
  if (length) {
    const { p, forward } = player;
    const t = mix(forward, cross(forward, p), move / length, strafe / length);
    slide(world, player, t, (Math.min(1, length) * speed * dt) / world.radius, solid);
  }
}

function slide(world, player, way, angle, solid = true) {
  const { p, forward } = player;
  let next = walls(world, p, unit(rotate(p, way, angle)), player.altitude);
  if (solid) next = block(world, p, next, null, player.altitude);
  player.forward = unit(mix(forward, mix(p, next, 1, 1), 1, -dot(forward, next) / (1 + dot(p, next))));
  player.p = next;
}

// Throttle, reverse and steer. A and D turn the vehicle; they do not slide it.
function roll(world, player, input, kit, solid) {
  const top = kit.speed;
  const throttle = input.move || 0;
  const want = throttle >= 0 ? throttle * top : throttle * top * kit.reverse;
  const speed = player.speed || 0;
  const rate = Math.abs(want) > Math.abs(speed) + 0.01 ? kit.accel : kit.brake;
  player.speed = speed + clamp(want - speed, -rate * dt, rate * dt);
  const steer = input.strafe || 0;
  if (steer) {
    const grip = 0.4 + 0.6 * Math.min(1, Math.abs(player.speed) / Math.max(0.8, top * 0.25));
    const turn = steer * kit.turn * grip * dt;
    player.forward = unit(rotate(player.forward, cross(player.forward, player.p), turn));
  }
  if (Math.abs(player.speed) < 0.02) {
    player.speed = 0;
    return;
  }
  const back = player.speed < 0;
  const heading = back ? mix(player.forward, player.forward, -1, 0) : player.forward;
  const angle = (Math.abs(player.speed) * dt) / world.radius;
  const { p, forward } = player;
  let next = walls(world, p, unit(rotate(p, heading, angle)), 0);
  if (solid) next = block(world, p, next, kit);
  const stepped = Math.hypot(next[0] - p[0], next[1] - p[1], next[2] - p[2]) * world.radius;
  if (stepped < Math.abs(player.speed) * dt * 0.2) player.speed = 0;
  player.forward = unit(mix(forward, mix(p, next, 1, 1), 1, -dot(forward, next) / (1 + dot(p, next))));
  player.p = next;
}

export function walkLap(world) {
  const player = {};
  // The lap measures walking speed on a clear meridian. Props are tested separately.
  place(player, [1, 0, 0], [0, 1, 0], 0);
  const input = { move: 1 };
  let north = false,
    south = false;
  for (let tick = 1; tick <= rules.hz * 4000; tick++) {
    walk(world, player, input, rules.walk, false);
    if (player.p[1] > 0.999999) north = true;
    if (player.p[1] < -0.999999) south = true;
    if (south && player.p[1] >= 0) return { seconds: tick * dt, north, south };
  }
  throw new Error('Lap timed out');
}

export const eyeOf = player => (player.crouching ? rules.crouchEye : rules.eye);

export function aim(world, player, kit = VEHICLES[player.vehicleKind] ?? TOOLS[player.tool]) {
  const reach = kit?.reach ?? rules.reach;
  const distance =
    player.pitch >= 0 || player.vehicle != null
      ? reach
      : Math.min(reach, (eyeOf(player) + player.altitude) / -Math.tan(player.pitch));
  return rotate(player.p, player.forward, distance / world.radius);
}

// Being pulled along the grapple line. Pressing the key or Jump again lets go, and so
// does a ground pound.
function hang(state, player, input, pressed) {
  const { world } = state;
  if (pressed && (input.jump || input.grapple || input.pound)) {
    player.reel = null;
    player.velocity = input.jump ? rules.jump : 0;
    return false;
  }
  const lintel = underLintel(world, player.p);
  const ceiling = Math.min(
    roomAbove(world, player.p, player.altitude),
    player.altitude <= lintel ? lintel : Infinity,
  );
  reelIn(world, player, (way, angle) => slide(world, player, way, angle), ceiling);
  return true;
}

function throwLine(state, player) {
  if (!ready(state, player, 'grapple')) return false;
  if (!fireGrapple(state, player, (from, to, altitude) => walls(state.world, from, to, altitude))) {
    state.notice = 'Nothing to hold there. Aim at a rock, a ruin or a building.';
    return false;
  }
  recharge(state.colony, player, 'grapple');
  // A co-op browser guesses ahead, but only the server keeps count.
  if (state.events) count(player, 'grapples');
  return true;
}

function move(state, player, input, kit, pressed) {
  const { world, colony } = state;
  player.crouching = false;
  if (player.ride || kit.kind) player.reel = null;
  if (player.ride) return rideOn(player);
  if (kit.kind) {
    let speed = kit.speed;
    if (!input.run) {
      const id = regionAt(world, ...aim(world, player, kit));
      const tier = world.biome[id];
      // One square metre holds one kg. Limit travel, not cut depth, so
      // slower rollers leave a clean strip even over untouched dust.
      if (world.remaining[id] && tier <= kit.mk)
        speed = Math.min(speed, (kit.rate * tierBonus(kit.mk, tier)) / kit.width);
    }
    roll(world, player, input, { ...kit, speed }, true);
    return;
  }
  const { modules } = player;
  if (player.reel) {
    if (hang(state, player, input, pressed)) return;
  } else if (pressed && input.grapple && modules.includes('grapple') && throwLine(state, player)) return;
  const jets = modules.includes('jets');
  const floor = standHeight(world, player.p, player.altitude);
  const onRoof = floor > 0 && player.altitude >= floor - 0.05 && player.altitude <= floor + 0.05;
  const grounded = (onRoof || player.altitude <= 0.02) && player.velocity <= 0.05;
  if (pressed && input.jump && grounded) player.velocity = rules.jump;
  player.crouching = !!input.crouch && grounded && player.velocity <= 0.05;
  if (
    pressed &&
    input.pound &&
    player.altitude > floor + 0.02 &&
    modules.includes('pound') &&
    ready(state, player, 'pound')
  ) {
    player.pounding = true;
    player.hovering = false;
    player.velocity = -KIT.poundSpeed;
  }
  const airborne =
    jets && !player.pounding && ((onRoof ? false : player.altitude > 0.02) || player.velocity > 0);
  const pace = player.crouching ? rules.crouch : input.run ? rules.run : rules.walk;
  let speed = pace * (1 + KIT.servos * (colony.research.servos || 0));
  if (player.coffeeUntil > colony.time) speed *= 1 + rules.coffeeBoost;
  if (airborne) speed = Math.max(speed, input.run ? JETS.airRun : JETS.air);
  if (player.glide || modules.includes('skates')) speed *= skate(world, player, input, grounded);
  if (!player.pounding) walk(world, player, input, speed);
  if (jets) fly(world, player, input, pressed, colony.research.jets || 0);
  else player.burning = player.hovering = false;
  fall(world, player, jets);
  // A pound that lands on a roof or a rock is over. There is no dust there to clear, and
  // nobody can walk until it ends. Taking the module out ends one too.
  const landed = player.altitude > 0 && !player.velocity;
  if (player.pounding && (landed || !modules.includes('pound'))) player.pounding = false;
  unstick(state, player);
}

// The last resort for someone caught inside a solid, which should never happen: the
// nearest free spot, or else home.
function unstick(state, player) {
  const { world, events } = state;
  const { p, altitude } = player;
  if (!blocked(world, p, altitude)) {
    if (player.stuck) player.stuck = 0;
    return;
  }
  const side = cross(player.forward, p);
  for (const metres of rules.easeOut)
    for (let i = 0; i < 12; i++) {
      const way = mix(player.forward, side, Math.cos((i * Math.PI) / 6), Math.sin((i * Math.PI) / 6));
      const spot = unit(rotate(p, way, metres / world.radius));
      if (walls(world, p, spot, altitude) !== spot || blocked(world, spot, altitude)) continue;
      player.p = spot;
      player.forward = tangent(spot, player.forward);
      return;
    }
  // Something large came up underneath, such as a ruin somebody is digging out.
  const top = standHeight(world, p);
  if (top > altitude && top < altitude + rules.liftOut && !blocked(world, p, top)) {
    player.altitude = top;
    player.velocity = 0;
    return;
  }
  // A co-op browser guesses ahead of the server, but only the server sends anyone home.
  if (!events) return;
  player.stuck = (player.stuck ?? 0) + 1;
  if (player.stuck < rules.stuckSeconds * rules.hz) return;
  player.stuck = 0;
  visit(world, player, 'landfall');
  state.notice = 'You were stuck, so you were sent back to Landfall.';
  events.push({ type: 'rescued' });
}

// Burn fuel to climb or to hold a height. Everything here is also run by the browser of
// a co-op player, so it may only read the contractor, the ground and the research.
function fly(world, player, input, pressed, rank) {
  const more = 1 + JETS.rankHeight * rank;
  player.fuel ??= 1;
  player.burning = false;
  const floor = standHeight(world, player.p, player.altitude);
  const standing = player.altitude <= floor + 0.05;
  if (standing && player.velocity <= 0) {
    player.hovering = false;
    player.fuel = Math.min(1, player.fuel + dt / JETS.refill);
    return;
  }
  if (player.pounding) return;
  if (pressed && input.hover) player.hovering = !player.hovering && player.fuel > 0;
  const climbing = input.holdJump && player.fuel > 0;
  if (!player.fuel) player.hovering = false;
  if (climbing) {
    // Ease off near the top instead of bumping into it.
    const room = clamp((JETS.height * more - player.altitude) / 2.5, -1, 1);
    player.velocity = Math.min(player.velocity + JETS.push * dt, JETS.climb * room);
  } else if (player.hovering) {
    const slow = JETS.brake * dt;
    // Half a tick of gravity, so the average over a tick is exactly level.
    player.velocity = clamp((-rules.gravity * dt) / 2, player.velocity - slow, player.velocity + slow);
  }
  player.burning = climbing || player.hovering;
  if (!player.burning) return;
  // Held up by the jets, so gravity is already paid for.
  player.velocity += rules.gravity * dt;
  const burn = climbing ? 1 : JETS.hoverBurn;
  player.fuel = Math.max(0, player.fuel - (burn * dt) / (JETS.seconds * more));
}

// Down to whatever is underfoot, and up over anything low enough to step on.
function fall(world, player, jets) {
  const was = player.altitude;
  const floor = standHeight(world, player.p, was);
  if (!player.velocity && was <= floor + rules.stepDown) {
    player.altitude = floor;
    return;
  }
  player.altitude += dt * (player.velocity - (rules.gravity * dt) / 2);
  player.velocity -= rules.gravity * dt;
  if (jets && !player.pounding && player.fuel > 0) player.velocity = Math.max(player.velocity, -JETS.glide);
  if (player.altitude > was) {
    const lintel = underLintel(world, player.p);
    const room = Math.min(roomAbove(world, player.p, was), was <= lintel ? lintel : Infinity);
    if (player.altitude > room) {
      player.altitude = Math.max(was, room);
      player.velocity = Math.min(player.velocity, 0);
    }
  }
  if (player.altitude > floor) return;
  player.altitude = floor;
  player.velocity = Math.max(player.velocity, 0);
}

function special(state, player, kit) {
  const { colony, world } = state;
  if (kit.special === 'pulse') {
    if (!ready(state, player, 'pulse')) return 0;
    if (++player.charge < KIT.pulseCharge * rules.hz) {
      preparePulse(state, player, kit);
      return 0;
    }
    player.charge = 0;
    recharge(colony, player, 'pulse');
    const { p, forward } = player;
    state.events.push({ type: 'pulsed', all: true, by: player.id, p, forward, reach: kit.reach });
    return brush(state, player, player.p, kit, player.forward);
  }
  const target = aim(world, player, kit);
  if (kit.special === 'blower') {
    // A blocked air stream holds at most one tick's worth of dust. Do
    // not destroy material or make the player's tank an invisible buffer.
    const gust = (player.gust ??= { cargo: {}, tank: 0 });
    const kg = gust.tank ? 0 : brush(state, gust, target, { ...kit, tank: Infinity });
    deposit(state, player, gust, kit.range, { noCrate: true, forwardOnly: true });
    if (gust.tank) state.notice = 'Aim at a hopper or hub to deliver the dust.';
    return kg;
  }
  if (kit.special === 'strike' && !colony.satellites) {
    state.notice = 'This needs a Halo satellite in orbit. Build one at the rocket works.';
    return 0;
  }
  if (!ready(state, player, kit.special)) return 0;
  if (player.shipment?.tank || player.shipment?.fuse) {
    state.notice = 'The last load is still waiting for a receiver, a hopper or a hub with room.';
    return 0;
  }
  const bomb = kit.special === 'bomb';
  const range = bomb ? KIT.bombRange[kit.mk] * radiusBonus(colony) : null;
  if (bomb && !depositSpot(state, { ...player, p: target }, range, { noCrate: true, fired: true })) {
    state.notice = `The bomb needs a receiver, a hopper or a hub within ${Math.round(range)} m of where it lands.`;
    return 0;
  }
  const ids = rings(world, regionAt(world, ...target), kit.rings);
  player.shipment = { tool: kit.special, p: target, cargo: {}, tank: 0, pending: ids, mk: kit.mk };
  if (bomb) {
    Object.assign(player.shipment, { range, rings: kit.rings, fuse: Math.round(KIT.bombFuse * rules.hz) });
    state.events.push({ type: 'throw', all: true, by: player.id, from: player.p, p: target });
  }
  recharge(colony, player, kit.special);
  count(player, kit.special === 'bomb' ? 'bombs' : 'strikes');
  count(colony, kit.special === 'bomb' ? 'bombs' : 'strikes');
  if (kit.special === 'strike') state.events.push({ type: 'strike', p: target });
  return 0;
}

// Expand the blast outwards over a handful of ticks. Pending rings live in
// the shipment so a save taken during the blast can't lose or replay a hit.
function advanceBlast(state, player) {
  const { shipment } = player;
  if (!shipment?.pending?.length) return 0;
  if (shipment.fuse > 0) {
    if (--shipment.fuse) return 0;
    state.events.push({ type: 'blast', all: true, by: player.id, p: shipment.p, rings: shipment.rings });
  }
  const ids = shipment.pending.splice(0, KIT.blastBatch);
  return clearRegions(state, ids, shipment, shipment.mk, Infinity);
}

function sweep(state, player, carrier, input, kit) {
  const { world } = state;
  if (player.ride) return 0;
  if (kit.kind) {
    if (input.run) return 0;
    return brush(state, carrier, aim(world, player, kit), { ...kit, rate: Infinity });
  }
  const idle =
    player.tool == null || player.packing || ['hammer', 'monitor', 'controller'].includes(kit.special);
  // Anyone hovering can sweep too. Their reach is measured along the ground.
  if (idle || !input.sweep || input.interact) {
    player.charge = 0;
    return 0;
  }
  if (kit.special) return special(state, player, kit);
  return stroke(state, player, kit);
}

// One tick of an ordinary hand tool, and of the hologram beside it.
function stroke(state, player, kit, visual = false) {
  const target = aim(state.world, player, kit);
  const kg = brush(state, player, target, kit, undefined, visual);
  // A co-op browser guesses the tank too, or a small one would go on sweeping after it
  // has filled up on the server.
  if (visual) player.tank += kg;
  else if (kg) markCut(player, target, kit.width, kit.mk);
  const beside = shadowPoint(state.world, player, target, kit);
  if (!beside) return kg;
  const more = brush(state, player, beside, kit, undefined, visual);
  if (visual) player.tank += more;
  return kg + more;
}

// Modules clear the dust the colony can handle, whatever the tool in hand.
const suitMk = colony => (colony.creative ? 5 : colony.level + 1);

function suit(state, player, carrier, kit) {
  const { world, colony } = state;
  const { modules } = player;
  if (player.altitude || !modules.length || player.ride) return 0;
  const mk = suitMk(colony);
  let kg = 0;
  if (player.pounding) {
    const depth = Math.round(KIT.poundRings[colony.level] * radiusBonus(colony));
    const ids = rings(world, regionAt(world, ...player.p), depth);
    kg += clearRegions(state, ids, carrier, mk, kit.tank);
    player.pounding = false;
    count(player, 'pounds');
    recharge(colony, player, 'pound');
  }
  if (modules.includes('aura')) {
    const width = 2 * KIT.auraRadius * radiusBonus(colony);
    kg += brush(state, carrier, player.p, { mk, width, tank: kit.tank, rate: Infinity });
  }
  if (modules.includes('drone')) {
    const nearby = rings(world, regionAt(world, ...player.p), 1);
    const almostClean = nearby.filter(id => world.remaining[id] < 65535 * (1 - KIT.droneThreshold));
    kg += clearRegions(state, almostClean, carrier, mk, kit.tank);
  }
  return kg;
}

// The Titan throws its load to a receiver while it works.
function harvest(state, player, vehicle) {
  const { shot, range, seconds } = VEHICLES[vehicle.kind];
  const { colony } = state;
  if (colony.ticks < (vehicle.nextShot ?? 0) || vehicle.tank < shot) return;
  vehicle.nextShot = colony.ticks + Math.round(seconds * rules.hz);
  const item = Object.keys(vehicle.cargo).find(key => vehicle.cargo[key] >= shot);
  if (item) vehicle.tank -= throwLoad(state, player.p, vehicle.cargo, item, shot, range);
}

function unload(state, player, input) {
  if (player.ride) return;
  keepPacking(state, player);
  runPacker(state, player, equipment(state.colony, player));
  if (player.shipment?.tank) {
    const load = player.shipment;
    load.wait = (load.wait ?? 0) + 1;
    const patient = load.range && load.wait < KIT.shipmentPatience * rules.hz;
    ship(state, load, patient ? load.range : Infinity);
  }
  postTank(state, player, equipment(state.colony, player));
  const vehicle = carrierOf(state.colony, player);
  if (VEHICLES[vehicle.kind]?.shot) harvest(state, player, vehicle);
  handleGoods(state, player, input.interact);
  if (player.tank && player.modules.includes('tether')) {
    const range = KIT.tetherRange[state.colony.level] * radiusBonus(state.colony);
    deposit(state, player, player, range, { noCrate: true });
  }
}

function breakRoom(state, player, type) {
  const { world, colony } = state;
  const { x, z, r } = STATIONS.find(station => station.id === type);
  const { p } = player;
  const distance = Math.hypot(-p[0] * world.radius - x, p[1] * world.radius - z);
  if (player.vehicle != null || p[2] < 0 || distance > LOOK_METRES + r)
    throw new Error('Step closer to the station.');
  const stormy = !!colony.weather && dot(p, colony.weather.axis) > rules.stormDot;
  if (type === 'brew') {
    player.coffeeUntil = colony.time + rules.coffeeSeconds;
    state.notice = `The coffee is older than you. Walk ${Math.round(rules.coffeeBoost * 100)}% faster for ${rules.coffeeSeconds} seconds.`;
    state.events.push({ type: 'load' });
    if (stormy) noteDeed(state, player, 'coldCoffee');
    return;
  }
  if (stormy) {
    state.notice = 'Too loud to sleep. Wait for the storm to pass.';
    return;
  }
  // Advance only the sky, never the factory, weather or ability clocks.
  const morning = ((rules.morningAngle - rules.initialSunAngle) * rules.sol) / (2 * Math.PI);
  colony.skyOffset = (morning - (colony.time % rules.sol) + 2 * rules.sol) % rules.sol;
  player.coffeeUntil = 0;
  state.notice = 'Good morning. Your break has been deducted from your next break.';
  state.events.push({ type: 'pickup' });
}

// A region to walk to, picked on the globe. Each contractor has one, and null clears it.
function setWaypoint({ world }, player, region) {
  if (region !== null && !(Number.isInteger(region) && region >= 0 && region < world.count))
    throw new Error('Pick a place on the planet.');
  player.waypoint = region;
}

// What does not put an end to an emote.
const HANDS_FREE = ['step', 'account', 'heard', 'seen', 'emote', 'join', 'wear', 'paint', 'test', 'waypoint'];

// What still works inside a transit pod.
const IN_TRANSIT = ['step', 'account', 'heard', 'waypoint'];

export function act(state, command) {
  const { world, players, colony } = state;
  const player = players.find(p => p.id === command.id);
  if (!player) throw new Error('Unknown contractor');
  if (player.ride && !IN_TRANSIT.includes(command.type)) throw new Error('Wait for the pod to stop.');
  if (player.emote && !HANDS_FREE.includes(command.type)) player.emote = null;
  switch (command.type) {
    case 'account':
      return signIn(state, player, command);
    case 'emote':
      return playEmote(state, player, command.key);
    case 'join':
      return joinEmote(state, player, command.with);
    case 'waypoint':
      return setWaypoint(state, player, command.region);
    case 'heard':
      return hearLedger(state, player);
    case 'ride':
      return ride(state, player, command.to);
    case 'flyHome':
      flyHome(
        state,
        player,
        players.find(p => p.id === command.lead),
      );
      return settleCareers(state);
    case 'seen':
      // Which scenes this contractor has watched or skipped, so none plays twice.
      if (!SCENES.includes(command.scene)) throw new Error('Unknown scene.');
      player.seen = { ...player.seen, [command.scene]: true };
      return;
    case 'brew':
    case 'bed':
      return breakRoom(state, player, command.type);
    case 'visit':
      return visit(world, player, command.label);
    case 'home':
      // The way out of anywhere, from the pause menu. A vehicle stays where it was left.
      if (player.vehicle != null) drive(state, player, null);
      player.ride = null;
      player.stuck = 0;
      visit(world, player, 'landfall');
      state.notice = 'You are back at Landfall.';
      return;
    case 'slot':
      return slot(state, player, command.module);
    case 'wear':
    case 'paint':
      return dressCommand(state, player, command);
    case 'drive':
      return drive(state, player, command.vehicle);
    case 'step':
      break;
    default:
      return colonyCommand(state, player, command);
  }
  const { input = {}, ticks } = command;
  if (!Number.isInteger(ticks) || ticks < 0 || ticks > rules.hz * 60) throw new Error('Invalid tick count');
  look(player, input);
  let kg = 0;
  for (let i = 0; i < ticks; i++) kg += tick(state, [{ player, input, pressed: i === 0 }]);
  return kg;
}

export function look(player, input) {
  if (player.vehicle != null) {
    // The vehicle keeps its own heading. The mouse only looks around.
    player.glance = clamp((player.glance || 0) + (input.yaw || 0), -Math.PI, Math.PI);
  } else {
    player.glance = 0;
    if (input.yaw) player.forward = rotate(player.forward, cross(player.forward, player.p), input.yaw);
  }
  player.pitch = clamp(player.pitch + (input.pitch || 0), -1.54, 1.54);
}

// Clear dust on this screen before the server answers. The tank, salvage and survey
// still wait for the beat, so a wrong guess cannot pay twice.
export function predictSweep(state, player, input) {
  if (!input || player.ride) return [];
  const kit = equipment(state.colony, player);
  if (!kit.kind && (!input.sweep || input.interact || player.packing)) return [];
  state.samples ??= new Map();
  state.changed ??= new Set();
  const carrier = carrierOf(state.colony, player);
  if (kit.kind) {
    if (!input.run)
      brush(state, carrier, aim(state.world, player, kit), { ...kit, rate: Infinity }, undefined, true);
  } else if (player.tool != null && !kit.special && !state.full) {
    stroke(state, player, kit, true);
  }
  const ids = [...state.changed];
  state.changed.clear();
  return ids;
}

// One tick of the whole world. Each turn is what one contractor's hands are doing.
// A co-op server sets state.tell, so words and sounds reach the right person.
export function tick(state, turns) {
  const { colony } = state;
  let kg = 0;
  for (const turn of turns) {
    const { player, input } = turn;
    turn.carrier = carrierOf(colony, player);
    turn.kit = equipment(colony, player);
    move(state, player, input, turn.kit, turn.pressed);
    keepEmote(state, player, input);
    if (turn.kit.kind) Object.assign(turn.carrier, { p: player.p, forward: player.forward });
    state.tell?.(player);
  }
  colony.time = ++colony.ticks * dt;
  weather(state);
  for (const turn of turns) {
    const { player, carrier, input, kit } = turn;
    const { completed } = state;
    const before = completed.length;
    state.tiers = 0;
    const mk = suitMk(colony);
    turn.kg = sweep(state, player, carrier, input, kit);
    if (carrier === player && player.tool != null)
      trackFlow(state, player, kit, aim(state.world, player, kit), turn.kg);
    turn.kg += trailWire(state, player, input, kit, mk);
    // What caves in was not swept by the tool in hand, so it does not count as its work.
    const work = { kg: turn.kg, finished: completed.length - before, blast: player.shipment?.tool };
    turn.kg += caveIn(state, player, kit);
    const settled = completed.length;
    turn.kg += advanceBlast(state, player);
    work.blasted = completed.length - settled;
    turn.kg += suit(state, player, carrier, kit);
    catchStorm(state, player, carrier, kit, mk);
    noteWork(state, player, kit, work);
    kg += turn.kg;
    state.tell?.(player);
  }
  updateFinds(state);
  if (turns.length) {
    const [{ input, player }, ...others] = turns;
    updateLocalWeather(state, dt, input, player, others);
  }
  state.tell?.(null);
  for (const { player, input } of turns) {
    unload(state, player, input);
    state.tell?.(player);
  }
  tickColony(state);
  tickBases(state);
  tickMemos(state);
  tickAchievements(state);
  state.tell?.(null);
  return kg;
}

// A co-op browser moves its own contractor straight away with the same rules as
// the server, then replays whatever the server has not seen yet.
export function predict({ world, colony }, player, input, ticks, pressed = true) {
  const state = { world, colony, notice: null };
  const kit = equipment(colony, player);
  if (ticks && player.emote && stopsEmote(input)) player.emote = null;
  for (let i = 0; i < ticks; i++) {
    move(state, player, input, kit, pressed && i === 0);
    if (!player.altitude) player.pounding = false;
  }
}

// A new contractor starts at Landfall with a toothbrush, and with the brushes the
// colony has already been given. Someone coming back only gets what they missed.
export function enlist(state, player) {
  const { world, colony, players } = state;
  const isNew = !player.p;
  if (isNew) Object.assign(player, { tool: 0, owned: [0], tank: 0, cargo: {}, seen: {} });
  players.push(player);
  initColony(state);
  if (isNew) visit(world, player, 'landfall');
  if (isNew && colony.creative) outfit(player);
  for (const starter of STARTERS.slice(0, colony.level + 1)) {
    if (player.owned.includes(starter)) continue;
    player.owned.push(starter);
    (player.gifts ??= []).push(starter);
  }
  player.charge ??= 0;
  player.earned ??= {};
  player.vehicleKind = null;
  player.vehicle = null;
  player.emote = null;
  startCareer(state, player);
}
