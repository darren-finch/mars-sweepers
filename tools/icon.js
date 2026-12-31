// Photographs the game's own globe on nothing at all, and makes every app icon from it.
//   npm run icon
//   npm run icon -- --try          only writes candidates to tools/autopilot/out/icon/
//   npm run icon -- --from=18,22  the latitude and longitude to look down on
import { spawnSync } from 'node:child_process';
import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { ROOT } from './env.js';
import { startServer } from './serve.js';

const { values: options } = parseArgs({
  options: { try: { type: 'boolean' }, from: { type: 'string', default: '18,22' } },
});
const CANDIDATES = ['18,-22', '18,22', '22,-70', '18,70', '26,140', '-18,-20'];
const SIZE = 1024;
const out = path.join(ROOT, 'tools', 'autopilot', 'out', 'icon');
await mkdir(out, { recursive: true });

const server = await startServer(0, () => ({ servers: [], guests: true }));
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] });
async function photograph(views) {
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  page.on('pageerror', error => console.error(error.message));
  await page.route('https://cdn.jsdelivr.net/**', route =>
    route.fulfill({
      path: path.join(ROOT, 'node_modules', 'three', 'build', 'three.module.js'),
      contentType: 'text/javascript',
      headers: { 'Access-Control-Allow-Origin': '*' },
    }),
  );
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => !!window.marsSweepers);
  return page.evaluate(
    async ([views, size]) => {
      window.marsSweepers.freeze(true);
      const T = await import('three');
      const { ORBIT } = await import('/src/data/scenery.js');
      // An icon is a few dozen pixels wide, so everything stands taller than it does in the game.
      for (const hill of ORBIT.hills) hill.height *= 1.45;
      ORBIT.craterDepth *= 1.35;
      ORBIT.rockMin *= 1.7;
      ORBIT.rockMax *= 1.7;
      ORBIT.sites *= 2.2;
      ORBIT.monuments *= 1.9;
      const { generate } = await import('/src/world/generate.js');
      const { createPlanet } = await import('/src/render/planet-lod.js');
      const { createOrbitScenery } = await import('/src/render/orbit-scenery.js');
      const { dimReflections, skyReflection } = await import('/src/render/look.js');

      const world = generate(0);
      const { radius } = world;
      const scene = new T.Scene();
      const root = new T.Group();
      scene.add(root);
      const planet = createPlanet(world, root);
      planet.update([0, 0, 1], true, false);
      const models = createOrbitScenery(world, root, planet.relief);
      models.update(true, {}, [1, 2, 3]);
      dimReflections(0.8);

      // The game's renderer has no see-through background, so this has its own.
      const ren = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
      ren.setSize(size * 2, size * 2, false);
      ren.shadowMap.enabled = true;
      ren.shadowMap.type = T.PCFSoftShadowMap;
      ren.toneMapping = T.CustomToneMapping;
      ren.toneMappingExposure = 1.12;
      scene.environment = skyReflection(ren);
      const sun = new T.DirectionalLight(0xfff0dc, ORBIT.sunlight * 1.45);
      sun.castShadow = true;
      sun.shadow.mapSize.set(4096, 4096);
      const reach = radius * 1.12;
      Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach });
      Object.assign(sun.shadow.camera, { near: radius * 0.5, far: radius * 3.2 });
      sun.shadow.normalBias = radius * 0.0022;
      // A cool light from behind keeps the dark side off a dark taskbar.
      const rim = new T.DirectionalLight(0x7cc8ff, 1.5);
      scene.add(sun, sun.target, rim, new T.HemisphereLight(0xffd9b8, 0x8a4a30, 0.45));

      const lens = new T.PerspectiveCamera(24, 1, radius * 0.1, radius * 12);
      const small = document.createElement('canvas');
      small.width = small.height = size;
      const ctx = small.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      return views.map(view => {
        const [latitude, longitude] = view.split(',').map(v => (Number(v) * Math.PI) / 180);
        const away = radius * 5.6;
        lens.position.setFromSphericalCoords(away, Math.PI / 2 - latitude, longitude);
        lens.lookAt(0, 0, 0);
        lens.updateMatrixWorld();
        const seen = (x, y, z) =>
          new T.Vector3(x, y, z).applyQuaternion(lens.quaternion).setLength(radius * 1.9);
        sun.position.copy(seen(...ORBIT.sun));
        rim.position.copy(seen(0.8, -0.45, -0.5));
        ren.render(scene, lens);
        ctx.clearRect(0, 0, size, size);
        // Thin air, brightest on the sunny side.
        const edge = (size / 2) * (1 / Math.sqrt(5.6 ** 2 - 1) / Math.tan((12 * Math.PI) / 180));
        const [cx, cy] = [size * 0.49, size * 0.49];
        const air = ctx.createRadialGradient(cx, cy, edge * 0.94, cx, cy, edge * 1.09);
        air.addColorStop(0, 'rgba(255,170,110,.75)');
        air.addColorStop(1, 'rgba(255,140,80,0)');
        ctx.fillStyle = air;
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(ren.domElement, 0, 0, size, size);
        return small.toDataURL('image/png').split(',')[1];
      });
    },
    [views, SIZE],
  );
}

try {
  const views = options.try ? CANDIDATES : [options.from];
  const pictures = await photograph(views);
  for (const [i, png] of pictures.entries())
    await writeFile(
      path.join(out, options.try ? `${views[i]}.png` : 'globe.png'),
      Buffer.from(png, 'base64'),
    );
  if (!options.try) {
    const tauri = path.join(ROOT, 'node_modules', '@tauri-apps', 'cli', 'tauri.js');
    const made = spawnSync(process.execPath, [tauri, 'icon', path.join(out, 'globe.png'), '-o', out], {
      cwd: ROOT,
      encoding: 'utf8',
    });
    if (made.status !== 0) throw new Error(`The icons were not made. ${made.stderr}`);
    const icons = path.join(ROOT, 'src-tauri', 'icons');
    for (const name of ['32x32.png', '128x128.png', '128x128@2x.png', 'icon.png', 'icon.ico'])
      await copyFile(path.join(out, name), path.join(icons, name));
    // The browser tab and the emails use these.
    const brand = path.join(ROOT, 'media', 'brand');
    await mkdir(brand, { recursive: true });
    await copyFile(path.join(out, '64x64.png'), path.join(brand, 'icon-64.png'));
    await copyFile(path.join(out, '128x128@2x.png'), path.join(brand, 'icon-256.png'));
  }
  console.log(`Pictures are in ${path.relative(ROOT, out)}`);
} finally {
  await browser.close();
  server.close();
}
