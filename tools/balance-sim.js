// npm run sim [-- small,medium,large [coverage] [--tools-only] [--timeline]]
// Aggregate model: use real unlock commands, recipe batches and kit stats.
// Parallel copies of a machine share each batch. Different recipes run in
// series, so this is a conservative estimate, not a factory tick benchmark.
import { pathToFileURL } from 'node:url';
import { BELT_RATES, BUILDINGS, FACTORY, RECIPES, buildCost } from '../src/data/factory.js';
import { PACKS, STACK } from '../src/data/inventory.js';
import { KIT } from '../src/data/kit.js';
import { LANDING } from '../src/data/landing.js';
import { PLANETS } from '../src/data/planet.js';
import { DUST, LEVELS, MODEL } from '../src/data/progression.js';
import { packSeconds } from '../src/sim/inventory.js';
import { equipment, tierBonus } from '../src/sim/kit.js';
import { upgradeCost } from '../src/sim/layout.js';
import { initProgress, progress, progressCommand, progressView } from '../src/sim/progression.js';
import { generate } from '../src/world/generate.js';

const survey = new Map();
const mass = LANDING.kg * LANDING.finish;

function supplyFor(size) {
  if (!survey.has(size)) {
    const world = generate(size);
    const counts = new Uint32Array(DUST.length + 1);
    // Budget only guaranteed harvests: ignore all large rocks and dust
    // discarded at the finish threshold. Keep every region for cleanup.
    const total = new Uint32Array(counts.length);
    for (let id = 0; id < world.count; id++) {
      if (!world.remaining[id]) continue;
      const tier = world.biome[id];
      total[tier]++;
      if (world.features[id] !== 2) counts[tier]++;
    }
    const amounts = a => Object.fromEntries(DUST.map((item, i) => [item, a[i + 1] * mass]));
    survey.set(size, { supply: amounts(counts), total: amounts(total) });
  }
  return survey.get(size);
}

function harvestRate(state, tier) {
  const {
    colony,
    players: [player],
  } = state;
  const walk = LANDING.walk * (1 + KIT.servos * colony.research.servos);
  let best = 0;
  function consider(kit) {
    if (kit.mk < tier || !kit.tank || kit.special) return;
    const speed = kit.speed ?? walk;
    const rate = Math.min(kit.rate * tierBonus(kit.mk, tier), speed * kit.width);
    const trip = player.modules.includes('tether') && !kit.kind ? 0 : MODEL.roundTrip / speed;
    best = Math.max(best, kit.tank / (trip + kit.tank / rate));
    // A hand tool can also be packed over and over until the backpack is full.
    if (kit.kind || !trip) return;
    const load = kit.tank + PACKS[player.packRank ?? 0].slots * STACK;
    const packing = Math.floor(load / kit.tank) * packSeconds(colony);
    best = Math.max(best, load / (trip + packing + load / rate));
  }
  for (const tool of player.owned) consider(equipment(colony, { ...player, tool }));
  for (const { id } of colony.vehicles) consider(equipment(colony, { ...player, vehicle: id }));
  if (!best) throw new Error(`No kit can harvest ${DUST[tier - 1]}.`);
  return best;
}

export function simulate(planet, options = {}) {
  if (typeof options === 'number') options = { coverage: options };
  const { toolsOnly = false, minimum = false, coverage = MODEL.coverage } = options;
  const size = PLANETS.findIndex(p => p.name.toLowerCase() === planet);
  if (size < 0 || !(coverage > 0 && coverage <= 1)) throw new Error('Check planet name and coverage (0–1).');
  const { supply, total } = supplyFor(size);
  const used = Object.fromEntries(DUST.map(key => [key, 0]));
  const player = { id: 1, tool: 0 };
  const hub = {};
  const colony = { hub };
  const state = { players: [player], colony, world: { size }, toolsOnly };
  initProgress(state);
  const view = () => progressView(state, player);
  const installed = new Map();
  const lines = minimum ? 1 : MODEL.lines[size];
  const timeline = [];
  const levelHours = {};
  let seconds = 0,
    last = 0,
    lastPhase = 0,
    longestGapMinutes = 0,
    longestPhaseMinutes = 0;

  function record(name, phase = false) {
    longestGapMinutes = Math.max(longestGapMinutes, (seconds - last) / 60);
    last = seconds;
    if (phase) {
      longestPhaseMinutes = Math.max(longestPhaseMinutes, (seconds - lastPhase) / 60);
      lastPhase = seconds;
    }
    timeline.push({ name, seconds, phase });
  }

  function harvest(item, kg) {
    const tier = DUST.indexOf(item) + 1;
    if (!tier || tier > colony.level + 1) throw new Error(`Cannot collect ${item} yet.`);
    const before = Math.floor(used[item] / mass);
    used[item] += kg;
    if (used[item] > supply[item]) throw new Error(`Ran out of ${item} on ${planet}.`);
    seconds += kg / (coverage * harvestRate(state, tier));
    hub[item] = (hub[item] || 0) + kg;
    hub.salvage = (hub.salvage || 0) + tier * (Math.floor(used[item] / mass) - before);
  }

  function install(kind, mk) {
    const rule = BUILDINGS[kind];
    if (!colony.advancements.includes(rule.advancement) || mk > colony.level + 1)
      throw new Error(`${kind} Mk.${mk} is locked.`);
    const previous = installed.get(kind);
    if (previous >= mk) return previous;
    if (!previous) {
      // Each line connects to and from the hub.
      spend(buildCost('belt', 1), MODEL.beltSegments * lines);
      spend(buildCost(kind, mk), lines);
    } else {
      for (let grade = previous; grade < mk; grade++) spend(upgradeCost({ kind, mk: grade }), lines);
    }
    installed.set(kind, mk);
    return mk;
  }

  function produce(item, missing) {
    const recipe = RECIPES[item];
    if (!recipe) {
      if (item !== 'salvage') return harvest(item, missing);
      const tier = colony.level + 1;
      return harvest(DUST[tier - 1], Math.ceil(missing / tier) * mass);
    }
    if (toolsOnly) throw new Error(`Hand route needs a factory for ${item}.`);
    const { machine, tier, inputs, amount } = recipe;
    const mk = install(machine, tier);
    const batches = Math.ceil(missing / amount);
    const research = colony.research;
    const factor = 1 - Math.min(FACTORY.maxEfficiency, research.efficiency * FACTORY.efficiency);
    spend(inputs, factor * batches);
    let speed = (1 + (mk - 1) * FACTORY.mkSpeed) * (1 + research.machine * FACTORY.machineSpeed);
    if (colony.machineBonus) speed *= 1 + FACTORY.machineBonus;
    if (colony.kilnBonus && machine === 'kiln' && mk === 1) speed *= 1 + FACTORY.kilnBonus;
    const belt = BELT_RATES[1] * (1 + research.belt * FACTORY.beltSpeed);
    const load = Math.max(amount, factor * Object.values(inputs).reduce((a, b) => a + b, 0));
    seconds += Math.ceil(batches / lines) * Math.max(recipe.seconds / speed, load / belt);
    hub[item] = (hub[item] || 0) + batches * amount;
  }

  function spend(cost, count = 1) {
    for (const [item, n] of Object.entries(cost)) {
      const need = n * count;
      const missing = need - (hub[item] || 0);
      if (missing > 0) produce(item, missing);
      hub[item] -= need;
    }
  }

  // Reserve goods while expanding later recipes, then hand the whole order
  // to the simulation for authoritative payment and rewards.
  function prepare(cost) {
    spend(cost);
    for (const [item, n] of Object.entries(cost)) hub[item] += n;
  }

  function buy(row) {
    prepare(row.cost);
    progressCommand(state, player, row.command);
    // The model visits the depot between purchases and keeps tether equipped.
    if (row.ability === 'tether') player.modules.push(row.ability);
    record(row.name);
  }

  for (const [level, name] of LEVELS.entries()) {
    const start = seconds;
    const linesToBuy = minimum
      ? ['efficiency']
      : [...MODEL.handResearch, ...(toolsOnly ? [] : MODEL.factoryResearch)];
    if (!minimum || view().phase) {
      // Open the required blueprints before investing in optional kit.
      while (true) {
        const row = view().advancements.find(r => r.command && r.required);
        if (!row) break;
        buy(row);
      }
      for (const key of linesToBuy) {
        let row;
        while ((row = view().research.find(r => r.key === key && r.command))) buy(row);
      }
      while (!minimum) {
        const { advancements, research, upgrades } = view();
        const offers = [...advancements, ...research.filter(r => r.tool != null), ...upgrades];
        const row = offers.find(r => r.command);
        if (!row) break;
        buy(row);
      }
    }
    if (view().phase) {
      progressCommand(state, player, { type: 'project', active: true });
      while (colony.level === level) {
        const { phase } = view();
        const cost = {};
        for (const [key, n] of Object.entries(phase.cost)) {
          const rest = n - (phase.paid[key] || 0);
          if (rest > 0) cost[key] = rest;
        }
        prepare(cost);
        progress(state);
        if (colony.level === level && colony.project.index === phase.index)
          throw new Error(`Stalled: ${phase.name}`);
        record(phase.name, true);
      }
    } else if (!minimum && !toolsOnly) {
      // No robots yet. Keep the manual cleanup estimate separate from the
      // unlock timeline so missing future stages are visible in the report.
      for (const [i, item] of DUST.entries()) {
        seconds += (total[item] - used[item]) / (coverage * harvestRate(state, i + 1));
      }
    }
    levelHours[name] = (seconds - start) / 3600;
  }
  return {
    planet,
    level: LEVELS[colony.level],
    levelHours,
    hours: seconds / 3600,
    timeline,
    longestGapMinutes,
    longestPhaseMinutes,
    machines: installed.size * lines,
    used,
    supply: { ...supply },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const toolsOnly = args.includes('--tools-only');
  const [keys = toolsOnly ? 'small' : 'small,medium,large', coverage = MODEL.coverage] = args.filter(
    a => !a.startsWith('--'),
  );
  console.log(
    toolsOnly
      ? 'Stage 2 · temporary hand costs through Frostline'
      : 'Stage 3 · factory with manual final cleanup',
  );
  for (const planet of keys.split(',')) {
    const result = simulate(planet, { toolsOnly, coverage: Number(coverage) });
    const size = PLANETS.findIndex(p => p.name.toLowerCase() === planet);
    const levels = Object.entries(result.levelHours).map(([k, n]) => `${k} ${n.toFixed(2)} h`);
    console.log(
      `${planet}: ${result.hours.toFixed(2)} h${toolsOnly ? '' : ` / target ${MODEL.hours[size]} h`} · ${levels.join(' · ')}`,
    );
    console.log(
      `  Longest unlock gap ${result.longestGapMinutes.toFixed(2)} / ${MODEL.gapMinutes[size]} min · phase gap ${(result.longestPhaseMinutes / 60).toFixed(2)} / ${MODEL.phaseHours[size]} h`,
    );
    const events = result.timeline.filter(e => args.includes('--timeline') || e.phase);
    console.log(`  ${events.map(e => `${e.name} @ ${(e.seconds / 60).toFixed(1)} min`).join(' · ')}`);
    if (toolsOnly) {
      if (result.longestGapMinutes > MODEL.gapMinutes[size]) process.exitCode = 1;
    } else {
      const { used, supply } = simulate(planet, { minimum: true });
      const shares = DUST.map(item => `${item} ${((100 * used[item]) / supply[item]).toFixed(1)}%`);
      console.log(
        `  Required route with efficiency research (limit ${MODEL.budget * 100}%): ${shares.join(' · ')}`,
      );
      if (DUST.some(item => used[item] > MODEL.budget * supply[item])) process.exitCode = 1;
    }
  }
}
