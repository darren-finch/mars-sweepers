// Every tool in the gloves of a whole contractor is photographed close up with --grips.
// Films how the contractor moves, as strips of pictures: each row is one action, and time
// runs to the right. Also films the tools in first person. Time is made by hand, so two
// runs of the same code give the same strips.
//   npm run motion
//   npm run motion -- --out=after --only=walk,broom --hands=0,2,8
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { startServer } from './serve.js';

const { values: options } = parseArgs({
  options: {
    out: { type: 'string', default: 'motion' },
    only: { type: 'string' },
    hands: { type: 'string', default: '0,2,7,8,9,12' },
    skin: { type: 'string' },
    grips: { type: 'string' }, // 'all', or tool numbers.
  },
});
const out = fileURLToPath(new URL('./autopilot/out/look/', import.meta.url));
const three = fileURLToPath(new URL('../node_modules/three/build/three.module.js', import.meta.url));
await mkdir(out, { recursive: true });
const server = await startServer(0);
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] });
const errors = [];
async function open() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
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
  await page
    .waitForFunction(() => !!window.marsSweepers, null, { timeout: 12000 })
    .catch(() => {
      console.error(errors.join('\n'));
      process.exit(1);
    });
  return page;
}
async function save(name, jpeg) {
  const file = path.join(out, `${options.out}${name}.jpg`);
  await writeFile(file, Buffer.from(jpeg, 'base64'));
  console.log(file);
}

/* ---------- From outside ---------- */

async function bodies() {
  const page = await open();
  const { jpeg, facts } = await page.evaluate(
    async ({ only, skin }) => {
      const T = await import('three');
      const { ren, scene: world } = await import('/src/render/renderer.js');
      const { contractorFigure, jetFlames } = await import('/src/render/cast.js');
      const { pose } = await import('/src/render/pose.js');
      const { wearing } = await import('/src/render/suits.js');
      const { LANDING } = await import('/src/data/landing.js');
      window.marsSweepers.freeze(true);
      await new Promise(done => setTimeout(done, 300));

      // How well a tool is held: the widest gap at a wrist, the sharpest bend of one, the most a
      // forearm turns in one picture, how near the tool comes to the helmet, and how far the
      // breaker is from level.
      const turned = new T.Quaternion();
      const [at, to] = [new T.Vector3(), new T.Vector3()];
      function check(tool, figure, hand, seen) {
        for (const side of ['L', 'R']) {
          const hold = tool.holds[side];
          if (!hold || tool.gloves[side].visible === false) {
            delete seen[side];
            continue;
          }
          const arm = figure.joints[`foreArm${side}`];
          arm.localToWorld(at.set(0, -0.215, 0));
          seen.off = Math.max(seen.off, at.distanceTo(hand.localToWorld(to.copy(hold.wrist))));
          arm.getWorldQuaternion(turned);
          at.set(0, 1, 0).applyQuaternion(turned);
          to.copy(hold.arm).applyQuaternion(hand.quaternion);
          const bend = `bend${side}`;
          seen[bend] = Math.max(seen[bend] ?? 0, (at.angleTo(to) * 180) / Math.PI);
          seen[`way${side}`] = at
            .toArray()
            .map(n => n.toFixed(2))
            .join(' ');
          // How far in front of the line from the shoulder to the wrist the elbow is.
          const upper = figure.joints[`upperArm${side}`];
          const chest = figure.joints.torso;
          const [a, b, c] = [
            upper.localToWorld(new T.Vector3()),
            arm.localToWorld(new T.Vector3()),
            hand.localToWorld(hold.wrist.clone()),
          ].map(v => chest.worldToLocal(v));
          const line = c.clone().sub(a).normalize();
          const off = b.sub(a);
          off.addScaledVector(line, -off.dot(line));
          seen.elbow = Math.max(seen.elbow ?? -9, off.z);
          const last = (seen[side] ??= turned.clone());
          seen.turn = Math.max(seen.turn, (last.angleTo(turned) * 180) / Math.PI);
          last.copy(turned);
        }
        const helmet = figure.joints.head.localToWorld(new T.Vector3(0, 0.19, 0));
        hand.worldToLocal(helmet);
        tool.traverse(part => {
          if (!part.isMesh || tool.level) return;
          const { position } = part.geometry.attributes;
          for (let i = 0; i < position.count; i += 7)
            seen.head = Math.min(seen.head, at.fromBufferAttribute(position, i).distanceTo(helmet));
        });
        if (tool.level) {
          tool.level.getWorldQuaternion(turned);
          seen.tilt = Math.max(
            seen.tilt,
            (Math.acos(Math.min(1, at.set(0, 1, 0).applyQuaternion(turned).y)) * 180) / Math.PI,
          );
        }
      }
      const said = ({ off, bendL = 0, bendR = 0, turn, head, tilt, wayR, wayL, elbow }) =>
        `wrist gap ${off.toFixed(3)} m, bend ${bendR.toFixed(0)}° and ${bendL.toFixed(0)}°, most turn ${turn.toFixed(0)}°, helmet ${head.toFixed(2)} m, tilt ${tilt.toFixed(1)}°, elbow ahead ${elbow.toFixed(2)}, forearms from ${wayR} and ${wayL}`;

      const hop = t => Math.max(0, LANDING.jump * t - (LANDING.gravity * t * t) / 2);
      const long = (2 * LANDING.jump) / LANDING.gravity;
      // [ahead, left] in m/s, turning in rad/s, and what the player is doing.
      const ACTIONS = {
        idle: { every: 0.5 },
        walk: { v: [4.5, 0] },
        run: { v: [7.5, 0] },
        back: { v: [-4.5, 0] },
        strafe: { v: [0, 4.5] },
        turn: { turn: 2.5 },
        start: { v: t => [t < 0.3 || t > 1 ? 0 : 7.5, 0], warm: 0, every: 0.12 },
        brush: { tool: 0, sweeping: true },
        brushwalk: { tool: 0, sweeping: true, v: [4.5, 0] },
        broomcarry: { tool: 2, v: [4.5, 0] },
        broom: { tool: 2, sweeping: true, every: 0.1 },
        broomwalk: { tool: 2, sweeping: true, v: [4.5, 0] },
        vac: { tool: 7, sweeping: true, every: 0.14 },
        vaccarry: { tool: 7, v: [4.5, 0] },
        pick: { tool: 8, sweeping: true, every: 0.09 },
        breaker: { tool: 9, sweeping: true },
        hammer: { tool: 23 },
        swap: {
          tool: t => [null, 8, 7, 0, 8, 9, 23, 2, 8][Math.min(8, Math.floor((t + 0.5) / 0.6))],
          warm: 0.5,
          every: 0.5,
        },
        crouch: { crouching: true },
        crouchwalk: { crouching: true, v: [2.2, 0], every: 0.12 },
        crouchback: { crouching: true, v: [-2.2, 1], every: 0.12 },
        crouchbroom: { crouching: true, tool: 2, sweeping: true, every: 0.1 },
        crouchpick: { crouching: true, tool: 8 },
        duck: { crouching: t => t > 0.1 && t < 0.7, warm: 0, every: 0.12 },
        jump: { v: [4.5, 0], high: t => hop(t - 0.2), every: 0.26, warm: 0.5 },
        land: { high: t => hop(t + long - 0.25), warm: 0, every: 0.07 },
        hover: { high: () => 2, hovering: true, jets: true, v: [2, 0], every: 0.2 },
      };
      const wanted = Object.entries(ACTIONS).filter(([name]) => !only || only.includes(name));
      const COLUMNS = 10;
      const [w, h] = [200, 220];
      const sheet = document.createElement('canvas');
      sheet.width = w * COLUMNS;
      sheet.height = h * wanted.length;
      const ctx = sheet.getContext('2d');
      ren.setPixelRatio(1);
      ren.setSize(w, h, false);
      const facts = [];
      const STEP = 1 / 60;
      let clock = 1000;
      performance.now = () => clock * 1000;

      wanted.forEach(([name, action], row) => {
        const { every = 0.07, warm = 1.5, high = () => 0, turn = 0, jets = false } = action;
        const scene = new T.Scene();
        scene.background = new T.Color(row % 2 ? 0x77726e : 0x6c6763);
        scene.environment = world.environment;
        const sun = new T.DirectionalLight(0xffe6c8, 3.2);
        sun.position.set(3, 5, 2);
        scene.add(sun, new T.HemisphereLight(0xffe9d2, 0x7d5a4a, 1.6));
        // Metre marks that go by under the feet show whether a boot slides.
        const floor = new T.GridHelper(40, 80, 0xb4481f, 0x8f8a84);
        scene.add(floor);
        const figure = wearing(skin, () => contractorFigure({ jets }));
        const hand = new T.Group();
        const flames = jets ? jetFlames() : null;
        if (flames) figure.joints.torso.add(flames);
        const whole = new T.Group();
        whole.add(figure, hand);
        scene.add(whole);
        const member = { outfit: skin, whole, figure, hand, flames, tools: new Map() };
        Object.assign(member, { speed: 0, altitude: 0, going: [0, 0], turning: 0, rising: 0 });
        const player = { id: 1, pitch: -0.1, tool: null, modules: [], ...action };
        if (player.sweeping) player.pitch = -0.5;
        player.burning = player.hovering;
        const camera = new T.PerspectiveCamera(24, w / h, 0.1, 60);
        let longest = 0,
          lowest = 0,
          hips = [9, 0];
        const seen = { off: 0, turn: 0, head: 9, tilt: 0 };
        const box = new T.Box3();
        const boots = ['shinL', 'shinR'].map(joint => figure.joints[joint]);
        const sole = new T.Vector3();
        const was = [null, null];
        const frames = Math.round((warm + every * (COLUMNS - 1)) / STEP);
        const shots = Array.from({ length: COLUMNS }, (_, i) => Math.round((warm + i * every) / STEP));
        for (let n = 0; n <= frames; n++) {
          const t = n * STEP - warm;
          const [ahead, left] = typeof action.v === 'function' ? action.v(t) : (action.v ?? [0, 0]);
          const before = member.altitude;
          member.altitude = high(t);
          member.rising = n ? (member.altitude - before) / STEP : 0;
          member.going = [ahead, left];
          member.turning = turn;
          member.speed = Math.hypot(ahead, left);
          clock += STEP;
          whole.position.y = member.altitude;
          floor.position.z -= ahead * STEP;
          floor.position.x -= left * STEP;
          for (const axis of ['x', 'z']) floor.position[axis] %= 0.5;
          for (const key of ['crouching', 'tool'])
            if (typeof action[key] === 'function') player[key] = action[key](t);
          pose(member, player, clock);
          whole.updateMatrixWorld(true);
          if (t > 0 && !member.altitude) {
            const y = figure.joints.hips.position.y;
            hips.splice(0, 2, Math.min(hips[0], y), Math.max(hips[1], y));
          }
          boots.forEach((boot, i) => {
            sole.set(0, -0.476, 0.03).applyMatrix4(boot.matrixWorld);
            const now = [sole.x, sole.y - member.altitude, sole.z];
            if (!member.altitude) lowest = Math.min(lowest, now[1]);
            // How fast a boot that is down moves over the ground.
            if (was[i] && now[1] < 0.03 && was[i][1] < 0.03 && !member.altitude)
              longest = Math.max(
                longest,
                Math.hypot((now[0] - was[i][0]) / STEP + left, (now[2] - was[i][2]) / STEP + ahead),
              );
            was[i] = now;
          });
          const tool = [...member.tools.values()].find(({ visible }) => visible);
          if (tool && t > -0.5) check(tool, figure, hand, seen);
          const column = shots.indexOf(n);
          if (column < 0) continue;
          const wide = (member.tools.size && player.tool !== 0 && player.tool !== 8 ? 1.45 : 1) * 1.15;
          const middle = new T.Vector3(0, 0.95 + member.altitude, wide > 1.3 ? 0.55 : 0.1);
          camera.position.copy(middle).add(new T.Vector3(4.6 * wide, 1.1 * wide, 2.6 * wide));
          camera.lookAt(middle);
          ren.render(scene, camera);
          ctx.drawImage(ren.domElement, column * w, row * h, w, h);
        }
        box.setFromObject(figure);
        ctx.fillStyle = '#fff';
        ctx.font = '600 15px sans-serif';
        ctx.fillText(name, 8, row * h + 18);
        facts.push(
          `${name}: lowest sole ${lowest.toFixed(3)} m, fastest slide ${longest.toFixed(1)} m/s, hips ${hips.map(y => y.toFixed(2)).join(' to ')}` +
            (member.tools.size ? ` | ${said(seen)}` : ''),
        );
        whole.traverse(part => part.geometry?.dispose());
      });
      return { jpeg: sheet.toDataURL('image/jpeg', 0.9).split(',')[1], facts };
    },
    { only: options.only?.split(','), skin: options.skin },
  );
  await save('-bodies', jpeg);
  console.log(facts.join('\n'));
  await page.close();
}

/* ---------- Every grip, close up ---------- */

async function grips() {
  const page = await open();
  const jpeg = await page.evaluate(async ids => {
    const T = await import('three');
    const { ren, scene: world } = await import('/src/render/renderer.js');
    const { contractorFigure } = await import('/src/render/cast.js');
    const { pose } = await import('/src/render/pose.js');
    const { TOOLS, HAMMER } = await import('/src/data/kit.js');
    window.marsSweepers.freeze(true);
    await new Promise(done => setTimeout(done, 300));
    const all = ids === 'all' ? [...TOOLS.keys()] : ids.split(',').map(Number);
    // Carried and at work, then the right fist and the left from two sides each.
    const VIEWS = [
      [false, -0.7, 0.35],
      [true, 1.1, 0.25],
      [true, -2.3, 0.3],
      [true, -1, 0.2, 'R'],
      [true, 0.4, 0.9, 'R'],
      [true, 1.3, 0.2, 'L'],
      [true, 0.3, 0.9, 'L'],
    ];
    const [w, h] = [380, 320];
    const sheet = document.createElement('canvas');
    sheet.width = w * VIEWS.length;
    sheet.height = h * all.length;
    const ctx = sheet.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.font = '600 15px sans-serif';
    ren.setPixelRatio(1);
    ren.setSize(w, h, false);
    let clock = 1000;
    performance.now = () => clock * 1000;
    all.forEach((id, row) => {
      const scene = new T.Scene();
      scene.background = new T.Color(row % 2 ? 0x77726e : 0x6c6763);
      scene.environment = world.environment;
      const sun = new T.DirectionalLight(0xffe6c8, 3.2);
      sun.position.set(3, 5, 2);
      scene.add(
        sun,
        new T.HemisphereLight(0xffe9d2, 0x7d5a4a, 1.6),
        new T.GridHelper(12, 24, 0xb4481f, 0x8f8a84),
      );
      const figure = contractorFigure();
      const hand = new T.Group();
      const whole = new T.Group().add(figure, hand);
      scene.add(whole);
      const member = { whole, figure, hand, tools: new Map(), speed: 0, altitude: 0, going: [0, 0] };
      const player = { id: 1, pitch: -0.3, tool: id, modules: [] };
      const camera = new T.PerspectiveCamera(24, w / h, 0.1, 60);
      VIEWS.forEach(([sweeping, angle, up, side], column) => {
        if (!column || sweeping !== VIEWS[column - 1][0]) {
          player.sweeping = sweeping;
          for (let n = 0; n < 75; n++) {
            clock += 1 / 60;
            pose(member, player, clock);
          }
        }
        const middle = new T.Vector3(-0.06, sweeping ? 0.85 : 0.95, 0.3);
        camera.position.set(Math.sin(angle) * Math.cos(up), Math.sin(up), Math.cos(angle) * Math.cos(up));
        const hold = member.tools.get(id)?.holds[side];
        if (side && !hold) return;
        whole.updateMatrixWorld(true);
        if (side) hand.localToWorld(middle.copy(hold.wrist));
        camera.position.multiplyScalar(side ? 1.1 : 2.9).add(middle);
        camera.lookAt(middle);
        ren.render(scene, camera);
        ctx.drawImage(ren.domElement, column * w, row * h, w, h);
      });
      ctx.fillText(`${id} ${id === HAMMER ? 'Hammer' : TOOLS[id].name}`, 8, row * h + 18);
      whole.traverse(part => part.geometry?.dispose());
    });
    return sheet.toDataURL('image/jpeg', 0.9).split(',')[1];
  }, options.grips);
  await save('-grips', jpeg);
  await page.close();
}

/* ---------- In first person ---------- */

async function hands() {
  const page = await open();
  await page.evaluate(() => window.marsSweepers.choose({ size: 0, name: 'Motion', seed: 7, creative: true }));
  const jpeg = await page.evaluate(async ids => {
    const { ren } = await import('/src/render/renderer.js');
    const { TOOLS } = await import('/src/data/kit.js');
    const game = window.marsSweepers;
    await game.visit('dust');
    game.freeze(true);
    await new Promise(done => setTimeout(done, 400));
    const { state, view } = game;
    const [player] = state.players;
    const COLUMNS = 8;
    const [w, h] = [320, 180];
    // Taking it out, walking, looking quickly to the left, then working.
    const ROWS = ids.flatMap(id => [
      { id, label: 'out, then walk', at: [0.02, 0.1, 0.2, 0.35, 0.7, 0.8, 0.9, 1], from: 0 },
      { id, label: 'turn', at: [1.25, 1.3, 1.35, 1.4, 1.5, 1.6, 1.7, 1.9], from: 1.1 },
      { id, label: 'work', at: [2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 3], from: 2 },
    ]);
    const sheet = document.createElement('canvas');
    sheet.width = w * COLUMNS;
    sheet.height = h * ROWS.length;
    const ctx = sheet.getContext('2d');
    let clock = performance.now() / 1000;
    performance.now = () => clock * 1000;
    const STEP = 1 / 60;
    const { forward, p } = player;
    const radius = state.world.radius;
    let row = 0;
    for (const id of ids) {
      Object.assign(player, { tool: id, pitch: -0.3, slot: 0, hotbar: [{ tool: id }] });
      state.kit = { ...TOOLS[id], width: TOOLS[id].width ?? 0 };
      for (let n = 0; n <= 181; n++) {
        const t = n * STEP;
        clock += STEP;
        state.colony.time += STEP;
        const walking = t > 0.5 && t < 1.1;
        const sweep = t > 2;
        const turning = t > 1.2 && t < 1.45;
        if (walking) for (let k = 0; k < 3; k++) p[k] += (forward[k] * 4.5 * STEP) / radius;
        if (walking) {
          const size = Math.hypot(...p);
          for (let k = 0; k < 3; k++) p[k] /= size;
        }
        if (turning) {
          const left = [
            p[1] * forward[2] - p[2] * forward[1],
            p[2] * forward[0] - p[0] * forward[2],
            p[0] * forward[1] - p[1] * forward[0],
          ];
          for (let k = 0; k < 3; k++) forward[k] += left[k] * 3 * STEP;
          const size = Math.hypot(...forward);
          for (let k = 0; k < 3; k++) forward[k] /= size;
        }
        view.draw(state, false, { sweep, move: walking ? 1 : 0 });
        ROWS.slice(row, row + 3).forEach(({ at, label }, i) => {
          const column = at.findIndex(when => Math.round(when / STEP) === n);
          if (column < 0) return;
          const y = (row + i) * h;
          ctx.drawImage(ren.domElement, column * w, y, w, h);
          if (column) return;
          ctx.fillStyle = '#fff';
          ctx.font = '600 15px sans-serif';
          ctx.fillText(`${TOOLS[id].name}: ${label}`, 8, y + 18);
        });
      }
      row += 3;
    }
    return sheet.toDataURL('image/jpeg', 0.9).split(',')[1];
  }, options.hands.split(',').map(Number));
  await save('-hands', jpeg);
  await page.close();
}

await Promise.all([
  options.only !== 'none' && bodies(),
  options.hands !== 'none' && hands(),
  options.grips && grips(),
]);
await browser.close();
server.close();
if (errors.length) {
  console.log([...new Set(errors)].slice(0, 5).join('\n'));
  process.exitCode = 1;
}
