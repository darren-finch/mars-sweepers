import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { patchIndex, prepareDesktop } from '../tools/desktop-prepare.js';
import { devConfig, liveSite, packedConfig } from '../tools/env.js';

const LIVE = {
  LIVE_SITE: 'https://mars.test/',
  SUPABASE_URL: 'https://x.supabase.co',
  SUPABASE_KEY: 'sb_publishable_1',
  SUPABASE_SERVICE_KEY: 'sb_secret_1',
};

test('the desktop wrap rewrites the page to local three.js and fonts', () => {
  const html = `<link
      href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700&family=Barlow:wght@400;500;600&display=swap"
      rel="stylesheet"
    />
    <script type="importmap">
      { "imports": { "three": "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js" } }
    </script>`;
  const patched = patchIndex(html);
  assert.match(patched, /vendor\/fonts\/barlow\.css/);
  assert.match(patched, /\.\/vendor\/three\.module\.js/);
  assert.doesNotMatch(patched, /cdn\.jsdelivr\.net/);
  assert.doesNotMatch(patched, /fonts\.googleapis\.com/);
});

test('the desktop wrap copies the game and leaves private folders out', async () => {
  const out = await mkdtemp(path.join(os.tmpdir(), 'mars-desktop-'));
  try {
    await prepareDesktop(out, LIVE);
    await stat(path.join(out, 'index.html'));
    await stat(path.join(out, 'src', 'main.js'));
    await stat(path.join(out, 'src', 'desktop.js'));
    await stat(path.join(out, 'vendor', 'three.module.js'));
    await stat(path.join(out, 'vendor', 'fonts', 'barlow.css'));
    await stat(path.join(out, 'media', 'sound', 'sounds.json'));
    await stat(path.join(out, 'media', 'voice', 'voices.json'));
    await assert.rejects(stat(path.join(out, 'media', 'dialogue')), 'raw recordings stay behind');
    const text = await readFile(path.join(out, 'config.json'), 'utf8');
    const config = JSON.parse(text);
    assert.equal(config.site, 'https://mars.test');
    assert.deepEqual(
      config.servers.map(server => server.url),
      ['/s1', '/s2'],
    );
    const { version } = JSON.parse(await readFile(path.join(out, 'version.json'), 'utf8'));
    assert.match(version, /^(\d+\.\d+\.\d+(-dev)?)?$/);
    assert.doesNotMatch(text, /sb_secret/, 'the server key never leaves the server');
    const html = await readFile(path.join(out, 'index.html'), 'utf8');
    // Everything the page links to came along.
    for (const [, file] of html.matchAll(/(?:href|src)="([\w./-]+\.(?:css|js))"/g))
      await stat(path.join(out, file));
    assert.match(html, /vendor\/three\.module\.js/);
    await assert.rejects(stat(path.join(out, 'plan')));
    await assert.rejects(stat(path.join(out, 'current-build')));
    await assert.rejects(stat(path.join(out, 'src-tauri')));
    await assert.rejects(stat(path.join(out, '.env')));
    await assert.rejects(stat(path.join(out, 'tools')));
  } finally {
    await rm(out, { recursive: true, force: true });
  }
});

test('the app opens in full screen, and remembers a player who would rather not', async () => {
  const read = async file => JSON.parse(await readFile(new URL(`../src-tauri/${file}`, import.meta.url)));
  assert.equal((await read('tauri.conf.json')).app.windows[0].fullscreen, true);
  const { permissions } = await read('capabilities/default.json');
  assert.ok(permissions.includes('core:window:allow-set-fullscreen'), 'the switch may change the window');

  const saved = new Map();
  const asked = [];
  const fakes = {
    matchMedia: () => ({ matches: false }),
    localStorage: {
      getItem: key => saved.get(key) ?? null,
      setItem: (key, value) => saved.set(key, value),
      removeItem: key => saved.delete(key),
    },
    window: globalThis,
    __TAURI__: {
      window: { getCurrentWindow: () => ({ setFullscreen: async on => void asked.push(on) }) },
    },
  };
  const before = Object.keys(fakes).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]);
  for (const [key, value] of Object.entries(fakes))
    Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  try {
    const { change, restore, settings } = await import('../src/ui/settings.js');
    const { bindFullscreen, setFullscreen } = await import('../src/ui/fullscreen.js');
    assert.equal(settings.fullscreen, true);
    bindFullscreen();
    change('fov', 80);
    setFullscreen(false);
    assert.equal(JSON.parse(saved.get('mars-sweepers-settings')).fullscreen, false);
    restore('Display');
    assert.deepEqual(asked, [true, false, true]);
  } finally {
    for (const [key, old] of before)
      if (old) Object.defineProperty(globalThis, key, old);
      else delete globalThis[key];
  }
});

test('a packed app names the live game, or says why it can’t', async () => {
  assert.equal(liveSite({ DOMAIN: 'mars.test' }), 'https://mars.test');
  assert.equal(liveSite({ LIVE_SITE: 'https://a.test/play', DOMAIN: 'b.test' }), 'https://a.test');
  assert.equal(liveSite({ LIVE_SITE: 'http://localhost:8000' }), '');
  assert.throws(() => liveSite({ LIVE_SITE: 'http://mars.test' }), /https address/);
  assert.throws(() => packedConfig({}), /only find a co-op server on this computer/);
  assert.throws(() => packedConfig({ ...LIVE, SUPABASE_KEY: 'sb_secret_1' }), /secret key/);
  assert.equal(packedConfig({ ...LIVE, PROCESSES: '3' }).servers.length, 3);
  assert.match(packedConfig({ DESKTOP_SERVER: 'local' }).servers[0].url, /localhost/);
  // So does the window for working on the game, unless there is no live game to use.
  assert.equal(devConfig(LIVE).site, 'https://mars.test');
  assert.equal(devConfig({ ...LIVE, DESKTOP_SERVER: 'local' }).site, undefined);
  assert.equal(devConfig({}).site, undefined);
  assert.throws(() => devConfig({ DESKTOP_SERVER: 'live' }), /LIVE_SITE|only find a co-op server/);

  const out = await mkdtemp(path.join(os.tmpdir(), 'mars-desktop-'));
  try {
    await assert.rejects(prepareDesktop(out, {}), /LIVE_SITE/);
  } finally {
    await rm(out, { recursive: true, force: true });
  }
});
