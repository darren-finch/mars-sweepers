import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { BRUSHES, LANDING } from '../../src/data/landing.js';
import { SAVE_VERSION } from '../../src/save/migrate.js';
import { measureFrames, measureMemory } from './metrics.js';

export const planets = [
  { name: 'small', size: 0, count: 39692, minutes: 15 },
  { name: 'medium', size: 1, count: 158762, minutes: 30 },
  { name: 'large', size: 2, count: 635042, minutes: 60 },
];

async function ready(page) {
  await page.waitForFunction(() => !!window.marsSweepers, undefined, { timeout: 60000 });
}

async function choose(page, planet) {
  const { ms, count, size } = await page.evaluate(async index => {
    const game = window.marsSweepers;
    const t = performance.now();
    await game.choose(index);
    const ms = performance.now() - t;
    const { count, size } = game.state.world;
    return { ms, count, size };
  }, planet.size);
  assert.equal(size, planet.size, 'Wrong planet selected');
  assert.equal(count, planet.count, 'Wrong region count');
  return ms;
}

async function save(page) {
  return page.evaluate(async () => {
    const t = performance.now();
    await window.marsSweepers.save();
    return performance.now() - t;
  });
}

async function snapshot(page) {
  return page.evaluate(() => {
    const { players, colony } = window.marsSweepers.state;
    const { tool, p, tank } = players[0];
    return { tool, p, tank, finished: colony.finished, red: colony.red };
  });
}

// Use the game's IndexedDB reader, not the live renderer or an inferred tank delta.
// Only the touched regions cross the Playwright boundary.
async function savedMarks(page, size) {
  return page.evaluate(async index => {
    const { loadGame } = await import(new URL('/src/save/save.js', location.origin).href);
    const { world, version } = await loadGame(index);
    const marks = Array.from(world.masks, ([id, mask]) => ({
      id,
      remaining: world.remaining[id],
      cells: [...mask],
    }));
    return { version, marks };
  }, size);
}

async function checkSave(page, planet, result) {
  const player = await snapshot(page);
  result.saveMs = await save(page);
  const before = await savedMarks(page, planet.size);
  assert.equal(before.version, SAVE_VERSION, 'Expected a current save');
  assert(
    before.marks.some(
      ({ cells }) => cells.length === LANDING.maskSize ** 2 && cells.includes(0) && cells.includes(255),
    ),
    'The sweep did not leave a partially cleaned mask in IndexedDB',
  );

  // A fresh page and worker cannot accidentally reuse the in-memory world.
  await page.reload();
  await ready(page);
  result.loadMs = await choose(page, planet);
  assert.deepEqual(await snapshot(page), player, 'Player or colony changed on reload');
  await save(page);
  const after = await savedMarks(page, planet.size);
  assert.deepEqual(after, before, 'Region dust or brush marks changed on reload and re-save');
  result.masksRestored = after.marks.length;
}

async function tour(page, shots) {
  const capture = async label => {
    // Give the camera and held model a chance to render, even without screenshots.
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    if (shots) shots.push({ label, png: (await page.screenshot({ scale: 'css' })).toString('base64') });
  };
  const visit = label => page.evaluate(name => window.marsSweepers.visit(name), label);
  const orbit = () => page.evaluate(() => window.marsSweepers.orbit());
  await visit('landfall');
  for (const [index, brush] of BRUSHES.entries()) {
    const tool = await page.evaluate(async i => {
      await window.marsSweepers.equip(i);
      return window.marsSweepers.state.players[0].tool;
    }, index);
    assert.equal(tool, index, `Could not equip ${brush.name}`);
    await capture(`Landfall · ${brush.name}`);
  }
  await visit('dust');
  await capture('Near dust');
  await visit('pentagon');
  await capture('Pentagon');
  await visit('edge');
  await capture('Biome edge');
  await orbit();
  await capture('Orbit');
  await orbit();
  await visit('dust');
  const seconds = 1;
  const { tank } = await snapshot(page);
  const kg = await page.evaluate(duration => window.marsSweepers.sweep(duration), seconds);
  assert(Number.isFinite(kg) && kg > 0, `Sweep collected ${kg} kg`);
  assert(Math.abs((await snapshot(page)).tank - tank - kg) < 1e-6, 'Sweep and tank deltas disagree');
  await capture('Swept patch');
  return { seconds, kg, kgPerSecond: kg / seconds };
}

// Escape is the only menu key, and nothing moves while the menu is open.
async function checkPause(page) {
  const paused = () => page.evaluate(() => window.marsSweepers.paused);
  const time = () => page.evaluate(() => window.marsSweepers.state.colony.time);
  await page.keyboard.press('p');
  assert.equal(await paused(), false, 'P opened the menu');
  await page.keyboard.press('Escape');
  assert.equal(await paused(), true, 'Escape did not pause');
  await page.waitForTimeout(100);
  const before = await time();
  await page.waitForTimeout(250);
  assert.equal(await time(), before, 'Time passed while paused');
  await page.keyboard.press('Escape');
  assert.equal(await paused(), false, 'Escape did not resume');
}

// The ground must follow the pointer: drag right and down, and Landfall moves right and down.
async function checkOrbitDrag(page) {
  const eye = () => page.evaluate(() => window.marsSweepers.orbitAngles);
  await page.evaluate(() => window.marsSweepers.orbit());
  const { width, height } = page.viewportSize();
  const before = await eye();
  await page.mouse.move(width / 2, height / 2);
  await page.mouse.down();
  await page.mouse.move(width / 2 + 60, height / 2 + 40, { steps: 4 });
  await page.waitForTimeout(100);
  await page.mouse.up();
  const after = await eye();
  assert(after.longitude < before.longitude, 'Dragging right turned the planet left');
  assert(after.latitude > before.latitude, 'Dragging down turned the planet up');
  await page.evaluate(() => window.marsSweepers.orbit());
}

async function contactSheet(page, shots, file) {
  assert.equal(shots.length, 9);
  const png = await page.evaluate(async tiles => {
    const canvas = document.createElement('canvas');
    const w = 480,
      h = 270;
    canvas.width = 3 * w;
    canvas.height = 3 * h;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#2b1216';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.font = 'bold 13px sans-serif';
    for (const [i, tile] of tiles.entries()) {
      const image = new Image();
      image.src = 'data:image/png;base64,' + tile.png;
      await image.decode();
      const x = (i % 3) * w,
        y = Math.floor(i / 3) * h;
      const scale = Math.min(w / image.width, h / image.height);
      const width = image.width * scale,
        height = image.height * scale;
      ctx.drawImage(image, x + (w - width) / 2, y + (h - height) / 2, width, height);
      ctx.fillStyle = 'rgba(43,18,22,0.85)';
      ctx.fillRect(x, y + h - 22, ctx.measureText(tile.label).width + 16, 22);
      ctx.fillStyle = '#f4efe9';
      ctx.fillText(tile.label, x + 8, y + h - 6);
    }
    return canvas.toDataURL('image/png').split(',')[1];
  }, shots);
  await writeFile(file, Buffer.from(png, 'base64'));
}

export async function fly(page, planet, result, sheetPath) {
  await ready(page);
  result.startMs = await choose(page, planet);
  // WebGL can fall back to software even if Chrome's compositor uses a discrete GPU.
  result.gpu =
    (await page.evaluate(() => {
      const view = document.querySelector('#view');
      const gl = view?.getContext('webgl2') ?? view?.getContext('webgl');
      const ext = gl?.getExtension('WEBGL_debug_renderer_info');
      return ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
    })) || result.gpu;
  const shots = sheetPath ? [] : null;
  result.sweep = await tour(page, shots);
  if (shots) await contactSheet(page, shots, sheetPath);
  await checkPause(page);
  await checkOrbitDrag(page);
  // Exercise the real input path, scanner and changing brush mesh during
  // frame sampling. An idle camera at the depot misses those costs.
  await page.keyboard.press('q');
  await page.locator('#survey').waitFor({ state: 'visible' });
  await page.keyboard.down('w');
  await page.keyboard.down('e');
  Object.assign(result, await measureFrames(page));
  await page.keyboard.up('e');
  await page.keyboard.up('w');
  await page.keyboard.press('q');
  await page.locator('#survey').waitFor({ state: 'hidden' });
  await page.evaluate(() => window.marsSweepers.step(0));
  assert((await snapshot(page)).tank > result.sweep.kg, 'Walking with the brush did not collect dust');
  result.memory = await measureMemory(page, result.workerBytes);
  await checkSave(page, planet, result);
  result.lap = await page.evaluate(() => window.marsSweepers.lap());
  const { seconds, north, south } = result.lap;
  result.lap.targetSeconds = planet.minutes * 60;
  assert(north && south, 'Lap missed a pole');
  assert(
    Number.isFinite(seconds) &&
      Math.abs(seconds - result.lap.targetSeconds) <= result.lap.targetSeconds * 0.05,
    `Lap took ${seconds} s; expected ${result.lap.targetSeconds} s ±5%`,
  );
}
