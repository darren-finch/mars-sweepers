// Renderer, sky, lights, ground shader and planet dressing.
import { $, PI, T, clamp, cos, floor, lerp, min, round, sin, ss } from '../core/util.js';
import { SOIL } from '../data/index.js';
import { FINDS } from '../data/content.js';
import {
  H,
  V,
  bd,
  dist,
  flat,
  frame,
  fromLoc,
  hash,
  noise,
  off,
  place,
  rdir,
  rnd,
  toward,
  wpos,
} from '../world/terrain.js';
import { F, HR, ICO, N, SEC, dirty, dust, hexAt, hexV } from '../world/regions.js';
import { shared } from '../core/shared.js';

const ren = new T.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
ren.shadowMap.enabled = true;
ren.shadowMap.type = T.PCFSoftShadowMap;
ren.toneMapping = T.ACESFilmicToneMapping;
ren.toneMappingExposure = 1.05;
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(72, 1, 0.08, 3600);
cam.rotation.order = 'YXZ';
scene.add(cam);
scene.fog = new T.FogExp2(0xd9a37a, 0.0045);
const fit = () => {
  const w = innerWidth || 800,
    h = innerHeight || 600;
  ren.setPixelRatio(min(devicePixelRatio || 1, 1.5));
  ren.setSize(w, h, false);
  cam.aspect = w / h;
  cam.updateProjectionMatrix();
};
fit();
addEventListener('resize', fit);
const sun = new T.DirectionalLight(0xfff0dc, 3.4);
sun.castShadow = true;
sun.shadow.mapSize.set(1536, 1536);
{
  const c = sun.shadow.camera;
  c.left = c.bottom = -34;
  c.right = c.top = 34;
  c.far = 170;
}
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.05;
scene.add(sun, sun.target);
const hemi = new T.HemisphereLight(0xffd9b8, 0x8a4a30, 1.3);
scene.add(hemi);
const lamp = new T.SpotLight(0xe6f3ff, 0, 46, 0.62, 0.6, 1.4);
lamp.position.set(0.2, 0.1, 0);
lamp.target.position.set(0, -0.6, -6);
cam.add(lamp, lamp.target);
const skyU = {
  hz: { value: new T.Color() },
  zn: { value: new T.Color() },
  gl: { value: new T.Color() },
  sd: { value: new T.Vector3() },
  st: { value: 0 },
  up: { value: new T.Vector3(0, 1, 0) },
  sp: { value: 0 },
};
const sky = new T.Mesh(
  new T.SphereGeometry(3200, 32, 20),
  new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: skyU,
    vertexShader:
      'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:
      `varying vec3 d;uniform vec3 hz,zn,gl,sd,up;uniform float st,sp;float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
 void main(){vec3 n=normalize(d);float e=dot(n,up),y=max(e,0.);vec3 c=mix(hz,zn,pow(y,.55));float a=max(dot(n,sd),0.);
 c+=gl*(pow(a,8.)*.35+pow(a,60.)*.6);c+=vec3(1.,.97,.92)*smoothstep(.99955,.9998,a)*3.;
 vec3 g=floor(n*170.);float s=step(.9975,h(g))*smoothstep(.45,.1,length(fract(n*170.)-.5));c+=s*st*max(sp,smoothstep(0.,.25,e));
 gl_FragColor=vec4(c,1.);#include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`.replace('1.);#', '1.);\n#'),
  }),
);
sky.frustumCulled = false;
scene.add(sky);
const std = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: 0.75, ...o }),
  mats = {};
const M_ = (c, o) => (mats[c + JSON.stringify(o || 0)] ??= std(c, o));
const moon = new T.Mesh(
  new T.IcosahedronGeometry(16, 1),
  new T.MeshBasicMaterial({ color: 0xcdb09c, fog: false }),
);
moon.scale.set(1.3, 1, 0.9);
moon.position.set(-1260, 1170, -1680);
moon.scale.multiplyScalar(3);
scene.add(moon);
const halo = new T.Mesh(
  new T.SphereGeometry(75, 48, 32),
  new T.ShaderMaterial({
    side: T.BackSide,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { sd: { value: new T.Vector3() } },
    vertexShader:
      'varying vec3 n,w;void main(){n=normalize(position);w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:
      'varying vec3 n,w;uniform vec3 sd;void main(){float k=abs(dot(normalize(w-cameraPosition),n));gl_FragColor=vec4(mix(vec3(.25,.4,.75),vec3(1.,.5,.25),smoothstep(-.1,.5,dot(n,sd))),pow(k/.52,3.2)*.75*smoothstep(-.35,.35,dot(n,sd)));}',
  }),
);
halo.visible = false;
scene.add(halo);
const ntex = (() => {
  const s = 256,
    a = new Uint8Array(s * s),
    w = (x, y, p) => {
      const i = floor(x),
        j = floor(y),
        f = ss(0, 1, x - i),
        g = ss(0, 1, y - j),
        q = (u, v) => hash((((u % p) + p) % p) + p * 31, ((v % p) + p) % p);
      return lerp(lerp(q(i, j), q(i + 1, j), f), lerp(q(i, j + 1), q(i + 1, j + 1), f), g);
    };
  for (let y = 0; y < s; y++)
    for (let x = 0; x < s; x++) {
      let v = 0,
        am = 0.5;
      for (let p = 8; p <= 128; p *= 2) {
        v += am * w((x * p) / s, (y * p) / s, p);
        am *= 0.55;
      }
      a[y * s + x] = clamp(v * 255, 0, 255);
    }
  const t = new T.DataTexture(a, s, s, T.RedFormat);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
})();
const groundU = {
  uD: { value: null },
  uN: { value: ntex },
  uR: { value: 91 },
  uF: { value: 63 },
  uS: { value: 0 },
  uC: { value: SOIL.map(q => new T.Vector3(...q.c)) },
};
let groundM;
{
  // hex lines and soil colours are drawn by the ground's own shader
  groundM = std(0xffffff, { roughness: 0.95 });
  groundM.onBeforeCompile = s => {
    Object.assign(s.uniforms, groundU);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 bc;varying vec2 vB;varying vec3 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;vB=bc;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
  varying vec3 vW;varying vec2 vB;uniform samplerCube uD;uniform sampler2D uN;uniform float uR,uF,uS;uniform vec3 uC[5];float gD,gH;
  float dA(vec3 d){vec3 a=abs(d);d/=max(a.x,max(a.y,a.z));return textureCube(uD,atan(d)*1.2732395).r;}
  float tri(vec3 w,float s){return texture2D(uN,vW.yz/s).r*w.x+texture2D(uN,vW.xz/s).r*w.y+texture2D(uN,vW.xy/s).r*w.z;}`,
      )
      .replace(
        '#include <map_fragment>',
        `vec3 gd=normalize(vW),tw=pow(abs(gd),vec3(6.));tw/=tw.x+tw.y+tw.z;float n1=tri(tw,9.),n2=tri(tw,1.7),n3=tri(tw,61.),dd=dA(gd);
  gD=smoothstep(.02,.3,dd+(n2-.5)*.1*step(.01,dd));gH=tri(tw,2.6)*.065*gD;
  float sh=(1.-gd.y)*.5+(n3-.5)*.05,w=.012;vec3 du=uC[0];${SOIL.slice(0, 4)
    .map(
      (s, i) =>
        `du=mix(du,uC[${i + 1}],smoothstep(${s.upto.toFixed(3)}-w*${i ? '1.' : '.4'},${s.upto.toFixed(3)}+w*${i ? '1.' : '.4'},sh));`,
    )
    .join('')}
  du*=(.7+.5*n1+.22*n2)*mix(.72,1.06,smoothstep(.1,.85,dd));
  float ve=smoothstep(.035,.0,abs(n1-.5));vec3 cl=mix(vec3(.075,.085,.125),vec3(.15,.165,.22),n3*.6+n2*.4)+ve*vec3(.13,.2,.27);
  vec3 b=vec3(vB,uF-vB.x-vB.y),r=floor(b+.5),df=abs(r-b);if(r.x+r.y+r.z!=uF){if(df.x>=df.y&&df.x>=df.z)r.x=uF-r.y-r.z;else if(df.y>=df.z)r.y=uF-r.x-r.z;else r.z=uF-r.x-r.y;}b-=r;
  float hx=max(abs(b.x-b.y),max(abs(b.y-b.z),abs(b.z-b.x))),fw=fwidth(vB.x)*2.+.0001,cd=length(vW-cameraPosition),ln=smoothstep(1.-.035-fw,1.-.01,hx)*(1.-smoothstep(16.,42.,cd))*(1.-uS);
  du*=1.-.3*ln;cl=mix(cl,vec3(.12,.42,.75),ln*.75);
  float up2=length(vW)-uR;du=mix(du,du*vec3(.62,.55,.6),smoothstep(-.6,-4.,up2)*.6);du=mix(du,du*1.25+.03,smoothstep(2.,9.,up2)*.6);
  diffuseColor.rgb=mix(cl,du,gD);`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.3+n2*.15,.97,gD);')
      .replace(
        '#include <normal_fragment_maps>',
        `{float e=.19/uR;float fd=1.-smoothstep(25.,60.,cd);vec3 t1=normalize(cross(gd,abs(gd.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))),t2=cross(gd,t1);
  vec3 g=((dA(gd+t1*e)-dA(gd-t1*e))*t1+(dA(gd+t2*e)-dA(gd-t2*e))*t2)*.9;normal=normalize(normal-(viewMatrix*vec4(g,0.)).xyz*fd);
  vec3 sx=dFdx(vViewPosition),sy=dFdy(vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1);vec3 gg=sign(dt)*(dFdx(gH)*r1+dFdy(gH)*r2);normal=normalize(mix(normal,normalize(abs(dt)*normal+gg),fd));}`,
      );
  };
}
const PA = V(),
  PB = V(),
  PC = V(),
  PD = V();
function patch(f, i, j, down, K, S) {
  const t = ICO[f],
    v = [],
    n = [],
    bc = [],
    ix = [],
    e = 1.1 / shared.PR,
    pos = (p, o) => wpos(p, H(p), o);
  for (let a = 0; a <= S; a++)
    for (let b = 0; b <= S - a; b++) {
      let x = a / S,
        y = b / S;
      if (down) {
        x = 1 - x;
        y = 1 - y;
      }
      const u = (i + x) / K,
        w = (j + y) / K;
      PA.set(0, 0, 0)
        .addScaledVector(t.a, u)
        .addScaledVector(t.b, w)
        .addScaledVector(t.c, 1 - u - w)
        .normalize();
      pos(PA, PB);
      v.push(PB.x, PB.y, PB.z);
      bc.push(u * F, w * F);
      const T1 = flat(V(1, 0.3, 0.1), PA),
        T2 = V().crossVectors(PA, T1),
        g = (d, s) => pos(PC.copy(PA).addScaledVector(d, s).normalize(), V());
      const A1 = g(T1, e).sub(g(T1, -e)),
        B1 = g(T2, e).sub(g(T2, -e));
      A1.cross(B1).normalize();
      if (A1.dot(PA) < 0) A1.negate();
      n.push(A1.x, A1.y, A1.z);
    }
  const id = (a, b) => a * (S + 1) - (a * (a - 1)) / 2 + b;
  for (let a = 0; a < S; a++)
    for (let b = 0; b < S - a; b++) {
      ix.push(id(a, b), id(a + 1, b), id(a, b + 1));
      if (b < S - a - 1) ix.push(id(a + 1, b), id(a + 1, b + 1), id(a, b + 1));
    }
  const q = k => V(v[k * 3], v[k * 3 + 1], v[k * 3 + 2]);
  if (
    q(ix[1])
      .sub(q(ix[0]))
      .cross(q(ix[2]).sub(q(ix[0])))
      .dot(q(ix[0])) < 0
  )
    for (let k = 0; k < ix.length; k += 3) [ix[k + 1], ix[k + 2]] = [ix[k + 2], ix[k + 1]];
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
  g.setAttribute('bc', new T.Float32BufferAttribute(bc, 2));
  g.setIndex(ix);
  const m = new T.Mesh(g, groundM);
  m.receiveShadow = true;
  return m;
}
const coarseG = new T.Group(),
  nearG = new T.Group();
scene.add(coarseG, nearG);
let chunks = [],
  dtex = null;
const sc = { p: V(0, -1, 0), sp: null, todo: [] };
function scatter(force, space = false) {
  const moved = force || sc.sp !== space || (!space && dist(sc.p, shared.P.p) > 9);
  if (moved) {
    sc.sp = space;
    sc.p.copy(shared.P.p);
    coarseG.scale.setScalar(space ? 1 : 1 - (1.1 + shared.PR / 160) / shared.PR);
    nearG.visible = !space;
    groundU.uS.value = space ? 1 : 0;
    for (const m of rockM) {
      let c = 0;
      for (const r of m.list) if (space || dist(r.p, shared.P.p) < 140) m.setMatrixAt(c++, r.m);
      m.count = c;
      m.instanceMatrix.needsUpdate = true;
    }
    flags.forEach(g => (g.visible = space ? g.f.visible : dist(g.p, shared.P.p) < 140));
    if (!space) {
      for (const c of chunks) {
        c.d = dist(c.p, shared.P.p);
        if (c.m && c.d > 150) {
          nearG.remove(c.m);
          c.m.geometry.dispose();
          c.m = null;
        }
      }
      sc.todo = chunks.filter(c => !c.m && c.d < 112).sort((a, b) => b.d - a.d);
    }
  }
  if (space) return;
  let n = force ? 999 : 2;
  while (n-- > 0 && sc.todo.length) {
    const c = sc.todo.pop();
    if (!c.m) {
      c.m = patch(c.f, c.i, c.j, c.down, c.K, 16);
      nearG.add(c.m);
    }
  }
}
const rockGeo = v => {
  const g = new T.IcosahedronGeometry(1, 2),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i),
      b = p.getY(i),
      c = p.getZ(i),
      k = 0.72 + 0.5 * noise(a * 1.6 + v * 9, b * 1.6 + c * 1.3 + v) + 0.12 * noise(a * 5 + v, c * 5 + b * 5);
    p.setXYZ(i, a * k, b * k * (v === 2 ? 1.7 : 0.85), c * k);
  }
  g.computeVertexNormals();
  return g;
};
let rockM = [],
  flags = [],
  relics = [];
const rockMat = std(0x8c4a35, { flatShading: true, roughness: 0.95 }),
  pebMat = std(0x7a3f2e, { flatShading: true }),
  rockG = [rockGeo(0), rockGeo(1), rockGeo(2), new T.IcosahedronGeometry(1, 0)];
async function dress(beat) {
  for (const m of rockM) {
    scene.remove(m);
    m.dispose();
  }
  for (const g of [...flags, ...relics]) scene.remove(g);
  for (const m of [...coarseG.children, ...nearG.children]) m.geometry.dispose();
  coarseG.clear();
  nearG.clear();
  groundU.uR.value = shared.PR;
  groundU.uF.value = F;
  halo.scale.setScalar(shared.PR / 64);
  shared.camp.position.y = shared.PR;
  for (let f = 0; f < 6; f++) dirty[f] = 0;
  dtex?.dispose();
  dtex = new T.CubeTexture(
    [0, 1, 2, 3, 4, 5].map(
      f => new T.DataTexture(dust.subarray(f * N * N, (f + 1) * N * N), N, N, T.RedFormat),
    ),
  );
  dtex.format = T.RedFormat;
  dtex.magFilter = dtex.minFilter = T.LinearFilter;
  dtex.generateMipmaps = false;
  dtex.unpackAlignment = 1;
  dtex.colorSpace = T.NoColorSpace;
  dtex.needsUpdate = true;
  groundU.uD.value = dtex;
  const S = shared.PR < 100 ? 40 : shared.PR < 200 ? 52 : 60;
  for (let f = 0; f < 20; f++) {
    coarseG.add(patch(f, 0, 0, false, 1, S));
    if (!(await beat(0.88 + (0.1 * f) / 20))) return;
  }
  chunks = [];
  const K = round((shared.PR * 1.107) / 24);
  for (let f = 0; f < 20; f++)
    for (let i = 0; i < K; i++)
      for (let j = 0; j < K - i; j++)
        for (const down of [false, true]) {
          if (down && i + j > K - 2) continue;
          const t = ICO[f],
            a = (i + (down ? 0.667 : 0.333)) / K,
            b = (j + (down ? 0.667 : 0.333)) / K;
          chunks.push({
            f,
            i,
            j,
            down,
            K,
            p: V()
              .addScaledVector(t.a, a)
              .addScaledVector(t.b, b)
              .addScaledVector(t.c, 1 - a - b)
              .normalize(),
            m: null,
            d: 0,
          });
        }
  const o = new T.Object3D();
  shared.ROCKS.forEach((r, i) => {
    const f = frame(r.p);
    place(o, r.p, H(r.p) + r.s * 0.2, f.e.applyAxisAngle(f.u, i * 2), f.u);
    o.scale.setScalar(r.s * 1.08);
    o.updateMatrix();
    r.m = o.matrix.clone();
  });
  const peb = [];
  for (let i = 0; i < min(2600, (shared.PR * shared.PR) / 18); i++) {
    let p;
    do p = rdir(rnd);
    while (bd(p) < 16);
    const s = 0.1 + rnd() * rnd() * 0.4;
    wpos(p, H(p) + s * 0.1, o.position);
    o.rotation.set(i, i * 2, i * 3);
    o.scale.set(s, s * 0.8, s);
    o.updateMatrix();
    peb.push({ p, m: o.matrix.clone() });
  }
  rockM = [0, 1, 2, 3].map(v => {
    const l = v < 3 ? shared.ROCKS.filter((_, i) => i % 3 === v) : peb,
      m = new T.InstancedMesh(rockG[v], v < 3 ? rockMat : pebMat, l.length);
    m.list = l;
    m.count = 0;
    m.castShadow = true;
    m.receiveShadow = v < 3;
    m.frustumCulled = false;
    scene.add(m);
    return m;
  });
  flags = SEC.map((h, i) => {
    const g = new T.Group();
    let p = i ? h.clone() : fromLoc(12.5, -3);
    for (const o of shared.rockB.get(p)) if (dist(o.p, p) < o.s + 1) p = off(o.p, toward(o.p, p), o.s + 1);
    g.p = p;
    place(g, p, H(p), frame(p).e);
    shared.mk(g, shared.cyl(0.05, 0.06, 4.4, 8), shared.WHITE, 0, 2.2, 0);
    const f = shared.mk(g, shared.box(1.5, 0.85, 0.04), shared.BLUE, 0.8, 3.85, 0, {
      emissive: 0x0b6fc4,
      emissiveIntensity: 0.5,
    });
    g.f = f;
    f.visible = false;
    scene.add(g);
    return g;
  });
  relics = FINDS.map((f, i) => {
    const g = new T.Group(),
      p = shared.RELIC[i],
      m = shared.relicModel(i);
    m.scale.setScalar(1.5);
    g.add(m);
    place(g, p, H(p) - 1.6, frame(p).e);
    scene.add(g);
    return g;
  });
  sc.sp = null;
}
shared.dress = dress;
function upload() {
  const tp = dtex && ren.properties.get(dtex);
  if (!tp?.__webglTexture) return;
  let on = false;
  const gl = ren.getContext();
  for (let f = 0; f < 6; f++) {
    const q = dirty[f];
    if (!q) continue;
    if (!on) {
      on = true;
      ren.state.activeTexture(gl.TEXTURE0);
      ren.state.bindTexture(gl.TEXTURE_CUBE_MAP, tp.__webglTexture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.pixelStorei(gl.UNPACK_ROW_LENGTH, N);
    }
    const [a, b, c, d] = q;
    gl.texSubImage2D(
      gl.TEXTURE_CUBE_MAP_POSITIVE_X + f,
      0,
      a,
      b,
      c - a + 1,
      d - b + 1,
      gl.RED,
      gl.UNSIGNED_BYTE,
      dust,
      (f * N + b) * N + a,
    );
    dirty[f] = 0;
  }
  if (on) {
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
    ren.state.unbindTexture();
  }
}
const hexM = Array.from({ length: 12 }, () => {
  const m = new T.Mesh(
    new T.RingGeometry(0.86, 1, 6).rotateX(-PI / 2),
    new T.MeshBasicMaterial({ color: 0x9fdcff, transparent: true, depthWrite: false, side: T.DoubleSide }),
  );
  m.visible = false;
  scene.add(m);
  return m;
});
function hexRing(m, h) {
  const p = hexV(h),
    { u, e, n } = frame(p);
  let b = null,
    bd2 = 9;
  for (let i = 0; i < 12; i++) {
    const q = off(p, shared.mix3(e, cos(i * 0.524), n, sin(i * 0.524), u, 0), HR * 0.75),
      g = hexAt(q.x, q.y, q.z);
    if (g !== h) {
      const c = hexV(g),
        d = c.distanceTo(p);
      if (d < bd2) {
        bd2 = d;
        b = c;
      }
    }
  }
  if (!b) return;
  const d = toward(p, b, u).applyAxisAngle(u, PI / 6);
  place(m, p, H(p) + 0.12, V().crossVectors(u, d), shared.groundUp(p, 0.9));
  m.scale.setScalar((bd2 * shared.PR) / 1.732);
}

export {
  M_,
  cam,
  fit,
  flags,
  halo,
  hemi,
  hexM,
  hexRing,
  lamp,
  relics,
  ren,
  scatter,
  scene,
  sky,
  skyU,
  sun,
  upload,
};
