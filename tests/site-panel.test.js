import { test } from 'node:test';
import assert from 'node:assert/strict';
import { slotLine, slotMismatch, slotTitle } from '../src/ui/machine-slots.js';

test('a machine slot is named for the goods it actually holds', () => {
  assert.equal(slotTitle({ ingot: 22.5 }, 'plate'), 'Iron ingot');
  assert.equal(slotTitle({ plate: 6 }, 'plate'), 'Iron plate');
  assert.equal(slotTitle({}, 'plate'), 'Iron plate');
  assert.equal(slotTitle({}, null), 'Any ingredient');
  assert.match(slotLine({ ingot: 22.5 }, 'plate', 2, 1), /needs iron plates/);
  assert.equal(slotLine({ plate: 6 }, 'plate', 2, 1), '2 iron plates each batch · slot at 1 m');
  assert.equal(
    slotMismatch([{ ingot: 22.5 }, { photocell: 60 }], ['plate', 'photocell']),
    'The slot at 1 m holds iron ingots, and this recipe needs iron plates.',
  );
});
