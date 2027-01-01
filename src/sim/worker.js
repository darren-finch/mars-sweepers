import { generate } from '../world/generate.js';
import { PLANETS } from '../data/planet.js';
import {
  saveGame,
  loadGame,
  deleteSave,
  worldMeta,
  defaultWorldId,
  ensureDefaultWorld,
} from '../save/save.js';
import { begin, act, walkLap } from './commands.js';
import { careerReport, signIn } from './career.js';
import { createObserver } from './snapshot.js';

let state;
let absent = []; // Crew from when this world was open for co-op. They are kept for next time.
const observe = createObserver();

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
    absent = saved?.players.splice(1) ?? [];
    const seed = saved ? undefined : (meta.seed ?? PLANETS[size].seed);
    state = begin(saved?.world ?? generate(size, seed), saved, {
      worldId: id,
      name: meta.name,
      creative: meta.creative,
      run: globalThis.crypto?.randomUUID?.() ?? `${id}-${Date.now()}`,
      testing: meta.testing,
    });
    // Nobody is signed in until the page says so. The save may be somebody else's.
    signIn(state, state.players[0], {});
    if (!saved) state.colony.creative = !!meta.creative;
  }
  const { world, players, colony, changed, completed } = state;
  if (command.type === 'save') {
    await saveGame({ ...state, players: [...state.players, ...absent] });
    return {};
  }
  if (command.type === 'lap') return { result: walkLap(world) };
  if (command.type === 'career') return { result: careerReport(state, players[0].account) };
  const start = performance.now();
  const result = init ? null : act(state, command);
  const changes = [];
  for (const id of changed) changes.push([id, world.remaining[id], world.masks.get(id)]);
  changed.clear();
  const snapshot = {
    ...observe(state, players[0], {
      full: command.type !== 'step',
      now: command.now,
      watch: command.watch,
    }),
    players,
    changes,
    completed: completed.splice(0),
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
