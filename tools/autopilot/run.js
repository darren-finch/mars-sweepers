// Autopilot: plays the real game in a headless browser and checks that the main systems work.
// Usage: npm run autopilot [-- --planets=small,medium --build=current-build --headed --offline]
//   --build=current-build  runs the old single-file build instead, for comparison
//   --offline              serves three.js from node_modules and blocks other outside requests
// First time only: npx playwright install chromium
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { startServer } from '../serve.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ROOT, 'tools', 'autopilot', 'out');
const arg = (name, dflt) => {
  const a = process.argv.find(x => x.startsWith(`--${name}`));
  return a ? (a.includes('=') ? a.split('=')[1] : true) : dflt;
};
const planets = String(arg('planets', 'small,medium,large')).split(',');
const build = String(arg('build', '.'));
const offline = !!arg('offline', false);
const THREE_DIR = path.join(ROOT, 'node_modules', 'three', 'build');

// Each step runs inside the page with m = window.marsSweepers and returns a result object.
const STEPS = [
  [
    'toothbrush picks up dust',
    `m.P.p=m.fromLoc(0,16);m.P.f=m.V(0,0,1);m.P.pitch=-.6;m.inp.sweep=true;
    for(let i=0;i<300;i++)m.step(.03);m.inp.sweep=false;const kg=m.tot(m.G.load);return {ok:kg>0.2,tank:+kg.toFixed(2)}`,
  ],
  [
    'finishing a hex pays its bonus',
    `const p=m.fromLoc(0,22),h=m.hexAt(p.x,p.y,p.z),c=m.hexV(h),b=m.G.money;
    for(let i=0;i<40&&!m.hexDone[h];i++)m.sweep(c,6,50);m.step(.03);return {ok:m.hexDone[h]===1&&m.G.hexes>=1&&m.G.money>b,hexes:m.G.hexes,bonus:+(m.G.money-b).toFixed(2)}`,
  ],
  [
    'sell at the depot chute',
    `m.P.p=m.fromLoc(0,3);for(let i=0;i<60;i++)m.step(.03);return {ok:m.G.money>0&&m.tot(m.G.load)<.01,money:+m.G.money.toFixed(2)}`,
  ],
  [
    'buy every tool and five vehicles',
    `m.G.money=9e8;for(let i=5;i<15;i++)m.G.ship[i]=1e7;m.open('shop');return {ok:true}`,
    'shop',
  ],
  [
    'drive a vehicle',
    `m.close();const c=m.G.cars[0];c.p=m.fromLoc(4,40);c.load=[0,0,0,0,0];m.P.p=c.p.clone();m.step(.01);m.P.car=0;
    const h=m.G.hexes;m.keys.KeyW=true;for(let i=0;i<300;i++)m.step(.05);m.keys.KeyW=false;return {ok:m.tot(c.load)>0,loaded:Math.round(m.tot(c.load)),hexes:m.G.hexes-h}`,
  ],
  [
    'factory line: hoppers, smelter, kiln, assembler',
    `m.P.car=-1;const mk=(k,x,z,to)=>{m.addNode(k,m.fromLoc(x,z),to);return m.nodes.length-1};
    const asm=mk(4,34,4,-1),sm=mk(2,44,12,asm),ki=mk(1,30,24,-1),h1=mk(0,60,18,sm),h2=mk(0,34,44,ki);m.nodes.forEach(m.layBelt);
    m.nodes[h1].out[1]=600;m.nodes[h1].out[3]=600;m.nodes[h2].out[0]=300;m.nodes[h2].out[2]=300;const a=[...m.G.ship];
    for(let i=0;i<2600;i++)m.step(.05);const d=m.G.ship.map((v,i)=>Math.round(v-a[i]));
    return {ok:d[5]>0&&d[10]>0,bricks:d[5],ingots:d[7],solarPanels:d[10]}`,
  ],
  [
    'robots',
    `for(let i=0;i<4;i++)m.spawnBot();const h=m.G.hexes;for(let i=0;i<1200;i++)m.step(.05);return {ok:m.bots.length>=4,hexesFinished:m.G.hexes-h}`,
  ],
  [
    'simulation speed',
    `const t=performance.now();for(let i=0;i<300;i++)m.step(.016);const ms=(performance.now()-t)/300;return {ok:ms<16,msPerStep:+ms.toFixed(2)}`,
  ],
  ['orbit view', `m.open('map');return {ok:true}`, 'map'],
  ['save', `m.close();const s=m.save();return {ok:!!s&&s.length>1000,bytes:s?s.length:0}`],
];

async function runPlanet(browser, base, planet, report) {
  const page = await browser.newPage({ viewport: { width: 1000, height: 640 } });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e.message || e)));
  page.on('console', msg => {
    if (msg.type() === 'error' && !/Failed to load resource/.test(msg.text())) errors.push(msg.text());
  });
  await page.route('**/*', route => {
    const url = route.request().url();
    const three = url.match(/cdn\.jsdelivr\.net\/npm\/three@0\.160\.0\/build\/(.+)$/);
    if (three && fs.existsSync(path.join(THREE_DIR, three[1])))
      return route.fulfill({
        body: fs.readFileSync(path.join(THREE_DIR, three[1])),
        contentType: 'text/javascript',
      });
    if (offline && !url.startsWith(base)) return route.abort();
    return route.continue();
  });
  const r = { planet, build, steps: [], errors };
  const t0 = Date.now();
  try {
    await page.goto(base + (build === '.' ? '' : build.replace(/\/?$/, '/')) + 'index.html');
    await page.waitForSelector(`#pl_${planet}`, { timeout: 60000 });
    await page.waitForTimeout(1500);
    await page.click(`#pl_${planet}`);
    await page.waitForSelector('#hud:not([hidden])', { timeout: 240000 });
  } catch (e) {
    errors.push('could not start the planet: ' + String(e.message || e).split('\n')[0]);
    await page.close();
    r.ok = false;
    report.push(r);
    return r;
  }
  r.secondsToPlay = +((Date.now() - t0) / 1000).toFixed(1);
  for (const [name, code, extra] of STEPS) {
    let res;
    try {
      res = await page.evaluate(`(()=>{const m=window.marsSweepers;${code}})()`);
      if (extra === 'shop') {
        await page.click('[data-tab=gear]');
        for (const id of ['t1', 't2', 't3', 't5', 't4', 't6', 't7', 't8']) await page.click('#b_' + id);
        await page.click('[data-tab=cars]');
        for (const id of ['c0', 'c1', 'c2', 'c3', 'c4']) await page.click('#b_' + id);
        res = await page.evaluate(
          `(()=>{const m=window.marsSweepers;return {ok:m.G.own.every(Boolean)&&m.G.cars.length>=5,tools:m.G.own.filter(Boolean).length,vehicles:m.G.cars.length}})()`,
        );
      }
      if (extra === 'map') {
        await page.waitForTimeout(400);
        res.ok = await page.isVisible('#map');
      }
    } catch (e) {
      res = { ok: false, error: String(e.message || e).split('\n')[0] };
    }
    r.steps.push({ name, ...res });
    if (!res.ok) break;
  }
  fs.mkdirSync(OUT, { recursive: true });
  await page.evaluate(`window.marsSweepers.close()`).catch(() => {});
  await page.screenshot({ path: path.join(OUT, `${build === '.' ? 'new' : 'old'}-${planet}.png`) });
  await page.close();
  r.ok = r.steps.length === STEPS.length && r.steps.every(s => s.ok) && errors.length === 0;
  report.push(r);
  return r;
}

const server = await startServer(0);
const base = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ headless: !arg('headed', false) });
const report = [];
for (const planet of planets) {
  const r = await runPlanet(browser, base, planet, report);
  console.log(
    `\n${r.ok ? 'PASS' : 'FAIL'}  ${planet} planet (${build === '.' ? 'new build' : build}), ready to play in ${r.secondsToPlay} s`,
  );
  for (const s of r.steps) {
    const { name, ok, ...rest } = s;
    console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}  ${JSON.stringify(rest)}`);
  }
  for (const e of r.errors) console.log('  error: ' + e.slice(0, 300));
}
fs.writeFileSync(
  path.join(OUT, `report-${build === '.' ? 'new' : 'old'}.json`),
  JSON.stringify(report, null, 2),
);
await browser.close();
server.close();
console.log(`\nScreenshots and report: ${path.relative(ROOT, OUT)}`);
process.exit(report.every(r => r.ok) ? 0 : 1);
