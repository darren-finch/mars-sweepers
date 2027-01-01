// The co-op wire format, shared by the browser and the server.
// Browser to server: JSON text. Server to browser: one binary frame holding a JSON
// message and then raw bytes, which are ground changes or a whole packed world.

// Raise this when either side stops understanding the other. An old page is then
// asked to reload instead of misreading the world.
export const PROTOCOL = 11;

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function frame(json, bytes = new Uint8Array(0)) {
  const text = encoder.encode(json);
  const out = new Uint8Array(4 + text.length + bytes.length);
  new DataView(out.buffer).setUint32(0, text.length, true);
  out.set(text, 4);
  out.set(bytes, 4 + text.length);
  return out;
}

export function unframe(buffer) {
  const length = new DataView(buffer).getUint32(0, true);
  return {
    message: JSON.parse(decoder.decode(new Uint8Array(buffer, 4, length))),
    bytes: new Uint8Array(buffer, 4 + length),
  };
}

// Each changed region: id (4 bytes), dust left (2), kind (1), then its brush marks.
const NONE = 0, // No fine marks: the dust is even, or gone.
  FULL = 1, // Every cell.
  PATCH = 2; // Only cells that differ from the last ones sent: index (2), dust (1).

// `sent` holds the marks every screen already has. It is updated here.
export function encodeChanges(world, ids, sent) {
  const parts = [];
  let size = 0;
  for (const id of ids) {
    const mask = world.masks.get(id);
    const known = sent.get(id);
    let kind = NONE;
    const cells = [];
    if (!mask) sent.delete(id);
    else {
      kind = known ? PATCH : FULL;
      if (known)
        for (let i = 0; i < mask.length; i++)
          if (mask[i] !== known[i]) {
            cells.push(i);
            known[i] = mask[i];
          }
      if (!known) sent.set(id, mask.slice());
      else if (3 * cells.length + 2 > mask.length) kind = FULL;
    }
    parts.push({ id, kind, mask, cells });
    size += 7 + (kind === FULL ? mask.length : kind === PATCH ? 2 + 3 * cells.length : 0);
  }
  const out = new Uint8Array(size);
  const data = new DataView(out.buffer);
  let at = 0;
  for (const { id, kind, mask, cells } of parts) {
    data.setUint32(at, id, true);
    data.setUint16(at + 4, world.remaining[id], true);
    out[at + 6] = kind;
    at += 7;
    if (kind === FULL) {
      out.set(mask, at);
      at += mask.length;
    } else if (kind === PATCH) {
      data.setUint16(at, cells.length, true);
      at += 2;
      for (const i of cells) {
        data.setUint16(at, i, true);
        out[at + 2] = mask[i];
        at += 3;
      }
    }
  }
  return out;
}

// Returns the same [id, dust left, marks] rows the browser worker sends.
export function decodeChanges(bytes, masks, stride) {
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const changes = [];
  let at = 0;
  while (at < bytes.length) {
    const id = data.getUint32(at, true),
      remaining = data.getUint16(at + 4, true),
      kind = bytes[at + 6];
    at += 7;
    let mask;
    if (kind === FULL) {
      mask = bytes.slice(at, at + stride);
      at += stride;
    } else if (kind === PATCH) {
      mask = masks.get(id)?.slice();
      if (!mask) throw new Error('The brush marks are out of step');
      const count = data.getUint16(at, true);
      at += 2;
      for (let n = 0; n < count; n++, at += 3) mask[data.getUint16(at, true)] = bytes[at + 2];
    }
    changes.push([id, remaining, mask]);
  }
  return changes;
}

// A quick check that both ends grew the same planet from the same seed.
export function fingerprint({ biome, features }) {
  let h = 2166136261;
  for (const list of [biome, features])
    for (let i = 0; i < list.length; i++) h = Math.imul(h ^ list[i], 16777619);
  return h >>> 0;
}
