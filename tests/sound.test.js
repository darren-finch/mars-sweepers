import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUILDINGS } from '../src/data/factory.js';
import { SETTINGS } from '../src/data/interface.js';
import { BLOWER, FACTORY_AUDIO, VOICES } from '../src/data/audio.js';
import { blocked, cargoMask } from '../src/render/belt-stream.js';
import { flow, siteView } from '../src/sim/flow.js';
import { createFactoryMix } from '../src/ui/factory-sound.js';
import { generate } from '../src/world/generate.js';
import { cellAt } from '../src/world/lattice.js';

const world = generate(0);
const player = { p: [0, 0, 1] };

function site(id, kind, metres) {
  const angle = metres / world.radius;
  const cell = cellAt(world, [Math.sin(angle), 0, Math.cos(angle)]);
  return { id, kind, cell, mk: 5 };
}

function factory(buildings) {
  return {
    world,
    players: [player],
    colony: { buildings, belts: [], time: 0 },
    sites: buildings.map(({ id, kind }) =>
      BUILDINGS[kind].category === 'Production' ? { id, working: true } : { id, output: {} },
    ),
  };
}

test('the leaf blower has a motor, a fan and a rush of air', () => {
  assert.ok(BLOWER.motorHz > 80 && BLOWER.whineHz > BLOWER.motorHz);
  assert.ok(BLOWER.hissHz > BLOWER.whineHz);
  assert.ok(BLOWER.motor > 0 && BLOWER.whine > 0 && BLOWER.hiss > 0);
});

test('music has its own quieter setting and every working building has a different voice', () => {
  const fields = SETTINGS.find(s => s.page === 'Sound').fields;
  const music = fields.find(f => f.id === 'music');
  assert.equal(music.min, 0);
  assert.ok(music.value > 0 && music.value < fields.find(f => f.id === 'effects').value);
  const kinds = Object.keys(BUILDINGS).filter(k => !['hub', 'earth', 'bridge', 'belt', 'ramp'].includes(k));
  assert.deepEqual(Object.keys(VOICES).sort(), kinds.sort());
  assert.equal(new Set(kinds.map(k => JSON.stringify(VOICES[k]))).size, kinds.length);
});

test('only the nearest working machines play, fading with distance', () => {
  const mix = createFactoryMix();
  const state = factory([
    site(1, 'kiln', 1),
    site(2, 'smelter', FACTORY_AUDIO.range + 5),
    { ...site(3, 'spinner', 2), planned: true },
    ...Array.from({ length: FACTORY_AUDIO.limit + 1 }, (_, i) => site(4 + i, 'kiln', 4 + i * 2)),
  ]);
  state.sites[0].working = false;
  state.sites.reverse();
  const near = mix(state);
  assert.equal(near.length, FACTORY_AUDIO.limit);
  assert.equal(near[0].id, 4);
  assert.equal(near.at(-1).id, 3 + FACTORY_AUDIO.limit);
  assert.ok(near[0].level > near.at(-1).level);
});

test('a dust trap is audible only when able to collect', () => {
  const mix = createFactoryMix();
  const state = factory([{ ...site(1, 'trap', 4), region: 0 }]);
  state.sites = [{ id: 1, output: {} }];
  assert.equal(mix(state).length, 1);
  state.sites = [{ id: 1, reason: 'Blocked output', output: {} }];
  assert.equal(mix(state).length, 0);
  state.colony.buildings = [{ ...state.colony.buildings[0], mk: 0 }];
  state.sites = [{ id: 1, output: {} }];
  assert.equal(mix(state).length, 0);
});

test('a real kiln and smelter start with ingredients and stop when starved', () => {
  const mix = createFactoryMix();
  const state = factory([
    { ...site(1, 'kiln', 4), input: [{ red: 2 }], output: {} },
    { ...site(2, 'smelter', 7), input: [{ iron: 3 }], output: {} },
  ]);
  const { colony } = state;
  colony.research = {};
  const listen = () => {
    state.sites = colony.buildings.map(b => siteView(colony, b));
    return mix(state).map(s => s.kind);
  };
  assert.deepEqual(listen(), []);
  flow(state);
  assert.deepEqual(listen(), ['kiln', 'smelter']);
  for (let i = 0; i < 20; i++) flow(state);
  assert.deepEqual(listen(), []);
});

test('through traffic, not stored stock or a stalled belt, runs logistics sounds', () => {
  const mix = createFactoryMix();
  const state = factory([site(1, 'splitter', 4), site(2, 'crate', 7)]);
  state.sites = [
    { id: 1, output: {} },
    { id: 2, output: { red: 5 } },
  ];
  const { colony } = state;
  colony.belts = [{ id: 3, from: 1, to: 2, path: [10, 11] }];
  const load = cargoMask({ red: 1 });
  assert.deepEqual(mix(state), []);
  colony.activeBelts = Uint32Array.of(3, 0, load);
  assert.deepEqual(
    mix(state).map(s => s.kind),
    ['splitter'],
  );
  colony.activeBelts = Uint32Array.of(3, 1, load);
  assert.deepEqual(
    mix(state).map(s => s.kind),
    ['splitter', 'crate'],
  );
  colony.time += FACTORY_AUDIO.hold + 1;
  colony.activeBelts = Uint32Array.of(3, 0, load, 3, 1, load | blocked);
  assert.deepEqual(mix(state), []);
  // A manual deposit refreshes the worker's entire layout snapshot.
  colony.buildings = structuredClone(colony.buildings);
  state.sites = [
    { id: 1, output: {} },
    { id: 2, output: { red: 10 } },
  ];
  assert.deepEqual(
    mix(state).map(s => s.kind),
    ['crate'],
  );
  assert.deepEqual(mix(factory([site(2, 'crate', 7)])), []);
});
