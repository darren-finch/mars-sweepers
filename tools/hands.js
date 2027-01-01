// Photographs every tool in the player's hand, at rest and at work, on one sheet.
//   npm run hands
//   npm run hands -- --out=after --only=0,3,hammer
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { startServer } from './serve.js';

const { values: options } = parseArgs({
  options: { out: { type: 'string', default: 'hands' }, only: { type: 'string' } },
});
const out = fileURLToPath(new URL('./autopilot/out/look/', import.meta.url));
const three = fileURLToPath(new URL('../node_modules/three/build/three.module.js', import.meta.url));
await mkdir(out, { recursive: true });
const server = await startServer(0);
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.stack || e.message));
await page.route('https://cdn.jsdelivr.net/**', route =>
  route.fulfill({
    path: three,
    contentType: 'text/javascript',
    headers: { 'Access-Control-Allow-Origin': '*' },
  }),
);
await page.goto(`http://localhost:${server.address().port}/`);
await page.waitForFunction(() => !!window.marsSweepers);
await page.evaluate(() => window.marsSweepers.choose({ size: 0, name: 'Hands', seed: 7, creative: true }));
const png = await page.evaluate(async only => {
  const { ren } = await import('/src/render/renderer.js');
  const { TOOLS, HAMMER } = await import('/src/data/kit.js');
  const game = window.marsSweepers;
  await game.visit('dust');
  game.freeze(true);
  await new Promise(done => setTimeout(done, 400));
  const { state, view } = game;
  const [player] = state.players;
  // Two stacks of goods come last, for the hand that carries them.
  const goods = ['red', 'gear'].map(item => ({ tool: { name: `Carrying ${item}` }, id: item, item }));
  const picks = [...TOOLS.map((tool, id) => ({ tool, id })), ...goods].filter(
    ({ tool, id }) => tool && (!only || only.includes(id === HAMMER ? 'hammer' : String(id))),
  );
  // At rest looking ahead, then sweeping with the head down.
  const poses = [
    { sweep: false, pitch: -0.2 },
    { sweep: true, pitch: -0.65 },
  ];
  // A short list gets bigger pictures.
  const [w, h, columns] = picks.length < 5 ? [800, 450, 2] : [480, 270, 4];
  const sheet = document.createElement('canvas');
  sheet.width = w * columns;
  sheet.height = h * Math.ceil((picks.length * poses.length) / columns);
  const ctx = sheet.getContext('2d');
  let clock = performance.now();
  performance.now = () => clock;
  let n = 0;
  for (const { tool, id, item } of picks)
    for (const { sweep, pitch } of poses) {
      const slot = item ? { item, n: 1 } : { tool: id };
      Object.assign(player, { tool: item ? null : id, pitch, slot: 0, hotbar: [slot] });
      state.kit = { ...tool, width: tool.width ?? 0 };
      // A tool takes a moment to come up into view. Time is made by hand, so that no picture
      // depends on how fast this computer draws.
      for (let k = 0; k < 18; k++) {
        clock += 60;
        view.draw(state, false, { sweep });
      }
      const [x, y] = [(n % columns) * w, Math.floor(n / columns) * h];
      ctx.drawImage(ren.domElement, x, y, w, h);
      ctx.fillStyle = '#fff';
      ctx.font = '600 16px sans-serif';
      ctx.fillText(`${id} ${tool.name}${sweep ? ', sweeping' : ''}`, x + 8, y + 20);
      n++;
    }
  return sheet.toDataURL('image/jpeg', 0.92).split(',')[1];
}, options.only?.split(','));
await writeFile(path.join(out, `${options.out}.jpg`), Buffer.from(png, 'base64'));
await browser.close();
server.close();
if (errors.length) {
  console.log(errors.slice(0, 5).join('\n'));
  process.exitCode = 1;
}
