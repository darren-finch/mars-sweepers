// Suit colours and depot paint. A model is built inside `wearing`, and its gloves,
// sleeves and stripes ask here what colour they are.
import * as T from 'three';
import { PAINTS, SUITS } from '../data/achievements.js';
import { surface, tone } from './look.js';

let suit = SUITS.standard;

export function wearing(key, make) {
  const before = suit;
  suit = SUITS[key] ?? SUITS.standard;
  try {
    return make();
  } finally {
    suit = before;
  }
}
export const cloth = standard => suit.cloth ?? standard;
export const trim = standard => suit.trim ?? standard;

// The kit's contractor carries its paint on its corners, in linear colour. Only the
// white cloth and the blue stripes change.
const written = hex => new T.Color(tone(hex)).toArray();
const CLOTH = written(0xf4efe9);
const TRIM = written(0x2f8fe0);
const matches = (array, i, [r, g, b]) =>
  Math.abs(array[i] - r) + Math.abs(array[i + 1] - g) + Math.abs(array[i + 2] - b) < 0.02;

export function dyeSuit(color) {
  for (const [from, to] of [
    [CLOTH, suit.cloth],
    [TRIM, suit.trim],
  ]) {
    if (to == null) continue;
    const { r, g, b } = new T.Color(tone(to));
    for (let i = 0; i < color.length; i += 3) if (matches(color, i, from)) color.set([r, g, b], i);
  }
}

/* Landfall's trim. One pair of materials serves the depot and its copy on the globe. */

const STANDARD = { trim: 0x2f8fe0, base: 0xc9532a };
const coat = color => surface(new T.MeshStandardMaterial({ color: tone(color), roughness: 0.75 }));
export const DEPOT_PAINT = { trim: coat(STANDARD.trim), base: coat(STANDARD.base) };
let painted = 'standard';

export function paintDepot(key = 'standard') {
  if (key === painted || !PAINTS[key]) return;
  painted = key;
  for (const part of ['trim', 'base']) DEPOT_PAINT[part].color.set(tone(PAINTS[key][part] ?? STANDARD[part]));
}
