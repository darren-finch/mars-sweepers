// Dust puffs.
import { T, cos, random, sin } from '../core/util.js';
import { H, V, frame, wpos } from '../world/terrain.js';
import { scene } from './renderer.js';
import { shared } from '../core/shared.js';

const PN = 700,
  pp = new Float32Array(PN * 3),
  pa = new Float32Array(PN),
  pz = new Float32Array(PN),
  pv = Array.from({ length: PN }, () => ({ x: 0, y: 0, z: 0, l: 0, m: 1 }));
let pi = 0;
const pg = new T.BufferGeometry();
pg.setAttribute('position', new T.BufferAttribute(pp, 3));
pg.setAttribute('a', new T.BufferAttribute(pa, 1));
pg.setAttribute('s', new T.BufferAttribute(pz, 1));
const pu = { c: { value: new T.Color(0.85, 0.42, 0.2) }, h: { value: 600 } },
  pts = new T.Points(
    pg,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: pu,
      vertexShader:
        'attribute float a,s;varying float v;uniform float h;void main(){v=a;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(s*h/max(-p.z,.3),220.);}',
      fragmentShader:
        'varying float v;uniform vec3 c;void main(){float r=length(gl_PointCoord-.5);if(v<=0.||r>.5)discard;gl_FragColor=vec4(c,v*smoothstep(.5,.1,r));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
    }),
  );
pts.frustumCulled = false;
scene.add(pts);
const puff = (w, v, s, l) => {
  const k = (pi = (pi + 1) % PN);
  pp[k * 3] = w.x;
  pp[k * 3 + 1] = w.y;
  pp[k * 3 + 2] = w.z;
  pz[k] = s;
  Object.assign(pv[k], { x: v.x, y: v.y, z: v.z, l, m: l });
};
shared.mix3 = (a, x, b, y, c, z) =>
  V(a.x * x + b.x * y + c.x * z, a.y * x + b.y * y + c.y * z, a.z * x + b.z * y + c.z * z);
const poof = (p, n, s = 0.5, sp = 1) => {
  const { u, e, n: m } = frame(p),
    w = wpos(p, H(p) + 0.1);
  for (let i = 0; i < n; i++) {
    const a = random() * 6.283,
      q = random() * sp;
    puff(
      shared.mix3(e, cos(a) * q * 0.4, m, sin(a) * q * 0.4, u, 0).add(w),
      shared.mix3(e, cos(a) * q, m, sin(a) * q, u, 0.5 + random() * sp),
      s * (0.5 + random()),
      0.5 + random() * 0.7,
    );
  }
};

export { PN, pa, pg, poof, pp, pu, puff, pv };
