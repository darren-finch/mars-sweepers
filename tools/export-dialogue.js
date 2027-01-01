// Turns Audacity projects into plain WAV files, without Audacity and without touching the
// projects. An .aup3 file is an SQLite database: the document says which blocks of samples
// each clip uses, in a compact binary form of XML. PowerShell:
//   node tools/export-dialogue.js
//
// It reads simple recordings: clips laid on one or two channels. It stops, rather than
// guessing, if a project holds effects, mutes, fades or stretched clips.
import { copyFile, mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const from = path.join(root, 'media/dialogue/project-files');
const to = path.join(root, 'media/dialogue/exported');
const TEXT = { 1: 'utf8', 2: 'utf16le' };

// The document as nested { tag, attributes, children }.
function readDocument(dict, doc) {
  const names = new Map();
  const top = { tag: 'root', attributes: {}, children: [] };
  const stack = [top];
  let width = 1;
  for (const bytes of [dict, doc]) {
    const data = Buffer.from(bytes);
    let i = 0;
    const take = (method, size) => {
      const value = data[method](i);
      i += size;
      return value;
    };
    const text = size => {
      const part = data.subarray(i, i + size);
      i += size;
      if (width === 4) {
        const codes = [];
        for (let k = 0; k < size; k += 4) codes.push(part.readUInt32LE(k));
        return String.fromCodePoint(...codes);
      }
      return part.toString(TEXT[width]);
    };
    const id = () => take('readUInt16LE', 2);
    const set = value => name => (stack.at(-1).attributes[names.get(name)] = value());
    const number = (method, size, digits) =>
      set(() => {
        const value = Number(take(method, size));
        if (digits) i += 4;
        return value;
      });
    const fields = {
      3: set(() => text(take('readInt32LE', 4))),
      4: number('readInt32LE', 4),
      5: number('readUInt8', 1),
      6: number('readInt32LE', 4),
      7: number('readBigInt64LE', 8),
      8: number('readUInt32LE', 4),
      9: number('readFloatLE', 4, true),
      10: number('readDoubleLE', 8, true),
    };
    while (i < data.length) {
      const type = take('readUInt8', 1);
      if (type === 0) width = take('readUInt8', 1);
      else if (type === 1) {
        const node = { tag: names.get(id()), attributes: {}, children: [] };
        stack.at(-1).children.push(node);
        stack.push(node);
      } else if (type === 2) {
        id();
        stack.pop();
      } else if (fields[type]) fields[type](id());
      else if (type === 11 || type === 12) text(take('readInt32LE', 4));
      else if (type === 15) {
        const key = id();
        names.set(key, text(id()));
      } else if (type !== 13 && type !== 14) throw new Error(`unknown field ${type}`);
    }
  }
  return top;
}

const all = (node, tag) =>
  node.children.flatMap(child => [...(child.tag === tag ? [child] : []), ...all(child, tag)]);

function samplesOf(row) {
  const bytes = Buffer.from(row.samples);
  const kind = row.sampleformat >>> 16;
  const size = kind === 2 ? 2 : 4;
  const out = new Float32Array(bytes.length / size);
  for (let i = 0; i < out.length; i++)
    if (row.sampleformat === 0x4000f) out[i] = bytes.readFloatLE(i * 4);
    else out[i] = kind === 2 ? bytes.readInt16LE(i * 2) / 32768 : bytes.readInt32LE(i * 4) / 8388608;
  return out;
}

function channelOf(db, track) {
  const { rate, mute, gain = 1 } = track.attributes;
  const clips = all(track, 'waveclip');
  const plain = clips.every(
    ({ attributes: a }) => !a.trimLeft && !a.trimRight && !a.centShift && (a.clipStretchRatio ?? 1) === 1,
  );
  const faded = all(track, 'envelope').some(one => one.attributes.numpoints);
  if (mute || gain !== 1 || !plain || faded || all(track, 'effect').length)
    throw new Error('has edits this tool does not read: export it from Audacity');
  const block = db.prepare('select sampleformat, samples from sampleblocks where blockid = ?');
  const parts = clips.flatMap(clip => {
    const offset = Math.round(clip.attributes.offset * rate);
    return all(clip, 'waveblock').map(({ attributes: a }) => ({
      at: offset + a.start,
      // A negative id is that many samples of silence.
      samples: a.blockid > 0 ? samplesOf(block.get(a.blockid)) : new Float32Array(-a.blockid),
    }));
  });
  const out = new Float32Array(Math.max(...parts.map(part => part.at + part.samples.length)));
  for (const part of parts) out.set(part.samples, part.at);
  return out;
}

// 32-bit float, exactly as recorded.
function wav(channels, rate) {
  const length = Math.max(...channels.map(one => one.length));
  const size = length * channels.length * 4;
  const out = Buffer.alloc(44 + size);
  out.write('RIFF', 0);
  out.writeUInt32LE(36 + size, 4);
  out.write('WAVEfmt ', 8);
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(3, 20);
  out.writeUInt16LE(channels.length, 22);
  out.writeUInt32LE(rate, 24);
  out.writeUInt32LE(rate * channels.length * 4, 28);
  out.writeUInt16LE(channels.length * 4, 32);
  out.writeUInt16LE(32, 34);
  out.write('data', 36);
  out.writeUInt32LE(size, 40);
  for (let i = 0; i < length; i++)
    channels.forEach((one, c) => out.writeFloatLE(one[i] ?? 0, 44 + 4 * (i * channels.length + c)));
  return out;
}

// SQLite writes beside any database it opens, so only ever open a copy.
const scratch = await mkdtemp(path.join(tmpdir(), 'dialogue-'));
await mkdir(to, { recursive: true });
let count = 0;
try {
  for (const file of (await readdir(from)).filter(name => name.endsWith('.aup3'))) {
    const copy = path.join(scratch, file);
    await copyFile(path.join(from, file), copy);
    // What Audacity has written but not yet folded into the project.
    if (existsSync(path.join(from, `${file}-wal`)))
      await copyFile(path.join(from, `${file}-wal`), `${copy}-wal`);
    const db = new DatabaseSync(copy);
    try {
      if (db.prepare('select count(*) n from autosave').get().n)
        console.warn(`${file} has unsaved changes in Audacity. Exporting what was saved.`);
      const row = db.prepare('select dict, doc from project').get();
      const tracks = all(readDocument(row.dict, row.doc), 'wavetrack');
      const channels = tracks.map(track => channelOf(db, track));
      await writeFile(path.join(to, file.replace('.aup3', '.wav')), wav(channels, tracks[0].attributes.rate));
      count++;
    } catch (error) {
      throw new Error(`${file}: ${error.message}`, { cause: error });
    } finally {
      db.close();
    }
  }
} finally {
  await rm(scratch, { recursive: true, force: true });
}
console.log(`Exported ${count} recordings to media/dialogue/exported`);
