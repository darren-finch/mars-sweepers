// Frame loop, title screen and the debug hook.
import { $, calm, cos, lerp, max, min, round, sin } from '../core/util.js';
import { MAPS } from '../data/index.js';
import { carCap, tankCap, tot } from './state.js';
import { H, V, bd, dist, frame, fromLoc, loc, off, place, up, wpos } from '../world/terrain.js';
import {
  HN,
  at,
  buildWorld,
  dust,
  finish,
  flash,
  hexAt,
  hexDone,
  hexV,
  hinit,
  hsum,
  ready,
  sweep,
} from '../world/regions.js';
import { cam, flags, hexM, hexRing, relics, ren, scatter, scene, upload } from '../render/renderer.js';
import { PN, pa, pg, pp, pu, pv } from '../render/particles.js';
import { ac, audio, windG } from '../ui/sound.js';
import { toast } from '../ui/messages.js';
import { addNode, aimNode, belts, dropNode, layBelt, pods, targets } from './factory.js';
import { robots, spawnBot } from './robots.js';
import { fly, inp, isT, keys, parkCars, pick, player, put, ringM, station, toolM, use } from './player.js';
import { heavens, weather } from '../world/weather.js';
import { hud, labels, num, orbit, orbitDist, progress } from './progress.js';
import { spawnCar } from '../ui/shop.js';
import { PAN, busy, lock } from '../ui/panels.js';
import { KEY, goHome, readLocal, setup, state } from '../save/save.js';
import { shared } from '../core/shared.js';

let last = 0,
  intro = 0;
function tick(t) {
  requestAnimationFrame(tick);
  const dt = min(0.05, (t - last) / 1000 || 0.016);
  last = t;
  if (!ready) return;
  step(dt);
  ren.render(scene, cam);
  upload();
}
function step(dt) {
  const space = !shared.playing || !$('map').hidden;
  if (shared.playing) {
    shared.G.time += dt;
    player(dt, !busy());
  } else intro += dt * (calm ? 0 : 0.045);
  robots(dt);
  belts(dt);
  pods(dt);
  fly(dt);
  if (shared.playing) weather(dt);
  parkCars(dt);
  if (!shared.playing) {
    const w = innerWidth > innerHeight;
    shared.OV.d.set(sin(intro + 0.5) * 0.8, 0.62, cos(intro + 0.5) * 0.8).normalize();
    shared.OV.u.set(0, 1, 0);
    cam.position.copy(shared.OV.d).multiplyScalar(orbitDist() * (w ? 0.93 : 1.06));
    cam.up.copy(shared.OV.u);
    cam.lookAt(0, 0, 0);
    if (w) cam.rotateY(0.3);
    else cam.rotateX(-0.2);
  } else if (space) {
    orbit();
    labels();
  }
  if (space) {
    ringM.visible = false;
    if (toolM) toolM.visible = false;
  }
  scatter(false, space);
  heavens(space);
  relics.forEach((g, i) => {
    if (!g.visible) return;
    const p = shared.RELIC[i];
    if (g.out) {
      g.h = lerp(g.h, H(p) + 0.25 + sin(shared.G.time * 2) * 0.08, 1 - Math.exp(-dt * 4));
      g.children[0].rotation.y += dt;
    }
    wpos(p, g.h, g.position);
  });
  flags.forEach((g, i) => {
    if (g.f.visible) g.f.rotation.y = sin(shared.G.time * 2 + i) * 0.18;
  });
  for (let i = 0; i < hexM.length; i++) {
    const m = hexM[i],
      q = flash[i];
    m.visible = !!q && !space;
    if (!q) continue;
    q.t += dt * 1.6;
    if (!m.q || m.q !== q) {
      m.q = q;
      const u = shared.groundUp(q.p, 0.9);
      place(m, q.p, H(q.p) + 0.12, frame(q.p).e, u);
      hexRing(m, q.h);
    }
    m.material.opacity = max(0, 1 - q.t);
    m.position.copy(wpos(q.p, H(q.p) + 0.12 + q.t * 0.7));
  }
  for (let i = flash.length - 1; i >= 0; i--) if (flash[i].t >= 1 || flash.length > 24) flash.splice(i, 1);
  const u = shared.P.p;
  for (let k = 0; k < PN; k++) {
    const v = pv[k];
    if (v.l > 0) {
      v.l -= dt;
      v.x -= u.x * dt * 0.7;
      v.y -= u.y * dt * 0.7;
      v.z -= u.z * dt * 0.7;
      pp[k * 3] += v.x * dt;
      pp[k * 3 + 1] += v.y * dt;
      pp[k * 3 + 2] += v.z * dt;
      pa[k] = max(0, v.l / v.m) * 0.42;
    } else pa[k] = 0;
  }
  for (const a in pg.attributes) pg.attributes[a].needsUpdate = true;
  pu.h.value = ren.domElement.height * 0.7;
  if (shared.playing) {
    progress(dt);
    shared.tank();
  }
  if (windG) windG.gain.setTargetAtTime(shared.playing ? 0.05 + shared.stormK * 0.5 : 0, ac.currentTime, 0.3);
}
const cards = k => {
  const e = $('pl_' + k),
    s = cards.s?.[k];
  e.querySelector('small').textContent = s
    ? `${num(s.hexes)} hexes done, ${(s.time / 3600).toFixed(1)} h played`
    : `${num(10 * MAPS[k].f ** 2)} hexes, ${MAPS[k].hours}`;
  e.querySelector('span').textContent = s ? 'Continue' : 'New game';
};
const loaded = { k: null, t: 0 };
async function choose(k, play) {
  const me = (choose.n = (choose.n || 0) + 1),
    btn = v => document.querySelectorAll('#planets button').forEach(b => (b.disabled = v));
  shared.live = false;
  if (play) {
    btn(true);
    $('load').hidden = false;
    $('load').textContent = 'Finding your save…';
  }
  const s = cards.s[k];
  if (me !== choose.n) return;
  if (!(ready && loaded.k === k && loaded.t === (s?.time || 0))) {
    loaded.k = null;
    if (
      !(await buildWorld(k, f => ($('load').textContent = `Building the planet: ${round(f * 100)}%`))) ||
      me !== choose.n
    )
      return;
    try {
      setup(s);
    } catch (e) {
      console.error(e);
      if (!(await buildWorld(k))) return;
      setup(null);
    }
    loaded.k = k;
    loaded.t = s?.time || 0;
  }
  if (!play) return;
  loaded.k = null;
  shared.live = true;
  shared.playing = true;
  $('title').hidden = true;
  $('hud').hidden = false;
  btn(false);
  $('load').hidden = true;
  document.activeElement?.blur();
  hud();
  if (!isT() && !shared.locked) toast('Click to look around', 'Press Esc for the menu.', 3500);
}
async function toTitle() {
  shared.save();
  shared.live = false;
  shared.playing = false;
  document.exitPointerLock?.();
  PAN.forEach(q => ($(q).hidden = true));
  $('hud').hidden = true;
  $('title').hidden = false;
  cards.s = {};
  for (const k in MAPS) {
    cards.s[k] = readLocal(k);
    cards(k);
  }
  loaded.k = null;
  choose(shared.size, false);
}
for (const k in MAPS)
  $('pl_' + k).onclick = () => {
    audio();
    lockSoon();
    choose(k, true);
  };
function lockSoon() {
  shared.playing = true;
  lock();
  shared.playing = false;
}
$('quit').onclick = toTitle;
$('home').onclick = () => {
  goHome();
  shared.close();
};
$('again').onclick = toTitle;
$('reset').onclick = async e => {
  const b = e.target;
  if (!b.dataset.s) {
    b.dataset.s = 1;
    b.textContent = 'Tap again to erase this planet';
    setTimeout(() => {
      b.dataset.s = '';
      b.textContent = 'Start this planet over';
    }, 3500);
    return;
  }
  b.dataset.s = '';
  b.textContent = 'Start this planet over';
  const k = shared.size;
  shared.live = false;
  shared.playing = false;
  try {
    localStorage.removeItem(KEY(k));
  } catch (_) {}
  PAN.forEach(q => ($(q).hidden = true));
  $('hud').hidden = true;
  $('title').hidden = false;
  cards.s[k] = null;
  if (cards.c) cards.c[k] = null;
  loaded.k = null;
  choose(k, true);
};
async function start() {
  cards.s = {};
  for (const k in MAPS) {
    cards.s[k] = readLocal(k);
    cards(k);
  }
  let k = 'small';
  try {
    k = localStorage.getItem('ms2-size') || k;
  } catch (e) {}
  if (!MAPS[k]) k = 'small';
  requestAnimationFrame(tick);
  choose(k, false);
}
start();
window.marsSweepers = {
  at,
  fr: frame,
  loc,
  spawnBot,
  cap: () => (shared.P.car >= 0 ? carCap(shared.G.cars[shared.P.car]) : tankCap()),
  get G() {
    return shared.G;
  },
  get M() {
    return shared.M;
  },
  get PR() {
    return shared.PR;
  },
  get HL() {
    return shared.HL;
  },
  get HN() {
    return HN;
  },
  get nodes() {
    return shared.nodes;
  },
  get bots() {
    return shared.bots;
  },
  get caps() {
    return shared.caps;
  },
  get dust() {
    return dust;
  },
  get ROCKS() {
    return shared.ROCKS;
  },
  get hexDone() {
    return hexDone;
  },
  get hsum() {
    return hsum;
  },
  get hinit() {
    return hinit;
  },
  P: shared.P,
  inp,
  keys,
  BB: shared.BB,
  step,
  sweep,
  off,
  up,
  bd,
  dist,
  fromLoc,
  H,
  V,
  use,
  pick,
  station,
  hud,
  open: shared.open,
  close: shared.close,
  put,
  startBuild: shared.startBuild,
  targets,
  addNode,
  layBelt,
  aimNode,
  dropNode,
  setup,
  state,
  choose,
  OV: shared.OV,
  give: shared.give,
  tot,
  hexAt,
  hexV,
  finish,
  spawnCar,
  scatter,
  save: shared.save,
  toTitle,
  buildWorld,
};
