import { LANDING } from '../data/landing.js';
import { FACTORY } from '../data/factory.js';
import { CONTROLLER } from '../data/kit.js';
import { POWER } from '../data/power.js';
import { siteOf } from '../world/lattice.js';
import { dot, mix } from '../world/surface.js';
import { atControls, discover } from './bases.js';
import { markClean } from './deeds.js';
import { initProgress, progress, progressCommand, required } from './progression.js';
import { buildPlans, construct, initLayout, settle } from './construction.js';
import { flow, receive } from './flow.js';
import { recallVehicle } from './fleet.js';
import { updateGoals } from './goals.js';
import { atHub } from './kit.js';
import { checkSupply } from './recovery.js';
import { initInventory, inventoryCommand } from './inventory.js';
import { tickLaunchers } from './launchers.js';
import { tickPower } from './power.js';
import { testingCommand } from './testing.js';
import { initRobots, robotCommand, tickRobots } from './robots.js';

export function initColony(state) {
  const { colony } = state;
  colony.hub ??= { red: colony.red ?? 0 };
  delete colony.red;
  colony.regrowth ??= {};
  colony.regrown ??= [];
  state.events ??= [];
  state.credited ??= 0;
  for (const p of state.players) p.cargo ??= p.tank ? { red: p.tank } : {};
  initProgress(state);
  initLayout(state);
  initInventory(state);
  initRobots(state);
}

// Same reach rules as a hand deposit, so the blower stream aims at the building
// that will actually take the dust. A receiver only takes what is fired at it.
export function depositSpot(state, player, maxDistance, options = {}) {
  let closest,
    best = maxDistance;
  for (const b of state.colony.buildings) {
    const takes =
      b.kind === 'hub' ||
      b.kind === 'hopper' ||
      (b.kind === 'crate' && !options.noCrate) ||
      (b.kind === 'receiver' && options.fired);
    if (b.planned || !takes) continue;
    const offset = mix(siteOf(state.world, b), player.p, 1, -1);
    if (options.forwardOnly && dot(offset, player.forward) < 0) continue;
    const metres = Math.hypot(...offset) * state.world.radius;
    if (metres <= best) {
      best = metres;
      closest = b;
    }
  }
  return closest ?? null;
}

export function deposit(state, player, carrier, maxDistance, options = {}) {
  if (!carrier.tank) return false;
  const closest = depositSpot(state, player, maxDistance, options);
  if (!closest) return false;
  const before = carrier.tank;
  receive(state, closest, carrier.cargo);
  carrier.tank = Object.values(carrier.cargo).reduce((sum, n) => sum + n, 0);
  if (before === carrier.tank) return false;
  state.stockChanged = true;
  return true;
}

// A bomb fires at the nearest receiver, hopper or hub, then any leftover goes to the next
// one in range that still has room.
export function ship(state, carrier, range = Infinity) {
  if (!carrier.tank) return false;
  const spots = [];
  for (const b of state.colony.buildings) {
    if (b.planned || !['hub', 'hopper', 'receiver'].includes(b.kind)) continue;
    const offset = mix(siteOf(state.world, b), carrier.p, 1, -1);
    const metres = Math.hypot(...offset) * state.world.radius;
    if (metres <= range) spots.push({ b, metres });
  }
  spots.sort((a, b) => a.metres - b.metres);
  let moved = false;
  for (const { b } of spots) {
    if (!carrier.tank) break;
    const before = carrier.tank;
    receive(state, b, carrier.cargo);
    carrier.tank = Object.values(carrier.cargo).reduce((sum, n) => sum + n, 0);
    if (carrier.tank < before) moved = true;
  }
  if (moved) state.stockChanged = true;
  return moved;
}

function distribute(state) {
  buildPlans(state);
  progress(state);
  checkSupply(state, required(state));
  state.stockChanged = false;
  updateGoals(state);
}

// Upgrades happen at the shop or the research lab. The panels only open there,
// and the worker checks too, so no other screen or stale click can buy remotely.
const atStation = [
  'upgradeBag',
  'advance',
  'research',
  'upgradeKit',
  'project',
  'pauseItem',
  'recallVehicle',
  'buyRobot',
  'upgradeFleet',
];

// A skip can pass a dozen milestones and goals. The world says where it is now in one
// line, instead of a dozen banners.
function skip(state, player, command) {
  const before = state.events.length;
  testingCommand(state, player, command);
  creditTidied(state);
  distribute(state);
  state.events.length = before;
}

export function colonyCommand(state, player, command) {
  const byHand = command.type === 'advance' && atControls(state, player, command.key);
  // The robot controller buys from anywhere, as long as it is in hand.
  const remote = ['buyRobot', 'upgradeFleet'].includes(command.type) && player.tool === CONTROLLER;
  if (atStation.includes(command.type) && !atHub(state, player) && !byHand && !remote)
    throw new Error('Go back to Landfall or another base. Upgrades happen at the shop and the research lab.');
  if (command.type === 'test') return skip(state, player, command);
  if (command.type === 'recallVehicle') recallVehicle(state, command.vehicle, player);
  else if (inventoryCommand(state, player, command)) state.stockChanged = true;
  else if (progressCommand(state, player, command)) {
    if (command.key === 'fence') settle(state);
  } else if (!robotCommand(state, command)) construct(state, player, command);
  distribute(state);
}

function credit(state, id) {
  const { colony, world } = state;
  markClean(state, id);
  colony.hub.salvage = (colony.hub.salvage || 0) + world.biome[id];
  state.stockChanged = true;
  discover(state, id);
  const i = colony.regrown.indexOf(id);
  if (i < 0) return;
  colony.regrown.splice(i, 1);
  colony.layoutVersion++;
}

// Robots finish regions too, without the fanfare a contractor gets.
function creditTidied(state) {
  for (const id of state.tidied?.splice(0) ?? []) credit(state, id);
}

export function tickColony(state) {
  const { completed, colony, world } = state;
  tickRobots(state);
  while (state.credited < completed.length) {
    const id = completed[state.credited++];
    if (state.supply) state.supply[world.biome[id]] -= LANDING.kg;
    credit(state, id);
  }
  creditTidied(state);
  if (colony.ticks % (LANDING.hz / POWER.hz) === 0 && tickPower(state)) settle(state);
  // A belt can carry cargo between open ends with no machines built yet.
  if (
    colony.ticks % (LANDING.hz / FACTORY.hz) === 0 &&
    (colony.buildings.length > 1 || colony.belts.length)
  ) {
    flow(state);
    tickLaunchers(state);
    state.stockChanged = true;
  }
  if (state.stockChanged) distribute(state);
  // Dust in a tank counts too, and that changes without touching the hub.
  else if (colony.ticks % (LANDING.hz / 4) === 0) updateGoals(state);
}
