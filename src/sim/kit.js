import { KIT, TOOLS, VEHICLES } from '../data/kit.js';
import { LANDING } from '../data/landing.js';
import { CAVE, FLOW } from '../data/skill.js';
import { siteOf } from '../world/lattice.js';
import { mix } from '../world/surface.js';

export const carrierOf = (colony, player) => colony.vehicles?.find(v => v.id === player.vehicle) ?? player;

export const radiusBonus = colony => 1 + KIT.tuning * (colony.research?.tuning || 0);
export const tierBonus = (mk, tier) => 1 + KIT.overTier * (mk - tier);

/* Flow and cave-ins. What they do is in skill.js. */

export const skillRank = (colony, key) => colony.research?.[key] || 0;
// A testing world can turn either of them off, to feel the difference.
export const skillOn = (colony, key) => !(colony.testing && colony.without?.includes(key));
// The largest patch that caves in, in square metres.
export const caveArea = (colony, stretch = 1) => CAVE.area * CAVE.rank ** skillRank(colony, 'cave') * stretch;
export const flowBonus = (colony, player) =>
  skillOn(colony, 'flow') ? (player.flow || 0) * (FLOW.bonus + FLOW.rank * skillRank(colony, 'flow')) : 0;

// A read-only calculation shared by the worker and renderer. The tank on a
// returned kit is its capacity; the carrier owns the actual load.
export function equipment(colony, player) {
  const carrier = carrierOf(colony, player);
  const research = colony.research ?? {};
  const capacity = 1 + KIT.tank * (research.tank || 0);
  if (carrier !== player) {
    const { kind, mk } = carrier;
    const base = VEHICLES[kind];
    const upgrades = mk - base.mk;
    const engines = research.engines || 0;
    return {
      ...base,
      kind,
      mk,
      speed: base.speed * (1 + KIT.vehicleMkSpeed * upgrades) * (1 + KIT.engineSpeed * engines),
      rate: base.rate * (1 + KIT.vehicleMkRate * upgrades) * (1 + KIT.engineRate * engines),
      tank: base.tank * (1 + KIT.vehicleMkTank * upgrades) * capacity,
    };
  }
  if (player.tool == null)
    return { name: 'Empty hands', width: 0, rate: 0, mk: 0, tank: 0, reach: LANDING.reach };
  const base = TOOLS[player.tool];
  const kit = { ...base, tank: base.tank * capacity };
  if (base.special === 'pulse') {
    kit.mk = colony.creative ? 5 : colony.level + 1;
    kit.reach *= radiusBonus(colony);
    kit.width *= radiusBonus(colony);
  } else if (base.special) {
    kit.mk = player.specialMk?.[base.special] ?? base.mk;
    if (base.special === 'bomb')
      kit.rings = Math.round((base.rings + kit.mk - base.mk) * radiusBonus(colony));
  } else {
    kit.rate *= 1 + KIT.speed * (research.speed || 0);
    kit.width *= 1 + KIT.width * (research.width || 0);
    const flow = 1 + flowBonus(colony, player);
    kit.rate *= flow;
    kit.width *= flow;
  }
  return kit;
}

export const atHub = (state, player) => hubAt(state, player) != null;
// Which base this is, for things that park or arrive there.
export const hubSite = (state, player) => hubAt(state, player)?.site ?? 0;

export function hubAt({ world, colony }, player) {
  return colony.buildings.find(b => {
    if (b.kind !== 'hub' || b.planned) return false;
    const delta = mix(siteOf(world, b), player.p, 1, -1);
    return Math.hypot(...delta) * world.radius <= KIT.hubRange;
  });
}

// One for every colony level after Landing. A creative suit holds everything.
export const suitSlots = colony => (colony.creative ? KIT.modules.length : colony.level);

export function slot(state, player, module) {
  if (!KIT.modules.includes(module) || !player.abilities.includes(module))
    throw new Error('Buy this suit module first.');
  if (!atHub(state, player)) throw new Error('Go to the shop to change suit modules.');
  const index = player.modules.indexOf(module);
  if (index !== -1) player.modules.splice(index, 1);
  else {
    if (player.modules.length >= suitSlots(state.colony)) throw new Error('Remove a suit module first.');
    player.modules.push(module);
  }
}

// Absolute expiry ticks survive saves and do not depend on the frame rate.
export function ready(state, player, action) {
  const remaining = (player.readyAt?.[action] || 0) - state.colony.ticks;
  if (remaining <= 0) return true;
  state.notice = `Recharging. ${Math.ceil(remaining / LANDING.hz)} s left.`;
  return false;
}

export function recharge(colony, player, action) {
  player.readyAt ??= {};
  const factor = 1 - KIT.tuning * (colony.research.tuning || 0);
  player.readyAt[action] = colony.ticks + Math.round(KIT.cooldown[action] * factor * LANDING.hz);
}
