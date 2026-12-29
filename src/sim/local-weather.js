import { LANDING } from '../data/landing.js';
import { LOCAL_WEATHER as rules, WEATHERS } from '../data/local-weather.js';
import { regionAt } from '../world/grid.js';
import { cross, dot, mix, scale, unit } from '../world/surface.js';
import { carrierOf, equipment } from './kit.js';

const tau = Math.PI * 2;
const north = [0, 1, 0];
const distance = (a, b, radius) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * radius;
const rotate = (a, b, angle) => mix(a, b, Math.cos(angle), Math.sin(angle));
const tangent = (p, target) => unit(mix(target, p, 1, -dot(p, target)));

// Shared with crossing storms. Only spawning and rescheduling consume draws;
// every other part of a chase can be replayed from its saved heading and phase.
export function colonyRandom(colony) {
  colony.rng = (Math.imul(colony.rng, 1664525) + 1013904223) >>> 0;
  return colony.rng / 4294967296;
}

function open(state, p, biome) {
  const { world } = state;
  if (p[2] > Math.cos(rules.depotClearance / world.radius)) return false;
  return world.biome[regionAt(world, ...p)] === biome && !state.blocked(p);
}

// The dark streaks in scenery are parallel to the local east-west axis.
function alongStreak(p, heading) {
  const west = unit(cross(p, north));
  return dot(west, heading) >= 0 ? west : scale(west, -1);
}

function spawn(state, player) {
  const { world, colony } = state;
  const biome = world.biome[regionAt(world, ...player.p)];
  const { kind, name } = WEATHERS[biome];
  // Only red whirls need daytime heating. Use the sky's solar bearing and tilt.
  if (kind === 'whirl') {
    const skyTime = colony.time + (colony.skyOffset ?? 0);
    const angle = (skyTime / LANDING.sol) * tau + LANDING.initialSunAngle;
    if (dot(player.p, [Math.sin(angle), 0.3, Math.cos(angle)]) <= 0) return;
  }
  // Prefer the player's field of view. At biome edges try all bearings.
  const side = cross(player.forward, player.p);
  const bearing = (colonyRandom(colony) * 2 - 1) * rules.spawnArc;
  for (let i = 0; i < rules.attempts; i++) {
    const angle = bearing + (i * tau) / rules.attempts;
    const away = rotate(player.forward, side, angle);
    const p = unit(rotate(player.p, away, rules.spawnDistance / world.radius));
    if (!open(state, p, biome)) continue;
    let forward = tangent(p, player.p);
    if (kind === 'iron') forward = alongStreak(p, forward);
    colony.localWeather = {
      biome,
      kind,
      p,
      origin: p,
      forward,
      start: colony.time,
      phase: colonyRandom(colony) * tau,
      swept: 0,
    };
    state.notice = `${name} nearby. Chase it and sweep with Mk.${biome} gear for salvage.`;
    return;
  }
}

function move(state, event, dt) {
  const { world, colony } = state;
  const { p, biome, forward } = event;
  const { speed, period, turn, gust } = WEATHERS[biome];
  const phase = event.phase + ((colony.time - event.start) * tau) / period;
  const step = (speed * (1 + gust * Math.sin(phase)) * dt) / world.radius;
  const heading = rotate(forward, cross(forward, p), turn * dt * Math.cos(phase));
  let next;
  if (event.kind === 'iron') {
    // Stay on the same parallel rather than drifting towards the equator.
    const r = Math.hypot(p[0], p[2]);
    const [x, , z] = rotate(p, scale(heading, r), step / r);
    next = [x, p[1], z];
  } else next = unit(rotate(p, heading, step));
  if (distance(next, event.origin, world.radius) > rules.wander || !open(state, next, biome)) {
    event.forward = scale(forward, -1);
    return;
  }
  event.p = next;
  event.forward = event.kind === 'iron' ? alongStreak(next, forward) : tangent(next, heading);
}

function sweeping({ world, colony }, player, input, event) {
  const driving = player.vehicle != null;
  if (driving ? input.run : !input.sweep || input.interact) return false;
  const range = driving ? rules.vehicleRange : rules.catchRange;
  if (distance(player.p, event.p, world.radius) > range) return false;
  const kit = equipment(colony, player);
  if (kit.mk < event.biome || player.altitude >= kit.reach - LANDING.eye) return false;
  // A held, continuous sweep counts even over already-clean ground. A bomb or
  // a pulse on cooldown is not an active brush.
  if (kit.special) return kit.special === 'blower' && !player.gust?.tank;
  return carrierOf(colony, player).tank < kit.tank;
}

function reward(state, player, event) {
  const { hub } = state.colony;
  const { name, salvage } = WEATHERS[event.biome];
  hub.salvage = (hub.salvage ?? 0) + salvage;
  state.stockChanged = true;
  player.weatherCaught = (player.weatherCaught ?? 0) + 1;
  const milestone = player.weatherCaught === rules.stormChaser;
  const title = milestone ? 'Storm Chaser!' : `${name} caught.`;
  state.notice = `${title} The hub received ${salvage} kg of salvage.`;
  state.events.push({ type: 'pickup', kind: 'localWeather', player: player.id, salvage, milestone });
}

export function updateLocalWeather(state, dt, input = {}, player = state.players[0], others = []) {
  const { colony } = state;
  const event = colony.localWeather;
  const crew = [{ player, input }, ...others];
  if (!event) {
    if (colony.time < (colony.nextLocalWeather ?? rules.first)) return;
    // Take turns at being the one it finds. Alone, no random number is used up.
    spawn(state, others.length ? crew[Math.floor(colonyRandom(colony) * crew.length)].player : player);
    if (!colony.localWeather) colony.nextLocalWeather = colony.time + rules.retry;
    return;
  }
  if (colony.time - event.start < rules.duration) {
    move(state, event, dt);
    const catcher = crew.find(turn => sweeping(state, turn.player, turn.input, event));
    if (catcher) event.swept += dt;
    if (event.swept + 1e-9 < rules.catchSeconds) return;
    reward(state, (catcher ?? crew[0]).player, event);
  }
  colony.localWeather = null;
  colony.nextLocalWeather =
    colony.time + rules.intervalMin + colonyRandom(colony) * (rules.intervalMax - rules.intervalMin);
}
