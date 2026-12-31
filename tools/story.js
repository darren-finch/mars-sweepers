// Plays the story scenes in Chrome and photographs them, to compare with the storyboard.
//   node tools/story.js                      one picture of every shot, on contact sheets
//   node tools/story.js --only=opening:3,home:5 --at=0.3,0.6,0.9
//   node tools/story.js --play=opening       plays it through and reports how long it takes
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { startServer } from './serve.js';

const { values: options } = parseArgs({
  options: {
    only: { type: 'string' },
    at: { type: 'string', default: '0.6' },
    play: { type: 'string' },
    calm: { type: 'boolean', default: false },
    mobile: { type: 'boolean', default: false },
    out: { type: 'string', default: 'story' },
  },
});
const out = fileURLToPath(new URL(`./autopilot/out/look/${options.out}/`, import.meta.url));
const three = fileURLToPath(new URL('../node_modules/three/build/three.module.js', import.meta.url));
await mkdir(out, { recursive: true });
const server = await startServer(0);
const args = ['--enable-gpu', '--autoplay-policy=no-user-gesture-required'];
const browser = await chromium.launch({ channel: 'chrome', args }).catch(() => chromium.launch({ args }));
const page = await browser.newPage({
  viewport: options.mobile ? { width: 844, height: 390 } : { width: 1280, height: 720 },
  hasTouch: options.mobile,
  isMobile: options.mobile,
  reducedMotion: options.calm ? 'reduce' : 'no-preference',
});
const errors = [];
page.on('pageerror', e => errors.push(e.stack || e.message));
page.on('console', m => m.type() === 'error' && errors.push(m.text()));
await page.route('https://cdn.jsdelivr.net/**', route =>
  route.fulfill({
    path: three,
    contentType: 'text/javascript',
    headers: { 'Access-Control-Allow-Origin': '*' },
  }),
);

try {
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => !!window.marsSweepers);
  await page.evaluate(() => window.marsSweepers.choose({ size: 0, name: 'Story', seed: 7, testing: true }));
  if (options.play) {
    // The ride home needs the rocket, so jump to where the campaign puts it.
    if (options.play !== 'opening')
      await page.evaluate(() => window.marsSweepers.command({ type: 'test', what: 'jump', to: 'rocket' }));
    await page.evaluate(name => {
      const game = window.marsSweepers;
      if (name === 'opening') game.arrive();
      else game.flight({ first: true, host: name === 'home' });
    }, options.play);
    const started = Date.now();
    let n = 0;
    while (await page.evaluate(() => window.marsSweepers.cinema.playing)) {
      await page.waitForTimeout(options.calm ? 1500 : 2500);
      await page.screenshot({
        path: path.join(out, `play-${String(n++).padStart(2, '0')}.jpg`),
        type: 'jpeg',
        quality: 80,
      });
      if (Date.now() - started > 300000) throw new Error('The scene never ended.');
    }
    console.log(`${options.play} took ${((Date.now() - started) / 1000).toFixed(0)} s`);
    await page.waitForTimeout(1200);
    await page.screenshot({ path: path.join(out, 'play-end.png') });
  } else {
    await page.addStyleTag({ content: '#talk, #cinema { visibility: hidden !important; }' });
    const wanted = options.only?.split(',').map(entry => entry.split(':'));
    const times = options.at.split(',').map(Number);
    for (const name of ['opening', 'home', 'crew']) {
      const picks = wanted?.filter(([story]) => story === name).map(([, n]) => +n);
      if (picks && !picks.length) continue;
      const pages = await page.evaluate(
        async ([name, picks, times]) => {
          const { STORIES, createStory, HOME } = await import('/src/render/story.js');
          const { hatchFrame, rampFrame } = await import('/src/render/home.js');
          const { ren } = await import('/src/render/renderer.js');
          const game = window.marsSweepers;
          const { state } = game;
          // The game's own loop stops while a scene holds the camera.
          const view = game.view;
          const colony = name === 'opening' ? null : await game.rocketStandIn();
          const frame =
            name === 'opening'
              ? rampFrame(game.P, state.world.radius, HOME)
              : hatchFrame(state.world, colony);
          const story = createStory({
            story: name,
            state,
            view,
            frame,
            name: 'Player',
            out: { fade() {}, say() {}, cue() {}, credits() {}, done() {}, busy: false },
          });
          const sheets = [];
          const shots = picks ?? STORIES[name].map((_, i) => i);
          const [w, h, columns] = [640, 360, times.length > 1 ? times.length : 3];
          const all = shots.flatMap(n => times.map(at => [n, at]));
          const sheet = document.createElement('canvas');
          sheet.width = w * columns;
          sheet.height = h * Math.ceil(all.length / columns);
          const ctx = sheet.getContext('2d');
          game.freeze(true);
          for (const [i, [n, at]] of all.entries()) {
            story.hold(n, at * STORIES[name][n].secs);
            await new Promise(done => setTimeout(done, 30));
            story.hold(n, at * STORIES[name][n].secs);
            ctx.drawImage(ren.domElement, (i % columns) * w, Math.floor(i / columns) * h, w, h);
            ctx.fillStyle = '#fff';
            ctx.font = '600 20px sans-serif';
            ctx.fillText(`${name} ${n} @ ${at}`, (i % columns) * w + 10, Math.floor(i / columns) * h + 26);
          }
          sheets.push(sheet.toDataURL('image/jpeg', 0.9).split(',')[1]);
          story.stop();
          game.freeze(false);
          return sheets;
        },
        [name, picks, times],
      );
      await writeFile(path.join(out, `${name}.jpg`), Buffer.from(pages[0], 'base64'));
    }
  }
} finally {
  await browser.close();
  server.close();
}
if (errors.length) {
  console.log(errors.slice(0, 6).join('\n'));
  process.exitCode = 1;
}
