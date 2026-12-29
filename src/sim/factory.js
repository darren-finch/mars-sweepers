// Hoppers, machines, belts and capsules.
import { $, PI, T, abs, atan2, ceil, clamp, floor, fmt, max, min, round } from '../core/util.js';
import { COL, DOORS, HALL, ITEMS, MACH } from '../data/index.js';
import { cst, missing, mul, price, tot } from './state.js';
import { H, V, bd, dist, fromLoc, loc, mat, place, toward, up, wpos } from '../world/terrain.js';
import { spot, wdiff } from '../world/regions.js';
import { M_, scene } from '../render/renderer.js';
import { DARK, STEEL, machModel } from '../render/models.js';
import { puff } from '../render/particles.js';
import { toast } from '../ui/messages.js';
import { shared } from '../core/shared.js';

let beltG = new T.Group();
shared.nodes = [];
shared.caps = [];
scene.add(beltG);
const CAPS = 1800;
const capMesh = new T.InstancedMesh(
  new T.CapsuleGeometry(0.2, 0.34, 3, 8).rotateX(PI / 2),
  new T.MeshStandardMaterial({ roughness: 0.5 }),
  CAPS,
);
capMesh.castShadow = true;
capMesh.frustumCulled = false;
capMesh.count = 0;
scene.add(capMesh);
const itemCol = COL.map(c => new T.Color(c));
capMesh.setColorAt(0, itemCol[0]);
const arc = (a, b, t) =>
  V()
    .copy(a)
    .multiplyScalar(1 - t)
    .addScaledVector(b, t)
    .normalize();
const hub = p => {
  const l = loc(p);
  let a = p.y > 0.05 ? atan2(l.x, l.z) : atan2(p.x, p.z);
  for (const d of DOORS) {
    const e = wdiff(a, d);
    if (abs(e) < 0.38) a = d + (e < 0 ? -0.38 : 0.38);
  }
  const s = spot(a, HALL + 0.5);
  return fromLoc(s.x, s.z);
};
const clears = (a, b) => {
  if (a.dot(b) < -0.3) return false;
  for (let i = 1; i < 24; i++) if (bd(arc(a, b, i / 24)) < HALL + 1.4) return false;
  return true;
};
const reach = (i, j) => {
  for (let k = j, n = 0; k >= 0 && n < 999; k = shared.nodes[k].to, n++) if (k === i) return true;
  return false;
};
const targets = (p, self = -1) => {
  const h = hub(p),
    l = [{ i: -1, p: h, d: dist(h, p) }];
  shared.nodes.forEach((n, i) => {
    if (i !== self && !(self >= 0 && reach(self, i)) && clears(p, n.p))
      l.push({ i, p: n.p, d: dist(n.p, p) });
  });
  const near = l
    .slice(1)
    .sort((a, b) => a.d - b.d)
    .slice(0, 9);
  const all = [l[0], ...near];
  return all.sort((a, b) => a.d - b.d);
};
const named = i =>
  i < 0
    ? 'the depot'
    : MACH[shared.nodes[i].k].n +
      ' ' +
      shared.nodes.slice(0, i + 1).filter(n => n.k === shared.nodes[i].k).length;
const machCost = (k, d = 0) =>
  cst(MACH[k].c * MACH[k].g ** shared.nodes.filter(n => n.k === k).length) + round(d * 3);
const machLock = k => {
  const m = MACH[k];
  if ((m.t || 0) > shared.M.tier)
    return `Only on ${m.t > 5 ? 'the large planet' : 'medium and large planets'}`;
  const l = missing(m.need);
  return l.length ? 'Needs ' + l.join(' and ') : '';
};
function layBelt(n) {
  if (n.belt) {
    beltG.remove(n.belt);
    n.belt.traverse(o => o.isInstancedMesh && o.dispose());
  }
  const g = (n.belt = new T.Group()),
    end = n.to < 0 ? hub(n.p) : shared.nodes[n.to].p;
  n.end = end;
  n.len = max(1, dist(end, n.p));
  place(n.m, n.p, H(n.p), toward(n.p, end));
  const k = max(2, ceil(n.len / 2.5)),
    pts = (n.pts = []);
  for (let i = 0; i <= k; i++) {
    const q = arc(n.p, end, i / k);
    pts.push(wpos(q, H(q) + 0.95));
  }
  const o = new T.Object3D(),
    im = (a, c, h, cnt) => {
      const q = new T.InstancedMesh(shared.box(a, h, 1), M_(c), cnt);
      q.castShadow = q.receiveShadow = true;
      q.frustumCulled = false;
      g.add(q);
      return q;
    },
    belt = im(0.62, DARK, 0.07, k),
    rail = im(0.08, shared.WHITE, 0.16, k * 2),
    leg = im(0.12, STEEL, 1.15, ceil(k / 2));
  for (let i = 0; i < k; i++) {
    const a = pts[i],
      c = pts[i + 1],
      w = V().addVectors(a, c).multiplyScalar(0.5),
      z = V().copy(c).sub(a),
      l = z.length(),
      u = up(V().copy(w).normalize());
    z.normalize();
    const x = V().crossVectors(u, z).normalize(),
      y = V().crossVectors(z, x);
    o.quaternion.setFromRotationMatrix(mat.makeBasis(x, y, z));
    o.position.copy(w);
    o.scale.set(1, 1, l + 0.06);
    o.updateMatrix();
    belt.setMatrixAt(i, o.matrix);
    for (const s of [-1, 1]) {
      o.position
        .copy(w)
        .addScaledVector(x, s * 0.35)
        .addScaledVector(y, 0.03);
      o.updateMatrix();
      rail.setMatrixAt(i * 2 + (s > 0), o.matrix);
    }
    if (i % 2 === 0) {
      o.position.copy(w).addScaledVector(y, -0.58);
      o.scale.set(1, 1, 0.12);
      o.updateMatrix();
      leg.setMatrixAt(i / 2, o.matrix);
    }
  }
  if (n.to < 0)
    for (const [s, c, r] of [
      [shared.box(1.3, 1.3, 0.7), shared.BLUE, 0.97],
      [shared.box(0.9, 0.8, 0.1), DARK, 1.012],
    ]) {
      const l = loc(end),
        q = shared.mk(g, s, c, l.x * r, shared.PR + 1.15, l.z * r);
      q.rotation.y = atan2(l.x, l.z);
    }
  beltG.add(g);
}
function addNode(k, p, to, o = {}) {
  const n = {
    k,
    p,
    to,
    inp: o.inp || ITEMS.map(() => 0),
    out: o.out || ITEMS.map(() => 0),
    t: 0,
    made: 0,
    m: machModel(k),
  };
  beltG.add(n.m);
  shared.nodes.push(n);
  return n;
}
function dropNode(i) {
  const n = shared.nodes[i],
    back = round((machCost(n.k) / MACH[n.k].g) * 0.75);
  shared.give({ sell: 1 }, n.out);
  shared.give({ sell: 1 }, n.inp);
  beltG.remove(n.m, n.belt);
  shared.nodes.splice(i, 1);
  shared.caps = shared.caps.filter(c => c.n !== n);
  for (const q of shared.nodes) {
    if (q.to === i) {
      q.to = n.to > i ? n.to - 1 : n.to;
      q.move = 1;
    } else if (q.to > i) q.to--;
  }
  for (const q of shared.nodes)
    if (q.move) {
      q.move = 0;
      shared.caps = shared.caps.filter(c => c.n !== q || (shared.give({ sell: 1 }, c.k, c.kg), 0));
      layBelt(q);
    }
  shared.G.money += back;
  toast(MACH[n.k].n + ' removed', 'You got ' + fmt(back) + ' back.', 2600);
  shared.save();
}
function aimNode(i, to) {
  const n = shared.nodes[i];
  shared.caps = shared.caps.filter(c => {
    if (c.n !== n) return true;
    n.out[c.k] += c.kg;
    return false;
  });
  n.to = to;
  layBelt(n);
  shared.beep(420, 0.1, 0.08);
  shared.save();
}
shared.depot = (p, r, q = r + 1) => {
  if (bd(p) < q) return { sell: 1 };
  let b = null,
    m = r;
  for (const n of shared.nodes) {
    const d = dist(n.p, p);
    if (d < m) {
      m = d;
      b = n;
    }
  }
  return b;
};
let rocketT = 0,
  tickSale = 0;
function take(n, k, kg) {
  const m = MACH[n.k];
  for (const [a] of m.r)
    if (a.includes(k) && n.inp[k] < m.rate * mul('mach') * 25) {
      n.inp[k] += kg;
      return;
    }
  n.out[k] += kg;
}
function give(d, a, kg) {
  if (kg !== undefined) {
    if (d.sell) {
      shared.earn(kg * ITEMS[a].v * price());
      shared.G.sold += kg;
      shared.G.ship[a] += kg;
      tickSale += kg;
    } else take(d, a, kg);
    return;
  }
  for (let i = 0; i < a.length; i++) if (a[i] > 0) give(d, i, a[i]);
}
shared.give = give;
const pour = (d, load, kg) => {
  const t = tot(load);
  if (t <= 0) return;
  const q = min(1, kg / t);
  shared.give(
    d,
    load.map(x => x * q),
  );
  for (let i = 0; i < 5; i++) load[i] = q >= 1 ? 0 : load[i] * (1 - q);
};
function belts(dt) {
  const v = 7 * mul('belt'),
    mx = 45 * mul('belt'),
    w = mul('mach');
  for (const n of shared.nodes) {
    const m = MACH[n.k];
    n.busy = 0;
    if (m.rate) {
      let left = m.rate * w * dt;
      for (const [a, o] of m.r) {
        let x = left;
        for (const k of a) x = min(x, n.inp[k] * a.length);
        if (x > 1e-6) {
          for (const k of a) n.inp[k] -= x / a.length;
          n.out[o] += x;
          n.made += x;
          left -= x;
        }
      }
      n.busy = 1 - left / (m.rate * w * dt);
    }
    n.t -= dt;
    if (n.t <= 0) {
      let b = 0;
      for (let k = 1; k < n.out.length; k++) if (n.out[k] > n.out[b]) b = k;
      if (n.out[b] >= (m.rate ? 2 : 0.5) && shared.caps.length < CAPS - 20) {
        const crowd = shared.caps.length > CAPS * 0.7 ? 2 : 1,
          kg = min(mx * crowd, n.out[b]);
        n.out[b] -= kg;
        shared.caps.push({ n, t: 0, k: b, kg });
        n.t = 0.45 * crowd;
      }
    }
  }
  for (let i = shared.caps.length - 1; i >= 0; i--) {
    const c = shared.caps[i],
      n = c.n;
    c.t += (v * dt) / n.len;
    if (c.t >= 1) {
      if (n.to < 0) shared.give({ sell: 1 }, c.k, c.kg);
      else take(shared.nodes[n.to], c.k, c.kg);
      shared.caps[i] = shared.caps[shared.caps.length - 1];
      shared.caps.pop();
    }
  }
  const o = (belts.o ??= new T.Object3D()),
    u = V(),
    far = shared.playing && $('map').hidden ? 120 : 9999;
  let q = 0;
  for (const c of shared.caps) {
    const n = c.n;
    if (far < 999 && dist(n.p, shared.P.p) > far + n.len) continue;
    const f = clamp(c.t, 0, 0.9999) * (n.pts.length - 1),
      j = floor(f);
    o.position.lerpVectors(n.pts[j], n.pts[j + 1], f - j);
    u.copy(o.position).normalize();
    o.up.copy(u);
    o.lookAt(n.pts[j + 1]);
    o.position.addScaledVector(u, 0.26);
    o.updateMatrix();
    capMesh.setMatrixAt(q, o.matrix);
    capMesh.setColorAt(q++, itemCol[c.k]);
  }
  capMesh.count = q;
  capMesh.instanceMatrix.needsUpdate = true;
  capMesh.instanceColor.needsUpdate = true;
  for (const n of shared.nodes) if (n.m.work) n.m.work(n.busy, dt);
}
const pod = shared.mk(scene, new T.CapsuleGeometry(0.28, 0.5, 4, 12), shared.WHITE, 0, 0, -1.6);
pod.v = 0;
pod.visible = false;
function pods(dt) {
  if (tickSale > 0 && !pod.v && (rocketT -= dt) < 0) {
    pod.position.y = shared.PR + 9.7;
    pod.visible = true;
    pod.v = 16;
    tickSale = 0;
    rocketT = 1.6;
    if (shared.playing && bd(shared.P.p) < 40) shared.beep(180, 0.35, 0.06, 'sine', 700);
  }
  if (pod.v) {
    pod.v += 30 * dt;
    pod.position.y += pod.v * dt;
    puff(V(0, pod.position.y - 0.5, -1.6), V(0, -2, 0), 0.7, 0.9);
    if (pod.position.y > shared.PR + 170) {
      pod.v = 0;
      pod.visible = false;
    }
  }
}

export {
  addNode,
  aimNode,
  arc,
  beltG,
  belts,
  dropNode,
  layBelt,
  machCost,
  machLock,
  named,
  pods,
  pour,
  targets,
};
