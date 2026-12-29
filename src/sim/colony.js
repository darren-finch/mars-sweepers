import { LANDING } from '../data/landing.js';
import { FACTORY } from '../data/factory.js';
import { siteOf } from '../world/lattice.js';
import { dot, mix } from '../world/surface.js';
import { initProgress, progress, progressCommand, required } from './progression.js';
import { buildPlans, construct, initLayout } from './construction.js';
import { flow, receive } from './flow.js';
import { recallVehicle } from './fleet.js';
import { updateGoals } from './goals.js';
import { atHub } from './kit.js';
import { checkSupply } from './recovery.js';
import { initInventory, inventoryCommand } from './inventory.js';

export function initColony(state) {
  const { colony } = state;
  colony.hub ??= { red: colony.red ?? 0 };
  delete colony.red;
  colony.regrowth ??= {};
  colony.regrown ??= [];
  state.events ??= [];
  state.credited = 0;
  for (const p of state.players) p.cargo ??= p.tank ? { red: p.tank } : {};
  initProgress(state);
  initLayout(state);
  initInventory(state);
}

// Same reach rules as a hand deposit, so the blower stream aims at the building
// that will actually take the dust.
export function depositSpot(state, player, maxDistance, options = {}) {
  let closest,
    best = maxDistance;
  for (const b of state.colony.buildings) {
    if (b.planned || !(b.kind === 'hub' || b.kind === 'hopper' || (b.kind === 'crate' && !options.noCrate)))
      continue;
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

// A bomb fires at the nearest hopper, then any leftover goes to the next hopper
// or hub that still has room. A full hopper must never trap the load.
export function ship(state, carrier) {
  if (!carrier.tank) return false;
  const spots = [];
  for (const b of state.colony.buildings) {
    if (b.planned || (b.kind !== 'hub' && b.kind !== 'hopper')) continue;
    const offset = mix(siteOf(state.world, b), carrier.p, 1, -1);
    spots.push({ b, metres: Math.hypot(...offset) * state.world.radius });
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
];

export function colonyCommand(state, player, command) {
  if (atStation.includes(command.type) && !atHub(state, player))
    throw new Error('Go back to Landfall. Upgrades happen at the shop and the research lab.');
  if (command.type === 'recallVehicle') recallVehicle(state, command.vehicle);
  else if (!inventoryCommand(state, player, command) && !progressCommand(state, player, command))
    construct(state, player, command);
  distribute(state);
}

export function tickColony(state) {
  const { completed, colony, world } = state;
  while (state.credited < completed.length) {
    const id = completed[state.credited++];
    const tier = world.biome[id];
    if (state.supply) state.supply[tier] -= LANDING.kg;
    colony.hub.salvage = (colony.hub.salvage || 0) + tier;
    if (colony.regrown.length) {
      const i = colony.regrown.indexOf(id);
      if (i !== -1) {
        colony.regrown.splice(i, 1);
        colony.layoutVersion++;
      }
    }
    state.stockChanged = true;
  }
  // A belt can carry cargo between open ends with no machines built yet.
  if (
    colony.ticks % (LANDING.hz / FACTORY.hz) === 0 &&
    (colony.buildings.length > 1 || colony.belts.length)
  ) {
    flow(state);
    state.stockChanged = true;
  }
  if (state.stockChanged) distribute(state);
  // Dust in a tank counts too, and that changes without touching the hub.
  else if (colony.ticks % (LANDING.hz / 4) === 0) updateGoals(state);
}
