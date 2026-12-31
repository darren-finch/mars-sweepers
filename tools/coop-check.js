// Plays co-op for real: several Chrome windows, the title screen, keys held down, a
// slow network and a server restart. PowerShell: npm run coop-check
//   --players=4   how many windows, 2 to 4
//   --lag=60      milliseconds each way
//   --planet=0    0 small, 1 medium, 2 large
//   --headed      show the windows
import { emptyProfile } from '../server/progress.js';
import { DEVELOPER } from '../src/data/skins.js';
import { homebound, raiseRocket } from '../src/sim/bases.js';
import { cellPoint } from '../src/world/lattice.js';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { startCoop } from '../server/index.js';
import { createProfiles } from '../server/profiles.js';
import { startServer } from './serve.js';

const { values: options } = parseArgs({
  options: {
    players: { type: 'string', default: '4' },
    lag: { type: 'string', default: '60' },
    planet: { type: 'string', default: '0' },
    headed: { type: 'boolean' },
  },
});
const lag = +options.lag;
const names = ['Ada', 'Bo', 'Cy', 'Di'].slice(0, +options.players);
const out = fileURLToPath(new URL('./autopilot/out/', import.meta.url));
const three = fileURLToPath(new URL('../node_modules/three/build/three.module.js', import.meta.url));
const pause = ms => new Promise(done => setTimeout(done, ms));

const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'mars-coop-'));
await fs.mkdir(out, { recursive: true });
const site = await startServer(0);
const base = `http://localhost:${site.address().port}/`;
// Kept here, so profiles outlive the restart below the way a real table does. Bo is a
// developer. Everyone else starts with nothing.
const profiles = createProfiles({
  guests: true,
  rows: [{ ...emptyProfile({ id: 'guest:bo', name: 'Bo' }), is_developer: true, worn_skin: DEVELOPER }],
});
let coop = await startCoop({ port: 0, dir, guests: true, profiles });
const { port } = coop;
const browser = await chromium.launch({
  headless: !options.headed,
  channel: process.platform === 'win32' ? 'chrome' : 'chromium',
  args: ['--enable-gpu', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'],
});
const errors = [];

// Runs in the page before the game: a slower network, and a tally of what arrives.
function slowNetwork(lag) {
  const Real = window.WebSocket;
  window.traffic = { bytes: 0, messages: 0 };
  window.WebSocket = class extends Real {
    send(data) {
      setTimeout(() => this.readyState === Real.OPEN && super.send(data), lag);
    }
    set onmessage(handler) {
      this.addEventListener('message', event => {
        window.traffic.messages++;
        window.traffic.bytes += event.data.byteLength ?? event.data.length;
        setTimeout(() => handler(event), lag);
      });
    }
  };
}

async function openPage(name) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await context.addInitScript(slowNetwork, lag);
  await context.route('**/config.json', route =>
    route.fulfill({
      json: { guests: true, servers: [{ id: '1', name: 'Test', url: `http://localhost:${port}` }] },
    }),
  );
  await context.route('https://cdn.jsdelivr.net/**', route =>
    route.fulfill({
      path: three,
      contentType: 'text/javascript',
      headers: { 'Access-Control-Allow-Origin': '*' },
    }),
  );
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(`${name}: ${error.stack}`));
  page.on('console', message => {
    // Losing the server on purpose makes the browser itself complain.
    if (message.type() === 'error' && !/WebSocket|ERR_CONNECTION/.test(message.text()))
      errors.push(`${name}: ${message.text()}`);
  });
  await page.goto(base);
  await page.waitForFunction(() => window.marsSweepers);
  await page.click('#bFriends');
  await page.waitForSelector('#together [name=name]', { state: 'visible' });
  await page.fill('#together [name=name]', name);
  await page.click('#together button[type=submit]');
  await page.waitForSelector('#bNewCoop', { state: 'visible' });
  await page.waitForSelector('#together [name=code]');
  return page;
}
const playing = page =>
  page.waitForFunction(() => window.marsSweepers.coop && !document.querySelector('#hud').hidden);
const look = page =>
  page.evaluate(() => {
    const { state } = window.marsSweepers;
    let dust = 0;
    for (const n of state.world.remaining) dust += n;
    return { players: state.players, dust, hub: state.colony.hub, radius: state.world.radius };
  });
const metres = (a, b, radius) => Math.hypot(...a.map((n, i) => n - b[i])) * radius;

try {
  const pages = [];
  for (const name of names) pages.push(await openPage(name));
  const [ada, bo] = pages;
  await ada.click('#bNewCoop');
  await ada.fill('#worldName', 'Red plains');
  await ada.click(`#planets button:nth-child(${+options.planet + 1})`);
  await ada.screenshot({ path: path.join(out, 'coop-title.png') });
  await ada.click('#createWorld');
  // The host has just been sent to Mars. The world runs on behind the opening.
  await ada.waitForFunction(() => window.marsSweepers.cinema.playing);
  const start = await ada.evaluate(() => window.marsSweepers.state.colony.ticks);
  await pause(1500);
  assert.ok((await ada.evaluate(() => window.marsSweepers.state.colony.ticks)) > start + 40, 'time goes on');
  await ada.keyboard.press('Escape');
  await playing(ada);
  assert.equal(await ada.evaluate(() => window.marsSweepers.cinema.playing), false);
  const code = await ada.evaluate(() => window.marsSweepers.coop.code);
  for (const page of pages.slice(1)) {
    await page.fill('#together [name=code]', code.toLowerCase());
    await page.click('#together form button[type=submit]');
    await playing(page);
    // Everyone else is crew: no Earth, only Ledger rolling out to say hello.
    assert.equal(await page.evaluate(() => window.marsSweepers.cinema.playing), false);
    await page.waitForFunction(() =>
      /janitor crew/.test(document.querySelector('#talk .hidden').textContent),
    );
  }
  await pause(500 + 2 * lag);
  assert.equal((await look(ada)).players.length, names.length);
  console.log(`${names.length} windows are in world ${code}.`);

  // Watch for the picture being yanked about: the player should only ever glide.
  for (const page of pages)
    await page.evaluate(() => {
      window.jolt = 0;
      let last;
      const watch = () => {
        const { state } = window.marsSweepers;
        const { p } = state.players[0];
        if (last && !window.ignoreJolt)
          window.jolt = Math.max(
            window.jolt,
            Math.hypot(p[0] - last[0], p[1] - last[1], p[2] - last[2]) * state.world.radius,
          );
        last = p;
        requestAnimationFrame(watch);
      };
      watch();
    });

  // Everyone turns towards open ground and sweeps, each on their own heading.
  const before = await look(ada);
  for (const [i, page] of pages.entries()) {
    await page.focus('#view');
    await page.keyboard.down('ArrowRight');
    await pause(900 + i * 220);
    await page.keyboard.up('ArrowRight');
    await page.keyboard.down('ArrowDown');
    await pause(350);
    await page.keyboard.up('ArrowDown');
    await page.keyboard.down('KeyW');
    await page.keyboard.down('KeyX');
  }
  await pause(3000);
  const mark = await Promise.all(pages.map(page => page.evaluate(() => ({ ...window.traffic }))));
  await bo.screenshot({ path: path.join(out, 'coop-sweeping.png') });
  const health = await (await fetch(`http://localhost:${port}/health`)).json();
  await pause(5000);
  const after = await Promise.all(pages.map(page => page.evaluate(() => ({ ...window.traffic }))));
  for (const page of pages) {
    await page.keyboard.up('KeyW');
    await page.keyboard.up('KeyX');
  }
  await pause(600 + 4 * lag);

  const views = await Promise.all(pages.map(look));
  const { radius } = views[0];
  assert.ok(views[0].dust < before.dust, 'dust was swept');
  for (const view of views) assert.equal(view.dust, views[0].dust, 'every window shows the same dust');
  for (const [i, view] of views.entries()) {
    const seen = views[(i + 1) % views.length].players.find(p => p.name === names[i]);
    assert.ok(metres(view.players[0].p, seen.p, radius) < 0.01, `${names[i]} is where the others see them`);
  }
  const jolts = await Promise.all(pages.map(page => page.evaluate(() => window.jolt)));
  assert.ok(Math.max(...jolts) < 0.9, `a contractor jumped ${Math.max(...jolts)} m`);
  const rate = after.map((t, i) => (t.bytes - mark[i].bytes) / 5000);
  console.log(`Largest step in one frame: ${Math.max(...jolts).toFixed(2)} m at ${2 * lag} ms round trip.`);
  console.log(`Before compression each window receives ${rate.map(n => n.toFixed(0)).join(', ')} kB/s.`);
  console.log(`The server spends ${health.tickMs} ms a tick and uses ${health.memoryMb} MB.`);

  // That was more than a kilo, which opens a skin. Bo sees Ada put it on.
  const looksLike = (page, name, skin, dev) =>
    page.waitForFunction(
      ([name, skin, dev]) => {
        const other = window.marsSweepers.state.players.slice(1).find(p => p.name === name);
        return other?.skin === skin && !!other.dev === dev;
      },
      [name, skin, dev],
    );
  await looksLike(ada, 'Bo', DEVELOPER, true);
  await ada.waitForFunction(() =>
    window.marsSweepers.profile.view?.skins.some(row => row.key === 'firstBroom' && row.open),
  );
  await assert.rejects(
    ada.evaluate(() => window.marsSweepers.profile.wear('largeLegend')),
    /locked/,
  );
  await ada.evaluate(() => window.marsSweepers.profile.wear('firstBroom'));
  await looksLike(bo, 'Ada', 'firstBroom', false);
  console.log('Ada earned a skin and put it on, and Bo saw it.');

  // Stand together for a picture, walking and sweeping.
  for (const page of pages) await page.evaluate(() => (window.ignoreJolt = true));
  const room = [...coop.rooms.values()][0].live.room;
  room.state.players.forEach((p, i) => {
    const at = 22 + (i ? 4 : 0);
    const [x, y] = [(i - (names.length - 1) / 2) * (i ? 1.6 : 0), -at];
    p.p = [x / radius, y / radius, Math.sqrt(1 - (x * x + y * y) / radius ** 2)];
    p.forward = i ? [0.7, 0.7, 0] : [0, -1, 0];
    p.pitch = 0;
  });
  // One of them with a long broom, and one far away for the map.
  Object.assign(room.state.players[1], { tool: 3, owned: [0, 3], hotbar: [3, 0] });
  for (const page of pages.slice(1)) await page.keyboard.down('KeyX');
  await pause(900 + 2 * lag);
  await ada.screenshot({ path: path.join(out, 'coop-crew.png') });
  for (const page of pages.slice(1)) await page.keyboard.up('KeyX');
  room.state.players.at(-1).p = [0.5, 0.3, Math.sqrt(1 - 0.34)];
  await ada.keyboard.press('KeyM');
  await pause(1000);
  await ada.screenshot({ path: path.join(out, 'coop-orbit.png') });
  await ada.keyboard.press('KeyM');

  // The menu must not stop the world, and shows the code to pass on.
  await ada.keyboard.press('Escape');
  await pause(300);
  await ada.click('#tabs button:has-text("Co-op")');
  assert.match(await ada.textContent('#page'), new RegExp(code));
  assert.equal(await ada.locator('#invite').count(), 0);
  assert.ok(await ada.isHidden('#save'));
  const early = await ada.evaluate(() => window.marsSweepers.state.colony.ticks);
  await pause(1000);
  assert.ok((await ada.evaluate(() => window.marsSweepers.state.colony.ticks)) > early + 40, 'time goes on');
  await ada.screenshot({ path: path.join(out, 'coop-menu.png') });
  await ada.click('#resume');

  // A deploy: the server saves, stops and comes back. Everyone carries on.
  await pause(300);
  const held = await look(bo);
  await coop.stop();
  await pause(1000);
  coop = await startCoop({ port, dir, guests: true, profiles });
  await Promise.all(
    pages.map(page =>
      page.waitForFunction(
        n => window.marsSweepers.coop.live && window.marsSweepers.state.players.length === n,
        names.length,
        {
          timeout: 60000,
        },
      ),
    ),
  );
  await pause(1500);
  const again = await look(bo);
  assert.equal(again.dust, held.dust);
  await looksLike(bo, 'Ada', 'firstBroom', false);
  assert.ok(metres(again.players[0].p, held.players[0].p, radius) < 0.5);
  assert.equal(again.players[0].tank, held.players[0].tank);
  await bo.keyboard.down('KeyW');
  await pause(1000);
  await bo.keyboard.up('KeyW');
  assert.ok(metres((await look(bo)).players[0].p, again.players[0].p, radius) > 1, 'can still walk');
  console.log('Everyone came back by themselves after a server restart.');
  for (const page of pages)
    assert.equal(await page.evaluate(() => window.marsSweepers.cinema.playing), false);

  // The last region is clean and the host flies home. The crew watch the rocket go.
  {
    const { state } = [...coop.rooms.values()][0].live.room;
    state.world.remaining.fill(0);
    state.world.masks.clear();
    state.colony.finished = state.world.count;
    raiseRocket(state);
    const rocket = homebound(state.colony);
    for (const player of state.players) player.p = cellPoint(state.world, rocket.cell);
    await pause(1200);
    await ada.evaluate(() => window.marsSweepers.command({ type: 'flyHome' }));
    await Promise.all(pages.map(page => page.waitForFunction(() => window.marsSweepers.cinema.playing)));
    const shots = await Promise.all(
      pages.map(page => page.evaluate(() => window.marsSweepers.cinema.story.length)),
    );
    assert.ok(shots[0] > 5 && shots.slice(1).every(n => n === 2), `${shots}`);
    await pause(2500);
    await bo.screenshot({ path: path.join(out, 'coop-crew-goodbye.png') });
    for (const page of pages) await page.keyboard.press('Escape');
    await Promise.all(pages.map(playing));
    console.log('The host was promoted, and the crew saw the rocket leave.');
  }

  // Leave, and play alone with no server at all.
  await bo.keyboard.press('Escape');
  await bo.click('#quit');
  await bo.waitForSelector('#together article');
  await coop.stop();
  await bo.click('#bBackMulti');
  await bo.click('#bNew');
  await bo.click('#modeContract');
  await bo.waitForSelector('#createWorld', { state: 'visible' });
  await bo.click('#createWorld');
  await bo.waitForFunction(() => window.marsSweepers.cinema.playing);
  await bo.keyboard.press('Escape');
  await bo.waitForFunction(() => !window.marsSweepers.coop && !document.querySelector('#hud').hidden);
  assert.equal((await look(bo)).players.length, 1);
  console.log('Single player still works with the server off.');
  assert.deepEqual(errors, []);
  console.log('Co-op check passed.');
} catch (error) {
  console.error(error);
  if (errors.length) console.error(errors.join('\n'));
  process.exitCode = 1;
} finally {
  await browser.close();
  await coop.stop().catch(() => {});
  site.close();
  await fs.rm(dir, { recursive: true, force: true });
}
