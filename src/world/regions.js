// Cube-map dust grid, hexes, sweeping and world generation.
import { PI, abs, clamp, cos, floor, hypot, max, min, random, round, sin, sqrt } from '../core/util.js';
import { MAPS, SOIL, soilKg } from '../data/index.js';
import { FINDS } from '../data/content.js';
import { mul } from '../sim/state.js';
import { V, bd, boxes, dist, fromLoc, n3, off, pause, rdir, rnd } from './terrain.js';
import { shared } from '../core/shared.js';

let N = 0,
  NN = 0,
  F = 0,
  HN = 0,
  SN = 0,
  dust,
  cellHex,
  hsum,
  hinit,
  hexDone,
  hexSec,
  hexTier,
  hexPos,
  hexIds,
  SEC = [],
  secHex = [],
  secDone = [],
  tn,
  KGU = [0, 0, 0, 0, 0],
  HR = 1;
shared.HL = 0;
const wdiff = (a, b) => ((((a - b + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI,
  spot = (a, q) => ({ x: sin(a) * q, z: cos(a) * q });
const SOLID = [
  { x: 0, z: 0, s: 1.5 },
  { x: 9, z: -10, s: 2.6 },
];
const STN = [
  { id: 'shop', a: PI * 0.75, say: 'browse the supply shop' },
  { id: 'map', a: -PI * 0.75, say: 'look at Mars from orbit' },
  { id: 'brew', a: PI * 0.25, say: 'drink a coffee' },
  { id: 'bed', a: -PI * 0.25, say: 'sleep until morning' },
].map(o => ({ ...o, ...spot(o.a, 7.2) }));
for (const o of STN) SOLID.push({ ...spot(o.a, 7.5), s: 0.85 });
SOLID.push({ ...spot(PI, 8.2), s: 0.7 });
const Q = 4 / PI,
  cellAt = (x, y, z) => {
    const a = abs(x),
      b = abs(y),
      c = abs(z);
    let f, s, t, m;
    if (a >= b && a >= c) {
      f = x > 0 ? 0 : 1;
      s = x > 0 ? -z : z;
      t = -y;
      m = a;
    } else if (b >= c) {
      f = y > 0 ? 2 : 3;
      s = x;
      t = y > 0 ? z : -z;
      m = b;
    } else {
      f = z > 0 ? 4 : 5;
      s = z > 0 ? x : -x;
      t = -y;
      m = c;
    }
    return (
      (f * N + min(N - 1, floor(((Math.atan(t / m) * Q + 1) / 2) * N))) * N +
      min(N - 1, floor(((Math.atan(s / m) * Q + 1) / 2) * N))
    );
  };
const FACE = [
  (a, b) => [1, -b, -a],
  (a, b) => [-1, -b, a],
  (a, b) => [a, 1, b],
  (a, b) => [a, -1, -b],
  (a, b) => [a, -b, 1],
  (a, b) => [-a, -b, -1],
];
const ICO = (() => {
  const v = [V(0, 1, 0)],
    h = 1 / sqrt(5);
  for (const s of [1, -1])
    for (let i = 0; i < 5; i++) {
      const a = (i + (s < 0 ? 0.5 : 0)) * PI * 0.4;
      v.push(V(cos(a) * 2 * h, s * h, sin(a) * 2 * h));
    }
  v.push(V(0, -1, 0));
  const f = [];
  for (let i = 0; i < 5; i++) {
    const j = (i + 1) % 5;
    f.push([0, 1 + i, 1 + j], [1 + i, 1 + j, 6 + i], [6 + i, 6 + j, 1 + j], [11, 6 + i, 6 + j]);
  }
  return f.map(t => {
    let [a, b, c] = t.map(i => v[i]);
    if (V().crossVectors(b, c).dot(a) < 0) {
      t = [t[0], t[2], t[1]];
      [b, c] = [c, b];
    }
    const d = V().crossVectors(b, c).dot(a),
      q = (m, n) => {
        const r = V()
          .crossVectors(m, n)
          .multiplyScalar(1 / d);
        return [r.x, r.y, r.z];
      },
      m = V().add(a).add(b).add(c).normalize();
    return { i: t, a, b, c, m: [m.x, m.y, m.z], n: [...q(b, c), ...q(c, a), ...q(a, b)] };
  });
})();
function hexAt(x, y, z) {
  let f = 0,
    m = -2;
  for (let i = 0; i < 20; i++) {
    const c = ICO[i].m,
      d = c[0] * x + c[1] * y + c[2] * z;
    if (d > m) {
      m = d;
      f = i;
    }
  }
  const n = ICO[f].n;
  let a = n[0] * x + n[1] * y + n[2] * z,
    b = n[3] * x + n[4] * y + n[5] * z,
    c = n[6] * x + n[7] * y + n[8] * z;
  const s = F / (a + b + c);
  a = max(0, a * s);
  b = max(0, b * s);
  c = max(0, c * s);
  let i = round(a),
    j = round(b),
    k = round(c);
  if (i + j + k !== F) {
    const p = abs(i - a),
      q = abs(j - b),
      r = abs(k - c);
    if (p >= q && p >= r) i = F - j - k;
    else if (q >= r) j = F - i - k;
  }
  return hexIds[(f * (F + 1) + clamp(i, 0, F)) * (F + 1) + clamp(j, 0, F)];
}
function layHexes() {
  hexIds = new Int32Array(20 * (F + 1) * (F + 1)).fill(-1);
  hexPos = new Float32Array(HN * 3);
  const edges = {};
  let ne = 0,
    ni = 12 + 30 * (F - 1);
  const p = V();
  ICO.forEach((t, f) => {
    for (let i = 0; i <= F; i++)
      for (let j = 0; j <= F - i; j++) {
        const w = [i, j, F - i - j],
          on = [0, 1, 2].filter(q => w[q] > 0);
        let id;
        if (on.length === 1) id = t.i[on[0]];
        else if (on.length === 2) {
          let [a, b] = on;
          if (t.i[a] > t.i[b]) [a, b] = [b, a];
          const k = t.i[a] * 12 + t.i[b];
          edges[k] ??= ne++;
          id = 12 + edges[k] * (F - 1) + w[b] - 1;
        } else id = ni++;
        hexIds[(f * (F + 1) + i) * (F + 1) + j] = id;
        p.set(0, 0, 0).addScaledVector(t.a, i).addScaledVector(t.b, j).addScaledVector(t.c, w[2]).normalize();
        hexPos[id * 3] = p.x;
        hexPos[id * 3 + 1] = p.y;
        hexPos[id * 3 + 2] = p.z;
      }
  });
}
const hexV = (h, o = V()) => o.set(hexPos[h * 3], hexPos[h * 3 + 1], hexPos[h * 3 + 2]);
const secAt = p => hexSec[hexAt(p.x, p.y, p.z)];
let building = 0;
async function buildWorld(key, tell) {
  // returns false if another planet was picked meanwhile
  const me = ++building;
  shared.M = MAPS[key];
  shared.size = key;
  shared.PR = shared.M.PR;
  N = shared.M.N;
  NN = N * N * 6;
  F = shared.M.f;
  HN = 10 * F * F + 2;
  SN = shared.M.SN;
  shared.seed = 7 + F;
  HR = sqrt((4 * PI * shared.PR * shared.PR) / HN / 2.598) * 1.55;
  ready = false;
  let clock = performance.now();
  const beat = async f => {
    if (performance.now() - clock > 40) {
      tell?.(f);
      await pause();
      clock = performance.now();
    }
    return me === building;
  };
  const area = 4 * PI * shared.PR * shared.PR;
  shared.craterB = boxes(30);
  const cr = [];
  for (let t = 0; cr.length < area / 4200 && t < 4000; t++) {
    const p = rdir(rnd),
      s = 8 + rnd() * rnd() * 17;
    if (bd(p) > 50 + s && cr.every(c => dist(c.p, p) > (c.s + s) * 1.25)) cr.push({ p, s, d: s * 0.2 });
  }
  cr.forEach(c => shared.craterB.add(c.p, c.s * 1.75, c));
  shared.rockB = boxes(14);
  shared.ROCKS = [];
  for (let t = 0; shared.ROCKS.length < area / 640 && t < 9000; t++) {
    const p = rdir(rnd),
      s = 0.8 + rnd() * rnd() * 2.9;
    if (bd(p) > 58 && shared.rockB.get(p).every(o => dist(o.p, p) > o.s + s + 4)) {
      const o = { p, s };
      shared.ROCKS.push(o);
      shared.rockB.add(p, s + 8, o);
    }
  }
  shared.RELIC = FINDS.map((_, i) => {
    if (!i) return fromLoc(6, 17);
    for (;;) {
      const p = rdir(rnd);
      if (bd(p) > 25 + i * 4 && shared.rockB.get(p).every(o => dist(o.p, p) > o.s + 2)) return p;
    }
  });
  layHexes();
  hexSec = new Uint8Array(HN);
  hexTier = new Uint8Array(HN);
  hexDone = new Uint8Array(HN);
  hsum = new Int32Array(HN);
  hinit = new Int32Array(HN);
  const cnt = new Uint16Array(HN);
  SEC = [];
  for (let i = 0; i < SN; i++) {
    const y = 1 - (2 * (i + 0.5)) / SN,
      t = i * 2.39996,
      q = sqrt(1 - y * y);
    SEC.push(V(cos(t) * q, y, sin(t) * q));
  }
  SEC[0].set(0, 1, 0);
  for (let k = 0; k < 60; k++) {
    const f = SEC.map((p, i) => {
      const s = V();
      SEC.forEach((q, j) => {
        if (i !== j) {
          const x = p.x - q.x,
            y = p.y - q.y,
            z = p.z - q.z,
            w = 1 / (x * x + y * y + z * z) ** 2.5;
          s.x += x * w;
          s.y += y * w;
          s.z += z * w;
        }
      });
      return s;
    });
    const st = (0.1 / SN ** 2.5) * 4;
    SEC.forEach((p, i) => i && p.addScaledVector(f[i], min(st, 0.05 / (f[i].length() || 1))).normalize());
  }
  const p = V();
  for (let h = 0; h < HN; h++) {
    hexV(h, p);
    let b = 0,
      m = -2;
    for (let i = 0; i < SN; i++) {
      const s = SEC[i],
        d = s.x * p.x + s.y * p.y + s.z * p.z;
      if (d > m) {
        m = d;
        b = i;
      }
    }
    hexSec[h] = b;
    const sh = (1 - p.y) / 2,
      q = sh + (sh > 0.025 ? (n3(p, 3.1) - 0.5) * 0.07 : 0);
    let t = 0;
    while (t < 4 && q > SOIL[t].upto) t++;
    hexTier[h] = t;
    if (h % 4000 === 0 && !(await beat(0.05))) return false;
  }
  tn = new Float64Array(N);
  for (let i = 0; i < N; i++) tn[i] = Math.tan(((((i + 0.5) / N) * 2 - 1) * PI) / 4);
  dust = new Uint8Array(NN);
  cellHex = new Int32Array(NN);
  for (let f = 0, k = 0; f < 6; f++)
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++, k++) {
        const d = FACE[f](tn[i], tn[j]),
          l = 1 / hypot(d[0], d[1], d[2]);
        p.set(d[0] * l, d[1] * l, d[2] * l);
        const h = hexAt(p.x, p.y, p.z);
        if (p.y > 0.9 && bd(p) < 11) {
          cellHex[k] = -1;
          continue;
        }
        cellHex[k] = h;
        dust[k] = 165 + 90 * n3(p, shared.PR / 5);
        cnt[h]++;
      }
      if (!(await beat(0.08 + (0.77 * (f * N + j)) / (6 * N)))) return false;
    }
  for (const o of shared.ROCKS)
    each(o.p, o.s * 0.8, k => {
      const h = cellHex[k];
      if (h >= 0) {
        cnt[h]--;
        cellHex[k] = -1;
        dust[k] = 0;
      }
    });
  {
    const full = NN / HN;
    for (let k = 0; k < NN; k++) {
      const h = cellHex[k];
      if (h < 0) continue;
      if (cnt[h] < full * 0.3) {
        cellHex[k] = -1;
        dust[k] = 0;
      } else hinit[h] += dust[k];
    }
  }
  hsum.set(hinit);
  shared.HL = 0;
  secHex = Array(SN).fill(0);
  secDone = Array(SN).fill(0);
  for (let h = 0; h < HN; h++)
    if (hinit[h]) {
      shared.HL++;
      secHex[hexSec[h]]++;
    }
  const ca = area / NN;
  KGU = SOIL.map((_, t) => (ca * soilKg(shared.M, t)) / 255);
  if (!(await beat(0.88))) return false;
  await shared.dress(beat);
  if (me !== building) return false;
  tell?.(1);
  ready = true;
  return true;
}
let ready = false;
function each(p, r, f) {
  const an = r / shared.PR,
    h = an * Q * 1.8 + 2 / N,
    lim = 1 - (an * an) / 2;
  for (let g = 0; g < 6; g++) {
    let s, t, m;
    if (g < 2) {
      m = g ? -p.x : p.x;
      s = g ? p.z : -p.z;
      t = -p.y;
    } else if (g < 4) {
      m = g === 3 ? -p.y : p.y;
      s = p.x;
      t = g === 3 ? -p.z : p.z;
    } else {
      m = g === 5 ? -p.z : p.z;
      s = g === 5 ? -p.x : p.x;
      t = -p.y;
    }
    if (m < 0.3) continue;
    const a = Math.atan(s / m) * Q,
      b = Math.atan(t / m) * Q,
      i0 = max(0, floor(((a - h + 1) / 2) * N)),
      i1 = min(N - 1, floor(((a + h + 1) / 2) * N)),
      j0 = max(0, floor(((b - h + 1) / 2) * N)),
      j1 = min(N - 1, floor(((b + h + 1) / 2) * N));
    if (i1 < i0 || j1 < j0) continue;
    each.g = g;
    for (let j = j0; j <= j1; j++) {
      const vb = tn[j],
        c = t * vb + m,
        l = 1 + vb * vb;
      for (let i = i0, k = (g * N + j) * N + i0; i <= i1; i++, k++) {
        const va = tn[i],
          d = (s * va + c) / sqrt(l + va * va);
        if (d >= lim) f(k, sqrt(max(0, 2 - 2 * d)) / an);
      }
    }
    if (each.w) {
      const q = dirty[g];
      if (q) {
        q[0] = min(q[0], i0);
        q[1] = min(q[1], j0);
        q[2] = max(q[2], i1);
        q[3] = max(q[3], j1);
      } else dirty[g] = [i0, j0, i1, j1];
    }
  }
}
const dirty = [0, 0, 0, 0, 0, 0],
  paint = (p, r, f) => {
    each.w = 1;
    each(p, r, f);
    each.w = 0;
  };
const GOT = [0, 0, 0, 0, 0],
  fin = [];
let units = 0;
function sweep(p, r, kg) {
  // removes up to kg; returns kg lifted, split by soil in GOT
  GOT.fill(0);
  units = 0;
  if (kg <= 0) return 0;
  let w = 0;
  each(p, r, k => {
    if (dust[k]) w += KGU[hexTier[cellHex[k]]];
  });
  if (!w) return 0;
  const cut = kg / w;
  fin.length = 0;
  let sum = 0;
  paint(p, r, k => {
    const d = dust[k];
    if (!d) return;
    const h = cellHex[k];
    let t = min(d, floor(cut + random()));
    if (d - t < 14 && t) t = d;
    if (!t) return;
    dust[k] = d - t;
    units += t;
    const g = t * KGU[hexTier[h]];
    GOT[hexTier[h]] += g;
    sum += g;
    if ((hsum[h] -= t) < hinit[h] * 0.1 && !hexDone[h]) {
      hexDone[h] = 1;
      fin.push(h);
    }
  });
  for (const h of fin) finish(h);
  shared.G.swept += sum;
  return sum;
}
const flash = [];
shared.popN = 0;
shared.popM = 0;
shared.popT = 0;
function finish(h, quiet) {
  // a hex is done: clear the crumbs, pay the bonus
  hexDone[h] = 1;
  hsum[h] = 0;
  const p = hexV(h),
    s = hexSec[h];
  paint(p, HR, k => {
    if (cellHex[k] === h) dust[k] = 0;
  });
  secDone[s]++;
  shared.G.hexes++;
  const b = SOIL[hexTier[h]].hex * mul('hex');
  shared.earn(b);
  shared.G.bonus += b;
  if (quiet) return;
  if (dist(p, shared.P.p) < 26) {
    shared.popN++;
    shared.popM += b;
    shared.popT = 0.5;
    flash.push({ h, p, t: 0 });
    if ((finish.t || 0) < shared.G.time) {
      finish.t = shared.G.time + 0.07;
      shared.beep(620 + random() * 200, 0.14, 0.07, 'triangle', 980);
    }
  }
}
function drop(p, r, amt) {
  paint(p, r, (k, q) => {
    const h = cellHex[k];
    if (h < 0 || hexDone[h]) return;
    const t = min(max(0, 215 - dust[k]), floor(amt * (1 - q * q)));
    if (t > 0) {
      dust[k] += t;
      hsum[h] += t;
    }
  });
}
function blow(p, r, kg, f) {
  // shoves dust forward; hoppers and the depot wall catch it
  const got = sweep(p, r, kg);
  if (!got) return 0;
  const t = off(p, f, 4),
    d = bd(t) < 12 ? { sell: 1 } : shared.depot(t, 3.5);
  if (d) {
    shared.give(d, GOT);
    return got;
  }
  let n = 0;
  const u = units,
    ok = k => cellHex[k] >= 0 && !hexDone[cellHex[k]] && dust[k] < 255;
  each(t, r * 1.15, k => {
    if (ok(k)) n++;
  });
  if (!n) return got;
  const a = u / n;
  paint(t, r * 1.15, k => {
    if (!ok(k)) return;
    const m = min(255 - dust[k], floor(a + random()));
    dust[k] += m;
    hsum[cellHex[k]] += m;
  });
  return got;
}
const at = p => dust[cellAt(p.x, p.y, p.z)];
shared.swept = () => (shared.HL ? shared.G.hexes / shared.HL : 0);

export {
  F,
  GOT,
  HN,
  HR,
  ICO,
  KGU,
  N,
  NN,
  SEC,
  SN,
  SOLID,
  STN,
  at,
  blow,
  buildWorld,
  cellAt,
  cellHex,
  dirty,
  drop,
  dust,
  each,
  finish,
  flash,
  hexAt,
  hexDone,
  hexPos,
  hexSec,
  hexTier,
  hexV,
  hinit,
  hsum,
  ready,
  secDone,
  secHex,
  spot,
  sweep,
  wdiff,
};
