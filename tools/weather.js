// Photographs every kind of weather, to compare with plan/style-refs/plan-25/weather.
//   node tools/weather.js
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { startServer } from './serve.js';

const out = fileURLToPath(new URL('./autopilot/out/look/weather/', import.meta.url));
const three = fileURLToPath(new URL('../node_modules/three/build/three.module.js', import.meta.url));
await mkdir(out, { recursive: true });
const server = await startServer(0);
const args = ['--enable-gpu'];
const browser = await chromium.launch({ channel: 'chrome', args }).catch(() => chromium.launch({ args }));
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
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
  await page.evaluate(() =>
    window.marsSweepers.choose({ size: 0, name: 'Weather', seed: 7, creative: true }),
  );
  const sheets = await page.evaluate(async () => {
    const game = window.marsSweepers;
    const { ren } = await import('/src/render/renderer.js');
    const { WEATHERS } = await import('/src/data/local-weather.js');
    const { LANDING } = await import('/src/data/landing.js');
    const { direction, unit, mix, dot } = await import('/src/world/surface.js');
    const { neighbours } = await import('/src/world/grid.js');
    // Nothing tall for two regions around.
    const open = id =>
      [id, ...neighbours(world, id)].every(n => [n, ...neighbours(world, n)].every(m => !world.features[m]));
    const [w, h, columns] = [640, 360, 3];
    function sheet(count) {
      const canvas = document.createElement('canvas');
      canvas.width = w * columns;
      canvas.height = h * Math.ceil(count / columns);
      const ctx = canvas.getContext('2d');
      let i = 0;
      return {
        canvas,
        take(name) {
          ctx.drawImage(ren.domElement, (i % columns) * w, Math.floor(i / columns) * h, w, h);
          ctx.fillStyle = '#fff';
          ctx.font = '600 20px sans-serif';
          ctx.fillText(name, (i % columns) * w + 10, Math.floor(i++ / columns) * h + 26);
        },
      };
    }
    // Frozen first, or a last beat still on its way replaces the players.
    game.freeze(true);
    await new Promise(done => setTimeout(done, 400));
    const { state } = game;
    const { world, colony } = state;
    const [player] = state.players;
    const local = sheet(6);
    const storms = sheet(6);
    const draw = async () => {
      for (let i = 0; i < 2; i++) {
        game.view.draw(state, false, {});
        await new Promise(done => setTimeout(done, 25));
      }
      game.view.draw(state, false, {});
    };
    const stand = id => {
      player.p = direction(world, id);
      const north = [0, 1, 0];
      player.forward = unit(mix(north, player.p, 1, -dot(north, player.p)));
      player.pitch = 0.1;
      // Early afternoon, wherever this is.
      colony.skyOffset =
        ((Math.atan2(player.p[0], player.p[2]) + 0.5 - LANDING.initialSunAngle) * LANDING.sol) /
        (2 * Math.PI);
    };
    const ahead = metres => unit(player.p.map((v, i) => v + (player.forward[i] * metres) / world.radius));
    const plain = biome =>
      world.biome.findIndex(
        (b, id) => b === biome && id > 400 && Math.abs(direction(world, id)[1]) < 0.9 && open(id),
      );
    colony.time = 0;
    for (let biome = 1; biome < 6; biome++) {
      const id =
        plain(biome) >= 0
          ? plain(biome)
          : world.biome.findIndex((b, i) => b === biome && !world.features[i] && i > 11);
      stand(id);
      const right = [0, 1, 2].map(i => {
        const [a, b] = [(i + 1) % 3, (i + 2) % 3];
        return player.forward[a] * player.p[b] - player.forward[b] * player.p[a];
      });
      const range = biome === 1 ? 24 : 11;
      colony.localWeather = {
        biome,
        kind: WEATHERS[biome].kind,
        p: ahead(range),
        forward: right,
        start: -7,
        phase: 0.6,
        swept: 0,
      };
      await draw();
      local.take(WEATHERS[biome].name);
    }
    colony.localWeather = null;
    stand(plain(1));
    player.pitch = 0.08;
    for (const reach of [-300, -150, -60, -12, 14, 70]) {
      // Put the storm's middle straight ahead, so its front is this far away.
      const angle = Math.acos(LANDING.stormDot) - reach / world.radius;
      const axis = player.p.map((v, i) => v * Math.cos(angle) + player.forward[i] * Math.sin(angle));
      colony.ticks = 60 * LANDING.hz;
      colony.weather = { axis, start: 0 };
      await draw();
      storms.take(`Front ${reach < 0 ? `${-reach} m away` : `${reach} m past`}`);
    }
    colony.weather = null;
    return [local, storms].map(({ canvas }) => canvas.toDataURL('image/jpeg', 0.9).split(',')[1]);
  });
  await writeFile(path.join(out, 'local.jpg'), Buffer.from(sheets[0], 'base64'));
  await writeFile(path.join(out, 'storm.jpg'), Buffer.from(sheets[1], 'base64'));
} finally {
  await browser.close();
  server.close();
}
if (errors.length) {
  console.log(errors.slice(0, 5).join('\n'));
  process.exitCode = 1;
}
