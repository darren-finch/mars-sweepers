import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LANDING } from '../src/data/landing.js';
import { blockReason, rechargeLines } from '../src/ui/tool-status.js';

test('recharge countdowns stay visible for every cooling tool', () => {
  const lines = rechargeLines({ readyAt: { bomb: 90, pound: 30 } }, 10);
  assert.deepEqual(lines, [
    `Vacuum bomb recharges in ${Math.ceil(80 / LANDING.hz)} s.`,
    `Ground pound recharges in ${Math.ceil(20 / LANDING.hz)} s.`,
  ]);
});

test('a blocked tool names the reason', () => {
  const state = {
    players: [{ tool: 21, readyAt: { bomb: 70 }, shipment: { tank: 12 } }],
    colony: { ticks: 10 },
    kit: { name: 'Vacuum bomb', special: 'bomb', mk: 2, reach: 25 },
    world: { biome: [1] },
    target: 0,
    full: false,
  };
  assert.match(blockReason(state), /waiting for a receiver, a hopper or a hub/);
  state.players[0].shipment.tank = 0;
  assert.match(blockReason(state), /recharges in/);
});
