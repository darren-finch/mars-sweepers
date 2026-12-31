import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { BRUSHES, LANDING } from '../../src/data/landing.js';
import { SAVE_VERSION } from '../../src/save/migrate.js';
import { measureFrames, measureMemory } from './metrics.js';

export const planets = [
  { name: 'small', size: 0, count: 42252, minutes: 15 },
  { name: 'medium', size: 1, count: 169002, minutes: 30 },
  { name: 'large', size: 2, count: 676002, minutes: 60 },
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
    return { tool, p, tank, finished: colony.finished, hub: colony.hub, owned: players[0].owned };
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

// Earn the hammer with real sweeps. Then make a test fixture in this disposable
// browser context for art checks that require the four Stage 1 brushes.
async function holdAction(page, complete) {
  const touch = await page.evaluate(() => navigator.maxTouchPoints > 0);
  const cdp = touch ? await page.context().newCDPSession(page) : null;
  if (touch) {
    const rect = await page.locator('#tInteract:visible').boundingBox();
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }],
    });
  } else await page.keyboard.down('e');
  try {
    await page.waitForFunction(complete, undefined, { timeout: 4000 });
  } finally {
    if (touch) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await cdp.detach();
    } else await page.keyboard.up('e');
  }
}

async function checkLanding(page, planet) {
  const initial = await snapshot(page);
  assert.deepEqual(initial.owned, [0]);
  // Click the brush into the backpack and back to the hotbar.
  await page.keyboard.press('Tab');
  const bag = page.locator('#inventoryPanel[open]');
  const slot = (place, i) => bag.locator(`[data-place="${place}"] [data-index="${i}"]`);
  await slot('hotbar', 0).click();
  await slot('backpack', 3).click();
  await page.waitForFunction(
    () => window.marsSweepers.P.backpack[3] === 0 && window.marsSweepers.P.tool === null,
  );
  await slot('backpack', 3).click();
  await slot('hotbar', 0).click();
  await page.waitForFunction(() => window.marsSweepers.P.tool === 0);
  await page.keyboard.press('Tab');
  await bag.waitFor({ state: 'hidden' });
  await page.evaluate(async () => {
    const game = window.marsSweepers;
    await game.visit('dust');
    // The toothbrush is soon full. Pack it into capsules until there is enough for a hammer.
    const capsules = () => game.P.backpack.reduce((n, slot) => n + (slot?.item ? slot.n : 0), 0);
    const sweep = () => game.step(0.5, { sweep: true, move: 1, run: true });
    for (let tries = 0; capsules() < 24 && tries < 120; tries++) {
      await sweep();
      if (!game.state.inventory.packable) continue;
      await game.command({ type: 'pack' });
      await game.step(1, {});
    }
    for (let tries = 0; !game.state.inventory.packable && tries < 20; tries++) await sweep();
    await game.visit('landfall');
    await game.step(2.5, { move: 1, run: true });
    if (!game.P.tank || !game.state.inventory.atHub)
      throw new Error('Expected a manual deposit at the station');
  });
  // Pack, drop, pick up, then deposit the capsules with whatever is left in the brush.
  const capsules = () =>
    page.evaluate(() =>
      window.marsSweepers.P.backpack
        .concat(window.marsSweepers.P.hotbar)
        .reduce((n, s) => n + (s?.n ?? 0), 0),
    );
  await page.keyboard.press('q');
  await page.waitForFunction(() => window.marsSweepers.P.backpack.some(s => s?.item === 'red'));
  const packed = await capsules();
  const from = await page.evaluate(() => ({
    place: 'backpack',
    index: window.marsSweepers.P.backpack.findIndex(s => s?.item),
  }));
  await page.evaluate(from => window.marsSweepers.command({ type: 'drop', from }), from);
  await page.waitForFunction(() => window.marsSweepers.state.colony.packages.length === 1);
  await page.waitForFunction(() => window.marsSweepers.state.inventory.parcel);
  await page.keyboard.press('f');
  await page.waitForFunction(() => !window.marsSweepers.state.colony.packages.length);
  assert.equal(await capsules(), packed, 'Capsules were lost between dropping and picking up');
  await page.locator('#tInteract').waitFor({ state: 'visible' });
  await holdAction(
    page,
    () => !window.marsSweepers.P.tank && !window.marsSweepers.P.backpack.some(s => s?.item),
  );
  const hammer = await page.evaluate(async () => {
    const game = window.marsSweepers;
    const first = game.state.progress.advancements.find(a => a.command);
    await game.command(first.command);
    await game.equip(23);
    return game.P.tool === 23;
  });
  assert.ok(hammer, 'First advancement did not grant a build hammer');
  // Nothing in the field opens upgrades any more.
  for (const key of ['c', 'y']) await page.keyboard.press(key);
  assert.equal(await page.locator('dialog[open]').count(), 0, 'C or Y opened a panel');
  await page.keyboard.press('b');
  await page.locator('#builder .b-window').waitFor({ state: 'visible' });
  await page.locator('#builder .b-window [data-action="close"]').click();
  await page.locator('#hud').waitFor({ state: 'visible' });
  await page.evaluate(async size => {
    const { loadGame, saveGame } = await import('/src/save/save.js');
    await window.marsSweepers.save();
    const saved = await loadGame(size);
    saved.players[0].owned = [0, 1, 2, 3, 23];
    await saveGame(saved);
    await window.marsSweepers.choose(size);
  }, planet.size);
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
  await page.evaluate(() => window.marsSweepers.step(1, { strafe: -1 }));
  const seconds = 1;
  const { tank } = await snapshot(page);
  const kg = await page.evaluate(duration => window.marsSweepers.sweep(duration), seconds);
  assert(Number.isFinite(kg) && kg > 0, `Sweep collected ${kg} kg`);
  assert(Math.abs((await snapshot(page)).tank - tank - kg) < 1e-6, 'Sweep and tank deltas disagree');
  await capture('Swept patch');
  return { seconds, kg, kgPerSecond: kg / seconds };
}

// Exercise the new equipment and a live kiln separately from the timed lap
// and reload. The extra inventory exists only in the isolated browser slot.
async function checkFactory(page, size, sheetPath) {
  const kiln = await page.evaluate(async size => {
    const game = window.marsSweepers;
    const { loadGame, saveGame } = await import('/src/save/save.js');
    await game.save();
    const saved = await loadGame(size);
    saved.colony.hub.red = 1000;
    saved.players[0].owned = Array.from({ length: 25 }, (_, i) => i);
    // Around the place where the visit to Landfall puts the player, close enough to board
    // and far enough not to be parked on top of anyone.
    const { VEHICLES } = await import('/src/data/kit.js');
    const { radius } = saved.world;
    const beside = (kind, i) => {
      const x = [-1, 1, 0][i] * (VEHICLES[kind].size + 3);
      const y = 21 + [0, 0, 1][i] * (VEHICLES[kind].size + 3);
      const p = [x / radius, y / radius, 1];
      return p.map(n => n / Math.hypot(...p));
    };
    saved.colony.vehicles = ['scuttle', 'roller', 'hauler'].map((kind, i) => ({
      kind,
      id: i + 1,
      mk: [1, 3, 4][i],
      driver: null,
      tank: 0,
      cargo: {},
      p: beside(kind, i),
      forward: [0, -Math.cos(21 / radius), Math.sin(21 / radius)],
    }));
    saved.players[0].modules = ['drone'];
    await saveGame(saved);
    await game.choose(size);
    await game.visit('landfall');
    for (const key of ['logistics', 'kiln']) await game.command({ type: 'advance', key });
    const { cellOf, walk } = await import('/src/world/lattice.js');
    const { world } = game.state;
    const { cell, heading } = walk(world, cellOf(world, world.sites[0].id), 1, 18);
    await game.equip(23);
    await game.command({ type: 'build', kind: 'kiln', cell, rotation: (heading + 4) % 6 });
    const id = game.state.colony.buildings.at(-1).id;
    await game.command({ type: 'route', from: 1, to: id, filter: 'red' });
    await game.command({ type: 'route', from: id, to: 1, filter: 'brick' });
    await game.step(15);
    if (!(game.state.colony.hub.brick > 0)) throw new Error('Kiln output never reached Landfall');
    return id;
  }, size);
  assert.ok(kiln > 1);
  // Right click with the resource monitor in hand opens stock and rates.
  await page.evaluate(() => window.marsSweepers.equip(24));
  await page.mouse.click(640, 200, { button: 'right' });
  await page.locator('#monitorPanel[open] [data-tab="production"]').click();
  await page.locator('#monitorPanel[open] article svg').first().waitFor();
  await page.keyboard.press('Escape');
  await page.locator('#hud').waitFor({ state: 'visible' });
  await page.evaluate(async () => {
    const game = window.marsSweepers;
    const frame = () => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
    for (let i = 4; i < 25; i++) {
      await game.equip(i);
      await frame();
    }
    for (const vehicle of [1, 2, 3]) {
      await game.visit('landfall');
      await game.command({ type: 'drive', vehicle });
      await frame();
      await game.command({ type: 'drive', vehicle: null });
      await frame();
    }
    await game.visit('landfall');
    await game.equip(5);
    await frame();
  });
  if (sheetPath) await page.screenshot({ path: sheetPath.replace('.png', '-factory.png'), scale: 'css' });
  await page.keyboard.press('Tab');
  await page.locator('#inventoryPanel[open]').waitFor();
  if (sheetPath) await page.screenshot({ path: sheetPath.replace('.png', '-inventory.png'), scale: 'css' });
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.marsSweepers.step(0, { yaw: Math.PI / 2, pitch: -0.18 }));
  await page.evaluate(() => window.marsSweepers.equip(23));
  await page.keyboard.press('v');
  await page.locator('#builder[data-page="aim"]').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('#hud').waitFor({ state: 'visible' });
  await page.keyboard.press('x');
  await page.locator('#builder[data-page="aim"]').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('#hud').waitFor({ state: 'visible' });
  await page.keyboard.press('r');
  await page.locator('#builder[data-page="aim"]').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('#hud').waitFor({ state: 'visible' });
  await page.mouse.click(640, 360, { button: 'right' });
  await page.locator('#builder .b-window').waitFor({ state: 'visible' });
  await page.keyboard.press('Escape');
  await page.locator('#builder').waitFor({ state: 'hidden' });
  if (await page.evaluate(() => matchMedia('(pointer: fine)').matches)) {
    const locked = () =>
      page.waitForFunction(
        () => document.pointerLockElement === document.getElementById('view') && !window.marsSweepers.paused,
        null,
        { timeout: 4000 },
      );
    await locked();
    await page.keyboard.press('b');
    await page.locator('#builder .b-window').waitFor({ state: 'visible' });
    await page.waitForFunction(() => !document.pointerLockElement);
    await page.keyboard.press('Escape');
    await locked();
  }
  await page.keyboard.press('b');
  await page.locator('#builder [data-tab="Production"]').click();
  await page.locator('#builder [data-card="kiln"]').click();
  if (sheetPath) await page.screenshot({ path: sheetPath.replace('.png', '-build.png'), scale: 'css' });
  await page.locator('#builder [data-action="start"]').click();
  await page.locator('#builder[data-color="green"] .reticle').waitFor();
  await page.mouse.wheel(0, 80);
  await page.keyboard.press('.');
  if (sheetPath) await page.screenshot({ path: sheetPath.replace('.png', '-hammer.png'), scale: 'css' });
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.marsSweepers.state.colony.buildings.length === 3);
  await page.keyboard.press('Escape');
  await page.locator('#hud').waitFor({ state: 'visible' });
  // Leave one free slot, then dismantle the new kiln. A slot holds ten bricks'
  // worth of dust, so the rest waits in a package until the player returns.
  await page.evaluate(async () => {
    const g = window.marsSweepers;
    await g.visit('landfall');
    await g.equip(23);
    // Tools fill every slot but one.
    for (let i = 4, slot = 0; slot < g.P.backpack.length - 1; i++) {
      if (g.P.hotbar.includes(i)) continue;
      if (g.P.backpack[slot] === null)
        await g.command({
          type: 'moveItem',
          from: { place: 'rack', tool: i },
          to: { place: 'backpack', index: slot },
        });
      slot++;
    }
    await g.command({ type: 'remove', ids: [g.state.colony.buildings.at(-1).id] });
    const packed = g.P.backpack.concat(g.P.hotbar).reduce((n, s) => n + (s?.n ?? 0), 0);
    const parcel = g.state.colony.packages[0]?.contents.red;
    if (packed + parcel !== 30) throw new Error(`Refund was ${packed} packed and ${parcel} in a package`);
    await g.step(2.5, { move: 1, run: true });
  });
  await page.waitForFunction(() => window.marsSweepers.state.inventory.atHub);
  await holdAction(page, () => !window.marsSweepers.P.backpack.some(s => s?.item));
  await page.evaluate(() => window.marsSweepers.visit('landfall'));
  await page.waitForFunction(() => window.marsSweepers.state.inventory.parcel);
  await page.keyboard.press('f');
  await page.waitForFunction(() => window.marsSweepers.P.backpack.some(s => s?.item === 'red'));
}

async function checkOpenBelts(page) {
  const count = await page.evaluate(async () => {
    const g = window.marsSweepers;
    const { loadGame, saveGame } = await import('/src/save/save.js');
    const { cellOf, cellPoint, facing, walk } = await import('/src/world/lattice.js');
    await g.save();
    const saved = await loadGame(0);
    const { world, colony, players } = saved;
    const spot = walk(world, cellOf(world, world.sites[0].id), 1, 22);
    players[0].p = cellPoint(world, spot.cell);
    players[0].forward = facing(world, spot.cell, spot.heading);
    players[0].pitch = -0.42;
    colony.advancements.push('splitter');
    colony.hub.red = 1000;
    await saveGame(saved);
    await g.choose(0);
    await g.equip(23);
    return colony.belts.length;
  });
  await page.keyboard.press('v');
  await page.locator('#builder[data-page="aim"]').waitFor();
  await page.keyboard.press('Enter');
  await page.evaluate(() => window.marsSweepers.step(0, { pitch: 0.29 }));
  await page.locator('#builder[data-color="green"] .reticle').waitFor({ timeout: 4000 });
  await page.keyboard.press('Enter');
  await page.waitForFunction(n => window.marsSweepers.state.colony.belts.length === n + 1, count, {
    timeout: 4000,
  });
  await page.keyboard.press('Escape');
  await page.evaluate(async () => {
    const game = window.marsSweepers;
    const { world, colony } = game.state;
    const { cellOf, walk } = await import('/src/world/lattice.js');
    const open = colony.belts.at(-1);
    if (open.from != null || open.to != null || open.path.length < 6) throw new Error('Expected a free belt');
    const end = walk(world, cellOf(world, world.sites[0].id), 1, 40).cell;
    await game.command({ type: 'route', from: open.id, toCell: end });
    await game.command({
      type: 'build',
      kind: 'splitter',
      cell: open.path[Math.floor(open.path.length / 2)],
    });
    const splitter = game.state.colony.buildings.at(-1);
    const lines = game.state.colony.belts;
    if (!lines.some(b => b.to === splitter.id) || !lines.some(b => b.from === splitter.id))
      throw new Error('Both sides of a splitter must reconnect');
    await game.save();
    await game.choose(0);
    await game.step(0.5);
  });
}

// Position the contractor in an isolated save. Use real picking, keys and
// worker updates for interactions rather than invoking the UI callbacks.
async function checkDepot(page) {
  for (const [id, prompt] of [
    ['brew', 'coffee'],
    ['bed', 'morning'],
    ['map', 'planet map'],
  ]) {
    await page.evaluate(async id => {
      const game = window.marsSweepers;
      const { loadGame, saveGame } = await import('/src/save/save.js');
      const { STATIONS } = await import('/src/data/scenery.js');
      const { unit, mix, dot } = await import('/src/world/surface.js');
      await game.save();
      const saved = await loadGame(0);
      const { x, z } = STATIONS.find(s => s.id === id);
      const player = saved.players[0];
      const forward = unit([-x, z, 0]);
      player.p = unit(mix([0, 0, 1], forward, saved.world.radius, 4));
      player.forward = unit(mix(forward, player.p, 1, -dot(forward, player.p)));
      player.pitch = -0.12;
      await saveGame(saved);
      await game.choose(0);
    }, id);
    await page.locator('#look').filter({ hasText: prompt }).waitFor({ timeout: 4000 });
    await page.keyboard.press('e');
    if (id === 'brew') await page.waitForFunction(() => window.marsSweepers.P.coffeeUntil > 0);
    if (id === 'bed') await page.waitForFunction(() => window.marsSweepers.state.colony.skyOffset > 0);
  }
  await page.locator('#map').waitFor({ state: 'visible' });
  await page.keyboard.press('Escape');
  await page.locator('#map').waitFor({ state: 'hidden' });
}

async function checkDiscoveries(page) {
  await page.evaluate(async () => {
    const game = window.marsSweepers;
    const { loadGame, saveGame } = await import('/src/save/save.js');
    const { unit, mix, dot } = await import('/src/world/surface.js');
    const { region, p } = game.state.world.findSites[0];
    await game.save();
    const saved = await loadGame(0);
    const player = saved.players[0];
    saved.world.remaining[region] = 0;
    saved.colony.finished++;
    player.p = p;
    const north = [0, 1, 0];
    player.forward = unit(mix(north, p, 1, -dot(north, p)));
    saved.colony.nextLocalWeather = saved.colony.time;
    saved.colony.skyOffset = 0;
    saved.colony.next = saved.colony.time;
    await saveGame(saved);
    await game.choose(0);
    await game.step(0.1);
  });
  await page.waitForFunction(
    () => {
      const { colony } = window.marsSweepers.state;
      return colony.finds.found.includes(0) && colony.weather && colony.localWeather;
    },
    null,
    { timeout: 4000 },
  );
  await page.evaluate(async () => {
    const g = window.marsSweepers;
    await g.save();
    await g.choose(0);
    if (!g.state.colony.finds.found.includes(0)) throw new Error('Missing saved trophy');
    await g.visit('landfall');
  });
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
  await page.locator('#mapRegions').click();
  await page.locator('#regionLegend').waitFor({ state: 'visible' });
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
  await page.locator('#mapRegions').click();
  await page.locator('#regionLegend').waitFor({ state: 'hidden' });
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

// Two thousand robots at work, with one busy dock in front of the player. This is
// the fleet size the plan promises, measured in the real page.
async function measureFleet(page, planet) {
  await page.evaluate(async size => {
    const game = window.marsSweepers;
    const { loadGame, saveGame } = await import('/src/save/save.js');
    const { addRobot } = await import('/src/sim/robots.js');
    const { cellOf } = await import('/src/world/lattice.js');
    const { direction, dot, mix, unit } = await import('/src/world/surface.js');
    await game.save();
    const saved = await loadGame(size);
    const { world, colony, players } = saved;
    const far = (a, b) =>
      world.radius * Math.acos(Math.min(1, dot(direction(world, a), direction(world, b))));
    const home = world.sites[0].id;
    const docks = [];
    // Spread them out, starting near Landfall.
    const step = Math.max(1, Math.floor(world.count / 40000));
    const open = [];
    for (let id = 12; id < world.count; id += step)
      if (world.biome[id] === 1 && !world.features[id] && !world.flags[id] && far(id, home) > 60)
        open.push(id);
    open.sort((a, b) => far(a, home) - far(b, home));
    for (const id of open) {
      if (docks.length === 84) break;
      if (docks.some(b => far(b.region, id) < 90)) continue;
      const cell = cellOf(world, id);
      docks.push({
        id: colony.nextId++,
        kind: 'dock',
        mk: 5,
        region: id,
        regions: [id],
        cell,
        cells: [cell],
        rotation: 0,
        input: [],
        output: {},
        cost: {},
        planned: false,
      });
    }
    colony.buildings.push(...docks);
    colony.layoutVersion++;
    for (let i = 0; i < 2000; i++) {
      const dock = docks[i % docks.length];
      Object.assign(addRobot({ world, colony, players }, 'crumb'), { dock: dock.id, at: dock.region });
    }
    colony.layoutVersion++;
    const [player] = players;
    const p = direction(world, docks[0].region);
    player.p = unit(mix(p, [0, 1, 0], world.radius, -14));
    player.forward = unit(mix([0, 1, 0], player.p, 1, -player.p[1]));
    player.pitch = -0.1;
    player.vehicle = null;
    await saveGame(saved);
    await game.choose(size);
  }, planet.size);
  await page.waitForTimeout(9000);
  const { fps, frameMs, simMs, workerBytes } = await measureFrames(page);
  const { estimateMB } = await measureMemory(page, workerBytes);
  const { total, near, swept } = await page.evaluate(() => {
    const { fleet, nearRobots, colony } = window.marsSweepers.state;
    return { total: fleet.kinds.crumb.total, near: nearRobots.size, swept: colony.swept };
  });
  assert.equal(total, 2000);
  assert(near >= 20, `Only ${near} robots near the player`);
  return { fps, frameMs, simMs, estimateMB, total, near, swept };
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
  await checkLanding(page, planet);
  result.sweep = await tour(page, shots);
  if (shots) await contactSheet(page, shots, sheetPath);
  await checkPause(page);
  await checkOrbitDrag(page);
  // Exercise the real input path, scanner and changing brush mesh during
  // frame sampling. An idle camera at the depot misses those costs.
  await page.keyboard.press('g');
  await page.locator('#survey').waitFor({ state: 'visible' });
  await page.keyboard.down('w');
  await page.keyboard.down('x');
  Object.assign(result, await measureFrames(page));
  await page.keyboard.up('x');
  await page.keyboard.up('w');
  await page.keyboard.press('g');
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
  if (planet.size === 2) result.fleet = await measureFleet(page, planet);
  if (!planet.size) {
    await checkFactory(page, planet.size, sheetPath);
    await checkOpenBelts(page);
    await checkDepot(page);
    await checkDiscoveries(page);
  }
}
