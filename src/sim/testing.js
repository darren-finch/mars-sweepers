// The testing skip. Only a world made as a testing world listens to any of this, and a
// co-op server never makes one. Everything here gives what the campaign would have given,
// in campaign order, without asking for goods, visits or clean regions.
import { BASES, HOMEBOUND } from '../data/colonies.js';
import { PACKS, TOOL_BELTS } from '../data/inventory.js';
import { ADVANCEMENTS, DUST, LEVELS, PROJECTS } from '../data/progression.js';
import { BAGS, PHASES, SKILLS } from '../data/testing.js';
import { cellPoint } from '../world/lattice.js';
import { direction, dot, mix, unit } from '../world/surface.js';
import { discover, homebound, isFound } from './bases.js';
import { wipe } from './brush.js';
import { settle } from './construction.js';
import { drive } from './fleet.js';
import { finishPhase, grant, progressView, required } from './progression.js';
import { stash } from './slots.js';
import { count } from './tally.js';

const LAST = LEVELS.length - 1;
const isRocket = row => !!row.rocket;

// How far a world has come, as an index into PHASES.
export function phaseIndex({ world, colony }) {
  if (colony.promoted) return 7;
  if (colony.level < LAST || colony.finished < world.count) return colony.level;
  return homebound(colony) ? 6 : 5;
}

// The unlock "Finish the next advancement" gives: whatever the factory needs, or else the
// first on the list. One that waits for a base counts, because the base can be dug out.
export function nextUnlock(advancements) {
  const open = advancements.filter(row => !row.done && (row.command || row.waits?.site));
  return open.find(row => row.required) ?? open[0] ?? null;
}

// Clear the dust over a buried base, which is what finds it.
function digOutBase(state, site) {
  const { id } = state.world.sites[site];
  wipe(state, id);
  if (!isFound(state.colony, site)) discover(state, id, true);
}

function fitModules({ colony }, player) {
  for (const ability of player.abilities)
    if (player.modules.length < colony.level && !player.modules.includes(ability))
      player.modules.push(ability);
}

function widenBags({ colony }, player) {
  const { pack, belt } = BAGS[colony.level];
  player.packRank = Math.max(player.packRank, pack);
  player.beltRank = Math.max(player.beltRank, belt);
  while (player.backpack.length < PACKS[player.packRank].slots) player.backpack.push(null);
  while (player.hotbar.length < TOOL_BELTS[player.beltRank].slots) player.hotbar.push(null);
}

// Gifts normally wait on the shop's rack. After a skip they go straight in the bag.
function handOut(player) {
  for (const tool of player.owned) stash(player, tool);
}

// Take everything on offer until nothing is. Each pass opens whatever came after the last.
function grantAll(state, player, leaveOut = () => false) {
  const { colony } = state;
  widenBags(state, player);
  for (const row of ADVANCEMENTS.slice(0, colony.level + 1).flat())
    if (row.base && !colony.advancements.includes(row.key)) digOutBase(state, row.base);
  for (;;) {
    const { advancements, research, upgrades } = progressView(state, player);
    const rows = [...advancements, ...research, ...upgrades].filter(row => row.command && !leaveOut(row));
    if (!rows.length) break;
    for (const row of rows) grant(state, player, row);
  }
  handOut(player);
  fitModules(state, player);
}

function finishLevel(state, player) {
  const { colony } = state;
  const { level } = colony;
  grantAll(state, player);
  while (colony.level === level) finishPhase(state);
  handOut(player);
  fitModules(state, player);
}

function cleanMars(state) {
  const { world, colony } = state;
  for (let id = 0; id < world.count; id++) wipe(state, id);
  // The winds would otherwise refill a planet whose hub is empty.
  DUST.forEach((_, i) => (colony.regrowth[i + 1] = colony.level));
  colony.regrown = [];
  colony.layoutVersion++;
}

function fill(state) {
  const { colony } = state;
  const needs = required(state);
  // Nothing is left to deliver at the end, so stock whatever is still for sale.
  if (!Object.keys(needs).length)
    for (const { cost, done } of progressView(state, state.players[0]).advancements)
      if (!done) for (const [item, n] of Object.entries(cost)) needs[item] = (needs[item] || 0) + n;
  for (const [item, n] of Object.entries(needs)) colony.hub[item] = Math.max(colony.hub[item] || 0, n);
}

// Beside the hatch and facing it, ready to fly.
function walkToRocket(state, player) {
  const { world, colony } = state;
  const rocket = homebound(colony);
  if (!rocket) return;
  if (player.vehicle != null) drive(state, player, null);
  const at = cellPoint(world, rocket.cell);
  const hall = direction(world, world.sites[0].id);
  const toHall = unit(mix(hall, at, 1, -dot(hall, at)));
  const angle = (HOMEBOUND.board * 0.8) / world.radius;
  player.p = unit(mix(at, toHall, Math.cos(angle), Math.sin(angle)));
  player.forward = unit(mix(at, player.p, 1, -dot(at, player.p)));
  player.pitch = player.altitude = player.velocity = 0;
}

function raise(state, player) {
  const row = progressView(state, player).advancements.find(isRocket);
  const unlock = ADVANCEMENTS.flat().find(isRocket);
  // The row is only on offer at Frostline. The story can be watched from anywhere.
  if (!homebound(state.colony))
    grant(state, player, row ?? { ...unlock, command: { type: 'advance', key: unlock.key } });
}

function jump(state, player, to) {
  const { colony } = state;
  const index = PHASES.findIndex(phase => phase.key === to);
  if (index < 0) throw new Error('Choose a phase from the list.');
  if (index < phaseIndex(state)) throw new Error('This world is past that already. Start it over first.');
  while (colony.level < PHASES[index].level) finishLevel(state, player);
  if (to === 'clean' || to === 'rocket' || to === 'senior') {
    grantAll(state, player, isRocket);
    cleanMars(state);
    fill(state);
  }
  if (to === 'rocket' || to === 'senior') {
    raise(state, player);
    walkToRocket(state, player);
  }
  if (to === 'senior' && !colony.promoted) {
    colony.promoted = { time: colony.time, by: player.id };
    count(colony, 'promoted');
    player.seen = { ...player.seen, home: true };
  }
  return `This world is now at ${PHASES[index].name}.`;
}

function finishAdvancement(state, player) {
  const next = nextUnlock(progressView(state, player).advancements);
  if (!next) throw new Error('Every advancement on offer is finished.');
  if (next.waits?.site) digOutBase(state, next.base);
  grant(state, player, { ...next, command: { type: 'advance', key: next.key } });
  handOut(player);
  fitModules(state, player);
  return `${next.name} is finished.`;
}

const ORDERS = {
  fill(state) {
    fill(state);
    return 'The hub has everything this phase needs.';
  },
  grant(state, player) {
    grantAll(state, player);
    return `You have everything up to ${LEVELS[state.colony.level]}.`;
  },
  advancement: finishAdvancement,
  phase(state) {
    const { level, project } = state.colony;
    const phase = PROJECTS[level]?.[project.index];
    if (!phase) throw new Error('All colony projects complete.');
    finishPhase(state);
    return `${phase.name} is finished.`;
  },
  level(state, player) {
    if (state.colony.level === LAST) throw new Error('Frostline is the last level. Jump to Clean Mars next.');
    finishLevel(state, player);
    return `This world is now at ${LEVELS[state.colony.level]}.`;
  },
  raise(state, player) {
    raise(state, player);
    return null;
  },
  jump: (state, player, { to }) => jump(state, player, to),
  // Turn flow or cave-ins off and on, to feel what each one adds.
  skill({ colony }, player, { key }) {
    if (!SKILLS.some(skill => skill.key === key)) throw new Error('Unknown skill.');
    const off = new Set(colony.without);
    if (!off.delete(key)) off.add(key);
    colony.without = [...off];
  },
};

export function testingCommand(state, player, command) {
  if (!state.colony.testing) throw new Error('Only a testing world can skip ahead.');
  if (!Object.hasOwn(ORDERS, command.what)) throw new Error('Unknown testing order.');
  const notice = ORDERS[command.what](state, player, command);
  if (notice) state.notice = notice;
  state.census = null;
  settle(state);
}
