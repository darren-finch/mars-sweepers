// Puts the finished voices from media/dialogue/finished into the game, as small OGG files
// in media/voice/ with a list of how long each one lasts. Needs ffmpeg.
// PowerShell: npm run import-voices
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const root = fileURLToPath(new URL('../media/', import.meta.url));
const from = path.join(root, 'dialogue/finished');
const to = path.join(root, 'voice');
const AT_ONCE = 6;

const files = (await readdir(from)).filter(name => name.endsWith('.wav')).sort();
if (!files.length) throw new Error('There are no finished voices. Run the voice tools first.');
const seen = new Map();
const takes = [];
for (const file of files) {
  const bytes = await readFile(path.join(from, file));
  const name = file.replace('.wav', '');
  const print = createHash('sha256').update(bytes).digest('hex');
  // The same recording under two names is a slip, and would be heard twice in a row.
  if (seen.has(print)) console.warn(`${name} is the same recording as ${seen.get(print)}. Left out.`);
  else {
    seen.set(print, name);
    const rate = bytes.readUInt32LE(28); // Bytes a second.
    takes.push([name, Number((bytes.length / rate).toFixed(2))]);
  }
}
await rm(to, { recursive: true, force: true });
await mkdir(to, { recursive: true });
for (let i = 0; i < takes.length; i += AT_ONCE)
  await Promise.all(
    takes.slice(i, i + AT_ONCE).map(([name]) => {
      const args = ['-v', 'error', '-i', path.join(from, `${name}.wav`), '-map_metadata', '-1'];
      // Without this, every run gives the same sound a different file.
      args.push('-c:a', 'libvorbis', '-q:a', '5', '-fflags', '+bitexact', '-flags:a', '+bitexact');
      return run('ffmpeg', [...args, path.join(to, `${name}.ogg`)]);
    }),
  );
await writeFile(path.join(to, 'voices.json'), `${JSON.stringify(Object.fromEntries(takes), null, 2)}\n`);
console.log(`${takes.length} takes in media/voice/`);
