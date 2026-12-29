import { calm } from './core/util.js';
import { PLANETS, BIOMES } from './data/planet.js';
import { LANDING } from './data/landing.js';
import { deleteOldSaves, hasSave } from './save/save.js';
import { createView } from './render/view.js';
import { configure } from './render/renderer.js';
import { createUI } from './ui/contract.js';
import { onSettings, settings } from './ui/settings.js';
import { createSound } from './ui/sound.js';
import { regionAt } from './world/grid.js';

const worker = new Worker(new URL('./sim/worker.js', import.meta.url), { type: 'module' });
const requests = new Map();
const metrics = { simMs: 0, workerBytes: 0 };
let seq = 0,
  state,
  view;
let mode = 'title',
  space = false,
  elapsed = 0,
  previous = 0,
  lastSave = 0;
const ui = createUI({ choose, save, orbit, quit, erase, equip, command, view: () => view });
const sound = createSound();
onSettings(configure);
onSettings(({ fps }) => {
  document.getElementById('fps').hidden = !fps;
});

function apply(snapshot) {
  const { changes, completed, notice, activeBelts, ...next } = snapshot;
  if (next.world) {
    view?.dispose();
    state = next;
    view = createView(state.world);
  } else {
    Object.assign(state.colony, next.colony);
    next.colony = state.colony;
    Object.assign(state, next);
  }
  if (activeBelts) state.colony.activeBelts = activeBelts;
  for (const [id, remaining, mask] of changes) {
    state.world.remaining[id] = remaining;
    if (mask) state.world.masks.set(id, mask);
    else state.world.masks.delete(id);
    view.changed(id);
  }
  if (completed.length) {
    completed.slice(0, 12).forEach(view.flash);
    sound.chime();
    const salvage = completed.reduce((n, id) => n + state.world.biome[id], 0);
    ui.message(`Survey complete. ${salvage} salvage delivered to the hub.`);
  }
  if (notice) ui.message(notice);
}

worker.onmessage = ({ data }) => {
  const request = requests.get(data.seq);
  requests.delete(data.seq);
  if (data.error) return request.reject(new Error(data.error));
  try {
    if (data.snapshot) apply(data.snapshot);
    if (data.workerBytes) metrics.workerBytes = data.workerBytes;
    if (data.simMs !== undefined) metrics.simMs = data.simMs;
    request.resolve(data.result);
  } catch (error) {
    request.reject(error);
  }
};
worker.onerror = event => {
  for (const request of requests.values()) request.reject(new Error(event.message));
  requests.clear();
  ui.message('The survey crew is offline. Please reload.');
};
function send(type, payload = {}) {
  return new Promise((resolve, reject) => {
    requests.set(++seq, { resolve, reject });
    worker.postMessage({ seq, command: { type, id: state?.players[0].id, ...payload } });
  });
}

async function title() {
  mode = 'title';
  ui.showTitle(await Promise.all(PLANETS.map((_, i) => hasSave(i))));
}
async function choose(size, fresh = false) {
  if (typeof size === 'string') size = ['small', 'medium', 'large'].indexOf(size);
  if (!PLANETS[size] || mode === 'loading') throw new Error('Invalid planet selection');
  mode = 'loading';
  space = false;
  ui.loading(size);
  try {
    await send('open', { size, fresh });
    lastSave = state.colony.time;
    elapsed = 0;
    mode = 'play';
    ui.play();
    ui.setOrbit(false);
    view.draw(state, false);
    ui.update(state, false);
  } catch (error) {
    await title();
    ui.message('Could not open this planet. Your save has not been replaced.');
    throw error;
  }
}
async function save(silent = false) {
  if (mode !== 'play') return;
  try {
    await send('save');
    lastSave = state.colony.time;
    if (!silent) ui.message('Contract filed.');
  } catch (error) {
    ui.message('Save failed. Keep this tab open and try again.');
    throw error;
  }
}
async function erase() {
  await choose(state.world.size, true);
}
async function quit() {
  await save(true);
  if (space) orbit();
  await title();
}
function orbit() {
  if (mode !== 'play') return;
  space = !space;
  if (space) view.orbitAt(state.players[0]);
  ui.setOrbit(space);
  view.draw(state, space);
}
function equip(tool) {
  return send('equip', { tool });
}
function command({ type, ...args }) {
  return send(type, args);
}
const step = (seconds, input = {}) => send('step', { ticks: Math.round(seconds * LANDING.hz), input });
let lastHint = 0;
let counted = 0,
  countedFrom = 0;
function countFrame(now) {
  counted++;
  if (now - countedFrom < 500) return;
  document.getElementById('fps').textContent = `${Math.round((counted * 1000) / (now - countedFrom))} fps`;
  counted = 0;
  countedFrom = now;
}
function frame(now) {
  requestAnimationFrame(frame);
  // Allow a little early arrival, or a 60 limit on a 60 Hz screen drops every other frame.
  if (settings.frameLimit !== 'none' && now - previous < 1000 / settings.frameLimit - 2) return;
  if (settings.fps) countFrame(now);
  const delta = Math.min(0.1, (now - previous) / 1000);
  previous = now;
  if (!view || mode === 'loading' || document.hidden) return;
  if (mode === 'title') {
    sound.update({ playing: false });
    view.draw(state, true, { yaw: calm ? 0 : delta * 0.045 }, true);
    return;
  }
  if (ui.paused) {
    // Keep drawing so display and graphics changes show, but let no time pass.
    sound.update({ playing: false });
    view.draw(state, space);
    return;
  }
  elapsed += delta * LANDING.hz;
  const ticks = Math.floor(elapsed);
  const input = ui.read(ticks);
  elapsed -= ticks;
  if (ticks || input.yaw || input.pitch)
    send('step', { ticks, input: space ? {} : input }).catch(console.error);
  if (!space && input.sweep && now - lastHint > 2500) {
    const biome = state.world.biome[state.target];
    if (!state.kit.mk) ui.message('Open your backpack to equip a tool.');
    else if (state.full) ui.message('Tank full. Move dust into your backpack or unload at a station.');
    else if (biome > state.kit.mk) ui.message(`${BIOMES[biome].dust} needs Mk.${biome} equipment.`);
    else if (!state.world.remaining[state.target]) ui.message('Already surveyed. Try the scanner.');
    lastHint = now;
  }
  view.draw(state, space, input);
  ui.afterDraw();
  sound.update({
    playing: !space,
    sweeping: input.sweep && !!state.kit.mk && !state.full,
    storm: state.storm,
    time: state.colony.time,
  });
  ui.update(state, space);
  if (state.colony.time - lastSave >= LANDING.autosave) {
    lastSave = state.colony.time;
    save(true).catch(console.error);
  }
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  sound.update({ playing: false });
  save(true).catch(console.error);
});

deleteOldSaves();
// The preview must work even if the small save is damaged.
await send('open', { size: 0, preview: true });
await title();
window.marsSweepers = {
  choose,
  setup: choose,
  save,
  step,
  orbit,
  equip,
  command,
  metrics,
  toTitle: quit,
  get paused() {
    return ui.paused;
  },
  get state() {
    return state;
  },
  get P() {
    return state.players[0];
  },
  get orbitAngles() {
    return view.orbitAngles;
  },
  regionAt: (...point) => regionAt(state.world, ...point),
  visit: label => send('visit', { label }),
  sweep: seconds => step(seconds, { sweep: true }),
  lap: () => send('lap'),
};
requestAnimationFrame(frame);
