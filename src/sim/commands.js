import { LANDING as rules, BRUSHES } from '../data/landing.js';
import { HALL } from '../data/scenery.js';
import { regionAt, neighbours } from '../world/grid.js';
import { direction, unit, cross, dot, mix } from '../world/surface.js';
import { brush, drift } from './brush.js';
import { block } from './collide.js';
import { SAVE_VERSION } from '../save/migrate.js';

const dt = 1 / rules.hz;
const rotate = (p, t, angle) => mix(p, t, Math.cos(angle), Math.sin(angle));
const tangent = (p, d) => unit(mix(d, p, 1, -dot(d, p)));
const clamp = (v, min, max) => Math.min(max, Math.max(v, min));

function random(colony) {
  colony.rng = (Math.imul(colony.rng, 1664525) + 1013904223) >>> 0;
  return colony.rng / 4294967296;
}
function schedule(colony) {
  colony.next = colony.time + rules.stormMin + random(colony) * (rules.stormMax - rules.stormMin);
}

export function begin(world, saved) {
  world.masks ??= new Map();
  let finished = 0;
  for (let i = 0; i < world.count; i++) {
    if (!world.remaining[i]) finished++;
  }
  const colony = saved?.colony ?? {
    time: 0,
    ticks: 0,
    red: 0,
    finished,
    rng: world.seed >>> 0,
    weather: null,
  };
  const players = saved?.players ?? [{ id: 1, tool: 0, owned: [0, 1, 2, 3], tank: 0 }];
  if (!saved) {
    schedule(colony);
    visit(world, players[0], 'landfall');
  }
  return {
    version: SAVE_VERSION,
    world,
    colony,
    players,
    samples: new Map(),
    changed: new Set(),
    completed: [],
  };
}

function weather(state) {
  const { world, colony } = state;
  if (colony.time >= colony.next) {
    const y = 2 * random(colony) - 1,
      angle = 2 * Math.PI * random(colony),
      r = Math.sqrt(1 - y * y);
    colony.weather = { y, r, angle, start: colony.ticks };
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
  // Visit each id at most once per crossing. This bounds work per tick
  // even after thousands of partially swept regions, including after load.
  for (let id = tick; id < world.count; id += span) {
    if (world.remaining[id] === 65535 || !world.remaining[id]) continue;
    if (dot(direction(world, id), front.axis) > rules.stormDot)
      drift(state, id, random(colony) * rules.drift);
  }
}

function place(player, p, forward, pitch) {
  player.p = unit(p);
  player.forward = tangent(player.p, forward);
  player.pitch = pitch;
  player.altitude = player.velocity = 0;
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

function depotWall(p, next, radius) {
  if (next[2] < 0.99) return next;
  const x = next[0] * radius,
    z = next[1] * radius;
  const d = Math.hypot(x, z);
  if (d > HALL + rules.wallClearance) return next;
  const door = (z > 0 && Math.abs(x) < rules.doorway) || Math.abs(z) < rules.doorway;
  let limit = rules.chuteClearance;
  if (!door && Math.abs(d - HALL) < rules.wallClearance) {
    const outside = Math.hypot(p[0], p[1]) * radius > HALL;
    limit = HALL + (outside ? 1 : -1) * rules.wallClearance;
  } else if (d >= limit) return next;
  const s = limit / (d * radius);
  return [x * s, z * s, Math.sqrt(1 - (limit / radius) ** 2)];
}

// Parallel transport the heading with each great-circle step. No
// latitude singularity. Terrain height never blocks; large props do.
function walk(world, player, input, solid = true) {
  const { move = 0, strafe = 0, run = false } = input;
  const length = Math.hypot(move, strafe);
  if (length) {
    const { p, forward } = player;
    const t = mix(forward, cross(forward, p), move / length, strafe / length);
    const angle = (Math.min(1, length) * (run ? rules.run : rules.walk) * dt) / world.radius;
    let next = depotWall(p, unit(rotate(p, t, angle)), world.radius);
    if (solid) next = block(world, p, next);
    player.forward = unit(mix(forward, mix(p, next, 1, 1), 1, -dot(forward, next) / (1 + dot(p, next))));
    player.p = next;
  }
  if (input.jump && player.altitude === 0) player.velocity = rules.jump;
  if (player.velocity || player.altitude) {
    player.altitude += dt * (player.velocity - (rules.gravity * dt) / 2);
    player.velocity -= rules.gravity * dt;
    if (player.altitude <= 0) player.altitude = player.velocity = 0;
  }
}

export function walkLap(world) {
  const player = {};
  // The lap measures walking speed on a clear meridian. Props are tested separately.
  place(player, [1, 0, 0], [0, 1, 0], 0);
  const input = { move: 1 };
  let north = false,
    south = false;
  for (let tick = 1; tick <= rules.hz * 4000; tick++) {
    walk(world, player, input, false);
    if (player.p[1] > 0.999999) north = true;
    if (player.p[1] < -0.999999) south = true;
    if (south && player.p[1] >= 0) return { seconds: tick * dt, north, south };
  }
  throw new Error('Lap timed out');
}

export function aim(world, player) {
  const distance =
    player.pitch >= 0
      ? rules.reach
      : Math.min(rules.reach, (rules.eye + player.altitude) / -Math.tan(player.pitch));
  return rotate(player.p, player.forward, distance / world.radius);
}

export function act(state, command) {
  const { world, players, colony } = state;
  const player = players.find(p => p.id === command.id);
  if (!player) throw new Error('Unknown contractor');
  switch (command.type) {
    case 'visit':
      return visit(world, player, command.label);
    case 'equip':
      if (!player.owned.includes(command.tool) || !BRUSHES[command.tool]) throw new Error('Unknown brush');
      player.tool = command.tool;
      return;
    case 'step':
      break;
    default:
      throw new Error('Unknown command');
  }
  const { input, ticks } = command;
  if (!Number.isInteger(ticks) || ticks < 0 || ticks > rules.hz * 60) throw new Error('Invalid tick count');
  if (input.yaw) player.forward = rotate(player.forward, cross(player.forward, player.p), input.yaw);
  player.pitch = clamp(player.pitch + (input.pitch || 0), -1.54, 1.54);
  let kg = 0;
  for (let i = 0; i < ticks; i++) {
    walk(world, player, input);
    colony.time = ++colony.ticks * dt;
    weather(state);
    if (input.sweep && player.altitude < rules.reach - rules.eye)
      kg += brush(state, player, aim(world, player));
    if (player.tank && player.p[2] >= Math.cos(rules.deposit / world.radius)) {
      colony.red += player.tank;
      player.tank = 0;
    }
  }
  return kg;
}
