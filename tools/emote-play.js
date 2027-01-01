// Plays emotes in the real game with the real keys, and reports what goes wrong: the wheel,
// the camera, how fast an emote stops, whether songs start and keep time for a minute, what
// reduced motion looks like, and how long four contractors dancing take to pose.
//   npm run emote-play
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './serve.js';

const out = fileURLToPath(new URL('./autopilot/out/emote-play/', import.meta.url));
const three = fileURLToPath(new URL('../node_modules/three/build/three.module.js', import.meta.url));
await mkdir(out, { recursive: true });
const server = await startServer(0);
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-gpu', '--autoplay-policy=no-user-gesture-required', '--mute-audio'],
});
const problems = [];
async function openGame(options = {}) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, ...options });
  page.setDefaultTimeout(15000);
  page.on('pageerror', e => problems.push(e.stack || e.message));
  page.on('console', m => ['error', 'warning'].includes(m.type()) && problems.push(m.text()));
  await page.route('**/config.json', route => route.fulfill({ json: {} }));
  await page.route('https://cdn.jsdelivr.net/**', route =>
    route.fulfill({
      path: three,
      contentType: 'text/javascript',
      headers: { 'Access-Control-Allow-Origin': '*' },
    }),
  );
  return page;
}
async function enter(page) {
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => window.marsSweepers);
  await page.evaluate(() => window.marsSweepers.choose({ size: 0, name: 'Emotes', seed: 7, creative: true }));
  await page.waitForFunction(() => !document.querySelector('#hud').hidden);
  await page.mouse.click(640, 300);
  await page.waitForTimeout(3500);
}
const page = await openGame();

// One song for a minute. A song that slipped would be started again.
async function songForAMinute() {
  const page = await openGame();
  await enter(page);
  await page.evaluate(async () => {
    const songs = await (await fetch('/media/music/emotes/songs.json')).json();
    const { prototype } = AudioBufferSourceNode;
    const { start } = prototype;
    window.songStarts = 0;
    prototype.start = function (...a) {
      // The world has loops of its own.
      if (this.loop && Math.abs(this.loopEnd - songs.pop.from - songs.pop.loop) < 0.01) window.songStarts++;
      return start.apply(this, a);
    };
    window.marsSweepers.command({ type: 'emote', key: 'confetti' });
  });
  await page.waitForTimeout(60000);
  const [starts, dancing] = await page.evaluate(() => [window.songStarts, window.marsSweepers.dances]);
  check(starts === 1 && dancing.length === 1, `a minute of one dance started its song ${starts} time(s)`);
  await page.close();
}

// Less motion: two pictures of each, which should show the same pose.
async function stillPoses() {
  const page = await openGame({ reducedMotion: 'reduce' });
  await enter(page);
  for (const key of ['whirl', 'solo', 'confetti']) {
    await page.evaluate(key => window.marsSweepers.command({ type: 'emote', key }), key);
    for (const n of [1, 2]) {
      await page.waitForTimeout(700);
      await page.screenshot({ path: path.join(out, `still-${key}-${n}.png`) });
    }
  }
  await page.close();
}
const check = (ok, text) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`);
  if (!ok) problems.push(text);
};
const emote = () => page.evaluate(() => window.marsSweepers.P.emote?.key ?? null);
const until = key =>
  page.waitForFunction(key => (window.marsSweepers.P.emote?.key ?? null) === key, key, { polling: 20 });
const shoot = name => page.screenshot({ path: path.join(out, `${name}.png`) });

try {
  const minute = songForAMinute();
  await enter(page);

  await page.keyboard.down('KeyT');
  await page.waitForSelector('#emoteWheel:not([hidden])');
  await page.mouse.move(640, 300);
  await page.mouse.move(700, 240, { steps: 4 });
  await page.waitForTimeout(100);
  const pointed = await page.evaluate(() => document.querySelector('#emoteWheel .on')?.textContent);
  check(pointed === '2Approved', `the mouse chose ${pointed}`);
  await shoot('wheel');
  await page.keyboard.up('KeyT');
  await until('approved');
  check(true, 'letting go plays it');
  await page.waitForTimeout(1200);
  await shoot('approved');
  await until(null);
  check(true, 'it ends by itself');

  await page.waitForTimeout(500);
  await page.keyboard.press('KeyT', { delay: 60 });
  await until('approved');
  check(true, 'a tap plays the last one again');
  await page.waitForTimeout(600);
  // From the key going down to the first picture without the emote.
  const stopped = await page.evaluate(async () => {
    const from = performance.now();
    dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', bubbles: true }));
    document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', bubbles: true }));
    while (window.marsSweepers.P.emote && performance.now() - from < 2000)
      await new Promise(requestAnimationFrame);
    const took = performance.now() - from;
    document.body.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', bubbles: true }));
    dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', bubbles: true }));
    return took;
  });
  check(stopped < 150, `walking stops it in ${Math.round(stopped)} ms`);

  await page.waitForTimeout(700);
  await page.keyboard.down('KeyT');
  await page.waitForSelector('#emoteWheel:not([hidden])');
  await page.keyboard.press('Digit4');
  await until('notMine');
  await page.keyboard.up('KeyT');
  check((await emote()) === 'notMine', 'a number key picks');

  for (const key of ['twoStep', 'waltz', 'solo', 'confetti', 'conga', 'movingFloor', 'raise']) {
    await page.waitForTimeout(550);
    await page.evaluate(key => window.marsSweepers.command({ type: 'emote', key }), key);
    await until(key);
    await page.waitForTimeout(key === 'raise' ? 2600 : 2200);
    const dances = await page.evaluate(() => window.marsSweepers.dances);
    check(dances.length === 1, `${key} plays ${dances.join(', ') || 'nothing'}`);
    await shoot(key);
  }
  await page.evaluate(() => window.marsSweepers.command({ type: 'emote', key: null }));
  await page.waitForTimeout(400);
  const left = await page.evaluate(() => window.marsSweepers.dances.length);
  check(left === 0, 'the song stops with the emote');
  await shoot('after');

  await stillPoses();

  // Posing, without drawing, in the skin that costs the most.
  const cost = await page.evaluate(async () => {
    const { Group } = await import('three');
    const { contractorFigure } = await import('/src/render/cast.js');
    const { pose } = await import('/src/render/pose.js');
    const { wearing } = await import('/src/render/suits.js');
    const row = ['superSenior', 'stormSlicker', 'largeLegend', 'firehoseCoat'].map((skin, i) => {
      const [figure, hand, whole] = [wearing(skin, () => contractorFigure()), new Group(), new Group()];
      whole.add(figure, hand);
      const member = {
        outfit: skin,
        figure,
        hand,
        whole,
        tools: new Map(),
        speed: 0,
        altitude: 0,
        beside: null,
      };
      return {
        member,
        player: { id: i + 1, tool: null, pitch: 0, modules: [], emote: { key: 'confetti', tick: 0 } },
      };
    });
    const frames = 600;
    const from = performance.now();
    for (let n = 0; n < frames; n++)
      for (const { member, player } of row) {
        pose(member, player, 1 + n / 60);
        member.whole.updateMatrixWorld(true);
      }
    return (performance.now() - from) / frames;
  });
  check(cost < 4, `posing four dancers takes ${cost.toFixed(2)} ms a frame`);
  await minute;
} finally {
  for (const problem of problems) console.log(problem);
  process.exitCode = problems.length ? 1 : 0;
  await browser.close();
  server.close();
}
console.log(`Pictures are in ${out}`);
