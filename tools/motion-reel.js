// Films how the contractor and their hands move, as one video to look over. Needs ffmpeg.
//   node tools/motion-reel.js
//   node tools/motion-reel.js --out=some/file.mp4 --part=outside     or --part=hands
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { startServer } from './serve.js';

const { values: options } = parseArgs({
  options: {
    out: { type: 'string', default: 'tools/autopilot/out/motion.mp4' },
    part: { type: 'string' },
    skin: { type: 'string' },
    from: { type: 'string' }, // The caption of the first scene to film from outside.
  },
});
const FPS = 60;
const three = fileURLToPath(new URL('../node_modules/three/build/three.module.js', import.meta.url));
await mkdir(path.dirname(options.out), { recursive: true });
const server = await startServer(0);
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] });
const errors = [];

async function ffmpeg(args, stdin) {
  const run = spawn('ffmpeg', ['-y', '-loglevel', 'error', ...args], {
    stdio: [stdin ? 'pipe' : 'ignore', 'inherit', 'inherit'],
  });
  return { run, done: once(run, 'close') };
}

// `setUp` runs in the page and leaves window.film = { frames, draw(n), canvas }.
async function film(name, setUp, details) {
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
  await page.waitForFunction(() => !!window.marsSweepers);
  await page.evaluate(setUp, details);
  const frames = await page.evaluate(() => window.film.frames);
  const file = `${options.out}.${name}.mp4`;
  const { run, done } = await ffmpeg(
    [
      '-f',
      'image2pipe',
      '-c:v',
      'mjpeg',
      '-r',
      `${FPS}`,
      '-i',
      '-',
      '-c:v',
      'libx264',
      '-preset',
      'fast',
    ].concat(['-crf', '20', '-pix_fmt', 'yuv420p', file]),
    true,
  );
  for (let from = 0; from < frames; from += 30) {
    const jpegs = await page.evaluate(
      ([from, to]) => {
        const all = [];
        for (let n = from; n < to; n++) {
          window.film.draw(n);
          all.push(window.film.canvas.toDataURL('image/jpeg', 0.9).split(',')[1]);
        }
        return all;
      },
      [from, Math.min(frames, from + 30)],
    );
    for (const jpeg of jpegs)
      if (!run.stdin.write(Buffer.from(jpeg, 'base64'))) await once(run.stdin, 'drain');
  }
  run.stdin.end();
  await done;
  await page.close();
  console.log(`${name}: ${(frames / FPS).toFixed(0)} s`);
  return file;
}

/* ---------- From outside ---------- */

async function outside({ skin, from }) {
  const T = await import('three');
  const { ren, scene: world } = await import('/src/render/renderer.js');
  const { contractorFigure, jetFlames } = await import('/src/render/cast.js');
  const { pose } = await import('/src/render/pose.js');
  const { wearing } = await import('/src/render/suits.js');
  const { LANDING } = await import('/src/data/landing.js');
  window.marsSweepers.freeze(true);
  await new Promise(done => setTimeout(done, 300));
  const hop = t => Math.max(0, LANDING.jump * t - (LANDING.gravity * t * t) / 2);
  const [walk, run, slow] = [LANDING.walk, LANDING.run, LANDING.crouch];
  const fly = t =>
    2.2 *
    Math.min(1, t / 0.9) ** 2 *
    (3 - 2 * Math.min(1, t / 0.9)) *
    (t > 3.4 ? Math.max(0, 1 - ((t - 3.4) / 1) ** 2) : 1);
  // [caption, seconds, what is going on]. `v` is ahead and left in m/s.
  const SCENES = [
    ['Standing about', 9, {}],
    ['Walk', 3.2, { v: [walk, 0] }],
    ['Run', 3.2, { v: [run, 0] }],
    ['Stop', 1.2, {}],
    ['Walk back', 2.4, { v: [-walk, 0] }],
    ['Step sideways', 2.6, { v: [0, walk] }],
    ['Run through turns', 4, { v: [run, 0], turn: t => 2 * Math.sin(t * 3.1) }],
    ['Turn on the spot', 2.4, { turn: () => 2.6 }],
    ['Jump', 3, { high: t => hop(t - 0.2) }],
    ['Running jump', 3, { v: [run, 0], high: t => hop(t - 0.2) }],
    [
      'Jump jets and hover',
      5,
      { v: [1.5, 0], high: fly, burning: t => t < 3.4, hovering: t => t > 0.9 && t < 3.4 },
    ],
    ['Crouch', 2.6, { crouching: true }],
    ['Crouch walk', 3.2, { crouching: true, v: [slow, 0] }],
    ['Crouch sideways', 2.2, { crouching: true, v: [0, -slow] }],
    ['Stand up', 1.2, {}],
    ['Toothbrush', 3.6, { tool: 0, sweeping: t => t > 0.8 }],
    ['Toothbrush on the move', 2.4, { tool: 0, sweeping: true, v: [walk, 0] }],
    ['Hand scrubber', 3, { tool: 1, sweeping: t => t > 0.7 }],
    ['Push broom, carried', 2.4, { tool: 2, v: [walk, 0] }],
    ['Push broom', 3.6, { tool: 2, sweeping: t => t > 0.3 }],
    ['Push broom on the move', 2.8, { tool: 2, sweeping: true, v: [walk, 0] }],
    ['Fridge magnet', 2.6, { tool: 4, sweeping: t => t > 0.7 }],
    ['Magnet rake', 3.2, { tool: 5, sweeping: t => t > 0.7 }],
    ['Backpack vac, carried', 5, { tool: 7, v: [run, 0], behind: true }],
    ['Backpack vac', 5, { tool: 7, sweeping: t => t > 0.3, behind: true }],
    ['Grit pick, carried', 2.2, { tool: 8, v: [walk, 0] }],
    ['Grit pick', 4.4, { tool: 8, sweeping: t => t > 0.3 }],
    ['Rotary breaker, carried', 2.6, { tool: 9, v: [walk, 0] }],
    ['Rotary breaker', 4, { tool: 9, sweeping: t => t > 0.3 }],
    ['Rotary breaker on the move', 2.6, { tool: 9, sweeping: true, v: [walk, 0] }],
    ['Sonic wand', 3.2, { tool: 12, sweeping: t => t > 0.7 }],
    [
      'Backpack vac, turning and jumping',
      4,
      { tool: 7, v: [walk, 0], turn: t => 2.5 * Math.sin(t * 2.5), high: t => hop(t - 1), behind: true },
    ],
    ['Long-shot sonic vac', 4, { tool: 15, sweeping: t => t > 0.7, behind: true }],
    ['Steam lance', 3, { tool: 17, sweeping: t => t > 0.7 }],
    ['Leaf blower', 3, { tool: 20, sweeping: t => t > 0.7 }],
    ['Build hammer', 2.6, { tool: 23, v: [walk, 0] }],
  ];
  if (from)
    SCENES.splice(
      0,
      SCENES.findIndex(([caption]) => caption === from),
    );
  const STEP = 1 / 60;
  const [w, h] = [1280, 720];
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [w, h];
  const ctx = canvas.getContext('2d');
  ren.setPixelRatio(1);
  ren.setSize(w, h, false);
  const scene = new T.Scene();
  scene.background = new T.Color(0xc39a7c);
  scene.fog = new T.Fog(0xc39a7c, 12, 34);
  scene.environment = world.environment;
  const sun = new T.DirectionalLight(0xffe6c8, 3.2);
  sun.position.set(4, 7, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 });
  sun.shadow.normalBias = 0.03;
  scene.add(sun, new T.HemisphereLight(0xffe9d2, 0x7d5a4a, 1.5));
  const ground = new T.Mesh(
    new T.PlaneGeometry(120, 120).rotateX(-Math.PI / 2),
    new T.MeshStandardMaterial({ color: 0xa9633f, roughness: 1 }),
  );
  ground.receiveShadow = true;
  const floor = new T.GridHelper(80, 80, 0x7c3f25, 0x8f5234);
  floor.position.y = 0.004;
  scene.add(ground, floor);
  const figure = wearing(skin, () => contractorFigure({ jets: true }));
  const hand = new T.Group();
  const flames = jetFlames();
  figure.joints.torso.add(flames);
  const whole = new T.Group();
  whole.add(figure, hand);
  whole.traverse(part => (part.castShadow = part.isMesh));
  scene.add(whole);
  const member = {
    outfit: skin,
    whole,
    figure,
    hand,
    flames,
    tools: new Map(),
    going: [0, 0],
    turning: 0,
    altitude: 0,
    rising: 0,
    speed: 0,
  };
  const camera = new T.PerspectiveCamera(30, w / h, 0.1, 120);
  const look = new T.Vector3(0, 0.95, 0);
  let clock = 1000,
    heading = 0,
    wide = 4.6,
    angle = 0.9,
    lastHigh = 0;
  performance.now = () => clock * 1000;
  const starts = [];
  let total = 0;
  for (const [, long] of SCENES) {
    starts.push(total);
    total += long;
  }
  const at = (v, t, none) => (typeof v === 'function' ? v(t) : (v ?? none));
  window.film = {
    canvas,
    frames: Math.round(total * 60),
    draw(n) {
      const now = n * STEP;
      const i = starts.findLastIndex(s => s <= now + 1e-6);
      const [caption, , act] = SCENES[i];
      const t = now - starts[i];
      clock += STEP;
      const [ahead, left] = act.v ?? [0, 0];
      const turn = at(act.turn, t, 0);
      // The game evens these out in the same way.
      const share = 1 - Math.exp(-STEP * 16);
      member.going[0] += (ahead - member.going[0]) * share;
      member.going[1] += (left - member.going[1]) * share;
      member.turning += (turn - member.turning) * share;
      heading += turn * STEP;
      const high = at(act.high, t, 0);
      member.altitude = high;
      member.rising = (high - lastHigh) / STEP;
      lastHigh = high;
      whole.rotation.y = heading;
      whole.position.y = high;
      const [s, c] = [Math.sin(heading), Math.cos(heading)];
      floor.position.x = (floor.position.x - (ahead * s + left * c) * STEP) % 1;
      floor.position.z = (floor.position.z - (ahead * c - left * s) * STEP) % 1;
      const sweeping = at(act.sweeping, t, false);
      pose(
        member,
        {
          id: 1,
          tool: act.tool ?? null,
          pitch: sweeping ? -0.5 : -0.08,
          modules: [],
          crouching: !!act.crouching,
          burning: at(act.burning, t, false),
          hovering: at(act.hovering, t, false),
          sweeping,
        },
        clock,
      );
      hand.traverse(part => (part.castShadow = part.isMesh));
      const far =
        act.tool == null || [0, 1, 4, 8, 12, 20, 23].includes(act.tool) ? 4.2 : act.tool === 9 ? 6.4 : 5.4;
      wide += (far - wide) * 0.04;
      // Drift round them, keeping to the front.
      // Tools are shown from both sides, to see both hands.
      const side = act.behind
        ? -1.6 + 0.9 * Math.sin(now * 0.75)
        : act.tool == null
          ? 0.95 + 0.5 * Math.sin(now * 0.33)
          : 0.1 + 1.15 * Math.sin(now * 0.75);
      angle += (side - angle) * 0.05;
      look.y += (0.92 + high * 0.9 - look.y) * 0.15;
      look.x = (wide - 4.6) * 0.45 * Math.sin(heading);
      look.z = (wide - 4.6) * 0.45 * Math.cos(heading);
      camera.position.set(Math.sin(angle) * wide, look.y + 0.55, Math.cos(angle) * wide);
      camera.lookAt(look);
      ren.render(scene, camera);
      ctx.drawImage(ren.domElement, 0, 0, w, h);
      ctx.fillStyle = 'rgba(43,18,22,.82)';
      ctx.font = '600 34px "Barlow Condensed", sans-serif';
      ctx.fillRect(36, 34, ctx.measureText(caption).width + 40, 56);
      ctx.fillStyle = '#b4481f';
      ctx.fillRect(36, 34, 7, 56);
      ctx.fillStyle = '#f4efe9';
      ctx.fillText(caption, 58, 73);
    },
  };
}

/* ---------- In first person ---------- */

async function hands() {
  const game = window.marsSweepers;
  await game.choose({ size: 0, name: 'Motion', seed: 7, creative: true });
  const { ren } = await import('/src/render/renderer.js');
  const { TOOLS } = await import('/src/data/kit.js');
  const { LANDING } = await import('/src/data/landing.js');
  await game.visit('dust');
  game.freeze(true);
  await new Promise(done => setTimeout(done, 400));
  const { state, view } = game;
  const [player] = state.players;
  const hop = t => Math.max(0, LANDING.jump * t - (LANDING.gravity * t * t) / 2);
  const long = (2 * LANDING.jump) / LANDING.gravity;
  const between = (a, b) => t => t > a && t < b;
  const tool = (id, more = {}) => ({
    id,
    long: 5,
    walk: between(0.7, 2),
    look: between(2, 2.5),
    sweep: t => t > 2.7,
    ...more,
  });
  const PARTS = [
    tool(0),
    tool(0, {
      label: 'run, jump, land and crouch',
      long: 8,
      walk: between(0.1, 4.2),
      run: between(0.1, 4.2),
      look: () => false,
      jump: 1.4,
      crouch: between(5, 7.4),
      sweep: between(5.6, 7.2),
    }),
    tool(2),
    tool(7),
    tool(8),
    tool(9),
    tool(12),
    tool(23, { long: 2.6, sweep: () => false }),
  ];
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [1280, 720];
  const ctx = canvas.getContext('2d');
  const STEP = 1 / 60;
  const starts = [];
  let total = 0;
  for (const part of PARTS) {
    starts.push(total);
    total += part.long;
  }
  let clock = performance.now() / 1000;
  performance.now = () => clock * 1000;
  const { forward, p } = player;
  const level = v => {
    const size = Math.hypot(...v);
    for (let k = 0; k < 3; k++) v[k] /= size;
  };
  player.pitch = -0.3;
  window.film = {
    canvas,
    frames: Math.round(total * 60),
    draw(n) {
      const now = n * STEP;
      const i = starts.findLastIndex(s => s <= now + 1e-6);
      const part = PARTS[i];
      const t = now - starts[i];
      clock += STEP;
      state.colony.time += STEP;
      Object.assign(player, { tool: part.id, slot: 0, hotbar: [{ tool: part.id }] });
      state.kit = { ...TOOLS[part.id], width: TOOLS[part.id].width ?? 0 };
      const walking = part.walk(t);
      const running = walking && part.run?.(t);
      const crouching = !!part.crouch?.(t);
      const aloft = part.jump && t > part.jump && t < part.jump + long;
      player.altitude = aloft ? hop(t - part.jump) : 0;
      player.velocity = aloft ? LANDING.jump - LANDING.gravity * (t - part.jump) : 0;
      player.crouching = crouching;
      if (walking) {
        const speed = running ? LANDING.run : LANDING.walk;
        for (let k = 0; k < 3; k++) p[k] += (forward[k] * speed * STEP) / state.world.radius;
        level(p);
        const off = forward.reduce((sum, f, k) => sum + f * p[k], 0);
        for (let k = 0; k < 3; k++) forward[k] -= off * p[k];
        level(forward);
      }
      if (part.look(t)) {
        const rate = t < 2.25 ? 3.2 : -2.6;
        const left = [0, 1, 2].map(
          k => p[(k + 1) % 3] * forward[(k + 2) % 3] - p[(k + 2) % 3] * forward[(k + 1) % 3],
        );
        for (let k = 0; k < 3; k++) forward[k] += left[k] * rate * STEP;
        level(forward);
      }
      player.pitch += ((part.sweep(t) ? -0.42 : -0.26) - player.pitch) * 0.08;
      view.draw(state, false, { sweep: part.sweep(t), move: walking ? 1 : 0, run: running });
      ctx.drawImage(ren.domElement, 0, 0, 1280, 720);
      const caption = `${TOOLS[part.id].name}${part.label ? `: ${part.label}` : ''}`;
      ctx.fillStyle = 'rgba(43,18,22,.82)';
      ctx.font = '600 34px "Barlow Condensed", sans-serif';
      ctx.fillRect(36, 34, ctx.measureText(caption).width + 40, 56);
      ctx.fillStyle = '#b4481f';
      ctx.fillRect(36, 34, 7, 56);
      ctx.fillStyle = '#f4efe9';
      ctx.fillText(caption, 58, 73);
    },
  };
}

const parts = await Promise.all([
  options.part !== 'hands' && film('outside', outside, { skin: options.skin, from: options.from }),
  options.part !== 'outside' && film('hands', hands, {}),
]);
const files = parts.filter(Boolean);
const list = `${options.out}.txt`;
await writeFile(list, files.map(file => `file '${path.resolve(file).replaceAll('\\', '/')}'`).join('\n'));
await (
  await ffmpeg([
    '-f',
    'concat',
    '-safe',
    '0',
    '-i',
    list,
    '-c',
    'copy',
    '-movflags',
    '+faststart',
    options.out,
  ])
).done;
for (const file of [...files, list]) await rm(file);
await browser.close();
server.close();
console.log(options.out);
if (errors.length) {
  console.log([...new Set(errors)].slice(0, 5).join('\n'));
  process.exitCode = 1;
}
