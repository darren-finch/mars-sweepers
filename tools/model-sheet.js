// Pictures of models on a plain backdrop, several to a sheet.
//   node tools/model-sheet.js --set=vehicles --out=name
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { startServer } from './serve.js';

const { values: options } = parseArgs({
  options: {
    set: { type: 'string', default: 'vehicles' },
    out: { type: 'string', default: 'sheet' },
    view: { type: 'string', default: '-0.8,0.5,-0.9' },
  },
});
const out = fileURLToPath(new URL('./autopilot/out/look/', import.meta.url));
const three = fileURLToPath(new URL('../node_modules/three/build/three.module.js', import.meta.url));
await mkdir(out, { recursive: true });
const server = await startServer(0);
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.error(e.message));
await page.route('https://cdn.jsdelivr.net/**', route =>
  route.fulfill({
    path: three,
    contentType: 'text/javascript',
    headers: { 'Access-Control-Allow-Origin': '*' },
  }),
);
await page.goto(`http://localhost:${server.address().port}/`);
await page.waitForFunction(() => !!window.marsSweepers);
const png = await page.evaluate(
  async ([set, view]) => {
    const T = await import('three');
    const { ren, scene: world } = await import('/src/render/renderer.js');
    const { SETS } = await import('/tools/model-sets.js');
    const list = await SETS[set]();
    const [w, h] = [640, 440];
    const columns = Math.min(3, list.length);
    const sheet = document.createElement('canvas');
    sheet.width = w * columns;
    sheet.height = h * Math.ceil(list.length / columns);
    const ctx = sheet.getContext('2d');
    ren.setPixelRatio(1);
    ren.setSize(w, h, false);
    list.forEach(({ name, model, from = view }, i) => {
      const scene = new T.Scene();
      scene.background = new T.Color(0x6f6d6b);
      scene.environment = world.environment;
      const sun = new T.DirectionalLight(0xffe6c8, 3.6);
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      scene.add(sun, new T.HemisphereLight(0xffe9d2, 0x7d5a4a, 1.5), model);
      const box = new T.Box3().setFromObject(model);
      const { center, radius } = box.getBoundingSphere(new T.Sphere());
      const floor = new T.Mesh(
        new T.CircleGeometry(radius * 8, 40),
        new T.MeshStandardMaterial({ color: 0x7b7876, roughness: 1 }),
      );
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = Math.min(box.min.y, 0) - 0.002;
      floor.receiveShadow = true;
      scene.add(floor);
      const way = new T.Vector3(...from).normalize();
      sun.position.copy(center).add(new T.Vector3(way.x - 0.5, 1.3, way.z + 0.3).multiplyScalar(radius * 3));
      sun.target.position.copy(center);
      scene.add(sun.target);
      Object.assign(sun.shadow.camera, {
        left: -radius * 1.6,
        right: radius * 1.6,
        top: radius * 1.6,
        bottom: -radius * 1.6,
        near: 0.01,
        far: radius * 9,
      });
      sun.shadow.normalBias = radius * 0.004;
      ren.shadowMap.needsUpdate = true;
      const cam = new T.PerspectiveCamera(26, w / h, radius * 0.05, radius * 60);
      cam.position.copy(center).addScaledVector(way, radius * 4.4);
      cam.lookAt(center);
      ren.render(scene, cam);
      const [x, y] = [(i % columns) * w, Math.floor(i / columns) * h];
      ctx.drawImage(ren.domElement, x, y, w, h);
      let triangles = 0;
      model.traverse(
        p => p.isMesh && (triangles += (p.geometry.index?.count ?? p.geometry.attributes.position.count) / 3),
      );
      ctx.fillStyle = '#fff';
      ctx.font = '600 20px sans-serif';
      ctx.fillText(`${name} (${Math.round(triangles)})`, x + 12, y + 26);
    });
    return sheet.toDataURL('image/jpeg', 0.92).split(',')[1];
  },
  [options.set, options.view.split(',').map(Number)],
);
await writeFile(path.join(out, `${options.out}.jpg`), Buffer.from(png, 'base64'));
await browser.close();
server.close();
