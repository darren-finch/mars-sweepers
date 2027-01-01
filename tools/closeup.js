// Photographs the contractor and every tool up close, away from the game, on one sheet.
//   npm run closeup
//   npm run closeup -- --out=after --only=figure,3,hammer
//   npm run closeup -- --only=modules
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { startServer } from './serve.js';

const { values: options } = parseArgs({
  options: { out: { type: 'string', default: 'closeup' }, only: { type: 'string' } },
});
const out = fileURLToPath(new URL('./autopilot/out/look/', import.meta.url));
const three = fileURLToPath(new URL('../node_modules/three/build/three.module.js', import.meta.url));
await mkdir(out, { recursive: true });
const server = await startServer(0);
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 960 } });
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
const { png, facts } = await page.evaluate(async only => {
  const T = await import('three');
  const { ren } = await import('/src/render/renderer.js');
  const { skyReflection } = await import('/src/render/look.js');
  const { contractorFigure } = await import('/src/render/cast.js');
  const { held } = await import('/src/render/equipment.js');
  const { kitModel } = await import('/src/render/kit-models.js');
  const { KIT, TOOLS, HAMMER } = await import('/src/data/kit.js');
  window.marsSweepers.freeze(true);
  await new Promise(done => setTimeout(done, 400));
  const wanted = key => !only || only.includes(key);

  // [caption, model, the side it is seen from, how much of it fills the frame]
  const shots = [];
  if (wanted('figure')) {
    const views = { front: [0.5, 0.15, 1], back: [-0.6, 0.2, -1], side: [1, 0.1, 0.1] };
    for (const [name, way] of Object.entries(views))
      shots.push([`Contractor, ${name}`, () => contractorFigure({ jets: name === 'back' }), way, 1]);
    shots.push(['Contractor, up close', () => contractorFigure(), [0.4, 0.1, 1], 0.42]);
  }
  if (wanted('modules'))
    for (const id of KIT.modules)
      shots.push([`Module, ${id}`, () => kitModel(`suit:${id}`).model, [0.6, 0.45, 1], 0.8]);
  TOOLS.forEach((tool, id) => {
    const key = id === HAMMER ? 'hammer' : String(id);
    if (!tool || !wanted(key)) return;
    const make = () => held(id === HAMMER ? 'hammer' : id, false);
    shots.push([`${id} ${tool.name}`, make, [0.75, 0.55, -0.6], 1]);
    // From the holder's side, which is what the player looks at all day.
    shots.push([`${id} ${tool.name}, from the hand`, make, [-0.35, 0.6, 0.8], 1]);
  });

  const scene = new T.Scene();
  scene.background = new T.Color(0x8a6a58);
  scene.environment = skyReflection(ren);
  const sun = new T.DirectionalLight(0xffe2c0, 2.6);
  sun.position.set(-2, 4, 3);
  scene.add(sun, new T.HemisphereLight(0xffd9bd, 0x7a4630, 1.3));
  const camera = new T.PerspectiveCamera(28, 4 / 3, 0.01, 50);
  const [w, h, columns] = shots.length < 7 ? [800, 600, 2] : [480, 360, 4];
  const sheet = document.createElement('canvas');
  sheet.width = w * columns;
  sheet.height = h * Math.ceil(shots.length / columns);
  const ctx = sheet.getContext('2d');
  const facts = [];
  shots.forEach(([caption, make, way, share], n) => {
    const model = make();
    scene.add(model);
    model.updateMatrixWorld(true);
    const bounds = new T.Box3().setFromObject(model);
    const middle = bounds.getCenter(new T.Vector3());
    const size = bounds.getSize(new T.Vector3()).length() * share;
    if (share < 1) middle.y = bounds.max.y - size * 0.3;
    camera.position.copy(middle).addScaledVector(new T.Vector3(...way).normalize(), size * 2);
    camera.lookAt(middle);
    ren.setRenderTarget(null);
    ren.render(scene, camera);
    const [x, y] = [(n % columns) * w, Math.floor(n / columns) * h];
    const view = ren.domElement;
    const tall = Math.min(view.height, (view.width * h) / w);
    const wide = (tall * w) / h;
    ctx.drawImage(view, (view.width - wide) / 2, (view.height - tall) / 2, wide, tall, x, y, w, h);
    let corners = 0;
    model.traverse(part => {
      if (part.isMesh) corners += part.geometry.index?.count ?? part.geometry.attributes.position.count;
      part.geometry?.dispose();
    });
    facts.push(`${caption}: ${Math.round(corners / 3)} triangles`);
    ctx.fillStyle = '#fff';
    ctx.font = '600 16px sans-serif';
    ctx.fillText(caption, x + 8, y + 20);
    model.removeFromParent();
  });
  return { png: sheet.toDataURL('image/jpeg', 0.92).split(',')[1], facts };
}, options.only?.split(','));
await writeFile(path.join(out, `${options.out}.jpg`), Buffer.from(png, 'base64'));
console.log(facts.filter(line => !line.includes('from the hand')).join('\n'));
await browser.close();
server.close();
if (errors.length) {
  console.log(errors.slice(0, 5).join('\n'));
  process.exitCode = 1;
}
