// PowerShell: npm run autopilot -- --help
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { startServer } from '../serve.js';
import { fly, planets } from './flight.js';
import { budgets, budgetMisses } from './metrics.js';

const out = fileURLToPath(new URL('./out/', import.meta.url));
const three = fileURLToPath(new URL('../../node_modules/three/build/three.module.js', import.meta.url));
const { values: options } = parseArgs({
  options: {
    planet: { type: 'string' },
    planets: { type: 'string' },
    channel: { type: 'string' },
    mobile: { type: 'boolean' },
    headed: { type: 'boolean' },
    offline: { type: 'boolean' },
    shots: { type: 'boolean' },
    'allow-software': { type: 'boolean' },
    help: { type: 'boolean', short: 'h' },
  },
});

if (options.help) {
  console.log(`npm run autopilot -- [options]
  --planet=large         One planet; default all. Also --planets=small,medium
  --shots                Write a 3x3 PNG per planet to tools/autopilot/out/
  --mobile               Landscape touch viewport, phone budgets (not real phone hardware)
  --headed               Show the browser
  --channel=chromium     Select browser (Windows tries installed Chrome first)
  --offline              Skip web fonts; three.js is always local
  --allow-software       Report performance misses without failing on a software GPU only`);
  process.exit(0);
}

const mode = options.mobile ? 'mobile' : 'desktop';
const limits = budgets[mode];
const device = options.mobile
  ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }
  : { viewport: { width: 1280, height: 720 } };
const names = options.planet ?? options.planets;
const selected =
  names === undefined
    ? planets
    : names.split(',').map(name => {
        const planet = planets.find(p => p.name === name.trim().toLowerCase());
        if (!planet) throw new Error(`Unknown planet "${name}". Choose small, medium or large.`);
        return planet;
      });

async function launch() {
  const config = {
    headless: !options.headed,
    args: ['--enable-gpu', '--enable-precise-memory-info'],
  };
  // Use full Chrome/Chromium's modern headless mode, not the GPU-less headless shell.
  if (process.platform === 'win32' && !options.channel) {
    try {
      return await chromium.launch({ ...config, channel: 'chrome' });
    } catch (e) {
      if (!/not found|not installed|doesn't exist/i.test(e.message)) throw e;
      console.warn('Chrome unavailable; using Playwright Chromium.');
    }
  }
  return chromium.launch({ ...config, channel: options.channel ?? 'chromium' });
}

async function renderer(browser) {
  const cdp = await browser.newBrowserCDPSession();
  try {
    const { gpu } = await cdp.send('SystemInfo.getInfo');
    return gpu.auxAttributes?.glRenderer || gpu.devices[0]?.deviceString || 'unknown';
  } finally {
    await cdp.detach();
  }
}

async function routeRequest(route, base) {
  const url = route.request().url();
  if (url === 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js') {
    return route.fulfill({
      path: three,
      contentType: 'text/javascript',
      headers: { 'Access-Control-Allow-Origin': '*' },
    });
  }
  if (options.offline && url.startsWith('https://fonts.googleapis.com/')) {
    return route.fulfill({ body: '', contentType: 'text/css' });
  }
  if (options.offline && !url.startsWith(base)) return route.abort();
  return route.continue();
}

async function runPlanet(browser, base, planet, gpu) {
  const context = await browser.newContext(device);
  const errors = [];
  const result = { planet: planet.name, mode, gpu, limits, errors };
  const sheet = options.shots ? path.join(out, `${planet.name}-${mode}.png`) : null;
  let timer;
  try {
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.stack || error.message));
    page.on('crash', () => errors.push('Renderer crashed'));
    page.on('console', msg => {
      if (msg.type() === 'error') errors.push(`${msg.text()} (${msg.location().url})`);
    });
    await context.route('**/*', route => routeRequest(route, base));
    await page.goto(base);
    // page.evaluate has no default timeout if a worker command stops replying.
    await Promise.race([
      fly(page, planet, result, sheet),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('Flight timed out')), 180000);
      }),
    ]);
  } catch (e) {
    errors.push(e.stack || e.message);
  } finally {
    clearTimeout(timer);
    await context.close();
  }
  result.misses = result.memory ? budgetMisses(result, limits) : [];
  const software = /swiftshader|llvmpipe|software|basic render|warp/i.test(result.gpu);
  result.waived = Boolean(result.misses.length && software && options['allow-software']);
  result.ok = !errors.length && (!result.misses.length || result.waived);
  return result;
}

function print(r) {
  const status = !r.ok ? 'FAIL' : r.waived ? 'WARN' : 'PASS';
  console.log(`\n${status} ${r.planet} (${mode})`);
  console.log(`  WebGL: ${r.gpu}`);
  const ms = n => n.toFixed(2);
  if (r.frameMs) {
    console.log(`  ${r.samples} rAF intervals, ${ms(r.fps)} fps (target ${limits.fps})`);
    for (const [name, values] of [
      ['frame', r.frameMs],
      ['simulation', r.simMs],
    ]) {
      const target = name === 'simulation' ? ` (max ${limits.simMs} ms)` : '';
      const { mean, median, p95, max } = values;
      console.log(
        `  ${name} ms mean ${ms(mean)}, median ${ms(median)}, p95 ${ms(p95)}, max ${ms(max)}${target}`,
      );
    }
  }
  if (r.memory) {
    const { estimateMB, source, excludes } = r.memory;
    console.log(`  ~${estimateMB.toFixed(1)}/${limits.memoryMB} MB: ${source}; excludes ${excludes}`);
  }
  if (r.sweep) {
    const { kg, seconds, kgPerSecond } = r.sweep;
    console.log(`  sweep ${kg.toFixed(3)} kg in ${seconds} s (${kgPerSecond.toFixed(3)} kg/s)`);
  }
  if (r.loadMs !== undefined) {
    const target = `save/load each < ${limits.loadMs} ms`;
    console.log(`  start ${ms(r.startMs)} ms, save ${ms(r.saveMs)} ms, load ${ms(r.loadMs)} ms (${target})`);
  }
  if (r.masksRestored) console.log(`  ${r.masksRestored} swept mask(s) restored byte for byte`);
  if (r.lap) {
    const { seconds, targetSeconds, north, south } = r.lap;
    console.log(`  lap ${ms(seconds / 60)} min (${targetSeconds / 60} ±5%), north ${north}, south ${south}`);
  }
  if (r.fleet) {
    const { total, near, fps, simMs, estimateMB } = r.fleet;
    console.log(
      `  ${total} robots (${near} near): ${ms(fps)} fps, simulation p95 ${ms(simMs.p95)} max ${ms(simMs.max)} ms, ~${estimateMB.toFixed(1)} MB`,
    );
  }
  if (r.misses.length)
    console.log(`  budget misses${r.waived ? ' (software waiver)' : ''}: ${r.misses.join(', ')}`);
  for (const error of r.errors) console.error(`  ${error}`);
}

await mkdir(out, { recursive: true });
const browser = await launch();
const server = await startServer(0);
try {
  const base = `http://localhost:${server.address().port}/`;
  const gpu = await renderer(browser);
  console.log(`${browser.version()} · ${gpu} · ${mode} ${device.viewport.width}×${device.viewport.height}`);
  const report = [];
  for (const planet of selected) {
    const result = await runPlanet(browser, base, planet, gpu);
    print(result);
    report.push(result);
  }
  const file = path.join(out, `report-${mode}.json`);
  await writeFile(file, JSON.stringify(report, null, 2));
  console.log(`\nReport: ${path.relative(process.cwd(), file)}`);
  if (report.some(r => !r.ok)) process.exitCode = 1;
} finally {
  server.close();
  await browser.close();
}
