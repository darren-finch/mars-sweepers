import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { patchIndex, prepareDesktop } from '../tools/desktop-prepare.js';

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
    await prepareDesktop(out);
    await stat(path.join(out, 'index.html'));
    await stat(path.join(out, 'src', 'main.js'));
    await stat(path.join(out, 'src', 'desktop.js'));
    await stat(path.join(out, 'vendor', 'three.module.js'));
    await stat(path.join(out, 'vendor', 'fonts', 'barlow.css'));
    await stat(path.join(out, 'media', 'sound', 'sounds.json'));
    const config = JSON.parse(await readFile(path.join(out, 'config.json'), 'utf8'));
    assert.ok(Array.isArray(config.servers));
    const html = await readFile(path.join(out, 'index.html'), 'utf8');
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
