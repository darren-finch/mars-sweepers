// What the contractor is wearing, and depot paint. A model is built inside `wearing`, and
// its gloves, sleeves and stripes ask here what colour they are.
import * as T from 'three';
import { PAINTS, SUITS } from '../data/achievements.js';
import { SKINS } from '../data/skins.js';
import { surface, tone } from './look.js';
import { polished } from './skins/finish.js';
import { moveHands, movingHands } from './skins/hands.js';

// An account skin when signed in, or the world's own suit colour.
export const outfitOf = player => player.skin ?? player.suit ?? 'standard';

const lookOf = key => (typeof key === 'object' ? key : (SKINS[key]?.look ?? SUITS[key])) ?? SUITS.standard;
let look = SUITS.standard;

// Everything `make` builds comes out in this outfit. Takes the key of a skin or
// a suit colour, or a look of its own.
export function wearing(key, make) {
  const before = look;
  look = lookOf(key);
  try {
    return make();
  } finally {
    look = before;
  }
}
export const worn = () => look;

// A part the look leaves out is the same colour as the part next to it.
const FOLLOWS = {
  helmet: 'cloth',
  legs: 'cloth',
  sleeve: 'cloth',
  glove: 'cloth',
  pack: 'cloth',
  boots: 'legs',
  cuff: 'trim',
  collar: 'band',
  stripe: 'band',
};
export function dye(part, standard) {
  for (let name = part; name; name = FOLLOWS[name]) if (look[name] != null) return look[name];
  return standard;
}
export const cloth = standard => dye('cloth', standard);
export const trim = standard => dye('trim', standard);

// Gives the hands on a tool the same shine as the rest of the suit, and its moving texture.
// Call it before the model is batched, and `moveSuit` for every picture.
export function polishHands(model) {
  model.traverse(part => {
    if (part.userData.hand) polished(part, look.finish);
  });
  return movingHands(model, look);
}
export const moveSuit = (key, time) => moveHands(lookOf(key), time);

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
