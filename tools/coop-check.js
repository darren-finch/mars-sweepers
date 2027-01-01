// Plays co-op for real: several Chrome windows, the title screen, keys held down, a slow
// network and a server restart. One world is started alone, opened for the others, left and
// joined in the middle of story scenes, and taken home. PowerShell: npm run coop-check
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
  page.setDefaultTimeout(15000);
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
  await page.waitForSelector('#together [name=code]', { state: 'visible' });
  return page;
}
const inScene = page => page.evaluate(() => window.marsSweepers.cinema.playing);
const scene = page => page.waitForFunction(() => window.marsSweepers.cinema.playing);
// Types the code on the title screen, wherever that window is now.
async function joinWith(page, code) {
  if (await page.isHidden('#multiScreen')) {
    if (await page.isHidden('#homeScreen')) await page.keyboard.press('Escape');
    await page.click('#bFriends');
  }
  await page.fill('#together [name=code]', code.toLowerCase());
  await page.click('#together form button[type=submit]');
  await page.waitForFunction(() => window.marsSweepers.coop);
}
async function leaveWorld(page) {
  // Escape may only free the pointer, so use the menu button.
  await page.evaluate(() => document.querySelector('#bMenu').click());
  await page.waitForSelector('#quit', { state: 'visible' });
  await page.click('#quit');
  await page.waitForSelector('#worldsScreen', { state: 'visible' });
}
const roomNow = () => [...coop.rooms.values()][0].live.room;
const drawnCrew = page =>
  page.evaluate(() => window.marsSweepers.state.players.slice(1).map(p => [p.name, !!p.away]));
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

// A high five with E, one that loses its other half, a conga line, and one still locked.
async function emotesTogether(pages, room, code, radius) {
  const [ada, bo, ...rest] = pages;
  // In the order of the windows. Whoever left and came back is last in the world's own list.
  const order = () => names.map(name => room.state.players.find(p => p.name === name));
  let crew = order();
  // Everyone in a row, each facing the one in front.
  const line = gap =>
    crew.forEach((p, i) => {
      const y = (-24 - (i ? 0.2 + gap * i : 0)) / radius;
      p.p = [0, y, Math.sqrt(1 - y * y)];
      p.forward = i ? [0, 1, 0] : [0, -1, 0];
      p.pitch = 0;
    });
  const play = (page, key) => page.evaluate(key => window.marsSweepers.command({ type: 'emote', key }), key);
  const doing = (page, name, key) =>
    page.waitForFunction(
      ([name, key]) =>
        (window.marsSweepers.state.players.find(p => p.name === name)?.emote?.key ?? null) === key,
      [name, key],
    );
  const offered = (page, words) =>
    page.waitForFunction(words => {
      const look = document.querySelector('#look');
      return !look.hidden && look.textContent.includes(words);
    }, words);
  await assert.rejects(play(ada, 'raise'), /locked/);

  for (const leaves of [false, true]) {
    line(1.5);
    await pause(700 + 2 * lag);
    await play(ada, 'highFive');
    await offered(bo, 'High five Ada');
    await bo.keyboard.press('KeyE');
    await Promise.all(pages.flatMap(page => ['Ada', 'Bo'].map(name => doing(page, name, 'highFive'))));
    assert.deepEqual(
      crew.slice(0, 2).map(p => p.emote.with),
      [crew[1].id, crew[0].id],
    );
    await pause(700);
    if (leaves) await leaveWorld(bo);
    else {
      await ada.screenshot({ path: path.join(out, 'coop-high-five.png') });
      if (rest[0]) await rest[0].screenshot({ path: path.join(out, 'coop-high-five-seen.png') });
    }
    await doing(ada, 'Ada', null);
  }
  await joinWith(bo, code);
  await playing(bo);
  await bo.evaluate(() => (window.ignoreJolt = true));
  await pause(500 + 2 * lag);
  console.log('Ada and Bo high fived, and Ada managed when Bo left halfway through one.');

  crew = order();
  room.clientOf(crew[0].account).emotes = ['conga'];
  line(1.1);
  await pause(600 + 2 * lag);
  await play(ada, 'conga');
  for (const [i, page] of pages.slice(1).entries()) {
    crew[i + 1].p = crew[1].p; // Close enough to join, one after the other.
    await offered(page, 'Join the conga line');
    await page.focus('#view');
    await page.keyboard.press('KeyE');
    await doing(ada, names[i + 1], 'conga');
  }
  assert.deepEqual(
    crew.slice(1).map(p => p.emote.place),
    crew.slice(1).map((_, i) => i + 1),
  );
  await pause(1500);
  await ada.screenshot({ path: path.join(out, 'coop-conga.png') });
  await bo.screenshot({ path: path.join(out, 'coop-conga-second.png') });
  await ada.keyboard.press('Space');
  await Promise.all(names.map(name => doing(bo, name, null)));
  console.log(`${names.length} contractors danced one conga, and it broke up with its leader.`);
}

try {
  const pages = [];
  for (const name of names) pages.push(await openPage(name));
  const [ada, bo] = pages;
  // Ada starts a world by herself.
  await ada.click('#bBackMulti');
  await ada.click('#bNew');
  await ada.click('#modeContract');
  await ada.fill('#worldName', 'Red plains');
  await ada.click(`#planets button:nth-child(${+options.planet + 1})`);
  await ada.screenshot({ path: path.join(out, 'coop-title.png') });
  await ada.click('#createWorld');
  await scene(ada);
  await ada.keyboard.press('Escape');
  await ada.waitForFunction(() => !document.querySelector('#hud').hidden);
  assert.equal(await ada.evaluate(() => window.marsSweepers.coop), null, 'no server needed yet');
  await ada.focus('#view');
  await ada.keyboard.down('ArrowDown');
  await pause(400);
  await ada.keyboard.up('ArrowDown');
  await ada.keyboard.down('KeyW');
  await ada.keyboard.down('KeyX');
  await pause(1500);
  await ada.keyboard.up('KeyW');
  await ada.keyboard.up('KeyX');
  await pause(300);
  // Then she opens it for the others, from the pause menu, and carries on where she was.
  await ada.keyboard.press('Escape');
  await ada.click('#tabs button:has-text("Co-op")');
  const lone = await look(ada);
  await ada.screenshot({ path: path.join(out, 'coop-open.png') });
  await ada.click('#openWorld');
  await playing(ada);
  assert.equal(await inScene(ada), false, 'the opening does not play again');
  const opened = await look(ada);
  assert.equal(opened.dust, lone.dust);
  assert.ok(metres(opened.players[0].p, lone.players[0].p, lone.radius) < 0.5);
  assert.equal(opened.players[0].tank, lone.players[0].tank);
  console.log('A world started alone was opened for co-op without losing anything.');
  const code = await ada.evaluate(() => window.marsSweepers.coop.code);
  for (const page of pages.slice(1)) {
    await joinWith(page, code);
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
  // The server needs the sign-in to let anyone back in, so nobody signs out from in here.
  await pages[0].evaluate(() => document.querySelector('#bMenu').click());
  await pages[0].click('#tabs button:text-is("Profile")');
  await pages[0].waitForSelector('.profileWho', { state: 'visible' });
  assert.ok(await pages[0].isHidden('[data-sign-out]'), 'no signing out of a co-op world');
  await pages[0].click('#resume');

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
  await emotesTogether(pages, room, code, radius);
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
  for (const page of pages) assert.equal(await inScene(page), false);

  // The host arrives with the opening still to see, while the others come and go.
  {
    await leaveWorld(ada);
    await leaveWorld(bo);
    delete roomNow().absent.find(p => p.name === 'Ada').seen.opening;
    // The world is in her list, with everyone else's.
    await ada.waitForSelector(`#worlds button.on:has-text("${code}")`);
    await ada.screenshot({ path: path.join(out, 'coop-worlds.png') });
    await ada.click('#bContinue');
    await scene(ada);
    const host = () => roomNow().state.players.find(p => p.name === 'Ada');
    const memo = { type: 'memo', player: host().id };
    const said = page => page.evaluate(() => document.querySelector('#talk .hidden').textContent);
    const { MEMOS } = await import('../src/data/memos.js');
    roomNow().state.events.push({ ...memo, key: MEMOS[0].key });
    await joinWith(bo, code);
    await playing(bo);
    assert.equal(await inScene(bo), false, 'her opening is not his');
    await pause(700 + 4 * lag);
    assert.deepEqual(
      (await drawnCrew(bo)).find(([name]) => name === 'Ada'),
      ['Ada', true],
    );
    assert.equal(await inScene(ada), true, 'someone joining does not end the scene');
    const early = await ada.evaluate(() => window.marsSweepers.state.colony.ticks);
    assert.ok(!(await said(ada)).includes(MEMOS[0].title), 'Ledger waits');
    // The line drops in the middle of it. The scene goes on, in the new copy of the world.
    await ada.evaluate(() => window.marsSweepers.coop.drop());
    await pause(500);
    await ada.waitForFunction(() => window.marsSweepers.coop.live, null, { timeout: 20000 });
    await pause(800);
    assert.equal(await inScene(ada), true, 'a lost connection does not end the scene');
    assert.ok(
      (await ada.evaluate(() => window.marsSweepers.state.colony.ticks)) > early + 40,
      'time goes on',
    );
    await ada.screenshot({ path: path.join(out, 'coop-scene.png') });
    await ada.keyboard.press('Escape');
    await playing(ada);
    // Ledger teaches first. What he was waiting to say comes after that.
    await ada.waitForFunction(() =>
      /Getting started/.test(document.querySelector('#talk .hidden').textContent),
    );
    for (let n = 0; n < 20 && (await said(ada)).includes('Getting started'); n++) {
      await ada.evaluate(() => document.querySelector('#talk .more').click());
      await pause(100);
    }
    await ada.waitForFunction(
      title => document.querySelector('#talk .hidden').textContent.includes(title),
      MEMOS[0].title,
    );
    await pause(500 + 4 * lag);
    assert.equal(host().seen.opening, true);
    assert.equal(host().seen.tutorial, true);
    assert.ok(
      (await drawnCrew(bo)).every(([, away]) => !away),
      'she is back among them',
    );
    console.log('The opening survived someone joining and a lost connection, and Ledger waited for it.');
  }

  // The last region is clean and the host flies home. The crew watch the rocket go.
  {
    const { state } = roomNow();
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
    // One of them is asked to leave halfway through, and comes straight back.
    const boId = state.players.find(p => p.name === 'Bo').id;
    await ada.evaluate(id => window.marsSweepers.command({ type: 'kick', id }), boId);
    await bo.waitForSelector('#worldsScreen', { state: 'visible' });
    assert.equal(await inScene(bo), false, 'the scene goes with the world');
    assert.equal(await bo.isHidden('#cinema'), true);
    assert.equal(await inScene(ada), true);
    await joinWith(bo, code);
    await playing(bo);
    assert.equal(await inScene(bo), false, 'he has missed it');
    for (const page of pages.filter(page => page !== bo)) await page.keyboard.press('Escape');
    await Promise.all(pages.map(playing));
    console.log('The host was promoted, and the crew saw the rocket leave.');
  }

  // Bo flies it home while the host is away. The office is his, and the host gets her own
  // when she comes back.
  {
    await leaveWorld(ada);
    const { state, absent } = roomNow();
    state.colony.promoted = null;
    delete absent.find(p => p.name === 'Ada').seen.home;
    await bo.evaluate(() => window.marsSweepers.command({ type: 'flyHome' }));
    await scene(bo);
    assert.ok((await bo.evaluate(() => window.marsSweepers.cinema.story.length)) > 5);
    await ada.waitForSelector(`#worlds button.on:has-text("${code}")`);
    await ada.click('#bContinue');
    await scene(ada);
    assert.ok((await ada.evaluate(() => window.marsSweepers.cinema.story.length)) > 5);
    for (const page of pages) if (await inScene(page)) await page.keyboard.press('Escape');
    await Promise.all(pages.map(playing));
    await pause(300 + 4 * lag);
    assert.equal(state.players.find(p => p.name === 'Ada').seen.home, true);
    console.log('A host who was away still gets the promotion.');
  }

  // Everyone leaves and Ada takes her world home.
  for (const page of pages) await leaveWorld(page);
  await pause(300);
  await ada.waitForSelector(`#worlds button.on:has-text("${code}")`);
  await ada.click('#bShare');
  await ada.click('#bShare');
  await ada.waitForFunction(() => /yours alone/.test(document.querySelector('#worldsHint').textContent));
  assert.equal(await ada.locator('#worlds button').count(), 1);
  // Then she plays it with no server at all, and so does Bo in one of his own.
  await coop.stop();
  await ada.click('#bContinue');
  await ada.waitForFunction(() => !window.marsSweepers.coop && !document.querySelector('#hud').hidden);
  assert.equal((await look(ada)).dust, 0);
  assert.equal((await look(ada)).players.length, 1, 'the crew stayed behind');
  assert.equal(await inScene(ada), false);
  console.log('Ada took her world home and plays on alone.');
  await bo.click('#bBackWorlds');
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
