import { generate } from '../world/generate.js';
import { regionAt } from '../world/grid.js';
import { LANDING, BRUSHES } from '../data/landing.js';
import { PLANETS } from '../data/planet.js';
import { saveGame, loadGame, deleteSave } from '../save/save.js';
import { begin, act, aim, walkLap } from './commands.js';
import { dot } from '../world/surface.js';

let state;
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
    if (!PLANETS[command.size]) throw new Error('Unknown planet');
    if (command.fresh) await deleteSave(command.size);
    const saved = command.preview || command.fresh ? null : await loadGame(command.size);
    state = begin(saved?.world ?? generate(command.size), saved);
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
  const snapshot = {
    colony,
    players,
    target,
    storm,
    changes,
    completed: completed.splice(0),
    full: player.tank > BRUSHES[player.tool].tank - 0.001,
  };
  const simMs = performance.now() - start;
  if (init) snapshot.world = world;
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
