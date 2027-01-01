// Plays the real game in Chrome and measures what comes out of the speakers, so a
// change to the mix can be checked without guessing. PowerShell: npm run listen
// Loudness is in dB below full scale: -20 is loud, -45 is barely there.
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { startServer } from './serve.js';

const { values: options } = parseArgs({ options: { 'code-only': { type: 'boolean' } } });
const three = fileURLToPath(new URL('../node_modules/three/build/three.module.js', import.meta.url));
const server = await startServer(0);
const args = ['--enable-gpu', '--autoplay-policy=no-user-gesture-required', '--mute-audio'];
const browser = await chromium.launch({ channel: 'chrome', args }).catch(() => chromium.launch({ args }));
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors = [];
page.on('pageerror', e => errors.push(e.stack || e.message));
page.on('console', m => ['error', 'warning'].includes(m.type()) && errors.push(m.text()));
await page.route('https://cdn.jsdelivr.net/**', route =>
  route.fulfill({
    path: three,
    contentType: 'text/javascript',
    headers: { 'Access-Control-Allow-Origin': '*' },
  }),
);
if (options['code-only']) await page.route('**/media/sound/**', route => route.abort());

// Listen on the way to the speakers. The music is turned off: it would hide the rest.
await page.addInitScript(() => {
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (target, ...rest) {
    if (target === this.context.destination && !window.tap) {
      window.tap = this.context.createAnalyser();
      window.tap.fftSize = 32768;
      connect.call(window.tap, target);
      return connect.call(this, window.tap, ...rest);
    }
    return connect.call(this, target, ...rest);
  };
});

const rows = [];
async function measure(name, work, seconds = 1.6) {
  await work?.();
  const { rms, peak } = await page.evaluate(async seconds => {
    let sum = 0,
      count = 0,
      peak = 0;
    const samples = new Float32Array(window.tap.fftSize);
    const until = performance.now() + seconds * 1000;
    while (performance.now() < until) {
      await new Promise(done => setTimeout(done, 650));
      window.tap.getFloatTimeDomainData(samples);
      for (const v of samples) {
        sum += v * v;
        peak = Math.max(peak, Math.abs(v));
      }
      count += samples.length;
    }
    return { rms: Math.sqrt(sum / count), peak };
  }, seconds);
  const db = v => +(20 * Math.log10(v + 1e-6)).toFixed(1);
  rows.push({ moment: name, average: db(rms), peak: db(peak) });
}
const pause = ms => page.waitForTimeout(ms);

try {
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => !!window.marsSweepers);
  await page.mouse.click(480, 270);
  await pause(1200);
  await measure('title music', null, 2.2);
  await page.evaluate(async () => {
    const { change } = await import('/src/ui/settings.js');
    change('music', 0);
    await window.marsSweepers.choose({ size: 0, creative: true, name: 'Listen', seed: 7 });
    await window.marsSweepers.visit('dust');
  });
  await pause(2500);

  await measure('standing outside');
  await page.keyboard.down('w');
  await measure('walking on dust', () => pause(600), 2.4);
  await page.keyboard.up('w');
  for (const [tool, name] of [
    [0, 'toothbrush'],
    [2, 'push broom'],
    [7, 'magnetic vac'],
    [9, 'rotary breaker'],
    [13, 'sonic broom'],
    [17, 'steam lance'],
    [20, 'leaf blower'],
  ]) {
    // Swap the tool in the disposable save: the shop is a long walk from here.
    await page.evaluate(async tool => {
      const game = window.marsSweepers;
      const { loadGame, saveGame } = await import('/src/save/save.js');
      await game.save();
      const id = game.state.worldId;
      const saved = await loadGame(id);
      const [player] = saved.players;
      player.backpack.fill(null);
      player.hotbar.fill(null);
      player.hotbar[0] = player.tool = tool;
      player.slot = 0;
      await saveGame(saved);
      await game.choose({ world: id });
    }, tool);
    await pause(600);
    await page.keyboard.down('x');
    await pause(900);
    await measure(`sweeping, ${name}`);
    await page.keyboard.up('x');
    await pause(500);
  }
  await page.evaluate(() => window.marsSweepers.visit('landfall'));
  await page.keyboard.down('w');
  await pause(300);
  await measure('walking on bare ground', null, 2.4);
  await page.keyboard.up('w');

  // Indoors, then at the wheel.
  await page.evaluate(async () => {
    const game = window.marsSweepers;
    const { loadGame, saveGame } = await import('/src/save/save.js');
    await game.save();
    const id = game.state.worldId;
    const saved = await loadGame(id);
    const [player] = saved.players;
    const r = saved.world.radius;
    const length = Math.hypot(4 / r, 1);
    player.p = [0, 4 / r / length, 1 / length];
    await saveGame(saved);
    await game.choose({ world: id });
  });
  await pause(1200);
  await measure('inside Landfall');
  await page.evaluate(async () => {
    const game = window.marsSweepers;
    const { loadGame, saveGame } = await import('/src/save/save.js');
    await game.save();
    const id = game.state.worldId;
    const saved = await loadGame(id);
    const [player] = saved.players;
    const r = saved.world.radius;
    const length = Math.hypot(34 / r, 1);
    player.p = [0, 34 / r / length, 1 / length];
    player.forward = [0, 1 / length, -34 / r / length];
    const { p, forward } = player;
    saved.colony.vehicles = [{ kind: 'scuttle', id: 1, mk: 1, driver: null, tank: 0, cargo: {}, p, forward }];
    await saveGame(saved);
    await game.choose({ world: id });
    await game.command({ type: 'drive', vehicle: 1 });
  });
  await pause(1500);
  await measure('Scuttle, engine idling');
  await page.keyboard.down('w');
  await measure('Scuttle, driving', () => pause(1200));
  await page.keyboard.up('w');

  // Single cues, through the same path the game uses.
  await page.evaluate(() => window.marsSweepers.command({ type: 'drive', vehicle: null }));
  await pause(800);
  for (const cue of [
    'press',
    'menuHover',
    'menuPress',
    'menuBack',
    'place',
    'rotate',
    'demolish',
    'deposit',
    'deny',
    'pickup',
    'achieved',
    'award',
    'assigned',
    'celebrate',
    'pound',
    'grapple',
    'cave',
    'posted',
    'throw',
    'bomb',
    'launch',
    'memo',
    'online',
    'ride',
    'strike',
    'liftoff',
    'founding',
    'ledgerChirp',
    'typeLog',
    'ledgerHello',
    'sweepStroke',
    'officeStep',
    'doorOpen',
    'clatter',
    'rumble',
    'suitSeal',
    'hatchOpen',
    'paper',
    'tick',
  ])
    await measure(`cue: ${cue}`, () => page.evaluate(cue => window.marsSweepers.cue(cue), cue), 0.6),
      await pause({ celebrate: 2500, liftoff: 9000, founding: 9000, rumble: 7000 }[cue] ?? 500);

  // The three voices, each with a line of their own.
  for (const id of ['opening.ask', 'opening.budget', 'opening.career'])
    await measure(`voice: ${id}`, () =>
      page.evaluate(async id => {
        const { LINES } = await import('/src/data/story.js');
        window.marsSweepers.speak({ id, ...LINES[id] });
      }, id),
    );
  await pause(1200);

  // Hand the mouse back first, as a browser does on a real Escape.
  await page.evaluate(() => document.exitPointerLock());
  await pause(500);
  if (!(await page.evaluate(() => window.marsSweepers.paused))) await page.keyboard.press('Escape');
  await pause(1500);
  const stopped = await page.evaluate(() => window.marsSweepers.paused);
  await measure(stopped ? 'paused' : 'NOT paused');
  console.table(rows);
  const loud = rows.filter(row => row.peak > -0.5);
  if (loud.length) errors.push(`Too loud: ${loud.map(row => row.moment).join(', ')}`);
} finally {
  for (const error of errors.slice(0, 8)) console.error(error);
  await browser.close();
  server.close();
}
if (errors.length && !options['code-only']) process.exitCode = 1;
