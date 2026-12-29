// Co-op worlds on disk, with an optional second copy in object storage. A world is
// one file, so replacing it is atomic and copying it is a single upload.
import { randomInt } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { COOP } from '../src/data/coop.js';
import { compress, restoreState } from '../src/save/pack.js';

const EXTENSION = '.world';
const isFile = name => /^[1-9A-Z]{4,12}\.world$/.test(name);

// One JSON line, then the packed parts one after another.
function toFile(info, packed) {
  const parts = [packed.world, packed.colony, ...packed.players.map(p => p.data)].map(part =>
    Buffer.from(part),
  );
  const header = {
    ...info,
    version: packed.version,
    playerIds: packed.players.map(p => p.id),
    sizes: parts.map(part => part.length),
  };
  return Buffer.concat([Buffer.from(`${JSON.stringify(header)}\n`), ...parts]);
}

function readHeader(file) {
  return JSON.parse(file.subarray(0, file.indexOf(10)).toString());
}

function fromFile(file) {
  const header = readHeader(file);
  let at = file.indexOf(10) + 1;
  const [world, colony, ...rest] = header.sizes.map(size => file.subarray(at, (at += size)));
  if (at !== file.length) throw new Error('This world file is incomplete.');
  const players = rest.map((data, i) => ({ id: header.playerIds[i], data }));
  return { header, record: { version: header.version, world, colony, players } };
}

export async function openStore({ dir, serverId, backupUrl = '' }) {
  await fs.mkdir(dir, { recursive: true });
  const index = new Map();
  const writes = new Map();
  const at = code => path.join(dir, code + EXTENSION);
  const remote = code => `${backupUrl.replace(/\/?$/, '/')}worlds/${code}${EXTENSION}`;

  // A new machine starts with an empty disk. Fetch whatever this server saved before.
  async function restoreMissing() {
    const have = new Set(await fs.readdir(dir));
    const response = await fetch(`${backupUrl.replace(/\/?$/, '/')}?prefix=worlds/${serverId}&limit=1000`);
    if (!response.ok) throw new Error(`listing copies failed: ${response.status}`);
    const { objects = [] } = await response.json();
    for (const { name } of objects) {
      const file = path.basename(name);
      if (!isFile(file) || have.has(file)) continue;
      const copy = await fetch(remote(path.basename(file, EXTENSION)));
      if (!copy.ok) throw new Error(`fetching ${file} failed: ${copy.status}`);
      await fs.writeFile(path.join(dir, file), Buffer.from(await copy.arrayBuffer()));
      console.log(`Restored ${file} from its copy.`);
    }
  }
  // Carry on without the copies rather than keep everyone out.
  if (backupUrl) await restoreMissing().catch(error => console.error('Copies are unavailable.', error));

  for (const name of await fs.readdir(dir)) {
    if (!isFile(name)) continue;
    try {
      index.set(path.basename(name, EXTENSION), readHeader(await fs.readFile(path.join(dir, name))));
    } catch (error) {
      console.error(`Skipping ${name}`, error);
    }
  }

  function newCode() {
    for (;;) {
      let code = serverId;
      for (let i = 0; i < COOP.codeLength; i++) code += COOP.codeLetters[randomInt(COOP.codeLetters.length)];
      if (!index.has(code)) return code;
    }
  }

  // Writes for one world happen in order. The last one wins.
  function inOrder(code, job) {
    const next = (writes.get(code) ?? Promise.resolve()).catch(() => {}).then(job);
    writes.set(code, next);
    return next;
  }

  return {
    newCode,
    info: code => index.get(code) ?? null,
    list: account => [...index.values()].filter(info => info.members.some(m => m.account === account)),
    owned: account => [...index.values()].filter(info => info.owner === account).length,

    async load(code) {
      if (!index.has(code)) return null;
      await writes.get(code)?.catch(() => {});
      const { header, record } = fromFile(await fs.readFile(at(code)));
      return { info: header, state: await restoreState(record, { worldId: code, worldName: header.name }) };
    },

    save(info, snapshot) {
      return inOrder(info.code, async () => {
        const file = toFile({ ...info, updated: Date.now() }, await compress(snapshot));
        const draft = `${at(info.code)}.new`;
        await fs.writeFile(draft, file);
        await fs.rename(draft, at(info.code));
        index.set(info.code, readHeader(file));
        if (!backupUrl) return;
        try {
          const response = await fetch(remote(info.code), { method: 'PUT', body: file });
          if (!response.ok) throw new Error(`upload failed: ${response.status}`);
        } catch (error) {
          console.error(`${info.code} is saved here, but its copy is not.`, error);
        }
      });
    },

    // The copy in object storage is kept, renamed out of the way of a restore.
    remove(code) {
      return inOrder(code, async () => {
        index.delete(code);
        await fs.rename(at(code), `${at(code)}.deleted`);
        if (!backupUrl) return;
        const response = await fetch(remote(code), { method: 'DELETE' });
        if (!response.ok && response.status !== 404)
          console.error(`The copy of ${code} was not deleted: ${response.status}`);
      });
    },
  };
}
