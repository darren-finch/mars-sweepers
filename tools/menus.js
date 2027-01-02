// Photographs every menu and window, to compare the look of the screens.
//   npm run menus
//   npm run menus -- --size=1920x1080 --only=pause,shop
//   npm run menus -- --size=390x844 --mobile
// Pictures go to tools/autopilot/out/menus/<size>/.
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { startCoop } from '../server/index.js';
import { createProfiles } from '../server/profiles.js';
import { startServer } from './serve.js';

const { values: options } = parseArgs({
  options: {
    size: { type: 'string', default: '1280x720' },
    only: { type: 'string' },
    mobile: { type: 'boolean' },
  },
});
const [width, height] = options.size.split('x').map(Number);
const out = fileURLToPath(new URL(`./autopilot/out/menus/${options.size}/`, import.meta.url));
const three = fileURLToPath(new URL('../node_modules/three/build/three.module.js', import.meta.url));
const wanted = name => !options.only || options.only.split(',').some(part => name.startsWith(part));
await mkdir(out, { recursive: true });
const dir = await mkdtemp(path.join(tmpdir(), 'mars-menus-'));
const coop = await startCoop({ port: 0, dir, guests: true, profiles: createProfiles({ guests: true }) });
const server = await startServer(0);
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] });
const page = await browser.newPage({
  viewport: { width, height },
  ...(options.mobile && { hasTouch: true, isMobile: true, deviceScaleFactor: 2 }),
});
page.setDefaultTimeout(15000);
const errors = [];
page.on('pageerror', e => errors.push(e.stack || e.message));
page.on('console', m => m.type() === 'error' && errors.push(m.text()));
await page.route('**/config.json', route =>
  route.fulfill({
    json: { guests: true, servers: [{ id: '1', name: 'Test', url: `http://localhost:${coop.port}` }] },
  }),
);
await page.route('https://cdn.jsdelivr.net/**', route =>
  route.fulfill({
    path: three,
    contentType: 'text/javascript',
    headers: { 'Access-Control-Allow-Origin': '*' },
  }),
);
async function shoot(name, wait = 350) {
  if (!wanted(name)) return;
  await page.waitForTimeout(wait);
  await page.screenshot({ path: path.join(out, `${name}.png`) });
  // Anything wider than its window is cut off.
  const cut = await page.evaluate(() =>
    [...document.querySelectorAll('button, h2, h3, p, b, small, dd, dt, label')]
      .filter(node => {
        const { left, right, width: w } = node.getBoundingClientRect();
        return (
          w && node.checkVisibility({ visibilityProperty: true }) && (left < -2 || right > innerWidth + 2)
        );
      })
      .map(node => node.textContent.trim().slice(0, 40)),
  );
  if (cut.length) console.log(`${name}: past the edge of the screen: ${cut.slice(0, 5).join(' | ')}`);
}

try {
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => window.marsSweepers);
  await shoot('title-home', 1500);
  await page.click('#bSettings');
  await shoot('title-settings');
  await page.keyboard.press('Escape');
  await page.click('#bFriends');
  await page.waitForSelector('#together [name=name]', { state: 'visible' });
  await page.fill('#together [name=name]', 'Ada');
  await page.click('#together button[type=submit]');
  await page.waitForSelector('#together [name=code]', { state: 'visible' });
  await shoot('title-join');
  await page.click('#bBackMulti');
  await page.click('#bProfile');
  await page.waitForSelector('.skinStage canvas');
  await shoot('title-profile', 4500);
  await page.click('[data-look="4"]');
  await shoot('title-profile-locked', 1500);
  // A mystery: its outline, and what earns it.
  await page.click('[data-hidden]:not(img), .skin.secret button.figure');
  await shoot('title-profile-mystery', 1500);
  // What playtesters get: an outline here, and the whole emote in gray on the next page.
  await page.click('.skin:has(button.report) button.figure');
  await page.evaluate(() =>
    document.querySelector('.skin button.report').scrollIntoView({ block: 'center' }),
  );
  await shoot('title-profile-reward', 1500);
  await page.click('#profile-emotes');
  await shoot('title-profile-emotes', 1700);
  for (const [n, when] of [6000, 7000, 2600].entries()) {
    await page.click(`.emote:nth-child(${n + 1}):has(button.report) button.watch`);
    await shoot(`title-profile-emotes-reward-${n + 1}`, when);
  }
  await page.evaluate(() => document.querySelector('.emote.secret')?.scrollIntoView({ block: 'center' }));
  await shoot('title-profile-emotes-mystery');
  await page.keyboard.press('Escape');
  await page.click('#bNew');
  await shoot('title-new');
  await page.keyboard.press('Escape');

  // A creative world shows every card, and a contract world shows what is still locked.
  for (const creative of [false, true]) {
    await page.evaluate(
      creative => window.marsSweepers.choose({ size: 0, name: 'Menus', seed: 7, creative }),
      creative,
    );
    await page.waitForFunction(() => !document.querySelector('#hud').hidden);
    const kind = creative ? 'creative' : 'contract';
    const windows = ['shop', 'lab', 'monitor', 'inventory', 'records'];
    for (const name of windows) {
      await page.evaluate(name => window.marsSweepers.panel(name), name);
      await shoot(`${name}-${kind}`, 1800);
      const tabs = page.locator('dialog[open] nav button');
      if (creative || name === 'shop')
        for (let i = 1; i < (await tabs.count()); i++) {
          await tabs.nth(i).click();
          await shoot(`${name}-${kind}-${i}`, 900);
        }
      await page.keyboard.press('Escape');
    }
    if (creative) {
      await page.evaluate(() => window.marsSweepers.command({ type: 'equip', tool: 23 }));
      await page.waitForTimeout(300);
      await page.evaluate(() => window.marsSweepers.panel('build'));
      await shoot('build', 1500);
      await page.keyboard.press('Escape');
      await page.keyboard.press('Escape');
      if (await page.isVisible('#menu')) await page.click('#resume');
    }
    await page.evaluate(() => document.querySelector('#bMenu').click());
    await page.waitForSelector('#menu[open]');
    const pages = creative ? ['Settings', 'Guide'] : ['Co-op', 'Guide', 'Profile'];
    for (const name of pages) {
      await page.click(`#tabs button:text-is("${name}")`);
      await shoot(`pause-${name.toLowerCase()}`, name === 'Profile' ? 4500 : 350);
      if (name !== 'Guide' && name !== 'Settings') continue;
      for (const tab of await page.locator('#page .pageTabs button').all()) {
        await tab.click();
        const key = await tab.getAttribute('data-tab');
        await shoot(`pause-${name.toLowerCase()}-${kind}-${key.toLowerCase()}`);
      }
    }
    if (!creative) {
      await page.click('[data-sign-out]');
      await page.waitForSelector('[data-sign-in]');
      if (await page.evaluate(() => window.marsSweepers.state.players[0].account))
        errors.push('The world still counts for whoever signed out.');
      await shoot('pause-signed-out');
    }
    // Ground pound and a step to the left must not light up the words.
    await page.keyboard.press('Control+A');
    const picked = await page.evaluate(() => String(getSelection()).trim());
    if (picked) errors.push(`Text can be selected: ${picked.slice(0, 80)}`);
    await page.click('#resume');
    await page.evaluate(() => window.marsSweepers.toTitle());
  }
  if (errors.length) throw new Error(errors.join('\n'));
  console.log(`Pictures of the menus are in ${out}`);
} catch (error) {
  console.error(error, errors);
  await page.screenshot({ path: path.join(out, 'failed.png') });
  process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
  await coop.stop();
  await rm(dir, { recursive: true, force: true });
}
