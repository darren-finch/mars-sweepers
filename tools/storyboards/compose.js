// Adds the dialogue box and HUD to the storyboard renders and lays out the sheets.
//   blender --background --factory-startup --python tools/storyboards/shots.py
//   node tools/storyboards/compose.js
// Pictures go to plan/style-refs/plan-25/.
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { BOARDS, CREDITS, NAMES } from './boards.js';

const here = fileURLToPath(new URL('.', import.meta.url));
const refs = path.join(here, '../../plan/style-refs/plan-25');
const boards = path.join(refs, 'storyboards');
await mkdir(path.join(boards, 'frames'), { recursive: true });

const FONTS =
  'https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700&family=Barlow:wght@400;500;600&display=block';
const picture = async (file, type = 'png') =>
  `data:image/${type};base64,${(await readFile(file)).toString('base64')}`;

const frameCss = `
  * { box-sizing: border-box; margin: 0; }
  body { width: 1920px; height: 1080px; position: relative; overflow: hidden; font: 500 40px/1.3 Barlow; color: #f4efe9; }
  body > img { width: 100%; height: 100%; display: block; }
  .talk { position: absolute; left: 50%; bottom: 36px; transform: translateX(-50%); width: 1180px; }
  .line { padding: 14px 30px 18px; font-size: 35px; line-height: 1.24; border-left: 12px solid #b4481f; border-radius: 8px 24px 24px 8px; background: #faf6f3f4; color: #2b1216; }
  .line b { display: block; font: 700 33px/1.1 'Barlow Condensed'; color: #b4481f; margin-bottom: 2px; }
  .line.you { border-color: #0b6fc4; }
  .line.you b { color: #0b6fc4; }
  .line i { display: inline-block; width: 5px; height: 33px; margin-left: 8px; vertical-align: -5px; background: #2b1216; }
  .skip { position: absolute; right: 40px; top: 36px; display: flex; align-items: center; gap: 14px; font: 600 30px 'Barlow Condensed'; text-shadow: 0 2px 6px #0008; }
  kbd { padding: 5px 13px 7px; border-radius: 8px; background: #2b1216e6; box-shadow: inset 0 -4px 0 #b4481f; font: 600 26px Barlow; }
  .goal { position: absolute; left: 40px; top: 40px; width: 480px; padding: 20px 26px 24px; border-left: 7px solid #b4481f; border-radius: 6px 18px 18px 6px; background: #2b1216c9; font-size: 32px; }
  .goal b { color: #ff9b6a; }
  .ring { position: absolute; right: 40px; top: 40px; width: 128px; height: 128px; border-radius: 50%; border: 9px solid #f4efe966; background: #2b1216c9; display: grid; place-items: center; font: 700 36px 'Barlow Condensed'; }
  .dot { position: absolute; left: 954px; top: 534px; width: 12px; height: 12px; border: 2px solid #fff; border-radius: 50%; }
  .tool { position: absolute; left: 50%; bottom: 40px; transform: translateX(-50%); padding: 12px 32px 15px; border-radius: 40px; background: #f4efe9; color: #2b1216; font: 700 34px 'Barlow Condensed'; border: 5px solid #b4481f; }
  .credits { position: absolute; right: 90px; top: 50%; transform: translateY(-50%); width: 640px; padding: 48px 56px; border-radius: 26px; background: #2b1216e0; display: grid; gap: 22px; }
  .credits h1 { font: 700 62px/1 'Barlow Condensed'; }
  .credits small { display: block; font: 500 28px Barlow; color: #7cc8ff; }
  .credits p { font: 600 42px/1.15 'Barlow Condensed'; }
`;

const sheetCss = `
  * { box-sizing: border-box; margin: 0; }
  body { width: 2400px; padding: 60px; background: #f4efe9; color: #2b1216; font: 500 25px/1.35 Barlow; }
  header { display: flex; align-items: baseline; gap: 34px; padding-bottom: 22px; margin-bottom: 34px; border-bottom: 7px solid #b4481f; }
  h1 { font: 700 66px/1 'Barlow Condensed'; white-space: nowrap; }
  header p { font-size: 28px; }
  main { display: grid; gap: 44px 34px; }
  img { width: 100%; display: block; border-radius: 12px; }
  h2 { display: flex; align-items: baseline; gap: 14px; margin: 16px 0 6px; font: 700 38px/1.1 'Barlow Condensed'; }
  h2 span { color: #b4481f; }
  h2 em { margin-left: auto; font: 600 27px Barlow; color: #0b6fc4; }
  p b { font-weight: 600; color: #b4481f; }
  .said { margin: 2px 0 6px; padding-left: 14px; border-left: 4px solid #0b6fc4; }
  .said b { color: #0b6fc4; }
  .said small { font-size: 20px; opacity: 0.65; }
`;

const script = (lines = []) =>
  lines
    .map(
      ([who, words, state]) =>
        `<p class="said"><b>${NAMES[who]}</b> ${words}${state ? ' <small>(draft line)</small>' : ''}</p>`,
    )
    .join('');

function overlay({ lines, hud, credits, time }) {
  let html = time === 'Play' ? '' : '<div class="skip"><kbd>Esc</kbd>Skip</div>';
  if (lines) {
    // The box types one line at a time, so the picture shows the last one.
    const [who, words] = lines.at(-1);
    html += `<div class="talk"><div class="line ${who}"><b>${NAMES[who]}</b>${words}<i></i></div></div>`;
  }
  if (hud)
    html += `<div class="goal"><b>Ledger</b> ${hud.goal}</div><div class="ring">${hud.percent}</div>
      <div class="dot"></div><div class="tool">Toothbrush</div>`;
  if (credits)
    html += `<div class="credits"><h1>Mars posting complete</h1>${CREDITS.map(
      ([job, name]) => `<p><small>${job}</small>${name}</p>`,
    ).join('')}</div>`;
  return html;
}

// Chrome follows the monitor's colours unless it is told not to.
const browser = await chromium.launch({ channel: 'chrome', args: ['--force-color-profile=srgb'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
async function save(css, body, file, options = {}) {
  await page.setContent(`<link rel="stylesheet" href="${FONTS}"><style>${css}</style>${body}`, {
    waitUntil: 'networkidle',
  });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: file, type: 'jpeg', quality: 92, ...options });
}

for (const board of BOARDS) {
  const cells = [];
  await page.setViewportSize({ width: 1920, height: 1080 });
  for (const frame of board.frames) {
    const file = path.join(boards, 'frames', `${frame.id}.jpg`);
    const render = await picture(path.join(here, 'out/frames', `${frame.id}.png`));
    await save(frameCss, `<img src="${render}">${overlay(frame)}`, file);
    cells.push(`<section><img src="${await picture(file, 'jpeg')}">
      <h2><span>${frame.id}</span>${frame.name}<em>${frame.time}</em></h2>
      ${script(frame.lines)}<p>${frame.see}</p><p><b>Camera</b> ${frame.camera}</p></section>`);
  }
  const columns = board.frames.length === 4 ? 2 : 3;
  await page.setViewportSize({ width: 2400, height: 800 });
  await save(
    sheetCss,
    `<header><h1>${board.title}</h1><p>${board.note}</p></header>
     <main style="grid-template-columns: repeat(${columns}, 1fr)">${cells.join('')}</main>`,
    path.join(boards, `${board.file}.jpg`),
    { fullPage: true },
  );
  console.log(board.file, board.frames.length, 'frames');
}

await page.setViewportSize({ width: 1920, height: 1080 });
for (const [from, to] of [
  ['ref-office', 'earth-office'],
  ['ref-boss-office', 'boss-office'],
  ['ref-boss', 'boss'],
  ['ref-ledger', 'ledger-faces'],
]) {
  const render = await picture(path.join(here, 'out/frames', `${from}.png`));
  await save(frameCss, `<img src="${render}">`, path.join(refs, 'models', `${to}.jpg`));
}
await browser.close();
