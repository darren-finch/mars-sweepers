// Photographs a large rock of every biome from the ground: in untouched dust, with the
// ground on one side swept, from close by looking up, and its whole group from the air.
// The last row is a medium rock.
//   npm run rocks
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { startServer } from './serve.js';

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
await page.evaluate(() => window.marsSweepers.choose({ size: 0, name: 'Rocks', seed: 7, creative: true }));
const png = await page.evaluate(async () => {
  const { ren } = await import('/src/render/renderer.js');
  const { direction, maskPoints, unit, cross, dot } = await import('/src/world/surface.js');
  const { coverOf } = await import('/src/world/cover.js');
  const { mediumRock } = await import('/src/world/drifts.js');
  const game = window.marsSweepers;
  // A beat may still be on its way back, and it would put a new player in the state.
  game.freeze(true);
  await new Promise(done => setTimeout(done, 400));
  const { state } = game;
  const { world } = state;
  const [player] = state.players;
  // Noon wherever the rock is.
  const find = suits => world.features.findIndex((f, id) => id > 11 && suits(f, id));
  const rows = [1, 2, 3, 4, 5].map(biome => [
    find(
      (f, id) => f === 2 && world.biome[id] === biome && world.centres[3 * id + 2] > (biome === 5 ? 0 : 0.4),
    ),
    6.6,
  ]);
  rows.push([
    find((f, id) => mediumRock(world, id) > 0.9 && world.biome[id] === 1 && world.centres[3 * id + 2] > 0.4),
    3,
  ]);
  const [w, h] = [640, 360];
  const sheet = document.createElement('canvas');
  sheet.width = w * 4;
  sheet.height = h * rows.length;
  const ctx = sheet.getContext('2d');
  for (const [row, [id, metres]] of rows.entries()) {
    const o = direction(world, id);
    const side = unit(cross([0, 1, 0], o));
    const ahead = cross(o, side);
    const stand = away => {
      player.p = unit(o.map((v, k) => v - (ahead[k] * away) / world.radius));
      player.forward = unit(ahead.map((v, k) => v - player.p[k] * dot(ahead, player.p)));
      player.altitude = 0;
    };
    const shoot = async (column, pitch) => {
      player.pitch = pitch;
      for (let i = 0; i < 6; i++) {
        game.view.draw(state, false, {});
        await new Promise(done => setTimeout(done, 40));
      }
      game.view.draw(state, false, {});
      ctx.drawImage(ren.domElement, column * w, row * h, w, h);
    };
    stand(metres);
    await shoot(0, -0.22);
    // Sweep the right half, right up to the rock.
    const { covered } = coverOf(world, id);
    const points = maskPoints(world, id);
    const mask = new Uint8Array(covered.length).map((_, i) => {
      const p = points.subarray(3 * i, 3 * i + 3);
      return covered[i] || dot(p, side) < 0 ? 0 : 255;
    });
    world.masks.set(id, mask);
    world.remaining[id] = 32000;
    game.view.changed(id);
    await shoot(1, -0.22);
    stand(metres * 0.8);
    await shoot(2, 0.35);
    stand(32);
    player.altitude = 7;
    await shoot(3, -0.2);
  }
  return sheet.toDataURL('image/jpeg', 0.92).split(',')[1];
});
await writeFile(path.join(out, 'rocks.jpg'), Buffer.from(png, 'base64'));
await browser.close();
server.close();
if (errors.length) {
  console.log(errors.slice(0, 5).join('\n'));
  process.exitCode = 1;
}
