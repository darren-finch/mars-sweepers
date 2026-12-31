import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import WebSocket from 'ws';
import { startCoop } from '../server/index.js';
import { LANDING } from '../src/data/landing.js';
import { createPlayback, createReports, createTrack } from '../src/net/playback.js';
import { joinWorld } from '../src/net/session.js';

const pause = ms => new Promise(done => setTimeout(done, ms));

test('uneven messages still give a clock that runs forwards at an even pace', () => {
  const clock = createPlayback();
  const messages = [];
  // Twenty a second, each up to 45 ms late, in a fixed pattern.
  for (let i = 0; i < 200; i++) messages.push({ tick: 3 * i, ms: 50 * i + 60 + ((i * 37) % 45) });
  let last = null,
    late = 0;
  for (let ms = 0; ms < 9900; ms += 1000 / 60) {
    while (messages[0]?.ms <= ms) {
      const { tick, ms: at } = messages.shift();
      clock.heard(tick, at);
    }
    const tick = clock.at(ms);
    if (ms > 1500) {
      const step = tick - last;
      assert.ok(step > 0.5 && step < 1.5, `${step} ticks in one frame`);
      late = Math.max(late, (ms * LANDING.hz) / 1000 - tick);
    }
    last = tick;
  }
  assert.ok(late < 22, `${late} ticks behind`);
});

test('a contractor glides between messages, and a recall is not a very fast walk', () => {
  const track = createTrack(1000);
  const at = x => ({ p: [x / 1000, 0, 1], forward: [0, 1, 0], altitude: x });
  track.add(0, at(0));
  track.add(3, at(1));
  track.add(6, at(500));
  assert.ok(Math.abs(track.at(1.5).p[0] - 0.0005) < 1e-12);
  assert.equal(track.at(1.5).altitude, 0.5);
  assert.equal(track.at(5).p[0], 0.001);
  assert.equal(track.at(9).p[0], 0.5);
});

test('belt goods and the moment they belong to stay together', () => {
  const reports = createReports(6);
  reports.add(6, 'moving');
  reports.add(9, 'moving');
  reports.add(12, 'full');
  assert.equal(reports.at(11.9), 'moving');
  assert.equal(reports.at(12), 'full');
  assert.equal(reports.at(40), 'full', 'the last word stands until the next one');
});

test('dust swept on a slow connection never comes back', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'mars-'));
  const server = await startCoop({ port: 0, dir, guests: true });
  const real = globalThis.WebSocket;
  // 80 ms each way.
  globalThis.WebSocket = class extends WebSocket {
    send(data) {
      setTimeout(() => this.readyState === WebSocket.OPEN && super.send(data), 80);
    }
    set onmessage(handler) {
      super.onmessage = event => setTimeout(() => handler(event), 80);
    }
  };
  let session;
  t.after(async () => {
    session?.leave();
    globalThis.WebSocket = real;
    await server.stop();
    await fs.rm(dir, { recursive: true, force: true });
  });
  const response = await fetch(`http://localhost:${server.port}/worlds`, {
    method: 'POST',
    headers: { Authorization: 'Bearer guest:Ada' },
    body: JSON.stringify({ size: 0 }),
  });
  const { code } = await response.json();
  let state;
  session = joinWorld({
    code,
    url: `ws://localhost:${server.port}/play`,
    token: async () => 'guest:Ada',
    state: () => state,
    apply({ changes, ...next }) {
      if (next.world) state = next;
      else {
        Object.assign(state.colony, next.colony);
        next.colony = state.colony;
        Object.assign(state, next);
      }
      for (const [id, remaining, mask] of changes) {
        state.world.remaining[id] = remaining;
        if (mask) state.world.masks.set(id, mask);
        else state.world.masks.delete(id);
      }
    },
    status() {},
    ended() {},
    dust() {},
    hear() {},
  });
  await session.ready;

  session.step(1, { yaw: Math.PI, pitch: -0.8 });
  const least = new Map();
  let returned = 0,
    swept = 0;
  for (let i = 0; i < 180; i++) {
    session.step(1, { move: i < 120 ? 1 : 0, sweep: i < 120 });
    for (const [id, mask] of state.world.masks) {
      if (!state.world.remaining[id]) continue;
      const old = least.get(id);
      if (!old) {
        least.set(id, mask.slice());
        continue;
      }
      for (let k = 0; k < mask.length; k++) {
        if (mask[k] > old[k]) returned = Math.max(returned, mask[k] - old[k]);
        else if (mask[k] < old[k]) {
          swept++;
          old[k] = mask[k];
        }
      }
    }
    await pause(1000 / 60);
  }
  assert.ok(swept > 200, `${swept} cells swept`);
  assert.ok(returned <= 2, `dust came back by ${returned} of 255`);

  // Once everything has arrived, both sides agree exactly.
  await pause(900);
  const truth = [...server.rooms.values()][0].live.room.state.world;
  assert.deepEqual(state.world.remaining, truth.remaining);
  for (const [id, mask] of truth.masks)
    assert.deepEqual(Buffer.from(state.world.masks.get(id)), Buffer.from(mask));
});
