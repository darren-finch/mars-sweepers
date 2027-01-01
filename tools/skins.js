// Photographs every account skin: front and back, the mysteries while they are hidden,
// the hands in first person, a few at work, and one name tag.
//   npm run skins
//   npm run skins -- --only=poleParka,haloRing --out=after
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { startServer } from './serve.js';

const { values: options } = parseArgs({
  options: { out: { type: 'string', default: 'skins' }, only: { type: 'string' } },
});
const out = fileURLToPath(new URL('./autopilot/out/look/', import.meta.url));
const three = fileURLToPath(new URL('../node_modules/three/build/three.module.js', import.meta.url));
await mkdir(out, { recursive: true });
const server = await startServer(0);
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.stack || e.message));
page.on('console', message => message.type() === 'error' && errors.push(message.text()));
await page.route('https://cdn.jsdelivr.net/**', route =>
  route.fulfill({
    path: three,
    contentType: 'text/javascript',
    headers: { 'Access-Control-Allow-Origin': '*' },
  }),
);
await page.goto(`http://localhost:${server.address().port}/`);
await page.waitForFunction(() => !!window.marsSweepers);
const save = async (name, jpeg) => {
  const file = path.join(out, `${options.out}${name}.jpg`);
  await writeFile(file, Buffer.from(jpeg, 'base64'));
  console.log(file);
};

/* ---------- On a plain backdrop ---------- */

const only = options.only?.split(',');
const sheets = await page.evaluate(async only => {
  const T = await import('three');
  const { ren, scene: world } = await import('/src/render/renderer.js');
  const { contractorFigure, jetFlames } = await import('/src/render/cast.js');
  const { vehicle } = await import('/src/render/equipment.js');
  const { stance } = await import('/src/render/skin-preview.js');
  const { wearing } = await import('/src/render/suits.js');
  const { SKINS } = await import('/src/data/skins.js');
  const keys = Object.keys(SKINS).filter(key => !only || only.includes(key));
  const size = ren.getSize(new T.Vector2());
  const ratio = ren.getPixelRatio();
  ren.setPixelRatio(1);

  function sheetOf(shots, [w, h], columns) {
    const sheet = document.createElement('canvas');
    sheet.width = w * columns;
    sheet.height = h * Math.ceil(shots.length / columns);
    const ctx = sheet.getContext('2d');
    ren.setSize(w, h, false);
    shots.forEach(({ label, model, from, tall = 2.2, high = 1.04 }, i) => {
      const scene = new T.Scene();
      scene.background = new T.Color(0x77726e);
      scene.environment = world.environment;
      const way = new T.Vector3(...from).normalize();
      const sun = new T.DirectionalLight(0xffe6c8, 3.4);
      sun.position.set(way.x * 3 - way.z * 2, 5, way.z * 3 + way.x * 2);
      sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024);
      Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 0.1, far: 14 });
      sun.shadow.normalBias = 0.012;
      const floor = new T.Mesh(
        new T.CircleGeometry(12, 32),
        new T.MeshStandardMaterial({ color: 0x86807b, roughness: 1 }),
      );
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      scene.add(sun, new T.HemisphereLight(0xffe9d2, 0x7d5a4a, 1.6), model, floor);
      ren.shadowMap.needsUpdate = true;
      const camera = new T.PerspectiveCamera(22, w / h, 0.1, 60);
      const away = tall / 2 / Math.tan((11 * Math.PI) / 180);
      camera.position.set(0, high, 0).addScaledVector(way, away);
      camera.lookAt(0, high, 0);
      ren.render(scene, camera);
      const [x, y] = [(i % columns) * w, Math.floor(i / columns) * h];
      ctx.drawImage(ren.domElement, x, y, w, h);
      if (!label) return;
      ctx.fillStyle = '#fff';
      ctx.font = '600 15px sans-serif';
      ctx.fillText(label, x + 8, y + 19);
    });
    return sheet.toDataURL('image/jpeg', 0.93).split(',')[1];
  }

  const dressed = (key, more) => {
    const figure = wearing(key, () => contractorFigure(more));
    stance(figure);
    return figure;
  };
  const cost = model => {
    let triangles = 0,
      calls = 0;
    model.traverse(part => {
      if (!part.isMesh) return;
      calls++;
      triangles += (part.geometry.index?.count ?? part.geometry.attributes.position.count) / 3;
    });
    return `${Math.round(triangles)} / ${calls}`;
  };
  const front = [-0.5, 0.16, 1],
    back = [0.75, 0.22, -1];
  const both = keys.flatMap(key => {
    const model = dressed(key);
    return [
      { label: `${SKINS[key].name}  ${cost(model)}`, model, from: front },
      { model: dressed(key), from: back },
    ];
  });
  const cell = keys.length < 5 ? [480, 700] : keys.length < 11 ? [330, 500] : [230, 340];
  const pictures = { '': sheetOf(both, cell, keys.length < 5 ? 4 : keys.length < 11 ? 6 : 10) };

  const secrets = keys.filter(key => SKINS[key].mystery);
  if (secrets.length)
    pictures['-hidden'] = sheetOf(
      secrets.map(key => ({ label: SKINS[key].name, model: dressed(key, { secret: true }), from: front })),
      [330, 500],
      secrets.length,
    );

  // Flying, walking and sitting down, where parts could run into each other.
  const flying = key => {
    const figure = dressed(key, { jets: true });
    figure.joints.torso.add(jetFlames());
    const turn = (name, x, y = 0, z = 0) => figure.joints[name].rotation.set(x, y, z);
    turn('torso', 0.3);
    turn('head', -0.5);
    turn('thighL', 0.1);
    turn('thighR', -0.28);
    turn('shinL', 0.35);
    turn('shinR', 0.75);
    return figure;
  };
  const working = key => {
    const figure = dressed(key);
    const turn = (name, x, y = 0, z = 0) => figure.joints[name].rotation.set(x, y, z);
    turn('torso', 0.25);
    turn('head', 0.4);
    turn('thighL', -0.6);
    turn('thighR', 0.6);
    turn('shinR', 0.5);
    turn('upperArmL', -0.75, 0, -0.45);
    turn('foreArmL', -0.6);
    turn('upperArmR', -0.55, 0, 0.15);
    turn('foreArmR', -0.75);
    return figure;
  };
  const poses = [];
  for (const key of only ? keys : POSED()) {
    const car = wearing(key, () => vehicle('scuttle'));
    car.rotation.y = Math.PI;
    poses.push(
      { label: `${SKINS[key].name}, flying`, model: flying(key), from: [0.95, 0.15, -0.7] },
      { label: 'working', model: working(key), from: [-1, 0.12, 0.6] },
      { label: 'driving', model: car, from: [-0.8, 0.3, 1], tall: 3, high: 1.1 },
    );
  }
  pictures['-poses'] = sheetOf(poses, [330, 460], 6);
  function POSED() {
    return [
      'poleParka',
      'largeLegend',
      'firehoseCoat',
      'mothersHelper',
      'beltPlanet',
      'haloRing',
      'toothbrushHero',
      'hazardHopper',
    ];
  }
  ren.setPixelRatio(ratio);
  ren.setSize(size.x, size.y, false);
  return pictures;
}, only);
for (const [name, jpeg] of Object.entries(sheets)) await save(name, jpeg);

/* ---------- The locker's own pictures ---------- */

if (!only)
  await save(
    '-locker',
    await page.evaluate(async () => {
      const { skinPicture, onSkinPictures } = await import('/src/render/skin-preview.js');
      const { SKINS } = await import('/src/data/skins.js');
      const asked = Object.keys(SKINS).flatMap(key =>
        SKINS[key].mystery ? [[key], [key, { hidden: true }]] : [[key]],
      );
      const taken = () => asked.map(ask => skinPicture(...ask));
      await new Promise(resolve => {
        const stop = onSkinPictures(() => taken().every(Boolean) && (stop(), resolve()));
        taken();
      });
      const [w, h, columns] = [150, 200, 11];
      const sheet = document.createElement('canvas');
      sheet.width = w * columns;
      sheet.height = h * Math.ceil(asked.length / columns);
      const ctx = sheet.getContext('2d');
      ctx.fillStyle = '#f4efe9';
      ctx.fillRect(0, 0, sheet.width, sheet.height);
      for (const [i, url] of taken().entries()) {
        const image = new Image();
        image.src = url;
        await image.decode();
        ctx.drawImage(image, (i % columns) * w, Math.floor(i / columns) * h, w, h);
      }
      return sheet.toDataURL('image/jpeg', 0.93).split(',')[1];
    }),
  );

/* ---------- In a world: hands, and a crew with name tags ---------- */

await page.evaluate(() => window.marsSweepers.choose({ size: 0, name: 'Skins', seed: 7, creative: true }));
const inWorld = await page.evaluate(async only => {
  const { ren } = await import('/src/render/renderer.js');
  const { TOOLS } = await import('/src/data/kit.js');
  const { SKINS } = await import('/src/data/skins.js');
  const game = window.marsSweepers;
  await game.visit('dust');
  game.freeze(true);
  const { state, view } = game;
  const [player] = state.players;
  const [w, h] = [640, 360];
  const sheetOf = (count, columns) => {
    const sheet = document.createElement('canvas');
    sheet.width = w * columns;
    sheet.height = h * Math.ceil(count / columns);
    const ctx = sheet.getContext('2d');
    let n = 0;
    return {
      add(label, zoom = 1) {
        const [x, y] = [(n % columns) * w, Math.floor(n / columns) * h];
        const { width, height } = ren.domElement;
        const [cw, ch] = [width / zoom, height / zoom];
        ctx.drawImage(
          ren.domElement,
          (width - cw) / 2,
          (height - ch) * (zoom > 1 ? 0.62 : 0),
          cw,
          ch,
          x,
          y,
          w,
          h,
        );
        ctx.fillStyle = '#fff';
        ctx.font = '600 16px sans-serif';
        ctx.fillText(label, x + 8, y + 20);
        n++;
      },
      done: () => sheet.toDataURL('image/jpeg', 0.92).split(',')[1],
    };
  };
  const draw = () => {
    for (let k = 0; k < 2; k++) view.draw(state, false, { sweep: false });
  };

  // Skins with a moving texture get a row of their own, at three moments.
  const still = (only ?? ['companyWhite', 'mothersHelper', 'nightShift']).filter(
    key => !SKINS[key].look.texture,
  );
  const moving = (only ?? Object.keys(SKINS)).filter(key => SKINS[key].look.texture);
  const shots = [
    ...still.map(key => ({ key, after: 0 })),
    ...Array.from({ length: (3 - (still.length % 3)) % 3 }, () => null),
    ...moving.flatMap(key => [0, 1.3, 3.1].map(after => ({ key, after }))),
  ];
  const hands = sheetOf(shots.length + 1, 3);
  const now = state.colony.time;
  shots.forEach((shot, i) => {
    if (!shot) return hands.add('');
    const { key, after } = shot;
    const tool = Math.floor(i / 3) % 2 ? 2 : 0;
    Object.assign(player, { skin: key, tool, pitch: -0.2, slot: 0, hotbar: [{ tool }] });
    state.kit = { ...TOOLS[tool], width: TOOLS[tool].width ?? 0 };
    state.colony.time = now + after;
    draw();
    hands.add(`${SKINS[key].name}${after ? `, ${after} s later` : ''}`);
  });
  state.colony.time = now;
  delete player.skin;
  player.suit = 'hazard';
  draw();
  hands.add('No account, hazard yellow');

  // A crew in a row, a few metres ahead.
  const add = (a, b, k) => a.map((v, i) => v + b[i] * k);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = v => v.map(x => x / Math.hypot(...v));
  const right = cross(player.forward, player.p);
  const radius = view.radius ?? state.world?.radius ?? game.world.radius;
  const crowd = (list, away) => {
    state.players.length = 1;
    list.forEach((key, i) => {
      const side = (i - (list.length - 1) / 2) * 1.25;
      const p = unit(add(add(player.p, player.forward, away / radius), right, side / radius));
      state.players.push({
        ...player,
        ...{ id: 90 + i, name: ['Pat', 'Robin', 'Sam', 'Alex'][i], skin: key, dev: key === 'developer' },
        tester: key === 'quarryGrit', // To see that tag as well.
        ...{ p, forward: player.forward.map(v => -v), altitude: 0, tool: i, pitch: 0, vehicle: null },
      });
    });
    draw();
    draw();
  };
  Object.assign(player, { tool: null, pitch: 0.02 });
  const crew = sheetOf(4, 2);
  for (const [list, away] of [
    [['developer', 'superSenior', 'largeLegend'], 4.2],
    [['firehoseCoat', 'beltPlanet', 'haloRing'], 4.2],
    [['smallWarden', 'mediumWarden', 'largeLegend'], 6],
    [['quarryGrit', 'rideHomeGold', 'lostSock'], 9],
  ]) {
    crowd(list, away);
    crew.add(list.map(key => SKINS[key].name).join(', '), 2);
  }
  state.players.length = 1;
  return { '-hands': hands.done(), '-crew': crew.done() };
}, only);
for (const [name, jpeg] of Object.entries(inWorld)) await save(name, jpeg);

await browser.close();
server.close();
if (errors.length) {
  console.log(errors.slice(0, 5).join('\n'));
  process.exitCode = 1;
}
