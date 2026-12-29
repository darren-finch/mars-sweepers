// Crumb robots and Mother Mops.
import { $, atan2, clamp, cos, floor, max, min, random, sin } from '../core/util.js';
import { BOT, HALL, MOP } from '../data/index.js';
import { mul, tot } from './state.js';
import { H, V, Y, bd, dist, flat, frame, fromLoc, loc, off, place, toward, up } from '../world/terrain.js';
import { GOT, HN, hexAt, hexDone, hexPos, hexV, hinit, sweep } from '../world/regions.js';
import { scene } from '../render/renderer.js';
import { botModel } from '../render/models.js';
import { shared } from '../core/shared.js';

shared.bots = [];
const spawnBot = big => {
  const m = botModel(big);
  scene.add(m);
  const a = random() * 6.28;
  shared.bots.push({
    m,
    big,
    p: fromLoc(cos(a) * (big ? 6 : 4), 17 + sin(a) * 2),
    f: V(0, 0, 1),
    load: [0, 0, 0, 0, 0],
    to: null,
    hex: -1,
    think: 0,
    home: 0,
  });
};
const findHex = b => {
  let best = -1,
    m = -2;
  const see = h => {
    if (h >= 0 && hinit[h] && !hexDone[h]) {
      const d = hexPos[h * 3] * b.p.x + hexPos[h * 3 + 1] * b.p.y + hexPos[h * 3 + 2] * b.p.z;
      if (d > m) {
        m = d;
        best = h;
      }
    }
  };
  const { e, n } = frame(b.p);
  for (let i = 0; i < 22; i++) {
    const a = random() * 6.28,
      q = off(b.p, shared.mix3(e, cos(a), n, sin(a), e, 0), 1.5 + random() * (b.big ? 22 : 12));
    see(hexAt(q.x, q.y, q.z));
  }
  if (best < 0) for (let i = 0; i < 500; i++) see(floor(random() * HN));
  if (best < 0 && shared.G.hexes < shared.HL) {
    let h = floor(random() * HN);
    for (let i = 0; i < HN; i++) {
      h = (h + 1) % HN;
      if (hinit[h] && !hexDone[h]) {
        best = h;
        break;
      }
    }
  }
  return best;
};
const turn = (f, to, u, m) => {
  const a = atan2(V().crossVectors(f, to).dot(u), f.dot(to));
  f.applyAxisAngle(u, clamp(a, -m, m));
  return a;
};
function robots(dt) {
  const w = mul('bot'),
    slowS = shared.stormK > 0.5 ? 0.6 : 1;
  for (const b of shared.bots) {
    const S = b.big ? MOP : BOT,
      cap = b.big ? 1e9 : S.cap * w,
      sp = S.v * w * slowS,
      r = S.r * (1 + (w - 1) * 0.35);
    b.think -= dt;
    const u = up(b.p);
    b.m.spin.forEach(s => (s.rotation.y += dt * 9));
    if (!b.big && tot(b.load) >= cap) b.home = 1;
    let to = b.to,
      stay = false;
    if (b.home) {
      let n = null,
        m = shared.PR * Math.acos(clamp(b.p.y, -1, 1));
      for (const q of shared.nodes) {
        const d = dist(q.p, b.p);
        if (d < m) {
          m = d;
          n = q;
        }
      }
      to = n ? n.p : Y;
      if (m < (n ? 3.2 : 11.5)) {
        shared.give(n || { sell: 1 }, b.load);
        b.load.fill(0);
        b.home = 0;
        continue;
      }
    } else {
      if (b.hex < 0 || hexDone[b.hex] || b.think < 0) {
        b.hex = findHex(b);
        b.think = b.big ? 14 : 60;
        b.to = b.hex < 0 ? null : hexV(b.hex);
      }
      to = b.to;
      if (!to) continue;
      stay = dist(to, b.p) < r * 0.35;
    }
    const a = turn(b.f, toward(b.p, to, u), u, 3.5 * dt);
    if (!stay) {
      b.p = off(b.p, b.f, sp * max(0.1, cos(a)) * (!b.home && dist(to, b.p) < r ? 0.3 : 1) * dt);
      flat(b.f, up(b.p));
    }
    if (!b.big)
      for (const o of shared.rockB.get(b.p)) {
        const q = o.s + 0.5;
        if (dist(b.p, o.p) < q) {
          const away = toward(o.p, b.p),
            s = V().crossVectors(away, o.p);
          b.p = off(off(o.p, away, q), s, dt * 3);
        }
      }
    {
      const d = bd(b.p),
        q = HALL + (b.big ? 4 : 0.9);
      if (d < q) {
        const l = loc(b.p),
          x = l.x / d,
          z = l.z / d;
        b.p = fromLoc(x * q + z * dt * 4, z * q - x * dt * 4);
      }
    }
    if (!b.home && (stay || b.big || dist(to, b.p) < r * 2)) {
      const k = sweep(b.p, r, min(b.big ? 1e9 : cap - tot(b.load), S.rate * w * slowS * dt));
      if (k) {
        if (b.big) shared.give({ sell: 1 }, GOT);
        else for (let i = 0; i < 5; i++) b.load[i] += GOT[i];
      }
    }
    b.m.visible = !!b.near;
    if ((b.near = !shared.playing || !$('map').hidden || dist(b.p, shared.P.p) < 130)) {
      flat(b.f, up(b.p));
      place(b.m, b.p, H(b.p) + (b.big ? 0.3 : 0), b.f);
    }
  }
}

export { robots, spawnBot };
