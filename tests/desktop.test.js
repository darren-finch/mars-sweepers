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
    const text = await readFile(path.join(out, 'config.json'), 'utf8');
    const config = JSON.parse(text);
    assert.equal(config.site, 'https://mars.test');
    assert.deepEqual(
      config.servers.map(server => server.url),
      ['/s1', '/s2'],
    );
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

test('a packed app names the live game, or says why it can’t', async () => {
  assert.equal(liveSite({ DOMAIN: 'mars.test' }), 'https://mars.test');
  assert.equal(liveSite({ LIVE_SITE: 'https://a.test/play', DOMAIN: 'b.test' }), 'https://a.test');
  assert.equal(liveSite({ LIVE_SITE: 'http://localhost:8000' }), '');
  assert.throws(() => liveSite({ LIVE_SITE: 'http://mars.test' }), /https address/);
  assert.throws(() => packedConfig({}), /only find a co-op server on this computer/);
  assert.throws(() => packedConfig({ ...LIVE, SUPABASE_KEY: 'sb_secret_1' }), /secret key/);
  assert.equal(packedConfig({ ...LIVE, PROCESSES: '3' }).servers.length, 3);
  assert.match(packedConfig({ DESKTOP_SERVER: 'local' }).servers[0].url, /localhost/);
  // Working on the game uses this computer until it is told otherwise.
  assert.equal(devConfig(LIVE).site, undefined);
  assert.equal(devConfig({ ...LIVE, DESKTOP_SERVER: 'live' }).site, 'https://mars.test');

  const out = await mkdtemp(path.join(os.tmpdir(), 'mars-desktop-'));
  try {
    await assert.rejects(prepareDesktop(out, {}), /LIVE_SITE/);
  } finally {
    await rm(out, { recursive: true, force: true });
  }
});
