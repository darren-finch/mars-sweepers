// A packed world as one file: a JSON line, then the packed parts one after another. The
// co-op server keeps worlds this way, and a world travels to and from it as the same file.
const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function toFile(info, packed) {
  const parts = [packed.world, packed.colony, ...packed.players.map(p => p.data)].map(
    part => new Uint8Array(part),
  );
  const header = {
    ...info,
    version: packed.version,
    playerIds: packed.players.map(p => p.id),
    sizes: parts.map(part => part.length),
  };
  const line = encoder.encode(`${JSON.stringify(header)}\n`);
  const file = new Uint8Array(parts.reduce((n, part) => n + part.length, line.length));
  let at = 0;
  for (const part of [line, ...parts]) {
    file.set(part, at);
    at += part.length;
  }
  return file;
}

export function readHeader(file) {
  return JSON.parse(decoder.decode(file.subarray(0, file.indexOf(10))));
}

export function fromFile(file) {
  const header = readHeader(file);
  let at = file.indexOf(10) + 1;
  const [world, colony, ...rest] = header.sizes.map(size => file.subarray(at, (at += size)));
  if (at !== file.length) throw new Error('This world file is incomplete.');
  const players = rest.map((data, i) => ({ id: header.playerIds[i], data }));
  return { header, record: { version: header.version, world, colony, players } };
}
