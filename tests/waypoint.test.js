import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Room } from '../server/room.js';
import { compress, restoreState, snapshotState } from '../src/save/pack.js';
import { act, begin } from '../src/sim/commands.js';
import { generate } from '../src/world/generate.js';

const world = generate(0, 7);
const mark = (state, region, id = 1) => act(state, { type: 'waypoint', id, region });

test('a waypoint is set, moved and cleared, and nonsense is refused', () => {
  const state = begin(world, null, {});
  const [player] = state.players;
  mark(state, 0); // The first region is a place like any other.
  assert.equal(player.waypoint, 0);
  mark(state, world.count - 1);
  assert.equal(player.waypoint, world.count - 1);
  for (const region of [-1, 1.5, world.count, '4', undefined, NaN, [3]])
    assert.throws(() => mark(state, region), /Pick a place/);
  assert.equal(player.waypoint, world.count - 1);
  mark(state, null);
  assert.equal(player.waypoint, null);
});

test('a waypoint can be set in a transit pod, and does not end an emote', () => {
  const state = begin(world, null, {});
  const [player] = state.players;
  act(state, { type: 'emote', id: 1, key: 'wave' });
  mark(state, 40);
  assert.equal(player.emote.key, 'wave');
  player.ride = { to: 1 };
  mark(state, 41);
  assert.equal(player.waypoint, 41);
});

test('a waypoint is saved with its contractor', async () => {
  const state = begin(world, null, {});
  mark(state, 123);
  const saved = await restoreState(await compress(snapshotState(state)));
  assert.equal(begin(saved.world, saved).players[0].waypoint, 123);
});

test('in co-op each contractor has their own waypoint, and the crew can see it', async () => {
  const state = begin(generate(0, 7), null, { players: [] });
  const room = new Room('1TEST', state, { name: 'Test' });
  const enter = name => room.join({ account: name, name }, { send() {}, close() {} });
  const ada = await enter('ada');
  const blake = await enter('blake');
  const ask = (client, region) => {
    room.receive(client, { t: 'command', n: 1, type: 'waypoint', args: { region } });
    return client.replies.at(-1).error;
  };
  assert.equal(ask(blake, 77), undefined);
  assert.match(ask(ada, 'here'), /Pick a place/);
  const { players } = JSON.parse(room.snapshot(ada, { full: true }));
  assert.equal(players[0].waypoint ?? null, null);
  assert.equal(players[1].waypoint, 77);
  assert.equal(ask(blake, null), undefined);
  assert.equal(JSON.parse(room.snapshot(ada, { full: true })).players[1].waypoint, null);
});
