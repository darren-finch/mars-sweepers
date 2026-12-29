import { generate } from '../world/generate.js';
import { regionAt } from '../world/grid.js';
import { LANDING } from '../data/landing.js';
import { equipment } from './kit.js';
import { inventoryView } from './inventory.js';
import { HANDLING } from '../data/inventory.js';
import { siteOf } from '../world/lattice.js';
import { goalView } from './goals.js';
import { progressView } from './progression.js';
import { beltView, siteView, statsView } from './flow.js';
import { PLANETS } from '../data/planet.js';
import { saveGame, loadGame, deleteSave, worldMeta, defaultWorldId, ensureDefaultWorld } from '../save/save.js';
import { begin, act, aim, walkLap } from './commands.js';
import { dot } from '../world/surface.js';
import { beltReporter } from '../render/belt-stream.js';

let state;
let lastReport, lastLayout;
const reportBelts = beltReporter();

// Keep belts' individual buffers and production history in the worker. Send
// static geometry on edits and lightweight activity reports between edits.
function report(snapshot, player, force, watch) {
  const { colony } = state;
  const active = reportBelts(state, player);
  if (active) snapshot.activeBelts = active;
  const edited = force || lastLayout !== colony.layoutVersion;
  if (!edited && colony.ticks - lastReport < LANDING.hz / 4) return;
  lastReport = colony.ticks;
  lastLayout = colony.layoutVersion;
  snapshot.progress = { ...progressView(state, player), goal: goalView(state, player) };
  snapshot.stats = statsView(state);
  // Contents change constantly, so only nearby buildings and the one being
  // watched are sent. The rest stay in the worker.
  snapshot.sites = colony.buildings
    .filter(b => b.kind !== 'hub' && !b.planned)
    .filter(b => {
      if (b.id === watch) return true;
      const p = siteOf(state.world, b);
      const metres = Math.hypot(p[0] - player.p[0], p[1] - player.p[1], p[2] - player.p[2]);
      return metres * state.world.radius <= HANDLING.reportRange;
    })
    .map(b => siteView(colony, b));
  // Belts are not buildings, so the open belt panel asks for its own report.
  const watched = colony.belts.find(belt => belt.id === watch && !belt.planned);
  if (watched) snapshot.sites.push(beltView(watched));
  snapshot.colony.hub = colony.hub;
  snapshot.colony.advancements = colony.advancements;
  if (edited) {
    snapshot.colony.regrown = colony.regrown;
    snapshot.colony.buildings = colony.buildings.map(
      ({
        id,
        kind,
        mk,
        cell,
        region,
        regions,
        rotation,
        deck,
        cells,
        recipe,
        filter,
        filterIn,
        filterOut,
        mode,
        planned,
        cost,
      }) => ({
        id,
        kind,
        mk,
        cell,
        region,
        regions,
        rotation,
        deck,
        cells,
        recipe,
        filter,
        filterIn,
        filterOut,
        mode,
        planned,
        cost,
      }),
    );
    snapshot.colony.belts = colony.belts.map(
      ({ id, kind, from, to, mk, filter, path, decks, port, slot, planned, cost }) => ({
        id,
        kind,
        from,
        to,
        mk,
        filter,
        path,
        decks,
        port,
        slot,
        planned,
        cost,
      }),
    );
  }
}
function bytes(value, seen = new Set()) {
  if (!value || typeof value !== 'object' || seen.has(value)) return 0;
  seen.add(value);
  if (ArrayBuffer.isView(value)) return bytes(value.buffer, seen);
  if (value instanceof ArrayBuffer) return value.byteLength;
  let total = 0;
  for (const v of value instanceof Map ? value.values() : Object.values(value)) total += bytes(v, seen);
  return total;
}

async function handle(command) {
  const init = command.type === 'open';
  if (init) {
    const id = command.world ?? defaultWorldId(command.size);
    if (!command.preview && !command.world && PLANETS[command.size]) await ensureDefaultWorld(command.size);
    const meta = command.preview ? { size: command.size } : ((await worldMeta(id)) ?? { size: command.size });
    const size = meta.size ?? command.size;
    if (!PLANETS[size]) throw new Error('Unknown planet');
    if (command.fresh) await deleteSave(id);
    const saved = command.preview || command.fresh ? null : await loadGame(id);
    const seed = saved ? undefined : (meta.seed ?? PLANETS[size].seed);
    state = begin(saved?.world ?? generate(size, seed), saved, {
      worldId: id,
      name: meta.name,
      creative: meta.creative,
    });
    if (!saved) state.colony.creative = !!meta.creative;
  }
  const { world, players, colony, changed, completed } = state;
  if (command.type === 'save') {
    await saveGame(state);
    return {};
  }
  if (command.type === 'lap') return { result: walkLap(world) };
  const start = performance.now();
  const result = init ? null : act(state, command);
  const player = players[0];
  const target = regionAt(world, ...aim(world, player));
  const storm = !!colony.weather && dot(player.p, colony.weather.axis) > LANDING.stormDot;
  const changes = [];
  for (const id of changed) changes.push([id, world.remaining[id], world.masks.get(id)]);
  changed.clear();
  const carrier = colony.vehicles.find(v => v.id === player.vehicle) ?? player;
  const kit = equipment(colony, player);
  const snapshot = {
    inventory: inventoryView(state, player),
    colony: {
      time: colony.time,
      skyOffset: colony.skyOffset,
      ticks: colony.ticks,
      weather: colony.weather,
      localWeather: colony.localWeather,
      finds: colony.finds,
      finished: colony.finished,
      level: colony.level,
      research: colony.research,
      vehicles: colony.vehicles,
      layoutVersion: colony.layoutVersion,
      creative: !!colony.creative,
    },
    players,
    target,
    storm,
    changes,
    completed: completed.splice(0),
    full: kit.tank > 0 && carrier.tank > kit.tank - 0.001,
    kit,
    notice: state.notice,
    // Kilograms swept by this step, so the brush can kick up dust.
    swept: command.type === 'step' ? result : 0,
    events: state.events.splice(0),
  };
  state.credited = 0;
  if (init || state.packagesChanged) {
    snapshot.colony.packages = colony.packages;
    state.packagesChanged = false;
  }
  state.notice = null;
  report(snapshot, player, command.type !== 'step', command.watch);
  const simMs = performance.now() - start;
  if (init) {
    snapshot.world = world;
    snapshot.worldId = state.worldId;
    snapshot.worldName = state.worldName;
  }
  return { snapshot, result, simMs, workerBytes: init ? bytes(world) : undefined };
}

// Serialize saves and commands: a snapshot cannot straddle two ticks.
let pending = Promise.resolve();
self.onmessage = ({ data: { seq, command } }) => {
  pending = pending.then(async () => {
    try {
      self.postMessage({ seq, ...(await handle(command)) });
    } catch (error) {
      self.postMessage({ seq, error: error.message, stack: error.stack });
    }
  });
};
