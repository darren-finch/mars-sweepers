// Photographs every building and the main places, always from the same spots, so
// two versions of the art can be compared.
//   npm run look -- --tag=before
//   npm run look -- --tag=after --only=gallery,factory
//   npm run look -- --tag=phone --only=colony --mobile
//   npm run look -- --only=gallery --kinds=press,refinery --view=-0.8,0.5,0.7
// Pictures and draw counts go to tools/autopilot/out/look/<tag>/.
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { VEHICLES } from '../src/data/kit.js';
import { startServer } from './serve.js';

const { values: options } = parseArgs({
  options: {
    tag: { type: 'string', default: 'now' },
    only: { type: 'string' },
    kinds: { type: 'string' },
    view: { type: 'string', default: '0.62,0.42,0.78' },
    planet: { type: 'string', default: '0' },
    'no-kit': { type: 'boolean' },
    mobile: { type: 'boolean' },
  },
});
const out = fileURLToPath(new URL(`./autopilot/out/look/${options.tag}/`, import.meta.url));
const three = fileURLToPath(new URL('../node_modules/three/build/three.module.js', import.meta.url));
const wanted = name => !options.only || options.only.split(',').includes(name);

await mkdir(out, { recursive: true });
const server = await startServer(0);
const args = ['--enable-gpu'];
const browser = await chromium.launch({ channel: 'chrome', args }).catch(() => chromium.launch({ args }));
const page = await browser.newPage(
  options.mobile
    ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }
    : { viewport: { width: 1280, height: 720 } },
);
const errors = [];
page.on('pageerror', e => errors.push(e.stack || e.message));
page.on('console', m => m.type() === 'error' && errors.push(`${m.text()} ${m.location().url}`));
await page.route('https://cdn.jsdelivr.net/**', route =>
  route.fulfill({
    path: three,
    contentType: 'text/javascript',
    headers: { 'Access-Control-Allow-Origin': '*' },
  }),
);
if (options['no-kit']) await page.route('**/media/**', route => route.abort());

const stats = {};
async function shoot(name) {
  await page.evaluate(
    () =>
      new Promise(done => setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(done)), 250)),
  );
  stats[name] = await page.evaluate(async () => {
    const { ren } = await import('/src/render/renderer.js');
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
    const { calls, triangles } = ren.info.render;
    return { calls, triangles };
  });
  await page.screenshot({ path: path.join(out, `${name}.png`) });
}

// The same scene from a free camera, without the hand or helmet. Metres to the
// right of, above and ahead of the player.
async function photo(name, eye, target, fov = 45) {
  await page.evaluate(() => new Promise(done => setTimeout(done, 900)));
  const png = await page.evaluate(
    async ([eye, target, fov]) => {
      const T = await import('three');
      const { ren, scene, present } = await import('/src/render/renderer.js');
      const { state } = window.marsSweepers;
      await new Promise(done => requestAnimationFrame(done));
      const up = new T.Vector3().fromArray(state.P?.p ?? state.players[0].p);
      const front = new T.Vector3().fromArray(state.players[0].forward);
      const right = new T.Vector3().crossVectors(front, up);
      const root = scene.children.find(child => child.isGroup);
      const spot = ([x, y, z]) =>
        up
          .clone()
          .multiplyScalar(state.world.radius + y)
          .addScaledVector(right, x)
          .addScaledVector(front, z)
          .add(root.position);
      const camera = new T.PerspectiveCamera(fov, innerWidth / innerHeight, 0.1, 3000);
      camera.up.copy(up);
      camera.position.copy(spot(eye));
      camera.lookAt(spot(target));
      scene.add(camera);
      present(scene, camera);
      const url = ren.domElement.toDataURL('image/png');
      camera.removeFromParent();
      return url.split(',')[1];
    },
    [eye, target, fov],
  );
  await writeFile(path.join(out, `${name}.png`), Buffer.from(png, 'base64'));
}

// Rewrite the disposable save, then load it again.
const setup = (work, value) =>
  page.evaluate(
    async ([source, value]) => {
      const game = window.marsSweepers;
      const { loadGame, saveGame } = await import('/src/save/save.js');
      const lattice = await import('/src/world/lattice.js');
      const surface = await import('/src/world/surface.js');
      const scenery = await import('/src/data/scenery.js');
      await game.save();
      const id = game.state.worldId;
      const saved = await loadGame(id);
      const result = await new Function('return ' + source)()({ saved, lattice, surface, scenery, value });
      await saveGame(saved);
      await game.choose({ world: id });
      return result;
    },
    [work.toString(), value],
  );

// Stand at a spot in the depot's own axes, facing another.
const stand = (from, to, pitch = -0.05) =>
  setup(
    ({ saved, surface: { unit, mix, dot }, value: [from, to, pitch] }) => {
      const r = saved.world.radius;
      const at = ([x, z]) => unit([-x / r, z / r, 1]);
      const p = at(from);
      const [player] = saved.players;
      player.p = p;
      player.forward = unit(mix(at(to), p, 1, -dot(at(to), p)));
      player.pitch = pitch;
      player.vehicle = null;
      for (const v of saved.colony.vehicles) v.driver = null;
      saved.colony.time = 0;
      saved.colony.skyOffset = 0;
    },
    [from, to, pitch],
  );

try {
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => !!window.marsSweepers);
  await page.addStyleTag({ content: 'body > *:not(#view) { visibility: hidden !important; }' });
  await page.evaluate(
    size => window.marsSweepers.choose({ size, creative: true, name: 'Look', seed: 7 }),
    Number(options.planet),
  );

  if (wanted('gallery')) {
    const { png, wide } = await page.evaluate(
      async ([only, view]) => {
        const T = await import('three');
        const { ren } = await import('/src/render/renderer.js');
        const { factoryGeometry, factoryPaint } = await import('/src/render/factory-art.js');
        const { BUILDINGS } = await import('/src/data/factory.js');
        const kinds = only ?? Object.keys(BUILDINGS).filter(kind => kind !== 'hub' && kind !== 'earth');
        const [w, h, columns] = only ? [640, 560, Math.min(3, only.length)] : [420, 380, 5];
        const sheet = document.createElement('canvas');
        sheet.width = w * columns;
        sheet.height = h * Math.ceil(kinds.length / columns);
        const ctx = sheet.getContext('2d');
        const target = new T.WebGLRenderTarget(w, h, { colorSpace: T.SRGBColorSpace, samples: 4 });
        const paint = factoryPaint();
        const pixels = new Uint8Array(w * h * 4);
        const wide = [];
        kinds.forEach((kind, i) => {
          const scene = new T.Scene();
          scene.background = new T.Color(0xb98a6c);
          const sun = new T.DirectionalLight(0xffead0, 3);
          sun.position.set(-3, 5, 4);
          scene.add(sun, new T.HemisphereLight(0xffe6cf, 0x9a6048, 1.4));
          const geometry = factoryGeometry(kind, BUILDINGS[kind].tier, true);
          geometry.computeBoundingSphere();
          const { center, radius } = geometry.boundingSphere;
          // Nothing may stick out into the next cell or a walkway.
          const { position } = geometry.attributes;
          let reach = 0;
          for (let i = 0; i < position.count; i++)
            reach = Math.max(reach, Math.hypot(position.getX(i), position.getZ(i)));
          // A bridge stands on three cells, so its corners reach further.
          const allowed = kind === 'bridge' ? 1.5 : Math.max(BUILDINGS[kind].size / 2 + 0.25, 0.8);
          if (reach > allowed) wide.push(`${kind} reaches ${reach.toFixed(2)} m of ${allowed}`);
          scene.add(new T.Mesh(geometry, paint));
          const camera = new T.PerspectiveCamera(28, w / h, 0.1, 200);
          camera.position
            .set(...view)
            .normalize()
            .multiplyScalar(radius * 4.3)
            .add(center);
          camera.lookAt(center);
          ren.setRenderTarget(target);
          ren.render(scene, camera);
          ren.readRenderTargetPixels(target, 0, 0, w, h, pixels);
          const image = ctx.createImageData(w, h);
          for (let y = 0; y < h; y++)
            image.data.set(pixels.subarray(y * w * 4, (y + 1) * w * 4), (h - y - 1) * w * 4);
          const [x, y] = [(i % columns) * w, Math.floor(i / columns) * h];
          ctx.putImageData(image, x, y);
          ctx.fillStyle = '#2b1216';
          ctx.font = '600 20px sans-serif';
          const triangles = geometry.index.count / 3;
          ctx.fillText(`${BUILDINGS[kind].name} (${triangles})`, x + 12, y + 26);
          geometry.dispose();
        });
        ren.setRenderTarget(null);
        return { png: sheet.toDataURL('image/jpeg', 0.92).split(',')[1], wide };
      },
      [options.kinds?.split(','), options.view.split(',').map(Number)],
    );
    await writeFile(path.join(out, 'gallery.jpg'), Buffer.from(png, 'base64'));
    if (wide.length) console.log('Wider than the footprint:', wide.join('; '));
  }

  for (const [name, from, to, pitch] of [
    ['landfall', [-9, 25], [2, 6], 0.02],
    ['lab', [8, 21.5], [6.8, 14.2], 0],
    ['hall', [0.5, 6.4], [-1, -7], -0.02],
    ['shop', [2.2, -2.4], [6.4, -5], -0.02],
    ['yard', [-7, -17], [6, -10.5], 0.03],
  ]) {
    if (!wanted(name)) continue;
    await stand(from, to, pitch);
    await shoot(name);
    if (name === 'lab') await photo('lab-close', [2.6, 3, 0.5], [0, 1.6, 7]);
    if (name === 'yard') await photo('dish-close', [-3, 3.4, 5], [1.5, 2, 14]);
  }

  if (wanted('factory')) {
    // Clear a level patch of red plain and put one of everything on it.
    await setup(({ saved, lattice, surface: { unit, mix, dot } }) => {
      const { world, colony, players } = saved;
      const r = world.radius;
      const far = (a, b) => r * Math.acos(Math.min(1, dot(a, b)));
      const centre = id => unit(Array.from(world.centres.subarray(3 * id, 3 * id + 3)));
      const home = centre(world.sites[0].id);
      const large = [];
      for (let id = 0; id < world.count; id++) if (world.features[id] === 2) large.push(centre(id));
      let best, score;
      for (let id = 12; id < world.count; id++) {
        const p = centre(id);
        const away = far(p, home);
        if (away < 90 || away > 260 || world.biome[id] !== 1) continue;
        const clear = Math.min(...large.map(q => far(p, q)));
        if (!(clear < score)) (score = clear), (best = id);
      }
      const middle = centre(best);
      for (let id = 0; id < world.count; id++)
        if (world.remaining[id] && far(centre(id), middle) < 62) (world.remaining[id] = 0), colony.finished++;
      const cell = lattice.cellOf(world, best);
      const front = lattice.facing(world, cell, 0);
      players[0].p = unit(mix(middle, front, r, -20));
      players[0].forward = unit(mix(front, players[0].p, 1, -dot(front, players[0].p)));
      players[0].pitch = -0.1;
      players[0].owned = [0, 23];
      players[0].hotbar = [23, 0];
      players[0].slot = 0;
      players[0].tool = 23;
      colony.time = colony.skyOffset = 0;
      window.showroom = cell;
    });
    const refused = await page.evaluate(async () => {
      const game = window.marsSweepers;
      const { offsetCell } = await import('/src/world/lattice.js');
      const { BUILDINGS } = await import('/src/data/factory.js');
      const skip = ['hub', 'earth', 'belt', 'ramp', 'bridge', 'rocket'];
      const kinds = Object.keys(BUILDINGS).filter(kind => !skip.includes(kind));
      const wide = kinds.filter(kind => BUILDINGS[kind].size > 4);
      const rest = kinds.filter(kind => !wide.includes(kind));
      const { world } = game.state;
      const spots = [];
      // Rows across the view: small machines in front, the large works behind.
      const cell = (ahead, side) =>
        offsetCell(world, window.showroom, side < 0 ? [0, ahead, 0] : [0, ahead, 0]) && [ahead, side];
      const rows = [
        [rest.slice(0, 6), -9, 7],
        [rest.slice(6, 12), -1, 7],
        [rest.slice(12, 18), 7, 7],
        [rest.slice(18), 15, 7],
        [wide, 27, 11],
      ];
      for (const [list, ahead, gap] of rows)
        list.forEach((kind, i) =>
          spots.push([kind, ...cell(Math.abs(ahead), 0), ahead, (i - (list.length - 1) / 2) * gap]),
        );
      const { cellAt, cellPoint, facing } = await import('/src/world/lattice.js');
      const { cross, mix, unit } = await import('/src/world/surface.js');
      const origin = cellPoint(world, window.showroom);
      const front = facing(world, window.showroom, 0);
      const side = cross(front, origin);
      const failures = [];
      for (const [kind, , , ahead, across] of spots) {
        const p = unit(mix(mix(origin, front, world.radius, ahead), side, 1, across));
        await game
          .command({ type: 'build', kind, mk: BUILDINGS[kind].tier, cell: cellAt(world, p), rotation: 4 })
          .catch(e => failures.push(`${kind}: ${e.message}`));
      }
      // Give every machine something to chew on, by belt from its neighbour's crate.
      await game.equip(0);
      return failures;
    });
    if (refused.length) console.log('Not placed:', refused.join('; '));
    await setup(({ saved }) => {
      const wanted = {
        kiln: [{ red: 60 }],
        smelter: [{ iron: 60 }],
        press: [{ ingot: 60 }, {}],
        recycler: [{ salvage: 60 }],
        reclaimer: [{ brick: 60 }],
        spinner: [{ basalt: 60 }],
        assembler: [{ gear: 60 }, { wire: 60 }, { plate: 60 }],
        refinery: [{ glassSand: 60 }],
        melter: [{ frost: 60 }],
        electrolyzer: [{ water: 60 }],
        mixer: [{ brick: 60 }, { water: 60 }, { fiber: 60 }],
        fabricator: [{ circuit: 60 }, { hydrogen: 60 }, { frame: 60 }],
      };
      for (const b of saved.colony.buildings) if (wanted[b.kind]) b.input = wanted[b.kind];
      saved.players[0].modules = [];
      saved.players[0].tool = 0;
    });
    await shoot('factory');
    await photo('yard-left', [-15, 7, -2], [-6, 1.2, 14]);
    await photo('yard-right', [15, 7, 2], [5, 1.2, 17]);
    await photo('works', [4, 8, 24], [0, 1.5, 41], 58);
    await photo('small-close', [9, 2.6, 6.5], [6, 1.6, 15], 50);
  }

  if (wanted('robots')) {
    // A dock, a catcher and a small fleet on a red plain, left to work for a while.
    await setup(async ({ saved, lattice, surface: { unit, mix, dot } }) => {
      const { addRobot } = await import('/src/sim/robots.js');
      const { world, colony, players } = saved;
      const r = world.radius;
      const centre = id => unit(Array.from(world.centres.subarray(3 * id, 3 * id + 3)));
      const far = (a, b) => r * Math.acos(Math.min(1, dot(a, b)));
      const home = centre(world.sites[0].id);
      let best = -1;
      for (let id = 12; id < world.count && best < 0; id++) {
        const away = far(centre(id), home);
        if (away < 100 || away > 420 || world.biome[id] !== 1) continue;
        const around = [];
        for (let k = 0; k < world.count; k++) if (far(centre(k), centre(id)) < 32) around.push(k);
        if (around.every(k => world.biome[k] === 1 && world.features[k] !== 2)) best = id;
      }
      const middle = centre(best);
      for (let id = 0; id < world.count; id++)
        if (world.remaining[id] && far(centre(id), middle) < 17) (world.remaining[id] = 0), colony.finished++;
      const front = lattice.facing(world, lattice.cellOf(world, best), 0);
      const side = [0, 1, 2].map(
        k => front[(k + 1) % 3] * middle[(k + 2) % 3] - front[(k + 2) % 3] * middle[(k + 1) % 3],
      );
      const { regionAt } = await import('/src/world/grid.js');
      const put = (kind, mk, ahead, across) => {
        const p = unit(mix(mix(middle, front, r, ahead), side, 1, across));
        const cell = lattice.cellAt(world, p);
        const region = regionAt(world, ...p);
        colony.buildings.push({
          id: colony.nextId++,
          kind,
          mk,
          region,
          regions: [region],
          cell,
          cells: [cell],
          rotation: 3,
          input: [],
          output: {},
          cost: {},
          planned: false,
        });
      };
      put('dock', 1, 2, -5);
      put('hopper', 3, 3, 5);
      put('beacon', 1, -1, 0);
      put('fence', 3, 8, 0);
      colony.layoutVersion++;
      colony.level = 4;
      colony.satellites = 1;
      const state = { world, colony, players };
      for (const [kind, n] of [
        ['crumb', 8],
        ['mop', 2],
        ['orbital', 1],
      ])
        for (let i = 0; i < n; i++) addRobot(state, kind).at = best;
      players[0].p = unit(mix(middle, front, r, -14));
      players[0].forward = unit(mix(front, players[0].p, 1, -dot(front, players[0].p)));
      players[0].pitch = -0.08;
      colony.time = colony.skyOffset = 0;
    });
    await page.evaluate(() => new Promise(done => setTimeout(done, 6000)));
    await shoot('robots');
    await photo('robots-near', [-9, 4, 4], [-1, 0.5, 18], 55);
    await page.evaluate(() => new Promise(done => setTimeout(done, 12000)));
    await photo('robots-wide', [-20, 16, -4], [0, 0, 18], 60);
    for (const kind of ['crumb', 'mop', 'orbital']) {
      // Follow one of each kind.
      const spot = await page.evaluate(kind => {
        const { state } = window.marsSweepers;
        const scene = [...state.nearRobots.values()].filter(r => r.kind === kind);
        return scene.map(r => [r.job.type, r.at, r.note]);
      }, kind);
      console.log(kind, JSON.stringify(spot));
    }
    await page.evaluate(() => window.marsSweepers.orbit());
    await page.evaluate(() => new Promise(done => setTimeout(done, 6000)));
    await shoot('robots-orbit');
    await page.evaluate(() => window.marsSweepers.orbit());
    // The dock's own panel, then the shop's Robots tab, on a desktop and a phone.
    await page.addStyleTag({
      content: 'body > dialog[open]:not(#none) { visibility: visible !important; }',
    });
    await setup(({ saved, lattice, surface: { unit, mix, dot } }) => {
      const { world, colony, players } = saved;
      const dock = colony.buildings.find(b => b.kind === 'dock');
      const at = lattice.siteOf(world, dock);
      const front = lattice.facing(world, dock.cell, dock.rotation);
      const p = unit(mix(at, front, world.radius, 4.5));
      Object.assign(players[0], { p, forward: unit(mix(at, p, 1, -dot(at, p))), pitch: -0.12 });
      for (const kind of ['crumb', 'mop']) colony.advancements.push(kind);
      Object.assign(colony.hub, { brick: 900, red: 5000, salvage: 300, gear: 90, plate: 80, wire: 400 });
    });
    await page.waitForTimeout(1500);
    await page.keyboard.press('e');
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(out, 'panel-dock.png') });
    await page.keyboard.press('Escape');
    await stand([2.2, -2.4], [6.4, -5], -0.02);
    await page.waitForTimeout(1500);
    await page.keyboard.press('e');
    await page.waitForTimeout(700);
    await page.click('#shopPanel [data-tab="robots"]');
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(out, 'panel-robots.png') });
    await page.setViewportSize({ width: 390, height: 780 });
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(out, 'panel-robots-phone.png') });
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.keyboard.press('Escape');
  }

  if (wanted('border')) {
    // Where two kinds of dust meet, on foot and from above, for each pair of neighbours.
    for (const [a, b] of [
      [1, 2],
      [2, 3],
      [3, 4],
      [1, 5],
    ]) {
      const found = await setup(
        async ({ saved, surface: { unit, mix, dot }, value: [a, b] }) => {
          const { neighbours } = await import('/src/world/grid.js');
          const { world, players, colony } = saved;
          const centre = id => unit(Array.from(world.centres.subarray(3 * id, 3 * id + 3)));
          for (let id = 200; id < world.count; id++) {
            if (world.biome[id] !== a) continue;
            const next = neighbours(world, id).find(n => world.biome[n] === b);
            if (next == null || [id, next].some(n => world.features[n])) continue;
            const p = centre(id);
            Object.assign(players[0], { p, pitch: -0.35, vehicle: null });
            players[0].forward = unit(mix(centre(next), p, 1, -dot(centre(next), p)));
            colony.time = 0;
            const noon = Math.atan2(p[0], p[2]);
            colony.skyOffset = ((noon / (2 * Math.PI) + 1) % 1) * 600;
            return true;
          }
          return false;
        },
        [a, b],
      );
      if (!found) console.log(`${a} and ${b} never meet.`);
      else {
        await page.waitForTimeout(500);
        await shoot(`border-${a}${b}`);
        await photo(`border-${a}${b}-above`, [0, 34, -14], [0, 0, 8], 50);
      }
    }
  }

  if (wanted('hammer')) {
    // What the player sees with the hammer out: port signs, belts snapping to a port, power
    // lines to a planned pylon, and upgrade mode.
    await page.addStyleTag({ content: 'body.ui > *:not(#none) { visibility: visible !important; }' });
    const say = async (command, value) => {
      const problem = await page.evaluate(
        ([command, value]) =>
          window.marsSweepers.command({ type: command, ...value }).then(
            () => null,
            e => e.message,
          ),
        [command, value],
      );
      if (problem) console.log(command, problem);
    };
    await setup(({ saved, lattice, surface: { unit, dot } }) => {
      const { world, colony, players } = saved;
      const centre = id => unit(Array.from(world.centres.subarray(3 * id, 3 * id + 3)));
      const far = (a, b) => world.radius * Math.acos(Math.min(1, dot(a, b)));
      const home = centre(world.sites[0].id);
      const large = [];
      for (let id = 0; id < world.count; id++) if (world.features[id]) large.push(centre(id));
      let best,
        score = 0;
      for (let id = 12; id < world.count; id++) {
        const away = far(centre(id), home);
        if (away < 90 || away > 200 || world.biome[id] !== 1) continue;
        const clear = Math.min(...large.map(q => far(centre(id), q)));
        if (clear > score) (score = clear), (best = id);
      }
      for (let id = 0; id < world.count; id++)
        if (world.remaining[id] && far(centre(id), centre(best)) < 40)
          (world.remaining[id] = 0), colony.finished++;
      const cell = lattice.cellOf(world, best);
      Object.assign(players[0], { owned: [0, 23], hotbar: [23, 0], slot: 0, tool: 23 });
      players[0].p = centre(best);
      players[0].forward = lattice.facing(world, cell, 0);
      colony.time = colony.skyOffset = 0;
      sessionStorage.showroom = cell;
    });
    // Look from one spot at another, in metres ahead of and beside the middle.
    const aim = async (from, to, height = 0, sky = 0, tool = 23) => {
      await setup(
        ({ saved, lattice, surface: { unit, mix, dot, cross }, value: [from, to, height, sky, tool] }) => {
          const { world, players } = saved;
          const cell = Number(sessionStorage.showroom);
          const middle = lattice.cellPoint(world, cell);
          const front = lattice.facing(world, cell, 0);
          const side = cross(front, middle);
          const at = ([ahead, across]) => unit(mix(mix(middle, front, world.radius, ahead), side, 1, across));
          const [p, q] = [at(from), at(to)];
          const metres = Math.hypot(from[0] - to[0], from[1] - to[1]);
          players[0].p = p;
          players[0].forward = unit(mix(q, p, 1, -dot(q, p)));
          players[0].pitch = Math.atan2(height - 1.7 - metres ** 2 / (2 * world.radius), metres);
          players[0].altitude = players[0].velocity = 0;
          saved.colony.time = 0;
          saved.colony.skyOffset = sky;
          Object.assign(players[0], { owned: [0, 23, 26], hotbar: [tool, 0], slot: 0, tool });
        },
        [from, to, height, sky, tool],
      );
      await page.waitForTimeout(500);
    };
    const cellAt = spot =>
      page.evaluate(async ([ahead, across]) => {
        const { cellAt, cellPoint, facing } = await import('/src/world/lattice.js');
        const { cross, mix, unit } = await import('/src/world/surface.js');
        const { world } = window.marsSweepers.state;
        const cell = Number(sessionStorage.showroom);
        const middle = cellPoint(world, cell);
        const front = facing(world, cell, 0);
        return cellAt(
          world,
          unit(mix(mix(middle, front, world.radius, ahead), cross(front, middle), 1, across)),
        );
      }, spot);
    const ids = {};
    for (const [name, kind, spot, options] of [
      ['filter', 'filter', [0, 0], { filter: 'iron' }],
      ['priority', 'priority', [0, 6], {}],
      ['press', 'press', [8, -7], { recipe: 'panel2' }],
      ['assembler', 'assembler', [10, 4], {}],
      ['pylon', 'pylon', [-4, -12], {}],
      ['solar', 'solar', [-4, -16], {}],
      ['receiver', 'receiver', [18, -14], {}],
      ['launcher', 'launcher', [18, 12], {}],
      ['other', 'receiver', [-20, 20], {}],
      ['second', 'launcher', [-18, -6], {}],
      ['dock', 'dock', [-10, 14], {}],
      ['dock2', 'dock', [26, -2], {}],
    ]) {
      await say('build', {
        kind,
        mk: kind === 'assembler' ? 3 : 2,
        cell: await cellAt(spot),
        rotation: 0,
        ...options,
      });
      ids[name] = await page.evaluate(() => window.marsSweepers.state.colony.buildings.at(-1).id);
    }
    await say('configure', { target: ids.filter, filter: 'iron', lane: 1 });
    await say('configure', { target: ids.priority, lane: 2 });
    await say('configure', { target: ids.press, recipe: 'panel2' });
    await say('link', { target: ids.launcher, to: ids.receiver });
    await say('link', { target: ids.second, to: ids.receiver });
    await say('name', { target: ids.receiver, text: 'Iron <works>' });
    await page.evaluate(() => window.marsSweepers.visit('landfall'));
    await say('buyRobot', { kind: 'crumb', count: 10 });
    await say('dockWants', { dock: ids.dock, kind: 'crumb', count: 8 });
    await say('dockWants', { dock: ids.dock2, kind: 'crumb', count: 6 });
    await say('dockRank', { dock: ids.dock, rank: 2 });
    await page.evaluate(() => window.marsSweepers.step(25));
    const ui = on => page.evaluate(on => document.body.classList.toggle('ui', on), on);
    await ui(true);
    const scenes = [
      ['ports', [-6, 2], [3, 1], 0.6],
      ['press-slots', [3.5, -9], [8, -7], 1.8],
      ['assembler-slots', [4, 2], [10, 4], 2.2],
      ['filter-look', [3.5, -3], [0, 0], 1.2],
      ['priority-look', [3.5, 9], [0, 6], 1.2],
      ['launcher-look', [11, 9], [18, 12], 1.2],
      ['belt-left', [-3, -3], [0.4, -0.5], 0.5, ['v']],
      ['belt-right', [-3, 3], [0.4, 0.5], 0.5, ['v']],
      ['launcher-panel', [12, 9], [18, 12], 1.2, ['e']],
      ['overhead', [12, 9], [18, 12], 1.2, ['e', '#sitePanel [data-act="above"]']],
      [
        'overhead-pick',
        [12, 9],
        [18, 12],
        1.2,
        ['e', '#sitePanel [data-act="above"]', '#overhead .catches:not(.target)'],
      ],
      ['overhead-back', [12, 9], [18, 12], 1.2, ['e', '#sitePanel [data-act="above"]', 'Escape']],
      ['dock-panel', [-6, 11], [-10, 14], 1, ['e']],
      ['controller-hand', [-6, 11], [-10, 14], 1, [], 0, 26],
      ['controller', [-6, 11], [-10, 14], 1, ['rightClick'], 0, 26],
      ['controller-dock', [-6, 11], [-10, 14], 1, ['rightClick', '#robotController .c-docks button'], 0, 26],
      ['controller-turned', [-6, 11], [-10, 14], 1, ['rightClick', 'hold KeyE', 'hold Equal'], 0, 26],
      [
        'controller-buy',
        [-6, 11],
        [-10, 14],
        1,
        ['rightClick', '#robotController [data-tab="robots"]'],
        0,
        26,
      ],
      ['night', [-6, 2], [3, 1], 0.6, [], 300],
      ['night-vision', [-6, 2], [3, 1], 0.6, ['n'], 300],
      ['upgrade', [1, -7], [8, -7], 1.4, ['t']],
      [
        'pylon-ghost',
        [-9, -40],
        [-9, -21],
        0,
        [
          'b',
          '#builder [data-tab="Power"]',
          '#builder [data-card="pylon"]',
          '#builder [data-action="start"]',
        ],
      ],
    ];
    const few = options.kinds?.split(',');
    for (const [name, from, to, height, keys = [], sky = 0, tool = 23] of scenes) {
      if (few && !few.includes(name)) continue;
      await aim(from, to, height, sky, tool);
      for (const key of keys) {
        if (key.startsWith('#'))
          await page.click(key).catch(e => console.log(name, e.message.split('\n')[0]));
        else if (key === 'rightClick') await page.mouse.click(640, 360, { button: 'right' });
        else if (key.startsWith('hold ')) {
          await page.keyboard.down(key.slice(5));
          await page.waitForTimeout(700);
          await page.keyboard.up(key.slice(5));
        } else await page.keyboard.press(key);
        await page.waitForTimeout(300);
      }
      await page.waitForTimeout(300);
      await shoot(`hammer-${name}`);
    }
    if (!few || few.includes('banner')) {
      await page.keyboard.press('Escape');
      await page.evaluate(async () => {
        const { createMilestones } = await import('/src/ui/milestones.js');
        const { ACHIEVEMENTS } = await import('/src/data/achievements.js');
        const shown = createMilestones({ cue() {}, assigned() {} });
        const { key, name } = ACHIEVEMENTS[3];
        shown.add([{ type: 'achieved', kind: 'achievement', key, name, size: 1 }]);
      });
      await page.waitForTimeout(400);
      await shoot('hammer-banner');
    }
    await ui(false);
  }

  if (wanted('power')) {
    // A small powered works: panels, a battery, masts, and a launcher pair at work.
    await setup(async ({ saved, lattice, surface: { unit, mix, dot } }) => {
      const { world, colony, players } = saved;
      const r = world.radius;
      const centre = id => unit(Array.from(world.centres.subarray(3 * id, 3 * id + 3)));
      const far = (a, b) => r * Math.acos(Math.min(1, dot(a, b)));
      const home = centre(world.sites[0].id);
      let best = -1,
        rocks = Infinity;
      for (let id = 12; id < world.count; id += 5) {
        const away = far(centre(id), home);
        if (away < 100 || away > 300 || world.biome[id] !== 1) continue;
        let n = 0;
        for (let k = 0; k < world.count; k++)
          if (world.features[k] === 2 && far(centre(k), centre(id)) < 40) n++;
        if (n < rocks) (rocks = n), (best = id);
      }
      const middle = centre(best);
      for (let id = 0; id < world.count; id++)
        if (world.remaining[id] && far(centre(id), middle) < 40) (world.remaining[id] = 0), colony.finished++;
      const front = lattice.facing(world, lattice.cellOf(world, best), 0);
      const side = [0, 1, 2].map(
        k => front[(k + 1) % 3] * middle[(k + 2) % 3] - front[(k + 2) % 3] * middle[(k + 1) % 3],
      );
      const put = (kind, mk, ahead, across, extra) => {
        const p = unit(mix(mix(middle, front, r, ahead), side, 1, across));
        const cell = lattice.cellAt(world, p);
        const region = lattice.regionOf(world, cell);
        const b = {
          id: colony.nextId++,
          kind,
          mk,
          region,
          regions: [region],
          cell,
          cells: [cell],
          rotation: 3,
        };
        colony.buildings.push(Object.assign(b, { input: [], output: {}, cost: {}, planned: false }, extra));
        return b;
      };
      for (let i = 0; i < 5; i++) put('solar', 2, 1, -9 + 2.4 * i);
      put('array', 4, 6, -9);
      put('array', 5, 6, -4);
      put('battery', 4, 6, 1, { charge: 6 });
      put('smelter', 2, 7, 13, { input: [{ iron: 60 }] });
      put('pylon', 2, 2.5, 4);
      put('pylon', 2, 24, 9);
      put('tower', 4, 24, -12);
      put('tower', 4, 330, -30);
      const near = put('receiver', 2, 14, -13);
      const distant = put('receiver', 2, 420, 60);
      put('launcher', 5, 12, 6, { output: { plate: 1600 }, link: distant.id, rotation: 3 });
      put('launcher', 2, 32, 4, { output: { gear: 200 }, link: near.id });
      colony.layoutVersion++;
      Object.assign(players[0], { p: unit(mix(middle, front, r, -12)), pitch: -0.02 });
      players[0].forward = unit(mix(front, players[0].p, 1, -dot(front, players[0].p)));
      colony.time = colony.skyOffset = 0;
    });
    await page.evaluate(() => new Promise(done => setTimeout(done, 2500)));
    await shoot('power');
    await photo('power-high', [-24, 15, 2], [-2, 2, 24], 58);
    // What the game draws while someone looks at the smelter, and then at a pylon.
    for (const kind of ['smelter', 'pylon']) {
      await page.evaluate(async kind => {
        const { state, view, freeze } = window.marsSweepers;
        freeze(true);
        await new Promise(done => setTimeout(done, 300));
        view.showGrid(state.colony.buildings.find(b => b.kind === kind).id);
        view.draw(state, false, {});
      }, kind);
      await photo(`power-feeds-${kind}`, [-24, 15, 2], [-2, 2, 24], 58);
    }
    await page.evaluate(() => window.marsSweepers.freeze(false));
    await photo('launcher-close', [11, 3.4, 17], [6, 1.8, 24], 48);
    await page.evaluate(() => window.marsSweepers.orbit());
    await page.evaluate(() => new Promise(done => setTimeout(done, 5000)));
    await shoot('power-orbit');
    await page.evaluate(() => window.marsSweepers.orbit());
    await page.addStyleTag({
      content: 'body > dialog[open]:not(#none) { visibility: visible !important; }',
    });
    for (const [kind, n] of [
      ['launcher', 0],
      ['battery', 0],
      ['array', 0],
      ['receiver', 0],
    ]) {
      await setup(
        ({ saved, lattice, surface: { unit, mix, dot }, value: [kind, n] }) => {
          const { world, colony, players } = saved;
          const b = colony.buildings.filter(row => row.kind === kind)[n];
          const at = lattice.siteOf(world, b);
          const front = lattice.facing(world, b.cell, b.rotation);
          const p = unit(mix(at, front, world.radius, 3.9));
          Object.assign(players[0], { p, forward: unit(mix(at, p, 1, -dot(at, p))), pitch: -0.12 });
        },
        [kind, n],
      );
      await page.waitForTimeout(1500);
      await page.keyboard.press('e');
      await page.waitForTimeout(700);
      await page.screenshot({ path: path.join(out, `panel-${kind}.png`) });
      await page.keyboard.press('Escape');
    }
    await setup(({ saved }) => {
      const [player] = saved.players;
      player.owned = [0, 24];
      player.hotbar = [24, 0];
      player.slot = 0;
      player.tool = 24;
    });
    await page.waitForTimeout(1200);
    await page.mouse.click(640, 360, { button: 'right' });
    await page.waitForTimeout(500);
    await page.click('#monitorPanel [data-tab="power"]').catch(() => console.log('No Power tab'));
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(out, 'panel-power.png') });
    await page.keyboard.press('Escape');
  }

  if (wanted('ruin')) {
    for (const [index, name] of [
      [1, 'westgate'],
      [2, 'eastreach'],
      [3, 'vault'],
      [4, 'supply-drop'],
    ]) {
      await setup(({ saved, surface: { unit, mix, dot }, value }) => {
        const { world, players, colony } = saved;
        const site = world.sites[value];
        const centre = id => unit(Array.from(world.centres.subarray(3 * id, 3 * id + 3)));
        const middle = centre(site.id);
        for (const id of site.regions ?? []) world.remaining[id] = 0;
        const north = Math.abs(middle[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0];
        const ahead = unit(mix(north, middle, 1, -dot(north, middle)));
        const p = unit(mix(middle, ahead, world.radius, value === 4 ? -10 : -24));
        players[0].p = p;
        players[0].forward = unit(mix(middle, p, 1, -dot(middle, p)));
        players[0].pitch = 0.03;
        // Bring the sun round to this side of the planet.
        colony.time = 0;
        colony.skyOffset = [0, 540, 180, 0, 360][value];
      }, index);
      await shoot(name);
      const ahead = index === 4 ? 10 : 24;
      await photo(`${name}-close`, [-7, 4.6, ahead + 13], [0, 1.7, ahead], 48);
    }
  }

  if (wanted('vehicles')) {
    for (const [kind, mk] of [
      ['scuttle', 1],
      ['dash', 2],
      ['quad', 2],
      ['roller', 3],
      ['plow', 3],
      ['hauler', 4],
      ['crab', 4],
      ['skimmer', 5],
      ['titan', 5],
    ]) {
      if (options.kinds && !options.kinds.split(',').includes(kind)) continue;
      await stand([0, 34], [0, 0], -0.12);
      await setup(
        ({ saved, surface: { unit }, value: [kind, mk, beside] }) => {
          const [player] = saved.players;
          const { p, forward } = player;
          // Beside it, or they would start on its roof and could not climb in.
          player.p = unit([p[0] + beside / saved.world.radius, p[1], p[2]]);
          player.altitude = player.velocity = 0;
          saved.colony.vehicles = [{ kind, id: 1, mk, driver: null, tank: 0, cargo: {}, p, forward }];
        },
        [kind, mk, VEHICLES[kind].size + 0.8],
      );
      await page.evaluate(() => window.marsSweepers.command({ type: 'drive', vehicle: 1 }));
      await shoot(kind);
      await photo(
        `${kind}-side`,
        kind === 'scuttle' ? [3.4, 2.4, 3.6] : kind === 'titan' ? [17, 9, 17] : [8, 5, 8],
        [0, 1.2, 0],
      );
    }
  }

  if (wanted('colony')) {
    await page.addStyleTag({ content: 'body.ui > *:not(#none) { visibility: visible !important; }' });
    const ui = on => page.evaluate(on => document.body.classList.toggle('ui', on), on);
    // Clear a base, stand somewhere in its own metres and look somewhere else.
    const visit = (site, from, to, pitch = 0, extra = {}) =>
      setup(
        async ({ saved, surface: { unit, mix, dot }, value: { site, from, to, pitch, extra } }) => {
          const { baseFrame } = await import('/src/world/bases.js');
          const { world, players, colony } = saved;
          for (const id of world.sites[site].regions ?? [])
            if (world.remaining[id]) (world.remaining[id] = 0), colony.finished++;
          const { up, north, west } = baseFrame(world, site);
          const at = ([x, z]) => unit(mix(mix(up, west, world.radius, x), north, 1, z));
          const p = at(from);
          Object.assign(players[0], {
            p,
            forward: unit(mix(at(to), p, 1, -dot(at(to), p))),
            pitch,
            vehicle: null,
          });
          for (const v of colony.vehicles) v.driver = null;
          colony.time = 0;
          colony.skyOffset = [0, 540, 180, 0][site];
          Object.assign(colony, extra);
        },
        { site, from, to, pitch, extra },
      );
    for (const [site, name] of [
      [1, 'westgate'],
      [2, 'eastreach'],
      [3, 'vault'],
    ]) {
      await visit(site, [6, 26], [0, 0], 0.02);
      await visit(site, [6, 26], [0, 0], 0.02);
      await shoot(`${name}-out`);
      await visit(site, [0, 4.4], [0, -5], -0.04);
      await shoot(`${name}-in`);
    }
    await ui(true);
    await visit(1, [0, -0.6], [0, -5], -0.1);
    await page.waitForTimeout(800);
    await page.screenshot({ path: path.join(out, 'hud-base.png') });
    await page.keyboard.press('e');
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(out, 'panel-transit.png') });
    await page.click('#transitPanel article button').catch(e => console.log('No ride', e.message));
    await page.waitForTimeout(3000);
    await page.screenshot({ path: path.join(out, 'ride.png') });
    await page.waitForTimeout(39000);
    await page.screenshot({ path: path.join(out, 'ride-end.png') });
    await page.keyboard.press('j');
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(out, 'panel-records.png') });
    for (const tab of ['recordings', 'statistics']) {
      await page.click(`#recordsPanel [data-tab="${tab}"]`);
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(out, `panel-${tab}.png`) });
    }
    await page.keyboard.press('Escape');
    await ui(false);
    await stand([-9, 25], [2, 6], -0.02);
    await setup(({ saved }) => {
      const [player] = saved.players;
      Object.assign(player, { owned: [0, 25], hotbar: [25, 0], slot: 0, tool: 25, readyAt: {} });
    });
    await page.waitForTimeout(700);
    await shoot('strike-aim');
    await page.evaluate(() => window.marsSweepers.step(0.1, { sweep: true }));
    await page.waitForTimeout(500);
    await shoot('strike');
  }

  if (wanted('rocket')) {
    await setup(async ({ saved, lattice, surface: { unit, mix, dot } }) => {
      const { baseFrame } = await import('/src/world/bases.js');
      const { world, colony, players } = saved;
      for (const id of world.sites[3].regions) world.remaining[id] = 0;
      const { up, north, west } = baseFrame(world, 3);
      const at = (x, z) => unit(mix(mix(up, west, world.radius, x), north, 1, z));
      const cell = lattice.cellAt(world, at(-14, 34));
      const region = lattice.regionOf(world, cell);
      for (let id = 0; id < world.count; id++)
        if (
          world.remaining[id] &&
          dot(at(-14, 34), unit(Array.from(world.centres.subarray(3 * id, 3 * id + 3)))) >
            1 - (60 / world.radius) ** 2 / 2
        )
          world.remaining[id] = 0;
      colony.buildings.push({
        id: colony.nextId++,
        kind: 'rocket',
        mk: 5,
        region,
        regions: [region],
        cell,
        cells: [cell],
        rotation: 0,
        input: [{}, {}, {}, {}],
        output: { satellite: 1 },
        cost: {},
        planned: false,
      });
      colony.layoutVersion++;
      const p = at(-14, 12);
      Object.assign(players[0], {
        p,
        forward: unit(mix(at(-14, 34), p, 1, -dot(at(-14, 34), p))),
        pitch: 0.2,
        vehicle: null,
      });
      colony.time = 0;
    });
    for (const [name, wait] of [
      ['rocket-1', 1000],
      ['rocket-2', 1600],
      ['rocket-3', 1500],
    ]) {
      await page.waitForTimeout(wait);
      await shoot(name);
    }
  }

  if (wanted('awards')) {
    const style = 'body.ui > *:not(#none) { visibility: visible !important; }';
    await page.addStyleTag({ content: style });
    await setup(({ saved }) => {
      const { colony, players } = saved;
      Object.assign(colony, { creative: false, level: 1, paint: 'foundry' });
      colony.earned = { ratio: 1, boom: 1, firstSweep: 1, cleanSlate: 1, ten: 1, brick: 1, foundry: 1 };
      colony.tally = { swept: 900, bombs: 3 };
      const tank = 0;
      Object.assign(players[0], {
        ...{ suit: 'hazard', earned: { boom: 1 }, been: {}, feature: null, modules: [], tank },
        ...{ owned: [0, 1, 7], hotbar: [7, 1, 0], slot: 0, tool: 7 },
      });
      colony.time = 0;
    });
    await stand([-4, 26], [0, 6], 0.04);
    await page.evaluate(() => document.body.classList.add('ui'));
    await page.waitForTimeout(2500);
    await page.screenshot({ path: path.join(out, 'hud-awards.png') });
    await page.evaluate(() =>
      window.marsSweepers.announce([
        { type: 'achieved', kind: 'achievement', key: 'boom', name: 'Boom', salvage: 50 },
      ]),
    );
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(out, 'award.png') });
    await page.keyboard.press('j');
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(out, 'panel-awards.png') });
    await page.click('#recordsPanel [data-tab="colours"]');
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(out, 'panel-colours.png') });
    await page.click('#recordsPanel section button:enabled');
    await page.waitForTimeout(600);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(out, 'suit-standard.png') });
    await page.evaluate(() => document.body.classList.remove('ui'));
  }

  if (wanted('orbit')) {
    await stand([-9, 25], [2, 6]);
    await page.evaluate(() => window.marsSweepers.orbit());
    await shoot('orbit');
  }
} finally {
  await writeFile(path.join(out, 'stats.json'), JSON.stringify(stats, null, 2));
  console.table(stats);
  for (const error of errors.slice(0, 8)) console.error(error);
  await browser.close();
  server.close();
}
if (errors.length) process.exitCode = 1;
