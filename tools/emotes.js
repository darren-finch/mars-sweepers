// Photographs every emote on the game's own contractor, as strips of pictures, and looks at
// every moment of each one for hands and handles inside a body, for elbows that swing against
// the hand, and for boots that slide.
//   npm run emotes
//   npm run emotes -- --only=waltz,solo --skins=largeLegend,stormSlicker --frames=8
//   npm run emotes -- --side=1.2      seen from further round, in radians
//   npm run emotes -- --check         only looks, and takes no pictures
//   npm run emotes -- --film          makes a silent film instead, from the front and the side.
//                                     Needs ffmpeg. For one with sound: npm run emote-video
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { startServer } from './serve.js';

const { values: options } = parseArgs({
  options: {
    out: { type: 'string', default: 'emotes' },
    only: { type: 'string', default: '' },
    skins: { type: 'string', default: 'companyWhite' },
    frames: { type: 'string', default: '6' },
    side: { type: 'string', default: '-0.3' },
    near: { type: 'string', default: '1' },
    times: { type: 'string', default: '' },
    check: { type: 'boolean', default: false },
    film: { type: 'boolean', default: false },
    // For emote-video.js, which films in parts: how many came before, and how many there are.
    before: { type: 'string', default: '0' },
    of: { type: 'string', default: '' },
  },
});
const out = fileURLToPath(new URL('./autopilot/out/emotes/', import.meta.url));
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

const list = text => text.split(',').filter(Boolean);
const asked = {
  ...options,
  only: list(options.only),
  skins: list(options.skins),
  times: list(options.times),
};
await page.evaluate(async asked => {
  const T = await import('three');
  const { ren } = await import('/src/render/renderer.js');
  const { skyReflection } = await import('/src/render/look.js');
  const { contractorFigure } = await import('/src/render/cast.js');
  const { pose } = await import('/src/render/pose.js');
  const { wearing } = await import('/src/render/suits.js');
  const { EMOTES } = await import('/src/data/emotes.js');
  const { LANDING } = await import('/src/data/landing.js');
  window.marsSweepers.freeze(true);
  await new Promise(done => setTimeout(done, 400));
  // Time only passes when this tool says so.
  let clock = 100;
  performance.now = () => clock * 1000;

  const scene = new T.Scene();
  scene.background = new T.Color(0xb9795a);
  scene.environment = skyReflection(ren);
  const sun = new T.DirectionalLight(0xffe2c0, 2.8);
  sun.position.set(-2, 4, 3);
  scene.add(sun, new T.HemisphereLight(0xffe9d2, 0x7d4a3a, 1.3));
  const ground = new T.Mesh(
    new T.CircleGeometry(4, 40),
    new T.MeshStandardMaterial({ color: 0x9c5231, roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.004;
  scene.add(ground);
  const camera = new T.PerspectiveCamera(25, 3 / 4, 0.1, 40);
  const turn = Number(asked.side);

  const PARTNERS = {
    highFive: [{ beside: [0, 0, 2], heading: Math.PI, place: undefined }],
    conga: [
      { beside: [0, 0, 1.6], heading: 0, place: 1 },
      { beside: [0, 0, 1.6], heading: 0, place: 2 },
    ],
  };
  function company(key, skin) {
    const cast = [{ place: undefined }, ...(PARTNERS[key] ?? [])].map((beside, i) => {
      const figure = wearing(i ? 'companyWhite' : skin, () => contractorFigure());
      const hand = new T.Group();
      const whole = new T.Group();
      whole.add(figure, hand);
      if (key === 'highFive' && i) {
        whole.position.z = 2;
        whole.rotation.y = Math.PI;
      }
      if (key === 'conga' && i) whole.position.z = -1.6;
      scene.add(whole);
      const emote = { key, tick: 0 };
      if (i || key === 'highFive') emote.with = i ? 1 : 2;
      if (beside.place) emote.place = beside.place;
      const member = {
        outfit: i ? 'companyWhite' : skin,
        figure,
        hand,
        whole,
        tools: new Map(),
        speed: 0,
        altitude: 0,
        beside: i || key === 'highFive' ? { beside: [0, 0, 2], heading: 0, ...beside } : null,
      };
      return { member, player: { id: i + 1, tool: null, pitch: 0, modules: [], emote } };
    });
    // Well into it, so that nothing is still being mixed.
    return {
      cast,
      at(t) {
        for (const { member, player } of cast) {
          player.emote.tick = (100 - t) * LANDING.hz;
          const id = `${player.emote.key} ${player.emote.tick} ${player.emote.with ?? ''} ${player.emote.place ?? ''}`;
          if (member.act) Object.assign(member.act, { id, emote: player.emote, since: -10 });
          clock = 100 + t;
          pose(member, player, 100);
          if (!asked.raw && member.act.since > 0) {
            member.act.since = -10;
            pose(member, player, 100);
          }
          member.whole.updateMatrixWorld(true);
        }
      },
      drop() {
        for (const { member } of cast) {
          member.whole.removeFromParent();
          member.whole.traverse(part => part.geometry?.dispose());
        }
      },
    };
  }
  const keysOf = () => (asked.only.length ? asked.only : Object.keys(EMOTES));

  window.emoteStrip = (key, skins) => {
    const row = EMOTES[key];
    const frames = asked.times.length || Number(asked.frames);
    const [w, h] = asked.near > 1 ? [480, 480] : [240, 320];
    const sheet = document.createElement('canvas');
    [sheet.width, sheet.height] = [w * frames, h * skins.length + 26];
    const ctx = sheet.getContext('2d');
    ctx.fillStyle = '#2b1216';
    ctx.fillRect(0, 0, sheet.width, 26);
    ctx.fillStyle = '#f4efe9';
    ctx.font = '16px Arial';
    ren.setPixelRatio(1);
    ren.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    skins.forEach((skin, r) => {
      const show = company(key, skin);
      for (let n = 0; n < frames; n++) {
        const t = asked.times.length ? Number(asked.times[n]) : ((n + 0.5) / frames) * row.long;
        show.at(t);
        const middle = key === 'highFive' ? 1 : 0;
        const away = (6.3 * (key === 'highFive' ? 1.25 : (row.wide ?? 1))) / asked.near;
        const side = key === 'highFive' ? turn - 1.2 : turn;
        camera.position.set(away * Math.sin(side), 1.6, middle + away * Math.cos(side));
        camera.lookAt(0, asked.near > 1 ? 1.15 : 0.98, middle);
        ren.render(scene, camera);
        ctx.drawImage(ren.domElement, n * w, r * h + 26, w, h);
        if (!r) ctx.fillText(`${n ? '' : `${row.name}   `}${t.toFixed(2)} s`, n * w + 6, 19);
      }
      show.drop();
    });
    return sheet.toDataURL('image/png').split(',')[1];
  };

  /* The film. Each call gives the next second of pictures, and nothing once it is over. */

  const FPS = 30;
  const [W, H] = [640, 720];
  const screen = document.createElement('canvas');
  [screen.width, screen.height] = [W * 2, H];
  let playing = null;
  window.emoteFilm = (key, number, count) => {
    const row = EMOTES[key];
    if (!playing) {
      playing = { show: company(key, asked.skins[0]), frame: 0 };
      ren.setPixelRatio(1);
      ren.setSize(W, H, false);
      camera.aspect = W / H;
      camera.updateProjectionMatrix();
    }
    const ctx = screen.getContext('2d');
    const pictures = [];
    const last = Math.round(row.long * FPS);
    for (; pictures.length < FPS && playing.frame < last; playing.frame++) {
      const t = playing.frame / FPS;
      playing.show.at(t);
      const pair = key === 'highFive';
      const away = 5.6 * (pair ? 1.25 : (row.wide ?? 1));
      [turn, turn - 1.25].forEach((side, i) => {
        camera.position.set(away * Math.sin(side), 1.6, (pair ? 1 : 0) + away * Math.cos(side));
        camera.lookAt(0, 1.05, pair ? 1 : 0);
        ren.render(scene, camera);
        ctx.drawImage(ren.domElement, i * W, 0);
      });
      ctx.fillStyle = '#2b1216';
      ctx.fillRect(0, 0, W * 2, 52);
      ctx.fillStyle = '#f4efe9';
      ctx.font = '28px Arial';
      ctx.fillText(`${number} of ${count}   ${row.name}`, 18, 36);
      ctx.fillText(`${t.toFixed(1)} s`, W * 2 - 90, 36);
      pictures.push(screen.toDataURL('image/jpeg', 0.9).split(',')[1]);
    }
    if (playing.frame >= last) {
      playing.show.drop();
      playing = null;
    }
    return { pictures, over: !playing };
  };

  /* Looking for mistakes */

  // Helmet, chest and hips, as the middle and the half-size of an oval in a joint's axes.
  const SOLID = [
    ['helmet', 'head', [0, 0.19, 0.01], [0.2, 0.21, 0.21]],
    ['chest', 'torso', [0, 0.2, 0], [0.19, 0.25, 0.155]],
    ['hips', 'hips', [0, 0, 0], [0.17, 0.14, 0.14]],
  ];
  window.emoteCheck = key => {
    const show = company(key, 'companyWhite');
    const found = {};
    const note = (what, amount, t) => {
      if (amount > (found[what]?.amount ?? 0)) found[what] = { amount: +amount.toFixed(3), t: +t.toFixed(2) };
    };
    const before = new Map();
    const arms = new Map();
    const point = new T.Vector3();
    const long = EMOTES[key].long;
    for (let t = 0.25; t < long - 0.05; t += 1 / 30) {
      show.at(t);
      show.cast.forEach(({ member }, who) => {
        const { joints } = member.figure;
        const into = (name, from, at, least) => {
          for (const [solid, joint, middle, size] of SOLID) {
            const local = joints[joint].worldToLocal(from.localToWorld(point.fromArray(at)).clone());
            const far = Math.hypot(...local.toArray().map((v, k) => (v - middle[k]) / size[k]));
            const deep = (1 - far) * Math.min(...size);
            if (deep > least) note(`${name} in ${solid}`, deep, t);
          }
        };
        for (const side of ['L', 'R']) {
          const { wrist } = member.emoteKit.hands[side];
          // A raised hand that swings one way while its elbow swings the other.
          const inChest = joint => joints.torso.worldToLocal(joint.getWorldPosition(new T.Vector3()));
          const arm = { elbow: inChest(joints[`foreArm${side}`]), hand: inChest(wrist) };
          const last = arms.get(`${who}${side}`);
          if (last && arm.hand.y > arm.elbow.y + 0.08) {
            const hand = arm.hand.clone().sub(last.hand);
            const against = -arm.elbow.clone().sub(last.elbow).dot(hand.clone().normalize()) * 30;
            if (hand.length() * 30 > 0.2 && against > 0.15)
              note(`${side} elbow swings against the hand, in metres a second`, against, t);
          }
          arms.set(`${who}${side}`, arm);
          into(`${side} wrist`, wrist, [0, 0, 0], 0.02);
          into(`${side} palm`, wrist, [0, -0.085, 0], 0.02);
          into(`${side} fingers`, wrist, [0, -0.15, 0], 0.03);
          const sole = joints[`shin${side}`].localToWorld(point.set(0, -0.476, 0)).clone();
          if (sole.y < -0.03) note(`${side} boot under the ground`, -sole.y, t);
          const was = before.get(`${who}${side}`);
          if (was && Math.max(was.y, sole.y) < 0.012) {
            const slid = Math.hypot(sole.x - was.x, sole.z - was.z) * 30;
            if (slid > 0.25) note(`${side} boot slides, in metres a second`, slid, t);
          }
          before.set(`${who}${side}`, sole);
        }
        const broom = member.emoteKit.props.get('broom');
        if (broom) for (let d = 0.1; d < 1.6; d += 0.1) into('Handle', broom, [0, 0.05, d], 0.01);
      });
    }
    show.drop();
    return found;
  };
  window.emoteKeys = keysOf();
}, asked);

const keys = await page.evaluate(() => window.emoteKeys);
if (!options.of)
  for (const key of keys) {
    const found = await page.evaluate(key => window.emoteCheck(key), key);
    const notes = Object.entries(found).map(([what, { amount, t }]) => `${what} ${amount} at ${t} s`);
    console.log(`${key.padEnd(13)}${notes.join(', ') || 'clear'}`);
  }
if (options.film) {
  const file = path.join(out, `${options.out}.mp4`);
  const input = '-y -loglevel error -f image2pipe -framerate 30 -c:v mjpeg -i -'.split(' ');
  const output = '-c:v libx264 -crf 21 -preset veryfast -pix_fmt yuv420p -movflags +faststart'.split(' ');
  const ffmpeg = spawn('ffmpeg', [...input, ...output, file], { stdio: ['pipe', 'inherit', 'inherit'] });
  const closed = once(ffmpeg, 'close');
  for (const [n, key] of keys.entries()) {
    for (let over = false; !over; ) {
      const part = await page.evaluate(
        ([key, n, count]) => window.emoteFilm(key, n, count),
        [key, n + 1 + Number(options.before), Number(options.of) || keys.length],
      );
      over = part.over;
      for (const picture of part.pictures)
        if (!ffmpeg.stdin.write(Buffer.from(picture, 'base64'))) await once(ffmpeg.stdin, 'drain');
    }
  }
  ffmpeg.stdin.end();
  const [code] = await closed;
  if (code) errors.push(`ffmpeg stopped with ${code}`);
  else console.log(`The film is ${file}`);
} else if (!options.check) {
  for (const key of keys) {
    const png = await page.evaluate(([key, skins]) => window.emoteStrip(key, skins), [key, asked.skins]);
    await writeFile(path.join(out, `${options.out}-${key}.png`), Buffer.from(png, 'base64'));
  }
  console.log(`${keys.length} strips are in ${out}`);
}
if (errors.length) console.error(errors.join('\n'));
await browser.close();
server.close();
process.exit(errors.length ? 1 : 0);
