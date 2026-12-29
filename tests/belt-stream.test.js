import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS } from '../src/data/factory.js';
import { flow } from '../src/sim/flow.js';
import { generate } from '../src/world/generate.js';
import { cellAt } from '../src/world/lattice.js';
import {
  beltReporter,
  blocked,
  cargoItem,
  cargoMask,
  createTrack,
  recordCargo,
  slotItem,
  slots,
  ticksPerSlot,
} from '../src/render/belt-stream.js';

const world = generate(0);
const at = (...p) => cellAt(world, p);
const here = at(0, 0, 1),
  close = at(0.02, 0, Math.sqrt(1 - 0.02 ** 2)),
  away = at(0, 0, -1);
const player = { p: [0, 0, 1] };

test('nearby cargo reports distinguish segments, mixed loads, plans and empty buffers', () => {
  const belt = { id: 71, path: [close, away], segments: [{ brick: 1, wire: 0, red: 0.2 }, { gear: 1 }] };
  const colony = { ticks: 0, belts: [belt, { ...belt, id: 72, planned: true }] };
  const report = beltReporter();
  const state = { world, colony };
  assert.deepEqual([...report(state, player)], [71, 0, cargoMask({ brick: 1, red: 1 })]);
  assert.equal(report(state, player), undefined);
  colony.ticks += 6;
  belt.segments[0] = {};
  assert.deepEqual([...report(state, player)], []);
  assert.deepEqual([...report(state, { p: [0, 0, -1] })], [71, 1, cargoMask({ gear: 1 })]);
});

test('each resource has its own bit and mixed loads cycle through actual goods', () => {
  for (const id of Object.keys(ITEMS)) assert.equal(cargoItem(cargoMask({ [id]: 1 }), 0), id);
  const mask = cargoMask({ brick: 1, wire: 1, iron: 0 });
  assert.deepEqual(
    [0, 1, 2, 3].map(i => cargoItem(mask, i)),
    ['brick', 'wire', 'brick', 'wire'],
  );
  assert.equal(cargoItem(0, 0), undefined);
});

test('blocked output parks the last segment only and removing a line clears its report', () => {
  const belt = {
    id: 9,
    path: [here, close],
    segments: [{ wire: 1 }, { iron: 1 }],
    reason: 'Blocked output',
  };
  const colony = { ticks: 36, belts: [belt], layoutVersion: 1 };
  const report = beltReporter();
  const active = report({ world, colony }, player);
  assert.deepEqual([...active], [9, 0, cargoMask({ wire: 1 }), 9, 1, blocked + cargoMask({ iron: 1 })]);
  const track = createTrack();
  recordCargo(track, 6, 1, active[5]);
  assert.equal(track.stopped, true);
  assert.equal(slotItem(track, 1, 0), 'iron');
  colony.belts = [];
  colony.layoutVersion++;
  assert.deepEqual([...report({ world, colony }, player)], []);
});

test('a single real dispatch travels through both sections once, then drains', () => {
  const belt = { id: 4, path: [here, close], from: 1, to: 2, mk: 1, segments: [{}, {}] };
  const colony = {
    hub: { brick: 1 },
    research: {},
    belts: [belt],
    buildings: [
      { id: 1, kind: 'hub' },
      { id: 2, kind: 'crate', input: [], output: {} },
    ],
  };
  const tracks = [createTrack(), createTrack()];
  const positions = [];
  for (let tick = 0; tick < (2 * slots + 2) * ticksPerSlot; tick++) {
    if (tick) flow({ colony });
    for (let i = 0; i < tracks.length; i++) {
      const track = tracks[i];
      recordCargo(track, tick, i, cargoMask(belt.segments[i]));
      if (tick % ticksPerSlot) continue;
      for (let s = 0; s < slots; s++) {
        const item = slotItem(track, tick / ticksPerSlot, s);
        if (item) positions.push([tick / ticksPerSlot, i * slots + s, item]);
      }
    }
  }
  assert.deepEqual(
    positions,
    Array.from({ length: 2 * slots }, (_, i) => [i + 1, i, 'brick']),
  );
  assert.equal(colony.buildings[1].output.brick, 1);
});
