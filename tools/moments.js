// Films the big moments of sweeping in the real game, as strips of pictures: a cave-in,
// flow in the brush ring, a Vacuum bomb from the throw to the blast, and a Sonic pulse.
//   npm run moments
//   npm run moments -- --only=cave,bomb --view=behind
//   npm run moments -- --only=20,24    how those tools come out, and how they work
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { startServer } from './serve.js';

const { values: options } = parseArgs({
  options: { only: { type: 'string' }, view: { type: 'string', default: 'own' } },
});
const MOMENTS = ['flow', 'cave', 'bomb', 'pulse', 'strike', 'wire'];
const wanted = options.only?.split(',') ?? MOMENTS;
const out = fileURLToPath(new URL('./autopilot/out/look/', import.meta.url));
const three = fileURLToPath(new URL('../node_modules/three/build/three.module.js', import.meta.url));
await mkdir(out, { recursive: true });
const server = await startServer(0);
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] });

async function film(moment) {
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
  await page.evaluate(() =>
    window.marsSweepers.choose({ size: 0, name: 'Moments', seed: 7, creative: true }),
  );
  const { png, notes } = await page.evaluate(
    async ({ moment, from }) => {
      const { ren } = await import('/src/render/renderer.js');
      const game = window.marsSweepers;
      // Tools are changed at the shop, and the rest happens out in the dust.
      const wants = { flow: 3, cave: 3, wire: 3, bomb: 21, pulse: 22, strike: 25 }[moment] ?? Number(moment);
      await game.visit('landfall');
      if (!game.P.hotbar.includes(wants)) {
        const places = ['backpack', 'hotbar'].map(place => [place, game.P[place].indexOf(wants)]);
        const [place, index] = places.find(([, i]) => i >= 0) ?? ['rack'];
        const from = place === 'rack' ? { place, tool: wants } : { place, index };
        await game
          .command({ type: 'moveItem', from, to: { place: 'hotbar', index: 0 } })
          .catch(error => window.console.error(error.message));
      }
      await game.command({ type: 'select', slot: Math.max(0, game.P.hotbar.indexOf(wants)) });
      if (moment === 'wire' && !game.P.modules.includes('wire'))
        await game.command({ type: 'slot', module: 'wire' });
      const picked = game.P.tool;
      await game.visit('dust');
      game.freeze(true);
      await new Promise(done => setTimeout(done, 400));
      game.view.watch(from);
      const [w, h, columns] = [480, 270, 4];
      const frames = [];
      const notes = [];
      let clock = performance.now();
      performance.now = () => clock;
      // Three ticks of the world for each picture drawn, so 20 pictures a second.
      async function play(seconds, input = {}, { keep = 0, yaw = 0, caption = '' } = {}) {
        const n = Math.round(seconds * 20);
        for (let i = 0; i < n; i++) {
          clock += 50;
          const now = { ...input, yaw };
          await game.step(0.05, now);
          game.view.draw(game.state, false, { ...now, yaw: 0 });
          if (!keep || i % keep) continue;
          const shot = document.createElement('canvas');
          shot.width = w;
          shot.height = h;
          // Hands are in the lower half, a little to the right.
          const [x, y, share] = close ? [0.3, 0.38, 0.62] : [0, 0, 1];
          const { width, height } = ren.domElement;
          const from = [x * width, y * height, share * width, share * height];
          shot.getContext('2d').drawImage(ren.domElement, ...from, 0, 0, w, h);
          frames.push({ shot, caption: `${caption} ${((i + 1) / 20).toFixed(2)} s` });
        }
      }
      const close = /^\d+$/.test(moment) && from === 'own';
      const look = pitch => game.step(1 / 60, { pitch: pitch - game.P.pitch });
      const take = tool => tool === picked || notes.push(`Could not take tool ${tool}.`);
      if (/^\d+$/.test(moment)) {
        take(Number(moment));
        await play(2, {}, { keep: 4, caption: 'out' });
        await look(-0.5);
        await play(1.5, { sweep: true, move: 1 }, { keep: 4, caption: 'work' });
      } else await play(0.3);
      const circle = 4.5 / 7;
      if (moment === 'flow') {
        take(3);
        await play(0.7);
        await look(-0.6);
        await play(4, { sweep: true, move: 1 }, { keep: 10, caption: 'flow' });
        notes.push(`flow after 4 s: ${game.P.flow?.toFixed(2)}`);
      }
      if (moment === 'cave') {
        take(3);
        await play(0.7);
        await look(-0.6);
        await play(8.6, { sweep: true, move: 1 }, { yaw: -circle * 0.05, keep: 40, caption: 'loop' });
        const before = game.P.tally?.caveIns ?? 0;
        for (let i = 0; i < 60 && (game.P.tally?.caveIns ?? 0) === before; i++)
          await play(0.05, { sweep: true, move: 1 }, { yaw: -circle * 0.05 });
        notes.push(`cave-ins: ${(game.P.tally?.caveIns ?? 0) - before}`);
        await play(1.2, {}, { keep: 2, yaw: -0.07, caption: 'cave-in' });
      }
      if (moment === 'wire') {
        take(3);
        await play(0.7);
        await play(1.2, { move: 1, run: true }, { keep: 6, caption: 'wire' });
        await look(-0.9);
        game.view.watch('behind');
        await play(1.6, { move: 1, run: true }, { keep: 8, caption: 'wire from behind' });
      }
      if (moment === 'bomb') {
        take(21);
        await play(1.4);
        await look(-0.16);
        await play(0.05, { sweep: true }, { keep: 1, caption: 'bomb' });
        await play(2.3, {}, { keep: 3, caption: 'bomb' });
      }
      if (moment === 'pulse') {
        take(22);
        await play(0.7);
        await look(-0.16);
        await play(1.95, { sweep: true }, { keep: 6, caption: 'charge' });
        await play(0.9, { sweep: true }, { keep: 2, caption: 'fire' });
      }
      if (moment === 'strike') {
        take(25);
        await play(1.4);
        await look(0.02);
        await play(0.9, { sweep: true }, { keep: 2, caption: 'strike' });
      }
      const sheet = document.createElement('canvas');
      sheet.width = w * columns;
      sheet.height = h * Math.ceil(frames.length / columns);
      const ctx = sheet.getContext('2d');
      ctx.font = '600 16px sans-serif';
      ctx.fillStyle = '#fff';
      frames.forEach(({ shot, caption }, n) => {
        const [x, y] = [(n % columns) * w, Math.floor(n / columns) * h];
        ctx.drawImage(shot, x, y);
        ctx.fillText(caption, x + 8, y + 20);
      });
      return { png: sheet.toDataURL('image/jpeg', 0.9).split(',')[1], notes };
    },
    { moment, from: options.view },
  );
  const file = path.join(out, `moment-${moment}.jpg`);
  await writeFile(file, Buffer.from(png, 'base64'));
  await page.close();
  return [moment, ...notes, ...errors].join('\n  ');
}

for (const report of await Promise.all(wanted.map(film))) console.log(report);
console.log(`Pictures are in ${out}`);
await browser.close();
server.close();
