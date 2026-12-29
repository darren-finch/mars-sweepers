// Player movement, tools, vehicles and building.
import { shared } from '../core/shared.js';
import {
  H,
  V,
  bd,
  dist,
  flat,
  frame,
  fromLoc,
  lift,
  loc,
  off,
  place,
  toward,
  up,
  wpos,
} from '../world/terrain.js';
import {
  $,
  PI,
  T,
  abs,
  atan2,
  calm,
  clamp,
  cos,
  fmt,
  hypot,
  lerp,
  max,
  min,
  random,
  round,
  sin,
} from '../core/util.js';
import { cam, scene } from '../render/renderer.js';
import { CARS, DAY, DOORS, HALL, MACH, ORDER, TOOLS, WALL } from '../data/index.js';
import {
  GOT,
  KGU,
  NN,
  SOLID,
  STN,
  blow,
  cellHex,
  dust,
  each,
  hexTier,
  sweep,
  wdiff,
} from '../world/regions.js';
import { carCap, cst, lvl, mul, power, roofY, tankCap, tot, wide } from './state.js';
import { poof, puff } from '../render/particles.js';
import { addNode, arc, layBelt, machCost, machLock, named, pour, targets } from './factory.js';
import { carModel, toolModel } from '../render/models.js';
import { toast } from '../ui/messages.js';
import { ac, brushG, tune } from '../ui/sound.js';

/* ---------- Player and vehicles ---------- */
const P = {
  p: V(0, 1, 0),
  f: V(0, 0, -1),
  y: 0,
  vy: 0,
  pitch: -0.18,
  car: -1,
  fuel: 1,
  bob: 0,
  build: false,
  lamp: true,
  sw: 0,
};
shared.P = P;
shared.carM = [];
export let toolM = null;
let toolI = -1;
export const keys = {};
export const inp = {
  sweep: false,
  tog: false,
  jx: 0,
  jz: 0,
  jump: false,
};
export const ringM = new T.Group();
{
  const m = new T.Mesh(
    new T.RingGeometry(0.94, 1, 48),
    new T.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
    }),
  );
  m.rotation.x = -PI / 2;
  ringM.add(m);
  ringM.material = m.material;
  scene.add(ringM);
}
export const ghostMat = new T.MeshBasicMaterial({
  color: 0x7cc8ff,
  transparent: true,
  opacity: 0.45,
});
export const ghost = new T.Group();
ghost.visible = false;
scene.add(ghost);
const ghostL = new T.Line(
  new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(180), 3)),
  new T.LineBasicMaterial({
    color: 0x7cc8ff,
  }),
);
ghostL.frustumCulled = false;
ghostL.visible = false;
scene.add(ghostL);
// keeps o.p out of walls, furniture and boulders
export const push = (o, rad, y = 0, over = 0) => {
  if (bd(o.p) < 24) {
    const l = loc(o.p),
      hr = hypot(l.x, l.z);
    let hit = 0;
    if (rad > 1) {
      if (hr < HALL + 0.3 + rad && hr > 0) {
        const q = (HALL + 0.3 + rad) / hr;
        l.x *= q;
        l.z *= q;
        hit = 1;
      }
    } else if (
      y < WALL - 0.2 &&
      abs(hr - HALL) < 0.2 + rad &&
      !DOORS.some(
        d => abs(sin(wdiff(atan2(l.x, l.z), d)) * hr) < 2.25 - rad && abs(wdiff(atan2(l.x, l.z), d)) < 1,
      )
    ) {
      const q = (HALL + (hr < HALL ? -1 : 1) * (0.21 + rad)) / hr;
      l.x *= q;
      l.z *= q;
      hit = 1;
    }
    for (const s of SOLID) {
      const dx = l.x - s.x,
        dz = l.z - s.z,
        d = hypot(dx, dz),
        q = s.s + rad;
      if (d < q && d > 0.001) {
        l.x = s.x + (dx / d) * q;
        l.z = s.z + (dz / d) * q;
        hit = 1;
      }
    }
    if (hit) o.p = fromLoc(l.x, l.z);
  }
  if (!over)
    for (const s of shared.rockB.get(o.p)) {
      const q = s.s + rad;
      if (dist(o.p, s.p) < q) o.p = off(s.p, toward(s.p, o.p), q);
    }
  if (rad < 1)
    for (const n of shared.nodes) {
      const q = (n.k ? 1.9 : 0.9) + rad,
        d = dist(o.p, n.p);
      if (d < q && d > 0.01) o.p = off(n.p, toward(n.p, o.p), q);
    }
};
const A = V();
const B = V();
export const D = V();
export const tq = V();
export let say = '';
// kg of dust per square metre under a circle
const density = (p, r) => {
  let w = 0,
    n = 0;
  each(p, r, k => {
    n++;
    const h = cellHex[k];
    if (h >= 0 && dust[k]) w += dust[k] * KGU[hexTier[h]];
  });
  return n ? w / n / ((4 * PI * shared.PR * shared.PR) / NN) : 0;
};
export const isT = () => document.body.classList.contains('touch');
function aim(reach) {
  cam.getWorldDirection(D);
  A.copy(cam.position);
  let t = 0.5,
    hit = false;
  for (; t < reach + 2; t += 0.12) {
    B.copy(A).addScaledVector(D, t);
    const r = B.length();
    tq.copy(B).multiplyScalar(1 / r);
    if (r <= shared.PR + lift(tq) + H(tq)) {
      hit = true;
      break;
    }
  }
  const q = tq.clone(),
    d = dist(q, P.p);
  if (!hit || d > reach) return off(P.p, P.f, min(reach, 11));
  return d < 0.7 ? off(P.p, P.f, 0.7) : q;
}
export const spin = a => {
  const u = up(P.p);
  P.f.applyAxisAngle(u, a);
  flat(P.f, u);
};
function eye(p, h, f, pitch, u) {
  wpos(p, h, cam.position);
  cam.up.copy(u);
  cam.lookAt(B.copy(cam.position).addScaledVector(f, cos(pitch)).addScaledVector(u, sin(pitch)));
}
export function player(dt, free) {
  let mx = 0,
    mz = 0;
  if (free) {
    mx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + inp.jx;
    mz = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0) + inp.jz;
  }
  const act = free && (inp.sweep || inp.tog);
  say = '';
  let rate = 0;
  const e = isT() ? 'Tap Use to ' : 'E: ';
  if (P.car >= 0) {
    const c = shared.G.cars[P.car],
      s = CARS[c.t],
      m = shared.carM[P.car],
      eng = mul('engine'),
      lifted = P.lift || keys.ShiftLeft || keys.ShiftRight,
      room = carCap(c) - tot(c.load),
      dig = lifted || room < 1 ? 0 : density(off(c.p, c.f, s.len + 0.6), s.r * wide()),
      kgs = s.rate * power() * (1 + 0.08 * lvl('engine')),
      top = dig > 0.05 ? min(s.v * eng, max(0.55, kgs / (s.r * wide() * 2.3 * dig))) : s.v * eng;
    c.v = lerp(
      c.v || 0,
      -mz * (mz > 0 ? s.v * 0.5 : top),
      1 - Math.exp(-dt * (mz ? (abs(c.v || 0) > top ? 4 : 1.8) : 3)),
    );
    const tr = -clamp(mx, -1, 1) * 1.5 * clamp(c.v / 1.4, -1, 1) * dt * (c.t === 7 ? 0.6 : 1);
    let u = up(c.p);
    c.f.applyAxisAngle(u, tr);
    P.f.applyAxisAngle(u, tr);
    c.p = off(c.p, c.f, c.v * dt);
    push(c, s.rad, 0, s.over);
    u = up(c.p);
    flat(c.f, u);
    flat(P.f, u);
    P.p = c.p.clone();
    P.y = H(c.p);
    P.in = false;
    const cap = carCap(c),
      r = s.r * wide(),
      q = off(c.p, c.f, s.len),
      full = tot(c.load),
      k = sweep(q, r, lifted ? 0 : min(cap - full, kgs * dt));
    if (k) for (let i = 0; i < 5; i++) c.load[i] += GOT[i];
    rate = k;
    if (k) {
      const x = V().crossVectors(c.f, u);
      for (let i = 0; i < 2; i++)
        puff(
          wpos(q, H(q) + 0.2).addScaledVector(x, (random() - 0.5) * 2 * r),
          V()
            .copy(u)
            .multiplyScalar(1 + random()),
          1,
          0.7,
        );
    }
    const d = shared.depot(c.p, s.rad + 4.5, HALL + s.rad + 6);
    if (d && full > 0) pour(d, c.load, (cap * dt) / 2);
    m.spin.forEach((b, i) => (b.rotation[b.roll ? 'x' : 'y'] += dt * (i % 2 ? -8 : 8) * (b.roll ? 0.4 : 1)));
    const back = s.back,
      cy = s.up,
      a = clamp(P.pitch, -0.9, 0.25);
    wpos(c.p, P.y + cy - sin(a) * back * 0.55, A).addScaledVector(P.f, -back * cos(a));
    tq.copy(A).normalize();
    const low = shared.PR + lift(tq) + H(tq) + 1.2;
    if (A.length() < low) A.setLength(low);
    if (bd(tq) < HALL + 1.5) A.y = max(A.y, shared.PR + 9.5);
    cam.position.copy(A);
    cam.up.copy(u);
    const t = -0.32 + a * 0.75;
    cam.lookAt(B.copy(A).addScaledVector(P.f, cos(t)).addScaledVector(u, sin(t)));
    say =
      full >= cap - 0.5
        ? 'Tank full. Park beside a hopper or the depot'
        : lifted
          ? 'Brushes up'
          : isT()
            ? 'Sweep lifts the brushes. Use gets out'
            : 'E: get out. Shift: lift the brushes and go faster';
    ringM.visible = false;
  } else {
    const l = hypot(mx, mz);
    if (l > 1) {
      mx /= l;
      mz /= l;
    }
    const sp =
      (keys.ShiftLeft || keys.ShiftRight ? 6.6 : 4.5) * (1 + 0.15 * lvl('boots')) * (P.buzz > 0 ? 1.35 : 1);
    let u = up(P.p),
      x = V().crossVectors(P.f, u);
    if (l) P.p = off(P.p, shared.mix3(x, mx, P.f, -mz, u, 0), sp * dt);
    for (const b of shared.bots) if (b.big && dist(b.p, P.p) < 3.8) P.p = off(b.p, toward(b.p, P.p), 3.8);
    push(P, 0.45, P.y);
    u = up(P.p);
    flat(P.f, u);
    x = V().crossVectors(P.f, u);
    const ry = roofY(bd(P.p));
    P.in = bd(P.p) < HALL && P.y < ry - 0.7;
    const g = !P.in && ry > 0 && P.y > ry - 0.7 ? ry : H(P.p) + (P.in ? 0.06 : 0),
      jmp = free && (keys.Space || inp.jump);
    if (P.y <= g + 0.02 && P.vy <= 0) {
      P.y = g;
      P.vy = 0;
      P.fuel = min(1, P.fuel + dt * 0.8);
      if (jmp) {
        P.vy = 4;
        shared.beep(140, 0.1, 0.05, 'sine', 220);
      } else if (l) P.bob += dt * sp * 1.7;
    } else {
      if (jmp && lvl('jet') && P.fuel > 0 && P.vy < 3.5) {
        P.vy += 13 * dt;
        P.fuel -= dt / (1 + lvl('jet') * 1.2);
        puff(wpos(P.p, P.y + 0.3), V().copy(u).multiplyScalar(-3), 0.5, 0.5);
      }
      P.vy -= 3.72 * dt * 1.6;
      P.y += P.vy * dt;
      if (P.y < g) {
        if (P.vy < -4) poof(P.p, 10, 0.5, 2);
        P.y = g;
        P.vy = 0;
      } else if (P.vy <= 0 && P.y - g < 0.25 && !jmp) P.y = g;
    }
    if (P.in && P.y > ry - 2.1) {
      P.y = max(g, ry - 2.1);
      P.vy = min(P.vy, 0);
    }
    P.buzz = max(0, (P.buzz || 0) - dt);
    P.cd = max(0, (P.cd || 0) - dt);
    eye(P.p, P.y + 1.72 + (calm ? 0 : sin(P.bob) * 0.045), P.f, P.pitch, u);
    const t = TOOLS[shared.G.tool],
      cap = tankCap(),
      r = t.r * wide(),
      q = aim(t.reach),
      y = H(q),
      qu = up(q);
    if (P.build) {
      const b = off(P.p, P.f, 6),
        ok = placeOK(b),
        l = targets(b),
        to = l[shared.BB.t % l.length],
        co = machCost(shared.BB.k, to.d);
      shared.BB.to = to;
      ghost.visible = ghostL.visible = true;
      place(ghost, b, H(b), toward(b, to.p));
      const a = ghostL.geometry.attributes.position;
      for (let i = 0; i < 60; i++) {
        const s = arc(b, to.p, i / 59),
          w = wpos(s, H(s) + 1);
        a.setXYZ(i, w.x, w.y, w.z);
      }
      a.needsUpdate = true;
      const col = ok && shared.G.money >= co ? 0x7cc8ff : 0xff5533;
      ghostL.material.color.set(col);
      ghostMat.color.set(col);
      say = ok
        ? `${MACH[shared.BB.k].n} for ${fmt(co)}, sends to ${named(to.i)}${shared.G.money < co ? ' (not enough money)' : ''}`
        : 'Too close to something else';
    } else {
      ghost.visible = ghostL.visible = false;
      const i = nearCar(),
        n = station(),
        q = nearNode();
      if (n) say = e + n.say;
      else if (q >= 0) say = e + 'check ' + named(q);
      else if (i >= 0) say = e + 'drive the ' + CARS[shared.G.cars[i].t].n;
    }
    if (act && !P.build) {
      const kg = t.rate * power() * dt;
      if (t.bomb) {
        if (!P.cd) {
          P.cd = 14;
          throwBomb();
        }
      } else if (t.blow) rate = blow(q, r, kg, flat(P.f.clone(), qu));
      else {
        rate = sweep(q, r, min(cap - tot(shared.G.load), kg));
        if (rate) for (let i = 0; i < 5; i++) shared.G.load[i] += GOT[i];
      }
      P.sw += dt * (t.small ? 22 : 9);
      if (rate && random() < 0.7) {
        const a = random() * 6.28,
          w = wpos(q, y + 0.08).add(shared.mix3(x, cos(a) * r * 0.7, P.f, sin(a) * r * 0.7, u, 0)),
          v = t.suck
            ? V().copy(cam.position).sub(w).multiplyScalar(1.5).addScaledVector(u, 1)
            : t.blow
              ? shared.mix3(P.f, 9, u, 1.5, x, 0)
              : shared.mix3(x, cos(a) * 0.5, P.f, sin(a) * 0.5, u, 0.6);
        puff(w, v, 0.25 + r * 0.2, 0.6);
      }
      if (t.bomb && !say && P.cd < 13) say = `Next bomb in ${Math.ceil(P.cd)} s`;
      if (!t.blow && !t.bomb && tot(shared.G.load) >= cap - 0.05 && !say)
        say = 'Tank full. Empty it at the chute or a hopper';
    }
    const d = shared.depot(P.p, 3.2);
    if (d && tot(shared.G.load) > 0 && !P.build) {
      pour(d, shared.G.load, (cap * dt) / 0.7);
      if ((shared.give.b = (shared.give.b || 0) - dt) < 0) {
        shared.beep(520 + random() * 260, 0.07, 0.05);
        shared.give.b = 0.09;
      }
    }
    ringM.visible = !P.build && !t.bomb;
    place(ringM, q, y + 0.07, flat(P.f.clone(), qu), groundUp(q));
    ringM.scale.setScalar(r);
    ringM.material.opacity = tot(shared.G.load) >= cap - 0.05 && !t.blow ? 0.25 : 0.75;
    if (toolI !== shared.G.tool) {
      toolM && scene.remove(toolM);
      toolM = toolModel((toolI = shared.G.tool));
      toolM.traverse(o => (o.castShadow = false));
      if (TOOLS[toolI].blow) toolM.scale.setScalar(0.62);
      scene.add(toolM);
    }
    // hold the tool: hand near the helmet, business end toward the ground
    const long = t.k === 1,
      wob = act && !P.build ? sin(P.sw) * (t.spin || t.blow ? 0.25 : t.suck ? 0.1 : 1) : 0,
      k = t.k;
    A.set(0.34, -0.36, -0.34).applyMatrix4(cam.matrixWorld.compose(cam.position, cam.quaternion, cam.scale));
    wpos(q, y + 0.05 + (act ? 0 : long ? 0.1 : 0.4), B).addScaledVector(x, wob * r * 0.4);
    D.copy(B).sub(A);
    const len = D.length();
    if (k < 1) B.copy(A).addScaledVector(D, min(k, (t.small ? 1.05 : t.bomb ? 0.75 : 1.3) / len));
    toolM.position.copy(B);
    toolM.up.copy(u);
    toolM.lookAt(A);
    D.copy(A).sub(B).normalize();
    toolM.head.rotation.x = !long && !t.small ? 0 : Math.asin(clamp(D.dot(u), -1, 1));
    if (toolM.disc) toolM.disc.rotation.y += dt * (act ? 22 : 2);
  }
  toolM && (toolM.visible = P.car < 0 && !P.build && !(TOOLS[shared.G.tool].bomb && P.cd > 0.6));
  if (P.car >= 0) {
    ghost.visible = ghostL.visible = false;
  }
  if (!shared.G.anti && P.p.y < -0.99) {
    shared.G.anti = 1;
    const b = cst(4000);
    shared.earn(b);
    toast(
      'Other side of Mars',
      'You are standing upside down beneath your own depot. Bonus of ' + fmt(b) + '.',
      6000,
    );
    tune([440, 554, 659, 880]);
  }
  if (ac) {
    const w =
      P.car >= 0
        ? 0.1 * min(1, abs(shared.G.cars[P.car].v) / 5)
        : act
          ? rate
            ? 0.13 + 0.06 * sin(P.sw)
            : 0.03
          : 0;
    brushG.gain.setTargetAtTime(w, ac.currentTime, 0.05);
    brushG.f.frequency.value =
      P.car >= 0 || TOOLS[shared.G.tool].suck || TOOLS[shared.G.tool].blow ? 700 : 2600;
  }
}
const groundUp = (p, l = 0.6) => {
  const { e, n } = frame(p),
    g = (v, s) => {
      const q = off(p, v, s);
      return wpos(q, H(q));
    },
    a = g(e, l).sub(g(e, -l)),
    b = g(n, l).sub(g(n, -l)),
    u = a.cross(b).normalize();
  return u.dot(p) < 0 ? u.negate() : u;
};
shared.groundUp = groundUp;
const placeOK = p => {
  if (bd(p) < 16.5) return false;
  const l = loc(p);
  return (
    shared.nodes.every(n => dist(n.p, p) > 5) &&
    shared.rockB.get(p).every(o => dist(o.p, p) > o.s + 2.2) &&
    SOLID.every(o => hypot(o.x - l.x, o.z - l.z) > o.s + 1.5)
  );
};
export const station = () => {
  if (!P.in || P.y > 1.5) return null;
  const l = loc(P.p);
  return STN.find(o => hypot(o.x - l.x, o.z - l.z) < 2.3);
};
function visit(o) {
  if (o.id === 'shop' || o.id === 'map') return shared.open(o.id);
  if (o.id === 'brew') {
    P.buzz = 90;
    shared.beep(300, 0.5, 0.08, 'sawtooth', 200);
    toast('Coffee', 'You walk 35% faster for 90 seconds.');
    return;
  }
  if (shared.G.storm < 0) {
    toast('Too loud to sleep', 'Wait for the storm to pass.');
    return;
  }
  const L = DAY,
    p = (((shared.G.time + shared.G.sky) % L) + L) % L;
  shared.G.sky += L - p;
  tune([392, 330, 262]);
  toast('Good morning', 'Fresh sol, same dust. Your shift is saved.');
  shared.save();
}
export const bombs = [];
function throwBomb() {
  const m = toolModel(7);
  m.children.slice(1).forEach(c => (c.visible = false));
  cam.getWorldDirection(D);
  m.position.copy(cam.position).addScaledVector(D, 0.8);
  scene.add(m);
  bombs.push({
    m,
    v: D.clone().multiplyScalar(14).addScaledVector(up(P.p), 3.5),
  });
  shared.beep(260, 0.25, 0.1, 'sine', 520);
}
export function fly(dt) {
  for (let i = bombs.length - 1; i >= 0; i--) {
    const { m, v } = bombs[i],
      w = m.position,
      o = hypot(w.x, w.z);
    tq.copy(w).normalize();
    v.addScaledVector(tq, -6 * dt);
    w.addScaledVector(v, dt);
    m.rotation.x += dt * 7;
    const n = hypot(w.x, w.z);
    if (
      w.y > shared.PR - 2 &&
      o < HALL !== n < HALL &&
      w.y < shared.PR + WALL &&
      !DOORS.some(d => abs(wdiff(atan2(w.x, w.z), d)) < 0.24)
    ) {
      w.x -= v.x * dt * 2;
      w.z -= v.z * dt * 2;
      v.x *= -0.3;
      v.z *= -0.3;
    }
    const p = w.clone().normalize();
    if (w.length() <= shared.PR + lift(p) + H(p) + 0.1) {
      const was = shared.G.money,
        k = sweep(p, 7 * wide(), TOOLS[7].bomb * power()),
        { u, e, n: q } = frame(p),
        c = wpos(p, H(p) + 0.2);
      if (k)
        shared.give(
          {
            sell: 1,
          },
          GOT,
        );
      for (let j = 0; j < 70; j++) {
        const a = random() * 6.28,
          r = 2 + random() * 5;
        puff(
          shared.mix3(e, cos(a) * r, q, sin(a) * r, u, 0).add(c),
          shared.mix3(e, -cos(a) * r * 1.7, q, -sin(a) * r * 1.7, u, 1.5 + random() * 2),
          1.3,
          0.7,
        );
      }
      shared.beep(90, 0.6, 0.25, 'sawtooth', 500);
      toast(
        'Swallowed ' + round(k) + ' kg',
        k ? 'Worth ' + fmt(shared.G.money - was) : 'Nothing there to eat.',
        2200,
      );
      scene.remove(m);
      bombs.splice(i, 1);
    }
  }
}
export const pick = i => {
  if (shared.G.own[i] && shared.G.tool !== i) {
    shared.G.tool = i;
    shared.beep(420, 0.08, 0.06);
    shared.tank();
  }
};
export const belt = () => ORDER.filter(i => shared.G.own[i]);
export const cycle = d => {
  const b = belt();
  pick(b[(b.indexOf(shared.G.tool) + d + b.length) % b.length]);
};
const nearCar = () => {
  let b = -1,
    m = 1e9;
  shared.G.cars.forEach((c, i) => {
    const d = dist(c.p, P.p) - CARS[c.t].rad;
    if (d < 2.6 && d < m) {
      m = d;
      b = i;
    }
  });
  return b;
};
const nearNode = () => shared.nodes.findIndex(n => dist(n.p, P.p) < (n.k ? 3.7 : 2.5));
export function use() {
  if (P.car >= 0) {
    const c = shared.G.cars[P.car];
    c.v = 0;
    P.p = off(c.p, V().crossVectors(c.f, up(c.p)), CARS[c.t].rad + 1);
    P.car = -1;
    P.y = H(P.p);
    P.vy = 0;
    push(P, 0.45);
    return;
  }
  const n = station();
  if (n) return visit(n);
  const q = nearNode();
  if (q >= 0) return shared.nodePanel(q);
  const i = nearCar();
  if (i >= 0) {
    P.car = i;
    P.build = false;
    shared.bar();
    P.f.copy(shared.G.cars[i].f);
    P.pitch = -0.1;
    shared.beep(90, 0.4, 0.12, 'sawtooth', 160);
  }
}
export function build() {
  if (P.car >= 0) return;
  if (P.build) {
    P.build = false;
    shared.bar();
  } else shared.startBuild();
}
export function put() {
  const p = off(P.p, P.f, 6),
    l = targets(p),
    to = l[shared.BB.t % l.length],
    c = machCost(shared.BB.k, to.d);
  if (!placeOK(p) || shared.G.money < c || machLock(shared.BB.k)) {
    shared.beep(120, 0.2, 0.12, 'square');
    return;
  }
  shared.G.money -= c;
  layBelt(addNode(shared.BB.k, p, to.i));
  P.build = false;
  shared.bar();
  poof(p, 26, 1, 3);
  tune([330, 440, 550]);
  toast(
    MACH[shared.BB.k].n + ' running',
    'It sends to ' + named(to.i) + '. Press E beside it to change that.',
  );
  shared.save();
}
export const addCar = c => {
  const m = carModel(c.t);
  scene.add(m);
  shared.carM.push(m);
};
export function parkCars(dt) {
  shared.G.cars.forEach((c, i) => {
    const s = CARS[c.t],
      m = shared.carM[i];
    m.visible = !shared.playing || !$('map').hidden || dist(c.p, P.p) < 140;
    if (!m.visible) return;
    const u = groundUp(c.p, s.hover ? 3 : s.rad * 0.8);
    place(m, c.p, H(c.p) + (s.hover ? s.hover + sin(shared.G.time * 2) * 0.12 : 0), flat(c.f.clone(), u), u);
    if (m.legs) {
      c.w = (c.w || 0) + (c.v || 0) * dt * 1.1;
      m.legs.forEach((l, k) => {
        const a = c.w + (k % 2) * PI + (k > 2 ? PI : 0);
        l.rotation.y = sin(a) * 0.32 * min(1, abs(c.v || 0));
        l.position.y = 2.5 + max(0, cos(a)) * 0.35 * min(1, abs(c.v || 0));
      });
    }
  });
}

/* ---------- Weather ---------- */
