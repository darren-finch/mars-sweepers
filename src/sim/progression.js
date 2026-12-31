import { FACTORY, RECIPES } from '../data/factory.js';
import { TOOLS, VEHICLES } from '../data/kit.js';
import { LANDING } from '../data/landing.js';
import {
  ADVANCEMENTS,
  DUST,
  LEVELS,
  PROJECT_SCALE,
  PROJECTS,
  RANK_STEP,
  RESEARCH,
  RESEARCH_COST,
  SPECIALS,
  STARTERS,
  TOOL_RESEARCH,
  TOOLS_ONLY,
  UPGRADE_COST,
} from '../data/progression.js';
import { BASES } from '../data/colonies.js';
import { bringOnline, raiseRocket } from './bases.js';
import { park } from './fleet.js';
import { hubSite } from './kit.js';
import { stash } from './slots.js';

const freshProject = () => ({ index: 0, active: false, delivered: {}, paused: [] });
const allAdvancements = ADVANCEMENTS.flat();
const kits = new Map([...allAdvancements, ...TOOL_RESEARCH].map(row => [row.key, row]));
const scaled = (cost, factor) =>
  Object.fromEntries(Object.entries(cost).map(([key, n]) => [key, Math.ceil(n * factor)]));

function own(player, tool) {
  if (player.owned.includes(tool)) return;
  player.owned.push(tool);
  stash(player, tool);
}
// Kit is sold at the shop. Everything else is unlocked at the research lab.
export const isKit = row => row.tool != null || !!row.ability || !!row.vehicle;

function owns(colony, player, row) {
  if (row.tool != null) return player.owned.includes(row.tool);
  if (row.ability) return player.abilities.includes(row.ability);
  return colony.advancements.includes(row.key);
}

export function initProgress({ colony, players }) {
  colony.level ??= 0;
  colony.advancements ??= [];
  colony.vehicles ??= [];
  colony.research ??= {};
  for (const { key } of RESEARCH) colony.research[key] ??= 0;
  colony.project ??= freshProject();
  colony.markedBiomes ??= [];
  colony.smelterRevealed ??= false;
  colony.capBonus ??= false;
  colony.kilnBonus ??= false;
  colony.machineBonus ??= false;
  colony.solarBonus ??= false;
  for (const p of players) {
    p.owned ??= [STARTERS[0]];
    p.abilities ??= [];
    p.modules ??= [];
    p.vehicle ??= null;
    p.specialMk ??= { blower: TOOLS[SPECIALS.blower].mk, bomb: TOOLS[SPECIALS.bomb].mk };
    // Stage 1 saves may already own every brush. Don't charge for them twice.
    for (const row of allAdvancements) {
      if (owns(colony, p, row) && !colony.advancements.includes(row.key)) colony.advancements.push(row.key);
    }
  }
}

function currentPhase({ world, colony, toolsOnly }) {
  const { level, project } = colony;
  const phase = PROJECTS[level]?.[project.index];
  if (!phase) return null;
  const cost = toolsOnly
    ? { [DUST[level]]: TOOLS_ONLY.phases[level][project.index] }
    : scaled(phase.cost, PROJECT_SCALE[world.size]);
  // The project and the hub share one pool. Goods in the hub count towards the phase, and
  // stay free to build with until it completes. Older saves may have paid part already.
  const paid = project.delivered;
  const delivered = {};
  for (const [item, n] of Object.entries(cost)) {
    const held = project.paused.includes(item) ? 0 : colony.hub[item] || 0;
    delivered[item] = Math.min(n, (paid[item] || 0) + held);
  }
  return { ...phase, ...project, cost, paid, delivered };
}

// What the phase will still take from the hub when it completes.
function owed({ cost, paid }) {
  const amounts = {};
  for (const [item, n] of Object.entries(cost)) {
    const needed = n - (paid[item] || 0);
    if (needed > 0) amounts[item] = needed;
  }
  return amounts;
}

// Recovery expands goods into their raw ingredients after deducting hub stock.
export function required(state) {
  const { colony } = state;
  const phase = currentPhase(state);
  const needs = phase ? owed(phase) : {};
  if (state.toolsOnly) return needs;
  for (let i = 0; i <= colony.level; i++) {
    for (const row of ADVANCEMENTS[i]) {
      if (!row.required || colony.advancements.includes(row.key)) continue;
      for (const [item, n] of Object.entries(row.cost)) needs[item] = (needs[item] || 0) + n;
    }
  }
  return needs;
}

// Give what the current phase gives, and move on to the next one or the next level.
export function finishPhase(state) {
  const { colony, players } = state;
  const { name, reward, effect, paused } = currentPhase(state);
  if (typeof effect === 'number') colony.markedBiomes.push(effect);
  else if (effect) colony[effect] = true;
  if (++colony.project.index === PROJECTS[colony.level].length) {
    const starter = STARTERS[++colony.level];
    // A gift from the colony. It hangs on the shop's rack until someone takes it.
    for (const p of players)
      if (!p.owned.includes(starter)) {
        p.owned.push(starter);
        (p.gifts ??= []).push(starter);
      }
    colony.project = freshProject();
    announce(state, { type: 'achieved', kind: 'level', name: LEVELS[colony.level], reward });
  } else {
    colony.project.delivered = {};
    const next = currentPhase(state);
    colony.project.paused = paused.filter(item => Object.hasOwn(next.cost, item));
    announce(state, { type: 'achieved', kind: 'phase', name, reward });
  }
}

export function progress(state) {
  const { colony } = state;
  if (!colony.project.active) return;
  // A full hub can finish several phases, but cannot start a new project.
  while (colony.project.active) {
    const phase = currentPhase(state);
    if (!phase) return;
    const { paused } = phase;
    const bill = Object.entries(owed(phase));
    if (bill.some(([item, n]) => paused.includes(item) || (colony.hub[item] || 0) < n)) return;
    for (const [item, n] of bill) colony.hub[item] -= n;
    finishPhase(state);
  }
}

// Colony milestones go to everyone. Each contractor's own go to them alone.
function announce(state, event) {
  state.events?.push(event);
  const phase = currentPhase(state);
  if (phase && event.kind !== 'bought')
    state.events?.push({
      type: 'assigned',
      kind: 'phase',
      name: phase.name,
      level: LEVELS[state.colony.level + 1],
      index: phase.index,
    });
}

function waitFor(colony, player, prior, site) {
  if (prior && !owns(colony, player, prior)) return { name: prior.name, cost: prior.cost, kit: isKit(prior) };
  return { name: BASES[site].name, site };
}

function choice(state, player, row, level, type) {
  const { colony, toolsOnly } = state;
  const done = owns(colony, player, row);
  let prior = kits.get(row.after);
  while (toolsOnly && prior?.factory) prior = kits.get(prior.after);
  const buried = row.base && !(colony.basesFound ?? []).includes(row.base);
  const locked = (prior && !owns(colony, player, prior)) || buried;
  const cost = toolsOnly ? { [DUST[level]]: TOOLS_ONLY.kit[level] } : row.cost;
  return {
    ...row,
    cost,
    done,
    kit: isKit(row),
    // What this is waiting for, with its own price, so the card can show progress.
    waits: done || !locked ? null : waitFor(colony, player, prior, row.base),
    command: done || locked ? null : { type, key: row.key },
  };
}

function researchLine(colony, line) {
  const { level } = colony;
  const { key, ranks, from } = line;
  const rank = colony.research[key];
  const bonus = colony.capBonus && from <= 1 ? 1 : 0;
  let cap = (level - from + 1) * ranks + bonus;
  if (key === 'efficiency') cap = Math.min(cap, FACTORY.maxEfficiency / FACTORY.efficiency);
  const done = rank >= cap;
  return {
    ...line,
    rank,
    cap,
    done,
    cost: scaled(RESEARCH_COST[level], 1 + RANK_STEP * rank),
    command: done ? null : { type: 'research', key, rank: rank + 1 },
  };
}

function upgradeRows({ colony }, player) {
  const rows = [];
  function add(key, name, mk, target) {
    if (mk > colony.level) return;
    rows.push({
      key,
      name: `${name} Mk.${mk + 1}`,
      description: 'Work on the next kind of dust.',
      cost: UPGRADE_COST[mk],
      mk,
      command: { type: 'upgradeKit', key, mk: mk + 1, target },
    });
  }
  for (const [key, id] of Object.entries(SPECIALS)) {
    if (player.owned.includes(id)) add(key, TOOLS[id].name, player.specialMk[key]);
  }
  for (const v of colony.vehicles) add(v.kind, VEHICLES[v.kind].name, v.mk, v.id);
  return rows;
}

// Compare unlike quantities in raw dust rather than treating a motor and one
// kilogram of dust as equal. A completed region yields at least one salvage.
export function weight(item) {
  const recipe = RECIPES[item];
  if (!recipe) return item === 'salvage' ? LANDING.kg : 1;
  return Object.entries(recipe.inputs).reduce((sum, [id, n]) => sum + n * weight(id), 0) / recipe.amount;
}

export function progressView(state, player) {
  const { colony, toolsOnly } = state;
  const { level } = colony;
  const phase = currentPhase(state);
  const advancements = [];
  for (let i = level; i >= 0; i--) {
    for (const row of ADVANCEMENTS[i]) {
      if (toolsOnly && (row.factory || row.vehicle)) continue;
      advancements.push(choice(state, player, row, i, 'advance'));
    }
  }
  if (!toolsOnly && level === 0 && colony.smelterRevealed) {
    const preview = kits.get('smelter');
    advancements.push({ ...preview, waits: { name: LEVELS[1], phase: true }, command: null });
  }
  const research = [];
  for (const row of TOOL_RESEARCH) {
    const tier = TOOLS[row.tool].mk - 1;
    if (tier <= level) research.push(choice(state, player, row, tier, 'research'));
  }
  for (const line of RESEARCH) {
    if (line.from <= level) research.push(researchLine(colony, line));
  }
  const upgrades = toolsOnly ? [] : upgradeRows(state, player);
  return {
    levelName: LEVELS[level],
    phase,
    advancements,
    research,
    upgrades,
    markedBiomes: colony.markedBiomes,
  };
}

export function grant(state, player, row) {
  const { colony } = state;
  if (row.ranks) colony.research[row.key]++;
  else if (row.command.type === 'upgradeKit') {
    const { mk, target } = row.command;
    if (target == null) player.specialMk[row.key] = mk;
    else colony.vehicles.find(v => v.id === target).mk = mk;
  } else {
    if (row.command.type === 'advance' && !colony.advancements.includes(row.key))
      colony.advancements.push(row.key);
    if (row.base) bringOnline(state, row.base);
    if (row.rocket && state.world.radius) raiseRocket(state);
    if (row.tool != null) own(player, row.tool);
    if (row.ability) player.abilities.push(row.ability);
    if (row.vehicle) {
      const kind = row.vehicle;
      const id = 1 + Math.max(0, ...colony.vehicles.map(v => v.id));
      const vehicle = { id, kind, mk: VEHICLES[kind].mk, driver: null, tank: 0, cargo: {} };
      colony.vehicles.push(vehicle);
      if (state.world.radius) park(state, vehicle, hubSite(state, player));
    }
  }
}

export function progressCommand(state, player, command) {
  const { colony } = state;
  const { type, item, active } = command;
  if (type === 'project' || type === 'pauseItem') {
    const phase = currentPhase(state);
    if (!phase) throw new Error('All colony projects complete.');
    if (type === 'project') {
      if (typeof active !== 'boolean') throw new Error('Choose whether to run the project.');
      colony.project.active = active;
    } else {
      if (typeof item !== 'string' || !Object.hasOwn(phase.cost, item))
        throw new Error('This phase does not need that item.');
      const index = phase.paused.indexOf(item);
      if (index < 0) phase.paused.push(item);
      else phase.paused.splice(index, 1);
    }
    return true;
  }
  if (!['advance', 'research', 'upgradeKit'].includes(type)) return false;
  const { advancements, research, upgrades } = progressView(state, player);
  const rows = type === 'advance' ? advancements : type === 'research' ? research : upgrades;
  // Recompute the offer in the worker. Stale clicks cannot buy a higher rank
  // than the one shown, and client-supplied prices are never used.
  const row = rows.find(r => r.command && Object.entries(r.command).every(([k, v]) => command[k] === v));
  if (!row) throw new Error('That unlock is unavailable.');
  const cost = Object.entries(row.cost);
  if (cost.some(([key, n]) => (colony.hub[key] || 0) < n))
    throw new Error('More supplies needed at the hub.');
  for (const [key, n] of cost) colony.hub[key] -= n;
  grant(state, player, row);
  announce(state, {
    type: 'achieved',
    kind: 'bought',
    player: player.id,
    name: row.cap ? `${row.name}, rank ${row.rank + 1}` : row.name,
    what: row.vehicle
      ? 'vehicle'
      : row.ability
        ? 'module'
        : row.tool != null
          ? 'tool'
          : type === 'upgradeKit'
            ? 'upgrade'
            : 'lab',
  });
  return true;
}
