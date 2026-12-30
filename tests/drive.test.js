import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LANDING } from '../src/data/landing.js';
import { VEHICLES } from '../src/data/kit.js';
import { act, begin } from '../src/sim/commands.js';
import { generate } from '../src/world/generate.js';
import { dot } from '../src/world/surface.js';

const hz = LANDING.hz;

function ready(kind) {
  const state = begin(generate(0, 3), null, { creative: true });
  const player = state.players[0];
  const vehicle = state.colony.vehicles.find(item => item.kind === kind);
  player.p = [...vehicle.p];
  act(state, { id: player.id, type: 'visit', label: 'dust' });
  player.p = [...vehicle.p];
  player.forward = [...vehicle.forward];
  act(state, { id: player.id, type: 'drive', vehicle: vehicle.id });
  return { state, player, vehicle };
}

test('on foot, A and D still strafe', () => {
  const state = begin(generate(0, 3));
  const player = state.players[0];
  const start = [...player.p];
  const facing = [...player.forward];
  act(state, { id: player.id, type: 'step', ticks: hz, input: { strafe: 1 } });
  assert.ok(dot(start, player.p) < 0.999999, 'the contractor moved sideways');
  assert.ok(dot(facing, player.forward) > 0.99, 'strafing does not turn the body');
});

test('a vehicle steers and does not strafe', () => {
  const { state, player } = ready('scuttle');
  const facing = [...player.forward];
  act(state, { id: player.id, type: 'step', ticks: hz, input: { strafe: 1, run: true } });
  assert.ok(dot(facing, player.forward) < 0.98, 'steer turns the vehicle');
  const before = [...player.p];
  act(state, { id: player.id, type: 'step', ticks: hz, input: { strafe: 1, run: true } });
  const moved = Math.acos(Math.min(1, dot(before, player.p))) * state.world.radius;
  assert.ok(moved < 0.4, `a stationary steer slid ${moved.toFixed(2)} m`);
});

test('a Titan takes longer to reach speed than a Dash', () => {
  const dash = ready('dash');
  const titan = ready('titan');
  for (const ride of [dash, titan])
    act(ride.state, { id: ride.player.id, type: 'step', ticks: hz, input: { move: 1, run: true } });
  assert.ok(dash.player.speed > titan.player.speed + 2, 'the Dash pulls away in the first second');
  assert.ok(VEHICLES.titan.turn < VEHICLES.dash.turn);
});
