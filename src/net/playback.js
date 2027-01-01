// Everything a co-op screen cannot predict is shown a moment late: the other contractors,
// robots and belts. That leaves time for the next message to arrive, so the picture moves
// between two things the server really said instead of guessing and jumping back.
import { COOP } from '../data/coop.js';
import { LANDING } from '../data/landing.js';

const { hz } = LANDING;
const clamp = (n, low, high) => Math.max(low, Math.min(high, n));

// A clock in server ticks that runs a little behind the server and never goes backwards.
export function createPlayback() {
  let offset = null, // Server ticks minus this computer's own ticks.
    spread = 0, // How unevenly messages arrive.
    newest = 0,
    shown = null,
    last = 0;
  return {
    // A message for this server tick has just arrived.
    heard(tick, ms) {
      const now = tick - (ms * hz) / 1000;
      newest = Math.max(newest, tick);
      if (offset === null || Math.abs(now - offset) > hz) {
        offset = now;
        return;
      }
      spread += (Math.abs(now - offset) - spread) * 0.1;
      offset += (now - offset) * 0.1;
    },
    at(ms) {
      if (offset === null) return 0;
      const behind = clamp(COOP.playbackTicks + 2.5 * spread, COOP.playbackTicks, COOP.playbackMost);
      const goal = offset + (ms * hz) / 1000 - behind;
      if (shown === null || Math.abs(goal - shown) > hz) shown = goal;
      else {
        // Catch up or fall back by running slightly fast or slow, never by jumping.
        const step = Math.max(0, ((ms - last) * hz) / 1000);
        shown += step + clamp((goal - shown - step) * 0.08, -0.3 * step, 0.3 * step);
      }
      last = ms;
      return Math.min(shown, newest);
    },
  };
}

const lerp = (a, b, t) => a + (b - a) * t;
const between = (a, b, t) => a.map((n, i) => lerp(n, b[i], t));

// Where one contractor was at each message.
export function createTrack(radius) {
  const points = [];
  return {
    add(tick, { p, forward, altitude }) {
      if (points.at(-1)?.tick >= tick) points.pop();
      points.push({ tick, p, forward, altitude });
      if (points.length > COOP.trackLength) points.shift();
    },
    at(tick) {
      let i = points.length - 1;
      while (i > 0 && points[i].tick > tick) i--;
      const a = points[i],
        b = points[i + 1];
      if (!a || !b || tick <= a.tick) return a;
      // Transit pods and trips home are arrivals, not a very fast walk.
      if (Math.hypot(...a.p.map((n, k) => n - b.p[k])) * radius > COOP.travelMetres) return a;
      const t = (tick - a.tick) / (b.tick - a.tick);
      return {
        p: between(a.p, b.p, t),
        forward: between(a.forward, b.forward, t),
        altitude: lerp(a.altitude, b.altitude, t),
      };
    },
  };
}

// Belt reports, each kept with the factory tick it describes. The goods and how far they
// have moved then always belong together, so a full machine stops them on screen too.
export function createReports(ticksPerStep) {
  let reports = [];
  return {
    add(tick, data) {
      const step = Math.floor(tick / ticksPerStep);
      if (reports.at(-1)?.step === step) reports.pop();
      reports.push({ step, data });
      if (reports.length > COOP.trackLength) reports.shift();
    },
    at(tick) {
      const step = Math.floor(tick / ticksPerStep);
      while (reports.length > 1 && reports[1].step <= step) reports.shift();
      return reports[0]?.data;
    },
    clear() {
      reports = [];
    },
  };
}
