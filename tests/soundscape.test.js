import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import {
  ENGINES,
  LOCAL_SOUND,
  MACHINE_LAYERS,
  RECORDED,
  SOUNDSCAPE,
  SWEEP_SOUND,
  VOICES,
} from '../src/data/audio.js';
import { TOOLS, VEHICLES } from '../src/data/kit.js';
import { EMOTES } from '../src/data/emotes.js';
import { isVoice, recordingOf } from '../src/ui/emote-sound.js';
import { createSoundscape } from '../src/ui/soundscape.js';
import { generate } from '../src/world/generate.js';
import { cellOf } from '../src/world/lattice.js';
import { SOUNDS } from '../tools/sound-manifest.js';

const media = new URL('../media/sound/', import.meta.url);
const list = JSON.parse(await readFile(new URL('sounds.json', media)));
const world = generate(0);
world.masks ??= new Map();

function scene(p = [0, 0, 1], player = {}) {
  return {
    state: {
      world,
      players: [{ p, altitude: 0, vehicle: null, tool: 0, modules: [], readyAt: {}, ...player }],
      colony: { localWeather: null },
      kit: { kind: null },
    },
    playing: true,
    sweeping: false,
    storm: false,
    time: 0,
  };
}
// Straight north from a point, in metres.
const north = (metres, from = 0) => {
  const a = (from + metres) / world.radius;
  return [0, Math.sin(a), Math.cos(a)];
};

test('every sound the game asks for was imported, and the files stay small', async () => {
  assert.deepEqual(Object.keys(list).sort(), Object.keys(SOUNDS).sort());
  const wanted = new Set([
    ...Object.values(RECORDED).flatMap(cue => cue.play.map(([name]) => name)),
    ...Object.values(SWEEP_SOUND).flatMap(({ loop }) => loop ?? []),
    ...Object.values(MACHINE_LAYERS).map(([name]) => name),
    ...LOCAL_SOUND.flatMap(event => (event ?? []).map(([name]) => name)),
    ...Object.values(EMOTES)
      .flatMap(({ sounds = [], alone = [] }) => [...sounds, ...alone])
      .filter(([, name]) => !isVoice(name))
      .map(([, name]) => recordingOf(name)),
    'emoteStep',
    ...['engine', 'gravel', 'drone', 'room', 'breeze', 'storm', 'works'],
  ]);
  for (const name of wanted) assert.ok(list[name], `${name} was never imported`);
  for (const name in list) assert.ok(wanted.has(name), `${name} is never played`);
  for (const { hit } of Object.values(SWEEP_SOUND)) assert.ok(!hit || RECORDED[hit], `${hit} has no cue`);

  let total = 0,
    start = 0;
  for (const file of await readdir(media)) {
    const { size } = await stat(new URL(file, media));
    total += size;
    if (list[file.replace(/(-\d+)?\.ogg$/, '')]?.group === 'start') start += size;
    assert.ok(!/ESM|344|Sonni|_CB|IMA/i.test(file), `${file} keeps a source name`);
  }
  assert.ok(total < 4 * 1024 * 1024 && start < 600 * 1024, `${total} bytes, ${start} at the start`);
});

test('every cleaning tool, vehicle and machine has a recorded sound', () => {
  TOOLS.forEach((tool, id) => {
    if (tool.mk && !['bomb', 'pulse', 'strike'].includes(tool.special)) assert.ok(SWEEP_SOUND[id], tool.name);
  });
  assert.deepEqual(Object.keys(ENGINES).sort(), Object.keys(VEHICLES).sort());
  for (const kind in MACHINE_LAYERS) assert.ok(VOICES[kind], kind);
});

test('steps come at a walking pace and match the ground', () => {
  const listen = createSoundscape();
  const walk = from => {
    const steps = [];
    for (let i = 0; i <= 120; i++)
      steps.push(...listen({ ...scene(north((4.5 * i) / 60, from)), time: i / 60 }).hits.map(h => h.name));
    return steps;
  };
  // Across Landfall's own deck.
  const bare = walk(0.5);
  assert.ok(bare.length >= 4 && bare.length <= 7, `${bare.length} steps in two seconds`);
  assert.deepEqual([...new Set(bare)], ['groundStep']);
  // Out on the red plain.
  const start = 90;
  assert.ok(cellOf(world, world.sites[0].id) >= 0);
  assert.ok(
    walk(start)
      .slice(1)
      .every(name => name === 'dustStep'),
  );
});

test('teleports, flying and driving make no footsteps', () => {
  const listen = createSoundscape();
  listen(scene(north(12)));
  assert.deepEqual(listen({ ...scene(north(400)), time: 0.02 }).hits, []);
  for (let i = 0; i < 60; i++) {
    const { hits } = listen({ ...scene(north(400 + i * 0.1), { altitude: 1 }), time: 0.04 + i / 60 });
    assert.deepEqual(hits, []);
  }
  const { hits } = listen({ ...scene(north(406)), time: 1.1 });
  assert.deepEqual(
    hits.map(h => h.name),
    ['landing'],
  );
  const drive = scene(north(406), { vehicle: 1 });
  drive.state.kit.kind = 'scuttle';
  const { hits: none, loops } = listen({ ...drive, time: 1.12 });
  assert.deepEqual(none, []);
  assert.ok(loops.engine.volume > 0);
});

test('abilities sound once, and Ground pound waits for the landing', () => {
  const listen = createSoundscape();
  const names = (player, time) => listen({ ...scene(north(12), player), time }).hits.map(h => h.name);
  assert.deepEqual(names({ readyAt: { pulse: 500 } }, 0), [], 'a loaded cooldown is old news');
  assert.deepEqual(names({ readyAt: { pulse: 900 } }, 0.1), ['pulse']);
  assert.deepEqual(names({ readyAt: { pulse: 900 } }, 0.2), []);
  assert.deepEqual(names({ altitude: 3, readyAt: { pulse: 900, pound: 700 } }, 0.3), []);
  assert.deepEqual(names({ readyAt: { pulse: 900, pound: 700 } }, 0.4), ['pound']);
});

test('the hall muffles the weather, and a pause silences everything', () => {
  const listen = createSoundscape();
  const outside = listen({ ...scene(north(30)), storm: true }).loops;
  const inside = listen({ ...scene(north(3)), storm: true }).loops;
  assert.ok(outside.storm.volume > 2 * inside.storm.volume);
  assert.ok(!outside.room && inside.room.volume === SOUNDSCAPE.room);
  const paused = listen({ ...scene(north(3)), playing: false, sweeping: true });
  assert.deepEqual(paused, { hits: [], loops: {} });
});

test('the leaf blower is started again each time it is taken out', () => {
  const listen = createSoundscape();
  const pulls = (from, to, tool) => {
    let n = 0;
    for (let time = from; time < to; time += 0.05)
      n += listen({ ...scene(undefined, { tool }), time }).hits.filter(hit => hit.name === 'cord').length;
    return n;
  };
  assert.equal(pulls(0, 4, 20), 3);
  assert.equal(pulls(4, 6, 20), 0);
  assert.equal(pulls(6, 7, 3), 0);
  assert.equal(pulls(7, 11, 20), 3);
});
