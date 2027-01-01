import { LANDING } from '../data/landing.js';
import { BIOMES } from '../data/planet.js';
import { HAMMER, MONITOR } from '../data/kit.js';

const NAMES = {
  bomb: 'Vacuum bomb',
  pulse: 'Sonic pulse',
  pound: 'Ground pound',
  grapple: 'Grapple line',
  strike: 'Orbital strike',
};

export function rechargeLines(player, ticks) {
  return Object.entries(NAMES)
    .map(([key, name]) => {
      const left = (player.readyAt?.[key] || 0) - ticks;
      return left > 0 ? `${name} recharges in ${Math.ceil(left / LANDING.hz)} s.` : null;
    })
    .filter(Boolean);
}

// Why the tool in hand, or a fitted module, cannot do its job right now.
// `sweeping` is whether they are trying to. Flying past is not a mistake.
export function blockReason(state, sweeping = true) {
  const player = state.players[0];
  const kit = state.kit;
  const biome = state.world.remaining?.[state.target] ? state.world.biome[state.target] : 0;
  if (player.ride) return null;
  if (player.vehicle != null) return state.full ? 'The tank is full. Unload it at a hopper or a base.' : null;
  if (player.tool === HAMMER || player.tool === MONITOR) return null;
  if (player.shipment?.tank) return 'The last load is still waiting for a hopper or hub.';
  if (kit.special === 'strike' && !state.colony.satellites)
    return 'This needs a Halo satellite in orbit. Build one at the rocket works.';
  if (['bomb', 'pulse', 'strike'].includes(kit.special)) {
    const left = (player.readyAt?.[kit.special] || 0) - state.colony.ticks;
    if (left > 0) return `${kit.name} recharges in ${Math.ceil(left / LANDING.hz)} s.`;
  }
  if (kit.special === 'pulse' && player.charge > 0)
    return `Keep holding sweep. ${Math.max(0, 2 - player.charge / LANDING.hz).toFixed(1)} s left.`;
  if (state.full) return 'Your tank is full. Pack the dust into capsules.';
  if (kit.special === 'blower' && player.gust?.tank)
    return 'Aim at a hopper or a base within 60 m. Dust goes there.';
  if (kit.mk && kit.special !== 'bomb' && kit.special !== 'strike' && biome > kit.mk)
    return `${BIOMES[biome].dust} needs a Mk.${biome} tool.`;
  if (sweeping && kit.mk && player.altitude >= (kit.reach ?? LANDING.reach) - LANDING.eye)
    return 'Land before using this tool.';
  return null;
}
