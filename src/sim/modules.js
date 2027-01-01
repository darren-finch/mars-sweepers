// The suit modules that help with travel, storms and rhythm. The older ones, which
// sweep by themselves, are in commands.js beside the brushes they use.
import { LANDING } from '../data/landing.js';
import { KIT, RAW_DUST, TOOLS } from '../data/kit.js';
import { HALL } from '../data/scenery.js';
import { knock } from './brush.js';
import { blocked, standHeight } from './collide.js';
import { packQuietly, packSeconds } from './inventory.js';
import { radiusBonus } from './kit.js';
import { neighbours, regionAt } from '../world/grid.js';
import { cross, dustShare, mix, unit, walkingHeight } from '../world/surface.js';

const dt = 1 / LANDING.hz;
const rotate = (p, t, angle) => mix(p, t, Math.cos(angle), Math.sin(angle));
const wears = (player, module) => player.modules.includes(module) && !player.ride;

/* Packing arm */

// Packs a tank that is filling up, without stopping the brush. It is no faster than
// packing by hand, and it stops for a full backpack without saying so every time.
export function runPacker(state, player, kit) {
  const ready =
    wears(player, 'packer') &&
    player.vehicle == null &&
    !player.packing &&
    kit.tank > 0 &&
    player.tank >= kit.tank * KIT.packer.from;
  player.arm = ready ? (player.arm ?? 0) + 1 : 0;
  if (player.arm < packSeconds(state.colony) * LANDING.hz) return;
  player.arm = 0;
  packQuietly(state, player);
}

/* Dust skates */

// How much faster someone moves over bare ground with their brush at rest. A co-op
// browser runs this too, so it only reads the contractor and the ground.
export function skate(world, player, input, grounded) {
  const { boost, spin } = KIT.skates;
  const rolling =
    wears(player, 'skates') &&
    grounded &&
    !input.sweep &&
    (input.move || input.strafe) &&
    !dustShare(world, regionAt(world, ...player.p), player.p);
  const glide = (player.glide ?? 0) + (rolling ? dt : -2 * dt) / spin;
  player.glide = Math.max(0, Math.min(1, glide));
  return 1 + (boost - 1) * player.glide;
}

/* Grapple line */

// Come down a little way in from the edge that was hit, or a rim would drop someone back
// at the foot of it.
function landing(world, player, hook, top) {
  for (const metres of KIT.grapple.inward) {
    const p = unit(mix(hook, player.forward, 1, metres / world.radius));
    const height = standHeight(world, p);
    if (height > LANDING.body) return { p, top: height };
  }
  return { p: hook, top };
}

// Follow the line of sight to the first solid thing. `walls` stops at Landfall's walls
// and those of the restored bases. Returns null when there is only ground or sky.
function anchorAhead(world, player, walls, range) {
  const { step, nearest, body } = KIT.grapple;
  const { p: up, pitch, altitude } = player;
  // A straight line leaves the curved ground behind, so its height is measured each time.
  const eye = mix(up, up, world.radius + walkingHeight(world, up) + altitude + LANDING.eye, 0);
  const sight = mix(player.forward, up, Math.cos(pitch), Math.sin(pitch));
  let last = player.p;
  let top = standHeight(world, last);
  for (let along = step; along <= range; along += step) {
    const at = mix(eye, sight, 1, along);
    const p = unit(at);
    const height = Math.hypot(...at) - world.radius - walkingHeight(world, p);
    if (height < 0) return null;
    const above = standHeight(world, p);
    const feet = Math.max(0, height - body);
    const hit = (height >= top && height < above) || blocked(world, p, feet) || walls(last, p, feet) !== p;
    if (hit) return along < nearest ? null : { hook: p, height, ...landing(world, player, p, above) };
    last = p;
    top = above;
  }
  return null;
}

// Fire at whatever is ahead. Returns false when there is nothing to hold.
export function fireGrapple({ world, colony }, player, walls) {
  const found = anchorAhead(world, player, walls, KIT.grapple.range * radiusBonus(colony));
  if (!found) return false;
  player.reel = { ...found, left: Math.round(KIT.grapple.seconds * LANDING.hz) };
  player.velocity = 0;
  player.hovering = player.burning = false;
  player.altitude = Math.max(player.altitude, 0.1);
  return true;
}

// One tick on the line. `slide` moves someone across the ground and stops at solids, and
// `ceiling` is how high they can be here. The line climbs the face of what it holds, then
// sets the contractor down on top.
export function reelIn(world, player, slide, ceiling) {
  const { speed, climb, over, hop } = KIT.grapple;
  const { reel } = player;
  const gap = mix(reel.p, player.p, 1, -1);
  const metres = Math.hypot(...gap) * world.radius;
  const goal = reel.top + over;
  const rise = goal - player.altitude;
  const pace = Math.min(climb, (Math.abs(rise) * speed) / Math.max(1, metres - 1));
  const was = player.altitude;
  const most = Math.max(was, ceiling);
  player.altitude = Math.min(most, was + Math.sign(rise) * Math.min(Math.abs(rise), pace * dt));
  const climbed = Math.abs(player.altitude - was);
  let moved = 0;
  if (metres > 0.05) {
    const from = player.p;
    const way = unit(mix(gap, from, 1, -(gap[0] * from[0] + gap[1] * from[1] + gap[2] * from[2])));
    slide(way, Math.min(metres, speed * dt) / world.radius);
    moved = Math.hypot(...mix(player.p, from, 1, -1)) * world.radius;
  }
  const stopped = moved < speed * dt * 0.2 && climbed < climb * dt * 0.2;
  if (--reel.left > 0 && metres > 0.3 && !stopped) return;
  player.reel = null;
  // Short of the top, a small hop keeps the landing soft.
  player.velocity = metres > 0.3 ? hop : 0;
}

/* Shadow shift */

// Where the hologram works: one brush width to the right of the real one.
export function shadowPoint(world, player, target, kit) {
  if (!wears(player, 'shadow') || player.vehicle != null || player.tool == null || TOOLS[player.tool].special)
    return null;
  return unit(rotate(target, unit(cross(player.forward, player.p)), kit.width / world.radius));
}

/* Storm coat */

export const coatsOut = ({ players }) => players.filter(player => wears(player, 'coat'));

export function sheltered({ world, colony }, p, coats) {
  const reach = (KIT.coat.radius * radiusBonus(colony)) / world.radius;
  return coats.some(player => Math.hypot(...mix(p, player.p, 1, -1)) < reach);
}

// Dust out of the wind goes in the tank. Nobody swept it, so it is not counted as swept.
export function catchStorm({ world, colony }, player, carrier, kit, mk) {
  const front = colony.weather?.axis;
  if (!front || !wears(player, 'coat') || !kit.tank || carrier.tank >= kit.tank) return;
  const { p } = player;
  if (p[0] * front[0] + p[1] * front[1] + p[2] * front[2] <= LANDING.stormDot) return;
  const indoors = p[2] > 0 && Math.hypot(p[0], p[1]) * world.radius < HALL;
  const tier = world.biome[regionAt(world, ...p)];
  if (indoors || !tier || tier > mk) return;
  const kg = Math.min(KIT.coat.rate * dt, kit.tank - carrier.tank);
  const item = RAW_DUST[tier];
  carrier.cargo ??= {};
  carrier.cargo[item] = (carrier.cargo[item] || 0) + kg;
  carrier.tank += kg;
}

/* Domino */

// Each region someone finishes shakes dust off its neighbours. One that this finishes
// does the same, so a well-swept patch can fall all at once.
export function topple(state, player, carrier, kit, mk, from) {
  if (!wears(player, 'domino')) return 0;
  const { completed, world, colony } = state;
  const { share, most } = KIT.domino;
  const amount = share * radiusBonus(colony);
  const last = from + most;
  let kg = 0;
  for (let i = from; i < Math.min(completed.length, last); i++)
    for (const id of neighbours(world, completed[i]))
      if (world.biome[id] <= mk) kg += knock(state, id, amount, carrier, kit.tank);
  if (kg) state.events.push({ type: 'domino' });
  return kg;
}

/* Overtime */

// Sweeping by hand without a long break fills the meter, and a full one starts a rush.
export function clockOvertime(state, player, kit, kg) {
  const { fill, drain, grace, seconds } = KIT.overtime;
  if (!player.modules.includes('overtime')) {
    player.overtime = player.rush = 0;
    return;
  }
  if (player.rush > 0) {
    player.rush--;
    return;
  }
  const working = kg > 0 && !kit.kind && !kit.special;
  player.rest = working ? 0 : (player.rest ?? 0) + dt;
  let meter = player.overtime ?? 0;
  if (working) meter += dt / fill;
  // Packing a full tank is still work.
  else if (player.rest > grace && !player.packing) meter -= dt / drain;
  player.overtime = Math.max(0, meter);
  if (meter < 1) return;
  player.overtime = 0;
  player.rush = Math.round(seconds * LANDING.hz);
  state.events.push({ type: 'overtime' });
}
