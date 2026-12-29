// Runs the balance simulator and checks the current pacing targets (old design: about 10, 30 to 40
// and 60 to 90 hours). These targets change when the new progression arrives in Stage 2.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { simulate } from '../tools/balance-sim.js';

const targets = { small: [8, 12], medium: [28, 42], large: [58, 92] };
for (const [planet, [lo, hi]] of Object.entries(targets))
  test(`${planet} planet finishes in ${lo} to ${hi} simulated hours`, () => {
    const r = simulate(planet);
    assert.ok(r.hours >= lo && r.hours <= hi, `${planet}: ${r.hours} h`);
  });
