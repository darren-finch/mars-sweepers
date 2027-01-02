// Copies the browser game into desktop/dist for the Tauri wrap.
// The wrap loads the same JavaScript. This step only gathers the files a
// Windows window can open without the Node static server or a CDN.
import { cp, copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadEnv, packedConfig, ROOT } from './env.js';
import { versionFile } from './version.js';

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

export async function prepareDesktop(out = DIST, env = loadEnv()) {
  // Before anything else, because this is what stops a build that nobody could play online.
  const config = packedConfig(env);
  await rm(out, { recursive: true, force: true });
  await mkdir(path.join(out, 'vendor', 'fonts'), { recursive: true });
  await copyFile(path.join(ROOT, 'index.html'), path.join(out, 'index.html'));
  await copyFile(path.join(ROOT, 'styles.css'), path.join(out, 'styles.css'));
  await cp(path.join(ROOT, 'src'), path.join(out, 'src'), { recursive: true });
  // The raw recordings stay behind. The game plays the small copies in media/voice/.
  const workshop = path.join(ROOT, 'media', 'dialogue');
  // So do the whole songs, which are only there to be cut. See emote-songs.js.
  const whole = path.join(ROOT, 'media', 'music', 'emotes');
  await cp(path.join(ROOT, 'media'), path.join(out, 'media'), {
    recursive: true,
    filter: file =>
      path.resolve(file) !== workshop &&
      !(path.dirname(path.resolve(file)) === whole && file.endsWith('.mp3')),
  });
  await copyFile(THREE, path.join(out, 'vendor', 'three.module.js'));
  await cp(FONT_DIR, path.join(out, 'vendor', 'fonts'), { recursive: true });
  const html = patchIndex(await readFile(path.join(out, 'index.html'), 'utf8'));
  await writeFile(path.join(out, 'index.html'), html);
  await writeFile(path.join(out, 'config.json'), `${JSON.stringify(config, null, 2)}\n`);
  await writeFile(path.join(out, 'version.json'), `${versionFile()}\n`);
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const out = await prepareDesktop();
    const { site } = JSON.parse(await readFile(path.join(out, 'config.json'), 'utf8'));
    console.log(`Desktop files are ready in ${path.relative(ROOT, out)}`);
    console.log(
      site ? `They use the live game at ${site}` : 'They only use a co-op server on this computer.',
    );
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
