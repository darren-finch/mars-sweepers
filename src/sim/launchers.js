// Capsule launchers. Each one throws goods to the receiver, or the catcher hopper, it
// is linked to. Goods arrive as the capsule leaves; screens draw the flight.
import { BUILDINGS, FACTORY } from '../data/factory.js';
import { LAUNCHER } from '../data/power.js';
import { ROBOT } from '../data/robots.js';
import { siteOf } from '../world/lattice.js';
import { receive, room } from './flow.js';
import { occupancy } from './layout.js';
import { groundMetres } from './power.js';
import { launch, refill } from './robots.js';

export const catches = b => b.kind === 'receiver' || (b.kind === 'hopper' && !!ROBOT.catches[b.mk]);
export const linkMetres = (world, a, b) => groundMetres(world, siteOf(world, a), siteOf(world, b));
export const inRange = (world, launcher, target) =>
  linkMetres(world, launcher, target) <= LAUNCHER.range[launcher.mk];

// Why a pair cannot be linked, in the player's words, or null when it can.
export function linkProblem(world, launcher, target) {
  if (launcher?.kind !== 'launcher') return 'Choose a launcher first.';
  if (!target || !catches(target)) return 'Link it to a receiver, or a hopper of Mk.3 or better.';
  if (!inRange(world, launcher, target)) {
    const far = Math.ceil(linkMetres(world, launcher, target));
    return `That is ${far} m away. A Mk.${launcher.mk} launcher reaches ${LAUNCHER.range[launcher.mk]} m.`;
  }
  return null;
}

// How high a capsule climbs, for the arcs on screen.
export const arcHeight = (world, metres) => Math.min(metres * 0.3, world.radius * 0.35);

export function tickLaunchers(state) {
  const { world, colony } = state;
  for (const b of colony.buildings) {
    if (b.kind !== 'launcher' || b.planned) continue;
    const target = b.link == null ? null : occupancy(colony).byId.get(b.link);
    const power = b.power ?? 1;
    b.loaded = Math.min(1, (b.loaded ?? 1) + rateOf(colony, b, power) / (60 * FACTORY.hz));
    if (!target || target.planned) b.reason = 'Not linked';
    else if (!(power > 0)) b.reason = 'No power';
    else if (!catches(target) || !inRange(world, b, target)) b.reason = 'Out of range';
    else fire(state, b, target);
  }
}

export const rateOf = (colony, b, power = 1) =>
  LAUNCHER.rate[b.mk] * (1 + LAUNCHER.rateResearch * (colony.research.capsule || 0)) * power;

function fire(state, b, target) {
  const { world, colony } = state;
  let item = null;
  for (const key in b.output) if (item === null || b.output[key] > b.output[item]) item = key;
  if (item === null) {
    b.reason = 'Starved of input';
    b.fired = colony.ticks;
    return;
  }
  const payload = LAUNCHER.payload[b.mk];
  const waited = colony.ticks - (b.fired ?? 0) >= LAUNCHER.patience * 60;
  if (b.loaded < 1 || (b.output[item] < payload && !waited)) return;
  const kg = Math.min(payload, b.output[item]);
  // A hopper can only catch so many capsules a minute. A receiver takes them all.
  const busy = target.kind === 'hopper' && refill(colony, target).n < 1;
  if (busy || room(target, item) < kg) {
    b.reason = 'Receiver full';
    return;
  }
  const load = { [item]: kg };
  receive(state, target, load);
  b.output[item] -= kg - (load[item] || 0);
  if (b.output[item] <= 1e-9) delete b.output[item];
  if (target.kind === 'hopper') target.catch.n--;
  b.loaded -= 1;
  b.fired = colony.ticks;
  colony.launched = (colony.launched || 0) + 1;
  const from = siteOf(world, b),
    to = siteOf(world, target);
  const metres = groundMetres(world, from, to);
  launch(state, from, to, item, arcHeight(world, metres), b.id);
}

// Everything this launcher could reach, nearest first, for its panel.
export function targetsFor(world, colony, launcher) {
  return colony.buildings
    .filter(b => !b.planned && catches(b))
    .map(b => ({
      id: b.id,
      name: BUILDINGS[b.kind].name,
      metres: linkMetres(world, launcher, b),
      region: b.region,
    }))
    .filter(row => row.metres <= LAUNCHER.range[launcher.mk])
    .sort((a, b) => a.metres - b.metres || a.id - b.id);
}
