// Goals, HUD, minimap and orbit labels.
import { $, PI, clamp, cos, floor, fmt, hypot, lerp, max, min, round, sin } from '../core/util.js';
import { CARS, SOIL, TOOLS, secBonus } from '../data/index.js';
import { FINDS, NAMES } from '../data/content.js';
import { GOALS } from './goals.js';
import { carCap, cst, mul, tankCap, tot } from './state.js';
import { H, V, Y, dist, flat, wpos } from '../world/terrain.js';
import {
  HN,
  SEC,
  SN,
  at,
  cellAt,
  cellHex,
  dust,
  finish,
  hexAt,
  hexDone,
  hexSec,
  hexTier,
  hinit,
  secDone,
  secHex,
} from '../world/regions.js';
import { cam, flags, relics } from '../render/renderer.js';
import { pics } from '../render/shop-pictures.js';
import { mapTex, mcx, trophies } from '../render/base-camp.js';
import { poof } from '../render/particles.js';
import { tune } from '../ui/sound.js';
import { toast } from '../ui/messages.js';
import { belt, isT, pick, say } from './player.js';
import { shared } from '../core/shared.js';

let slow = 0;
function certify(s) {
  shared.G.cert[s] = 1;
  for (let h = 0; h < HN; h++) if (hexSec[h] === s && hinit[h] && !hexDone[h]) finish(h, 1);
  const t = hexTier[hexAt(SEC[s].x, SEC[s].y, SEC[s].z)],
    b = cst(secBonus(t, shared.certs()));
  shared.earn(b);
  flags[s].f.visible = true;
  poof(flags[s].p, 30, 1, 4);
  toast(NAMES[s] + ' certified clean', 'Sector bonus of ' + fmt(b) + '.', 5500);
  tune([523, 659, 784, 1047]);
  shared.save();
}
function progress(dt) {
  if (shared.popT > 0 && (shared.popT -= dt) <= 0) {
    const e = $('pop');
    e.textContent = (shared.popN > 1 ? shared.popN + ' hexes ' : 'Hex ') + '+' + fmt(shared.popM);
    e.classList.remove('go');
    void e.offsetWidth;
    e.classList.add('go');
    shared.popN = shared.popM = 0;
  }
  slow -= dt;
  if (slow > 0) return;
  slow = 0.25;
  for (let s = 0; s < SN; s++) if (!shared.G.cert[s] && secDone[s] >= secHex[s] * 0.97) certify(s);
  trophies.forEach((m, i) => (m.visible = !!shared.G.finds[i]));
  relics.forEach((g, i) => {
    const p = shared.RELIC[i];
    if (shared.G.finds[i]) {
      g.visible = false;
      return;
    }
    if (!g.out && at(p) < 60) {
      g.out = 1;
      poof(p, 14, 0.6, 2);
      shared.beep(880, 0.4, 0.1, 'sine', 1320);
    }
    if (g.out && dist(p, shared.P.p) < (shared.P.car >= 0 ? 4.5 : 2.2)) {
      const b = cst(FINDS[i][2]);
      shared.G.finds[i] = 1;
      shared.earn(b);
      toast('Found: ' + FINDS[i][0], FINDS[i][1] + ' Worth ' + fmt(b) + '.', 6000);
      tune([659, 880, 1175]);
    }
  });
  const g = GOALS[shared.G.goal];
  if (g && g[1]()) {
    shared.G.goal++;
    const b = g[2] ? cst(g[2]) : 0;
    shared.earn(b);
    if (b) {
      toast('Task done', 'Bonus of ' + fmt(b), 2600);
      tune([587, 880]);
    }
  }
  if (shared.G.hexes >= shared.HL && !shared.G.done) {
    shared.G.done = 1;
    shared.save();
    const h = shared.G.time / 3600;
    $('endt').textContent =
      `All ${shared.HL.toLocaleString('en-US')} hexes finished in ${h.toFixed(1)} hours. You swept ${floor(shared.G.swept / 1000).toLocaleString('en-US')} tonnes of dust, found ${shared.G.finds.reduce((a, b) => a + b, 0)} of ${FINDS.length} buried objects, and earned a toothbrush-shaped medal.`;
    shared.open('end');
    tune([523, 659, 784, 1047, 1319]);
  }
  hud();
}
const num = n => floor(n).toLocaleString('en-US');
function hud() {
  $('money').textContent = fmt(shared.G.money);
  $('pct').textContent =
    `${num(shared.G.hexes)} of ${num(shared.HL)} hexes (${(shared.swept() * 100).toFixed(shared.swept() < 0.1 ? 2 : 1)}%)`;
  $('pbar').style.width = shared.swept() * 100 + '%';
  const g = GOALS[shared.G.goal],
    e = $('goal');
  e.hidden = !g;
  if (g && e.dataset.g != shared.G.goal) {
    e.dataset.g = shared.G.goal;
    e.textContent = '';
    const b = document.createElement('b');
    b.textContent = 'Next: ';
    e.append(b, isT() && !shared.G.goal ? 'Tap Sweep and finish your first hex' : g[0]);
  }
  const h = hexAt(shared.P.p.x, shared.P.p.y, shared.P.p.z),
    s = hexSec[h];
  $('sec').textContent =
    NAMES[s] + (shared.G.cert[s] ? ' (clean)' : ` ${floor((100 * secDone[s]) / max(1, secHex[s]))}%`);
  $('soil').textContent = `${SOIL[hexTier[h]].n}, ${fmt(SOIL[hexTier[h]].hex * mul('hex'))} a hex`;
  minimap();
  if ((hud.n = (hud.n || 0) + 1) % 8 === 1) wallMap();
  if (!$('shop').hidden) shared.shopTick();
  if (!$('node').hidden) shared.nodeTick();
  if (!$('map').hidden)
    $('mapn').textContent =
      `${shared.certs()} of ${SN} sectors certified, ${num(shared.G.hexes)} of ${num(shared.HL)} hexes done, ${shared.G.finds.reduce((a, b) => a + b, 0)} of ${FINDS.length} buried objects found. Drag to turn, scroll to zoom.`;
}
function tank() {
  const c = shared.P.car >= 0 ? shared.G.cars[shared.P.car] : null,
    s = c ? CARS[c.t] : TOOLS[shared.G.tool],
    cap = c ? carCap(c) : tankCap(),
    l = tot(c ? c.load : shared.G.load),
    k = min(1, l / cap),
    bl = belt(),
    sg = bl.join() + '/' + shared.G.tool;
  if ($('belt').dataset.s !== sg) {
    $('belt').dataset.s = sg;
    $('belt').textContent = '';
    bl.forEach((i, n) => {
      const b = document.createElement('button'),
        m = new Image();
      m.src = pics['t' + i];
      m.alt = TOOLS[i].n;
      b.title = TOOLS[i].n;
      if (i === shared.G.tool) b.className = 'on';
      const q = document.createElement('span');
      q.textContent = n + 1;
      b.append(m, q);
      b.onclick = () => {
        pick(i);
        b.blur();
      };
      $('belt').append(b);
    });
  }
  $('belt').hidden = !!c || bl.length < 2;
  $('tool').textContent = s.n;
  $('kg').textContent =
    (cap < 100 ? l.toFixed(1) : floor(l).toLocaleString('en-US')) +
    ' / ' +
    floor(cap).toLocaleString('en-US') +
    ' kg';
  $('tbar').style.width = k * 100 + '%';
  $('tank').className = k > 0.995 ? 'full' : '';
  $('say').hidden = !say;
  $('say').className = c ? 'low' : '';
  if (say && $('say').textContent !== say) $('say').textContent = say;
}
shared.tank = tank;
const TC = SOIL.map(s => s.c.map(v => 255 * v ** 0.45));
const tint = (d, o, k) => {
  const h = cellHex[k],
    q = h < 0 ? 0 : dust[k] / 255,
    c = h >= 0 && hexDone[h],
    t = TC[h < 0 ? 0 : hexTier[h]];
  d[o] = lerp(c ? 47 : 62, t[0], q);
  d[o + 1] = lerp(c ? 125 : 70, t[1], q);
  d[o + 2] = lerp(c ? 196 : 96, t[2], q);
  d[o + 3] = 255;
};
const wi = mcx.createImageData(256, 128);
function wallMap() {
  for (let j = 0; j < 128; j++)
    for (let i = 0; i < 256; i++) {
      const a = ((j + 0.5) / 128) * PI,
        b = ((i + 0.5) / 256) * 2 * PI;
      tint(wi.data, (j * 256 + i) * 4, cellAt(sin(a) * cos(b), cos(a), sin(a) * sin(b)));
    }
  mcx.putImageData(wi, 0, 0);
  mapTex.needsUpdate = true;
}
const MR = 48,
  mm = $('mm').getContext('2d'),
  mi = mm.createImageData(160, 160),
  mo = [];
for (let j = 0; j < 160; j++)
  for (let i = 0; i < 160; i++) {
    const x = (i - 79.5) / 80,
      y = (79.5 - j) / 80,
      r = hypot(x, y);
    if (r < 1) mo.push([(j * 160 + i) * 4, r * MR, y / r, x / r]);
  }
function minimap() {
  const u = shared.P.p,
    f = flat(shared.P.f.clone(), u),
    x = V().crossVectors(f, u),
    c = mm;
  for (const [o, r, b, e] of mo) {
    const a = r / shared.PR,
      s = sin(a),
      q = cos(a),
      m = s * b,
      n = s * e;
    tint(
      mi.data,
      o,
      cellAt(u.x * q + f.x * m + x.x * n, u.y * q + f.y * m + x.y * n, u.z * q + f.z * m + x.z * n),
    );
  }
  c.putImageData(mi, 0, 0);
  const dot = (p, r, col, edge) => {
    const a = (Math.acos(clamp(p.dot(u), -1, 1)) * shared.PR) / MR;
    if (a > 1 && !edge) return;
    const s = p.dot(x),
      t = p.dot(f),
      l = hypot(s, t) || 1,
      q = min(a, 0.9) * 80;
    c.fillStyle = col;
    c.beginPath();
    c.arc(80 + (s / l) * q, 80 - (t / l) * q, r, 0, 7);
    c.fill();
  };
  shared.nodes.forEach(n => dot(n.p, n.k ? 4 : 3, n.k ? '#7cc8ff' : '#fff'));
  shared.bots.forEach(b => dot(b.p, b.big ? 4 : 2.2, '#f2b632'));
  shared.G.cars.forEach(q => dot(q.p, 3.6, '#ff8a5c'));
  if (shared.devil) dot(shared.devil.p, 3.5, '#2b1216', 1);
  dot(Y, 6, '#fff', 1);
  dot(Y, 4, '#0b6fc4', 1);
  c.fillStyle = '#fff';
  c.strokeStyle = '#2b1216';
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(80, 72);
  c.lineTo(86, 87);
  c.lineTo(80, 84);
  c.lineTo(74, 87);
  c.closePath();
  c.fill();
  c.stroke();
}
shared.OV = { d: V(0, 0, 1), u: V(0, 1, 0), z: 1 };
const orbitDist = () => (shared.PR + 11) / sin(min(0.6, Math.atan(Math.tan(0.628) * cam.aspect)) * 0.86);
function orbit() {
  cam.position.copy(shared.OV.d).multiplyScalar(orbitDist() * shared.OV.z);
  cam.up.copy(shared.OV.u);
  cam.lookAt(0, 0, 0);
}
function labels() {
  const cvs = $('mapc'),
    w = innerWidth,
    h = innerHeight,
    s = min(devicePixelRatio || 1, 2);
  if (cvs.width !== round(w * s) || cvs.height !== round(h * s)) {
    cvs.width = round(w * s);
    cvs.height = round(h * s);
  }
  const c = cvs.getContext('2d');
  c.setTransform(s, 0, 0, s, 0, 0);
  c.clearRect(0, 0, w, h);
  cam.updateMatrixWorld();
  const sc = p => {
      const q = wpos(p, H(p) + 1).project(cam);
      return [((q.x + 1) / 2) * w, ((1 - q.y) / 2) * h];
    },
    vis = (p, k = 0.42) => p.dot(shared.OV.d) > k,
    dot = (p, r, col) => {
      if (!vis(p, 0.4)) return;
      const [x, y] = sc(p);
      c.fillStyle = col;
      c.strokeStyle = '#2b1216';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(x, y, r, 0, 7);
      c.fill();
      c.stroke();
    };
  c.strokeStyle = '#ffffffcc';
  c.lineWidth = 2;
  for (const n of shared.nodes) {
    if (!vis(n.p, 0.3) || !vis(n.end, 0.3)) continue;
    const [a, b] = sc(n.p),
      [d, e] = sc(n.end);
    c.beginPath();
    c.moveTo(a, b);
    c.lineTo(d, e);
    c.stroke();
  }
  shared.nodes.forEach(n => dot(n.p, n.k ? 6 : 4, n.k ? '#7cc8ff' : '#fff'));
  shared.bots.forEach(b => dot(b.p, b.big ? 6 : 3.5, '#f2b632'));
  shared.G.cars.forEach(q => dot(q.p, 5, '#ff8a5c'));
  c.textAlign = 'center';
  c.lineJoin = 'round';
  const tx = (t, x, y, f) => {
      c.font = f;
      c.lineWidth = 4;
      c.strokeStyle = '#2b1216';
      c.strokeText(t, x, y);
      c.fillStyle = '#fff';
      c.fillText(t, x, y);
    },
    busyL = SN > 30 || w < 600;
  SEC.forEach((p, i) => {
    if (!vis(p, SN > 30 ? 0.6 : 0.5)) return;
    const [x, y] = sc(p);
    tx(
      shared.G.cert[i] ? 'Clean' : floor((100 * secDone[i]) / max(1, secHex[i])) + '%',
      x,
      y + (i ? 4 : -16),
      `700 ${busyL ? 17 : 22}px "Barlow Condensed",sans-serif`,
    );
    if (!busyL) tx(NAMES[i], x, y + (i ? 21 : -36), '500 14px Barlow,sans-serif');
  });
  if (vis(shared.P.p, 0.38)) {
    const [x, y] = sc(shared.P.p);
    c.fillStyle = '#fff';
    c.strokeStyle = '#0b6fc4';
    c.lineWidth = 4;
    c.beginPath();
    c.arc(x, y, 7, 0, 7);
    c.fill();
    c.stroke();
    tx('You', x, y + 26, '600 16px Barlow,sans-serif');
  }
}

export { hud, labels, num, orbit, orbitDist, progress };
