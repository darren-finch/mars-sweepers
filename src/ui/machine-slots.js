import { goods, ITEMS } from '../data/factory.js';
import { whole } from './numbers.js';

const heldIn = slot => Object.entries(slot ?? {}).filter(([, n]) => n > 0);
const batchAmount = (item, n) => `${whole(n)} ${n === 1 ? ITEMS[item].toLowerCase() : goods(item)}`;

// The outputs of a splitter, as seen by the goods going in.
export const laneName = index => ['Front', 'Left', 'Right'][index];

// The panel names whatever is in the slot. A leftover from the last recipe
// must not be labelled as the ingredient the new recipe wants.
export function slotTitle(slot, need) {
  const held = heldIn(slot);
  if (held.length) return held.map(([item]) => ITEMS[item]).join(' and ');
  return need ? ITEMS[need] : 'Any ingredient';
}

export function slotLine(slot, need, amount, metres) {
  const held = heldIn(slot);
  if (need && held.some(([item]) => item !== need))
    return `This recipe needs ${goods(need)} · slot at ${metres} m`;
  if (need && amount) return `${batchAmount(need, amount)} each batch · slot at ${metres} m`;
  return `Slot at ${metres} m`;
}

export function slotMismatch(input, needs) {
  const notes = [];
  (input ?? []).forEach((slot, k) => {
    const need = needs[k];
    const wrong = heldIn(slot).find(([item]) => need && item !== need);
    if (wrong)
      notes.push(`The slot at ${k + 1} m holds ${goods(wrong[0])}, and this recipe needs ${goods(need)}.`);
  });
  return notes.join(' ');
}

export { heldIn };
