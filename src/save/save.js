// Saving to and loading from localStorage.
import { shared } from '../core/shared.js';
import { $, ceil, floor, max, round } from '../core/util.js';
import {
  HN,
  N,
  NN,
  cellHex,
  dirty,
  dust,
  flash,
  hexDone,
  hexSec,
  hinit,
  hsum,
  secDone,
} from '../world/regions.js';
import { H, V, flat, fromLoc, up } from '../world/terrain.js';
import { addNode, beltG, layBelt } from '../sim/factory.js';
import { flags, relics, scatter, scene } from '../render/renderer.js';
import { devM, weather } from '../world/weather.js';
import { addCar, bombs, inp, push, use } from '../sim/player.js';
import { fresh } from '../sim/state.js';
import { CARS, TOOLS } from '../data/index.js';
import { spawnBot } from '../sim/robots.js';

shared.save = save;
/* ---------- Saving ---------- */
/* Each planet has its own save, kept in this browser's localStorage. */
const b64 = u => {
  let s = '';
  for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192));
  return btoa(s);
};
const unb = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
function pack() {
  const b = new Uint8Array(ceil(HN / 8));
  let s = '',
    last = 0,
    n = 0;
  for (let h = 0; h < HN; h++) {
    if (!hinit[h]) continue;
    if (hexDone[h]) b[h >> 3] |= 1 << (h & 7);
    else {
      const q = round((hsum[h] / hinit[h]) * 20);
      if (q < 19 && n < 24000) {
        n++;
        s += (h - last).toString(36) + String.fromCharCode(65 + max(2, q));
        last = h;
      }
    }
  }
  return [b64(b), s];
}
function unpack([b, s]) {
  b = unb(b);
  const lv = new Uint8Array(HN).fill(20);
  let h = 0;
  for (const m of s.matchAll(/([0-9a-z]*)([A-Z])/g)) {
    h += parseInt(m[1] || '0', 36);
    lv[h] = m[2].charCodeAt(0) - 65;
  }
  for (let h = 0; h < HN; h++)
    if (hinit[h] && (b[h >> 3] >> (h & 7)) & 1) {
      hexDone[h] = 1;
      hsum[h] = 0;
      lv[h] = 0;
      secDone[hexSec[h]]++;
    }
  for (let k = 0; k < NN; k++) {
    const h = cellHex[k];
    if (h < 0 || lv[h] === 20) continue;
    const d = dust[k],
      v = floor((d * lv[h]) / 20);
    dust[k] = v;
    if (!hexDone[h]) hsum[h] -= d - v;
  }
  for (let f = 0; f < 6; f++) dirty[f] = [0, 0, N - 1, N - 1];
}
const r3 = v => ({
  x: +v.x.toFixed(5),
  y: +v.y.toFixed(5),
  z: +v.z.toFixed(5),
});
const r1 = a => a.map(v => +(+v).toFixed(1));
export const state = () => ({
  ...shared.G,
  size: shared.size,
  load: r1(shared.G.load),
  ship: r1(shared.G.ship),
  cars: shared.G.cars.map(c => ({
    t: c.t,
    p: r3(c.p),
    f: r3(c.f),
    load: r1(c.load),
  })),
  nodes: shared.nodes.map((n, i) => {
    const o = [...n.out];
    for (const c of shared.caps) if (c.n === n) o[c.k] += c.kg;
    return {
      k: n.k,
      p: r3(n.p),
      to: n.to,
      inp: r1(n.inp),
      out: r1(o),
    };
  }),
  bag: r1([0, 1, 2, 3, 4].map(i => shared.bots.reduce((a, b) => a + b.load[i], 0))),
  p: r3(shared.P.p),
  f: r3(shared.P.f),
  map: pack(),
});
export const KEY = k => 'ms2-' + k;
export const readLocal = k => {
  try {
    return JSON.parse(localStorage.getItem(KEY(k)));
  } catch (e) {
    return null;
  }
};
shared.live = false;
let localOK = true;
function save() {
  if (!shared.live) return;
  const s = JSON.stringify(state());
  try {
    localStorage.setItem(KEY(shared.size), s);
    localStorage.setItem('ms2-size', shared.size);
    localOK = true;
  } catch (e) {
    localOK = false;
  }
  save.last = s;
  return s;
}
const vec = o => V(o.x, o.y, o.z).normalize();
export function setup(d) {
  for (const n of shared.nodes) n.belt?.traverse(o => o.isInstancedMesh && o.dispose());
  beltG.clear();
  shared.nodes = [];
  shared.caps = [];
  shared.bots.forEach(b => scene.remove(b.m));
  shared.bots = [];
  shared.carM.forEach(m => scene.remove(m));
  shared.carM = [];
  shared.devil = null;
  devM.visible = false;
  weather.w = 0;
  bombs.forEach(b => scene.remove(b.m));
  bombs.length = 0;
  shared.P.cd = shared.P.buzz = 0;
  shared.stormK = 0;
  flash.length = 0;
  shared.popN = shared.popM = 0;
  const f = fresh();
  shared.G = d
    ? {
        ...f,
        ...d,
        ups: {
          ...f.ups,
          ...d.ups,
        },
        ship: f.ship.map((v, i) => d.ship?.[i] || v),
      }
    : f;
  while (shared.G.own.length < TOOLS.length) shared.G.own.push(0);
  secDone.fill(0);
  if (d?.map) unpack(d.map);
  shared.G.hexes = secDone.reduce((a, b) => a + b, 0);
  const ns = d?.nodes || [];
  for (const n of ns) addNode(n.k, vec(n.p), n.to < ns.length ? n.to : -1, n);
  shared.nodes.forEach(layBelt);
  if (d?.bag)
    shared.give(
      {
        sell: 1,
      },
      d.bag,
    );
  shared.G.cars.forEach(c => {
    c.p = vec(c.p);
    c.f = flat(V(c.f.x, c.f.y, c.f.z), up(c.p));
    c.v = 0;
    push(c, CARS[c.t].rad, 0, CARS[c.t].over);
    addCar(c);
  });
  for (let i = 0; i < shared.G.bots; i++) spawnBot();
  for (let i = 0; i < shared.G.mops; i++) spawnBot(1);
  flags.forEach((g, i) => (g.f.visible = !!shared.G.cert[i]));
  relics.forEach((g, i) => {
    g.visible = !shared.G.finds[i];
    g.out = 0;
    g.h = H(shared.RELIC[i]) - 1.6;
  });
  shared.P.p = shared.G.p ? vec(shared.G.p) : fromLoc(0, 15);
  shared.P.f = flat(shared.G.f ? V(shared.G.f.x, shared.G.f.y, shared.G.f.z) : V(0, 0, -1), up(shared.P.p));
  for (const k of ['p', 'f', 'map', 'bag', 'nodes', 'size']) delete shared.G[k];
  Object.assign(shared.P, {
    y: H(shared.P.p),
    vy: 0,
    pitch: -0.12,
    car: -1,
    build: false,
    in: false,
  });
  inp.tog = false;
  $('tSweep').classList.remove('on');
  $('goal').dataset.g = 'none';
  shared.bar();
  push(shared.P, 0.45);
  scatter(true);
}
export const goHome = () => {
  if (shared.P.car >= 0) use();
  shared.P.p = fromLoc(0, 15);
  shared.P.f = V(0, 0, -1);
  shared.P.y = 0;
  shared.P.vy = 0;
  scatter(true);
};
setInterval(() => {
  if (shared.playing) save();
}, 15000);
addEventListener('pagehide', () => {
  if (shared.playing) save();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && shared.playing) save();
});

/* ---------- Loop ---------- */
