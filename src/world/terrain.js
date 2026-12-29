// Planet shape, height, craters and placement helpers.
import { shared } from '../core/shared.js';
import { T, abs, cos, floor, hypot, lerp, random, sin, sqrt, ss } from '../core/util.js';

/* ---------- Terrain ---------- */
/* The planet: a place is a unit vector p from the planet's centre; a heading is a unit vector lying flat on the ground there.
   The depot sits at the north pole on a flat mesa, where loc(p) gives ordinary x,z metres. PR is the planet's radius. */
shared.PR = 91;
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const Y = V(0, 1, 0);
export const hash = (x, y, z = 0) => {
  let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1440662683)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
export const noise = (x, y) => {
  const i = floor(x),
    j = floor(y),
    a = x - i,
    b = y - j,
    u = a * a * (3 - 2 * a),
    v = b * b * (3 - 2 * b);
  return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v);
};
export const n3 = (p, s, o = 90) => {
  const x = p.x * s + o,
    y = p.y * s + o,
    z = p.z * s + o,
    i = floor(x),
    j = floor(y),
    k = floor(z);
  let u = x - i,
    v = y - j,
    w = z - k;
  u *= u * (3 - 2 * u);
  v *= v * (3 - 2 * v);
  w *= w * (3 - 2 * w);
  return lerp(
    lerp(lerp(hash(i, j, k), hash(i + 1, j, k), u), lerp(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v),
    lerp(
      lerp(hash(i, j, k + 1), hash(i + 1, j, k + 1), u),
      lerp(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u),
      v,
    ),
    w,
  );
};
shared.seed = 7;
export const rnd = () => (shared.seed = (shared.seed * 16807) % 2147483647) / 2147483647;
export const rdir = (f = random) => {
  const y = f() * 2 - 1,
    a = f() * 6.283,
    q = sqrt(1 - y * y);
  return V(cos(a) * q, y, sin(a) * q);
};
export const loc = p =>
  p.y > 0.05
    ? {
        x: (shared.PR * p.x) / p.y,
        z: (shared.PR * p.z) / p.y,
      }
    : {
        x: 9999,
        z: 9999,
      };
export const bd = p => (p.y > 0.05 ? (shared.PR * hypot(p.x, p.z)) / p.y : 9999);
export const fromLoc = (x, z) => V(x, shared.PR, z).normalize();
export const dist = (a, b) => shared.PR * a.distanceTo(b);
// things on the ground sorted into boxes, so looking around stays quick on a big planet
const NONE = [];
export const boxes = L => {
  const m = new Map(),
    key = (a, b, c) => ((a + 512) * 1024 + b + 512) * 1024 + c + 512;
  return {
    add(p, r, o) {
      const f = v => [floor((v * shared.PR - r) / L), floor((v * shared.PR + r) / L)],
        [a, b] = f(p.x),
        [c, d] = f(p.y),
        [e, g] = f(p.z);
      for (let i = a; i <= b; i++)
        for (let j = c; j <= d; j++)
          for (let k = e; k <= g; k++) {
            const q = key(i, j, k),
              l = m.get(q);
            l ? l.push(o) : m.set(q, [o]);
          }
    },
    get: p =>
      m.get(key(floor((p.x * shared.PR) / L), floor((p.y * shared.PR) / L), floor((p.z * shared.PR) / L))) ||
      NONE,
  };
};
shared.craterB = boxes(30);
shared.rockB = boxes(14);
shared.ROCKS = [];
shared.RELIC = [];
export const lift = p => {
  const d = bd(p);
  return d < 30 ? (shared.PR / p.y - shared.PR) * (1 - ss(17, 30, d)) : 0;
};
export const H = p => {
  const d = bd(p);
  if (d < 18) return 0;
  let y =
    (n3(p, shared.PR / 90) - 0.45) * 13 +
    (n3(p, shared.PR / 28) - 0.45) * 7 +
    (n3(p, shared.PR / 10) - 0.5) * 2;
  for (const c of shared.craterB.get(p)) {
    const q = dist(c.p, p) / c.s;
    if (q < 1.7) y += q < 1 ? c.d * (q * q * 1.35 - 1) : c.d * 0.35 * (1 - ss(1, 1.7, q));
  }
  return y * ss(18, 44, d);
};
export const up = (p, o = V()) => {
  const d = bd(p);
  return d < 28
    ? o
        .copy(Y)
        .lerp(p, ss(15, 28, d))
        .normalize()
    : o.copy(p);
};
export const wpos = (p, h = 0, o = V()) =>
  o
    .copy(p)
    .multiplyScalar(shared.PR + lift(p))
    .addScaledVector(up(p, wpos.u), h);
wpos.u = V();
export const off = (p, v, s) => wpos(p).addScaledVector(v, s).normalize();
export const flat = (f, u) => {
  f.addScaledVector(u, -f.dot(u));
  return f.lengthSq() > 1e-8
    ? f.normalize()
    : f
        .copy(abs(u.y) < 0.9 ? Y : V(0, 0, -1))
        .addScaledVector(u, -u.dot(abs(u.y) < 0.9 ? Y : V(0, 0, -1)))
        .normalize();
};
export const frame = p => {
  const u = up(p),
    e = flat(V(1, 0, 0.01), u);
  return {
    u,
    e,
    n: V().crossVectors(e, u),
  };
};
export const toward = (p, q, u = up(p)) => flat(V().copy(q).sub(p), u);
export const mat = new T.Matrix4();
export const place = (o, p, h, f, u = up(p)) => {
  wpos(p, h, o.position);
  o.quaternion.setFromRotationMatrix(mat.makeBasis(V().crossVectors(f, u), u, V().copy(f).negate()));
};
export const pause = () =>
  new Promise(r => {
    const c = new MessageChannel();
    c.port1.onmessage = r;
    c.port2.postMessage(0);
  });
