// Copies the browser game into desktop/dist for the Tauri wrap.
// The wrap loads the same JavaScript. This step only gathers the files a
// Windows window can open without the Node static server or a CDN.
import { cp, copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadEnv, localConfig, ROOT } from './env.js';

export const DIST = path.join(ROOT, 'desktop', 'dist');
const THREE = path.join(ROOT, 'node_modules', 'three', 'build', 'three.module.js');
const FONT_DIR = path.join(ROOT, 'desktop', 'fonts');
const FONT_LINK =
  /<link\s+href="https:\/\/fonts\.googleapis\.com\/css2\?family=Barlow[^"]+"\s+rel="stylesheet"\s*\/>/;
const THREE_CDN = 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

export function patchIndex(html) {
  if (!FONT_LINK.test(html)) throw new Error('The desktop wrap could not find the Google Fonts link.');
  if (!html.includes(THREE_CDN)) throw new Error('The desktop wrap could not find the three.js CDN import.');
  return html
    .replace(FONT_LINK, '<link rel="stylesheet" href="vendor/fonts/barlow.css" />')
    .replace(THREE_CDN, './vendor/three.module.js');
}

export async function prepareDesktop(out = DIST) {
  await rm(out, { recursive: true, force: true });
  await mkdir(path.join(out, 'vendor', 'fonts'), { recursive: true });
  await copyFile(path.join(ROOT, 'index.html'), path.join(out, 'index.html'));
  await copyFile(path.join(ROOT, 'styles.css'), path.join(out, 'styles.css'));
  await cp(path.join(ROOT, 'src'), path.join(out, 'src'), { recursive: true });
  await cp(path.join(ROOT, 'media'), path.join(out, 'media'), { recursive: true });
  await copyFile(THREE, path.join(out, 'vendor', 'three.module.js'));
  await cp(FONT_DIR, path.join(out, 'vendor', 'fonts'), { recursive: true });
  const html = patchIndex(await readFile(path.join(out, 'index.html'), 'utf8'));
  await writeFile(path.join(out, 'index.html'), html);
  await writeFile(path.join(out, 'config.json'), `${JSON.stringify(localConfig(loadEnv()), null, 2)}\n`);
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const out = await prepareDesktop();
  console.log(`Desktop files are ready in ${path.relative(ROOT, out)}`);
}
