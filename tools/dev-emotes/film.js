// Films the three developer-only emotes as a reference, with sound. Nothing in the game uses
// them yet: the moves, effects and sounds all live in this folder.
//   node tools/dev-emotes/film.js                       all three, into plan/style-refs/dev-emotes/
//   node tools/dev-emotes/film.js --only=outOfBounds
//   node tools/dev-emotes/film.js --join                only puts the three films in a row
//   node tools/dev-emotes/film.js --stills=12           strips of pictures instead, for checking
//   node tools/dev-emotes/film.js --stills --times=3.5,3.6,3.7 --view=side --skin=companyWhite
// Needs ffmpeg and Chrome.
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { startServer } from '../serve.js';
import { soundtrack } from './sound.js';

const args = process.argv.slice(2).map(arg => (arg === '--stills' ? '--stills=12' : arg));
const { values: options } = parseArgs({
  args,
  options: {
    only: { type: 'string', default: '' },
    stills: { type: 'string', default: '' },
    times: { type: 'string', default: '' },
    view: { type: 'string', default: 'front' },
    skin: { type: 'string', default: 'developer' },
    join: { type: 'boolean', default: false },
    tag: { type: 'string', default: '' },
  },
});
// A slow film is quicker as three at once, with --only, and then --join.
const list = text => text.split(',').filter(Boolean);
const out = fileURLToPath(
  new URL(
    options.stills ? '../autopilot/out/dev-emotes/' : '../../plan/style-refs/dev-emotes/',
    import.meta.url,
  ),
);
const three = fileURLToPath(new URL('../../node_modules/three/build/three.module.js', import.meta.url));
await mkdir(out, { recursive: true });
const server = await startServer(0);
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', e => errors.push(e.stack || e.message));
page.on('console', m => m.type() === 'error' && /shader|THREE/i.test(m.text()) && errors.push(m.text()));
await page.route('https://cdn.jsdelivr.net/**', route =>
  route.fulfill({
    path: three,
    contentType: 'text/javascript',
    headers: { 'Access-Control-Allow-Origin': '*' },
  }),
);
await page.goto(`http://localhost:${server.address().port}/`);
await page.waitForFunction(() => !!window.marsSweepers);

await page.evaluate(async skin => {
  const T = await import('three');
  const { ren, present } = await import('/src/render/renderer.js');
  const { skyReflection } = await import('/src/render/look.js');
  const { contractorFigure } = await import('/src/render/cast.js');
  const { pose } = await import('/src/render/pose.js');
  const { wearing } = await import('/src/render/suits.js');
  const { EMOTES } = await import('/src/data/emotes.js');
  const { MOVES } = await import('/src/render/emote-moves.js');
  const { LANDING } = await import('/src/data/landing.js');
  const { DANCE, DEV_EMOTES, DEV_MOVES, MERGE } = await import('/tools/dev-emotes/moves.js');
  const { createEffects, hologram } = await import('/tools/dev-emotes/effects.js');
  window.marsSweepers.freeze(true);
  await document.fonts.load('600 88px "Barlow Condensed"');
  await new Promise(done => setTimeout(done, 400));
  for (const key of Object.keys(DEV_MOVES)) {
    MOVES[key] = DEV_MOVES[key];
    EMOTES[key] = { sounds: [], unlock: [], ...DEV_EMOTES[key], long: 99 };
  }
  // Time only passes when this tool says so.
  let clock = 100;
  performance.now = () => clock * 1000;

  /* Dusk on Mars, so that light shows. */
  const scene = new T.Scene();
  scene.environment = skyReflection(ren);
  scene.fog = new T.FogExp2(0x3a1c1e, 0.03);
  const sky = new T.Mesh(
    new T.SphereGeometry(90, 32, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader:
        'varying vec3 w; void main() { w = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 w; void main() { float h = normalize(w).y;
        vec3 c = mix(vec3(.17, .055, .05), vec3(.018, .012, .035), smoothstep(-.02, .36, h));
        vec3 q = floor(normalize(w) * 260.); float s = fract(sin(dot(q, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
        c += step(.9985, s) * smoothstep(.1, .35, h) * .6;
        gl_FragColor = vec4(c, 1.); }`,
    }),
  );
  scene.add(sky);
  const sun = new T.DirectionalLight(0xffd2a6, 2.1);
  sun.position.set(-4, 5.5, 4.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, far: 20 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  const back = new T.DirectionalLight(0x7fb4ff, 1.5);
  back.position.set(3.5, 3, -5);
  scene.add(sun, back, new T.HemisphereLight(0xffd9c0, 0x6b3a30, 0.75));
  const land = new T.PlaneGeometry(90, 90, 90, 90).toNonIndexed();
  const at = land.attributes.position;
  const colors = [];
  for (let i = 0; i < at.count; i++) {
    const [x, y] = [at.getX(i), at.getY(i)];
    const r = Math.hypot(x, y);
    const rise = Math.max(0, Math.min(1, (r - 7) / 12));
    at.setZ(
      i,
      rise * (0.7 + 0.7 * Math.sin(x * 0.31 + 1) * Math.cos(y * 0.27) + 0.35 * Math.sin(x * 0.9 + y * 0.7)),
    );
  }
  const shade = new T.Color();
  for (let i = 0; i < at.count; i += 3) {
    shade.set(0x8a452b).offsetHSL(0, 0, 0.014 * ((Math.abs(Math.sin(i * 78.233) * 43758.5) % 1) - 0.5));
    for (let k = 0; k < 3; k++) colors.push(shade.r, shade.g, shade.b);
  }
  land.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  land.computeVertexNormals();
  const ground = new T.Mesh(
    land,
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true, envMapIntensity: 0.5 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  const rockPaint = new T.MeshStandardMaterial({ color: 0x74402c, roughness: 1, flatShading: true });
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4;
    const r = 5.2 + ((i * 37) % 17) * 0.62;
    const rock = new T.Mesh(new T.DodecahedronGeometry(0.12 + ((i * 13) % 9) * 0.05, 0), rockPaint);
    rock.position.set(Math.cos(a) * r, 0.05, Math.sin(a) * r);
    rock.rotation.set(i, i * 2, i * 3);
    rock.scale.y = 0.65;
    rock.castShadow = true;
    if (Math.sin(a) < 0.35) scene.add(rock);
  }
  const camera = new T.PerspectiveCamera(25, 16 / 9, 0.1, 200);
  const effects = createEffects(scene, camera);

  /* The cast: one contractor, and two of light for the second emote. */
  const actor = (outfit, place) => {
    const figure = wearing(outfit, () => contractorFigure());
    const hand = new T.Group();
    const whole = new T.Group();
    whole.add(figure, hand);
    scene.add(whole);
    const member = { outfit, figure, hand, whole, tools: new Map(), speed: 0, altitude: 0, beside: null };
    const player = { id: place + 1, tool: null, pitch: 0, modules: [], emote: { key: '', tick: 0, place } };
    return { member, player, whole };
  };
  const act = ({ member, player }, key, t) => {
    Object.assign(player.emote, { key, tick: 100 * LANDING.hz });
    const id = `${key} ${player.emote.tick}  ${player.emote.place ?? ''}`;
    if (member.act) Object.assign(member.act, { id, emote: player.emote, since: -10 });
    clock = 100 + t;
    pose(member, player, 100 + t);
    if (member.act.since > 0) {
      member.act.since = -10;
      pose(member, player, 100 + t);
    }
    member.whole.updateMatrixWorld(true);
  };
  const star = actor(skin, 0);
  star.whole.traverse(part => part.isMesh && (part.castShadow = part.receiveShadow = true));
  let clones = [];
  const helmet = new T.Vector3();
  const CAMERAS = {
    // [how far round, how far away, how high, what it looks at]. What the player would see.
    closedAsFixed: t => [
      -0.32,
      7.5 + 1.3 * smooth(t, 2.5, 3.1) - 1.6 * smooth(t, 3.45, 3.72) + 0.5 * smooth(t, 4, 5),
      1.7,
      [0.66, 1.18 + 0.5 * (smooth(t, 2.7, 3.15) - smooth(t, 3.46, 3.7)), 0],
    ],
    mergeConflict: t => [
      -0.2 * Math.cos(Math.max(0, t - DANCE) * 0.46),
      8.4 - 0.35 * smooth(t, DANCE - 0.1, DANCE + 0.15) - 1.1 * smooth(t, MERGE, MERGE + 0.8),
      1.7,
      [0, 1.2, 0],
    ],
    outOfBounds: t => [
      -0.3,
      7 + 3.6 * (smooth(t, 3.3, 4.2) - smooth(t, 5.1, 6.2)),
      1.75,
      [0.35, 1.15 + 0.85 * (smooth(t, 3.4, 4.2) - smooth(t, 4.75, 5.3)), 0],
    ],
  };
  const TURNED = { closedAsFixed: -0.65, mergeConflict: 0.95, outOfBounds: -1.05 };
  const smooth = (t, a, b) => T.MathUtils.smoothstep(t, a, b);

  window.devFrame = (key, t, view) => {
    act(star, key, t);
    if (key === 'mergeConflict' && !clones.length)
      clones = [0x27c9ff, 0xff3fb4].map((color, i) => ({ ...actor(skin, i + 1), paint: hologram(color) }));
    for (const clone of clones) {
      clone.whole.visible = false;
      if (key !== 'mergeConflict') continue;
      act(clone, key, t);
      clone.whole.traverse(part => {
        if (part.isMesh && part.material !== clone.paint) part.material = clone.paint;
      });
    }
    const { joints } = star.member.figure;
    joints.head.getWorldPosition(helmet);
    let [side, away, high, look] = CAMERAS[key](t);
    if (view === 'side') [side, away] = [side + TURNED[key], away * 1.02];
    camera.position.set(look[0] + away * Math.sin(side), high, look[2] + away * Math.cos(side));
    camera.lookAt(...look);
    const stage = star.member.emoteKit.stage;
    const { shake, roof = 0 } = effects.show(key, t, { head: helmet, stage, feet: stage.position.y, clones });
    camera.position.y += shake * Math.sin(t * 71);
    camera.position.x += shake * 0.7 * Math.sin(t * 57 + 1);
    camera.updateMatrixWorld();
    // Nobody is seen above the hole in the sky before they come through it.
    ren.clippingPlanes = roof ? [new T.Plane(new T.Vector3(0, -1, 0), roof)] : [];
    present(scene, camera);
  };
  const size = (w, h) => {
    ren.setPixelRatio(1);
    ren.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  window.devStrip = (key, times, view) => {
    const across = 3;
    const [w, h] = [640, 360];
    size(w, h);
    const sheet = document.createElement('canvas');
    [sheet.width, sheet.height] = [w * across, h * Math.ceil(times.length / across)];
    const ctx = sheet.getContext('2d');
    ctx.font = '20px Arial';
    times.forEach((t, n) => {
      window.devFrame(key, t, view);
      const [x, y] = [(n % across) * w, Math.floor(n / across) * h];
      ctx.drawImage(ren.domElement, x, y);
      ctx.fillStyle = '#fff';
      ctx.fillText(`${t.toFixed(2)} s`, x + 8, y + 24);
    });
    return sheet.toDataURL('image/jpeg', 0.9).split(',')[1];
  };
  const [W, H] = [1920, 1080];
  const screen = document.createElement('canvas');
  [screen.width, screen.height] = [W, H];
  window.devFilm = (key, from, count, view, number) => {
    size(W, H);
    const ctx = screen.getContext('2d');
    const pictures = [];
    for (let n = from; n < from + count; n++) {
      window.devFrame(key, n / 60, view);
      ctx.drawImage(ren.domElement, 0, 0);
      const title = `${number}. ${DEV_EMOTES[key].name}${view === 'side' ? ', from the side' : ''}`;
      ctx.font = '600 40px "Barlow Condensed", Arial';
      ctx.fillStyle = 'rgba(43,18,22,.72)';
      ctx.fillRect(48, H - 116, 30 + ctx.measureText(title).width + 30, 68);
      ctx.fillStyle = '#b4481f';
      ctx.fillRect(48, H - 116, 8, 68);
      ctx.fillStyle = '#f4efe9';
      ctx.fillText(title, 78, H - 68);
      pictures.push(screen.toDataURL('image/jpeg', 0.93).split(',')[1]);
    }
    return pictures;
  };
  window.devEmotes = DEV_EMOTES;
}, options.skin);

const emotes = await page.evaluate(() => window.devEmotes);
const all = Object.keys(emotes);
const keys = options.only ? list(options.only) : all;
if (options.stills) {
  for (const key of keys) {
    const many = Number(options.stills);
    const times = options.times
      ? list(options.times).map(Number)
      : Array.from({ length: many }, (_, n) => ((n + 0.5) / many) * emotes[key].long);
    const picture = await page.evaluate(([...a]) => window.devStrip(...a), [key, times, options.view]);
    const file = path.join(out, `${key}-${options.view}.jpg`);
    await writeFile(file, Buffer.from(picture, 'base64'));
    console.log(file);
  }
} else {
  const films = options.join ? all.map((key, i) => path.join(out, `${i + 1}-${key}.mp4`)) : [];
  for (const key of options.join ? [] : keys) {
    const number = all.indexOf(key) + 1;
    const long = emotes[key].long;
    const wav = path.join(out, `${key}.wav`);
    await writeFile(wav, await soundtrack(key, long));
    const file = path.join(out, `${number}-${key}${options.tag && `-${options.tag}`}.mp4`);
    // The front with sound, then the same again from the side.
    const input = '-y -loglevel error -f image2pipe -framerate 60 -c:v mjpeg -i -'.split(' ');
    const output =
      '-map 0:v -map 1:a -c:v libx264 -crf 20 -preset medium -pix_fmt yuv420p -c:a aac -b:a 192k -shortest -movflags +faststart'.split(
        ' ',
      );
    const ffmpeg = spawn('ffmpeg', [...input, '-stream_loop', '1', '-i', wav, ...output, file], {
      stdio: ['pipe', 'inherit', 'inherit'],
    });
    const closed = once(ffmpeg, 'close');
    const frames = Math.round(long * 60);
    for (const view of ['front', 'side'])
      for (let n = 0; n < frames; n += 20) {
        const part = await page.evaluate(
          ([...a]) => window.devFilm(...a),
          [key, n, Math.min(20, frames - n), view, number],
        );
        for (const picture of part)
          if (!ffmpeg.stdin.write(Buffer.from(picture, 'base64'))) await once(ffmpeg.stdin, 'drain');
      }
    ffmpeg.stdin.end();
    const [code] = await closed;
    if (code) errors.push(`ffmpeg stopped with ${code}`);
    await rm(wav);
    films.push(file);
    console.log(file);
  }
  if (films.length === all.length) {
    const file = path.join(out, 'all-three.mp4');
    const inputs = films.flatMap(film => ['-i', film]);
    const graph = `${films.map((_, i) => `[${i}:v][${i}:a]`).join('')}concat=n=${films.length}:v=1:a=1[v][a]`;
    execFileSync('ffmpeg', [
      '-y',
      '-loglevel',
      'error',
      ...inputs,
      '-filter_complex',
      graph,
      '-map',
      '[v]',
      '-map',
      '[a]',
      '-c:v',
      'libx264',
      '-crf',
      '21',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-movflags',
      '+faststart',
      file,
    ]);
    console.log(file);
  }
}
if (errors.length) console.error([...new Set(errors)].join('\n').slice(0, 4000));
await browser.close();
server.close();
process.exit(errors.length ? 1 : 0);
