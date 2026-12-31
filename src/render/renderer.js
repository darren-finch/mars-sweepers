// Camera-relative scene. The planet, not the camera, moves as the contractor walks.
import * as T from 'three';
import { finish, setGrain, skyReflection, surface, tone } from './look.js';
import { createPost } from './post.js';

export const ren = new T.WebGLRenderer({
  canvas: document.getElementById('view'),
  antialias: true,
  powerPreference: 'high-performance',
});
ren.shadowMap.enabled = true;
ren.shadowMap.type = T.PCFSoftShadowMap;
ren.toneMapping = T.CustomToneMapping;
const EXPOSURE = 0.92;
ren.toneMappingExposure = EXPOSURE;
export const scene = new T.Scene();
export const cam = new T.PerspectiveCamera(72, 1, 0.08, 16000);
cam.rotation.order = 'YXZ';
scene.add(cam);
scene.environment = skyReflection(ren);
scene.fog = new T.FogExp2(0xd9a37a, 0.0045);

// Set from the pause menu. See SETTINGS in src/data/interface.js.
export const display = { resolution: 100, shadows: 'high', glow: true, fov: 72 };
const post = createPost(ren);
// Every picture of the game goes through here.
export const present = (what = scene, eye = cam) => post.render(what, eye, display.glow);

export function configure({ fov, brightness, resolution, shadows, glow = true }) {
  Object.assign(display, { resolution, shadows, glow, fov });
  cam.fov = fov;
  ren.toneMappingExposure = (EXPOSURE * brightness) / 100;
  sun.castShadow = shadows !== 'off';
  const size = shadows === 'high' ? 2048 : 1024;
  if (sun.shadow.mapSize.x !== size) {
    sun.shadow.mapSize.set(size, size);
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
  }
  fit();
}

export function fit() {
  const w = innerWidth || 800;
  const h = innerHeight || 600;
  ren.setPixelRatio((Math.min(devicePixelRatio || 1, 1.5) * display.resolution) / 100);
  ren.setSize(w, h, false);
  cam.aspect = w / h;
  cam.updateProjectionMatrix();
}
fit();
addEventListener('resize', fit);

export const sun = new T.DirectionalLight(0xfff0dc, 3.4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -34, bottom: -34, right: 34, top: 34, far: 170 });
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.05;
scene.add(sun, sun.target);
export const hemi = new T.HemisphereLight(0xffd9b8, 0x8a4a30, 1.3);
scene.add(hemi);
export const lamp = new T.SpotLight(0xe6f3ff, 0, 46, 0.62, 0.6, 1.4);
// Set well back from the eyes, or it burns out whatever is in the player's hand.
lamp.position.set(0.3, 0.7, 1.9);
lamp.target.position.set(0, -0.6, -6);
cam.add(lamp, lamp.target);

export const skyU = {
  hz: { value: new T.Color() },
  zn: { value: new T.Color() },
  gl: { value: new T.Color() },
  sd: { value: new T.Vector3() },
  st: { value: 0 },
  up: { value: new T.Vector3(0, 1, 0) },
  sp: { value: 0 },
  // How deep in a storm the player is, and how far its clouds have rolled.
  dm: { value: 0 },
  roll: { value: 0 },
};
export const sky = new T.Mesh(
  new T.SphereGeometry(3200, 32, 20),
  new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: skyU,
    vertexShader: `
      varying vec3 d;
      void main() {
        d = normalize(position);
        gl_Position = (projectionMatrix * modelViewMatrix * vec4(position, 1.)).xyww;
      }`,
    fragmentShader: `
      varying vec3 d;
      uniform vec3 hz, zn, gl, sd, up;
      uniform float st, sp, dm, roll;
      float h(vec3 p) {
        return fract(sin(dot(p, vec3(12.9, 78.2, 37.7))) * 43758.5);
      }
      float puff(vec3 p) {
        vec3 i = floor(p), f = fract(p);
        f = f * f * (3. - 2. * f);
        return mix(mix(mix(h(i), h(i + vec3(1, 0, 0)), f.x), mix(h(i + vec3(0, 1, 0)), h(i + vec3(1, 1, 0)), f.x), f.y),
          mix(mix(h(i + vec3(0, 0, 1)), h(i + vec3(1, 0, 1)), f.x),
            mix(h(i + vec3(0, 1, 1)), h(i + vec3(1, 1, 1)), f.x), f.y), f.z);
      }
      void main() {
        vec3 n = normalize(d);
        float e = dot(n, up);
        vec3 c = mix(hz, zn, pow(max(e, 0.), .55));
        // High dust, drawn out by the wind and lit from the sun's side.
        vec3 along = n / (.35 + max(e, 0.));
        float veil = puff(along * vec3(1.7, 5.1, 1.7)) * .6 + puff(along * vec3(4.3, 11., 4.3) + 7.) * .4;
        veil = smoothstep(.38, .78, veil) * smoothstep(-.02, .3, e) * (1. - st);
        c *= 1. + (veil - .35) * .3 * step(.5, 1. - sp) * (1. - dm);
        // Inside a storm the sky is a low ceiling of dust, dark and light by turns.
        vec3 low = n / (.25 + abs(e)) + vec3(roll, 0., roll * .4);
        float murk = puff(low * vec3(.9, 1.6, .9)) * .62 + puff(low * vec3(2.6, 4., 2.6) + 3.) * .38;
        c *= mix(1., .55 + .8 * floor(murk * 6.) / 6., dm * smoothstep(-.1, .25, e) * .9);
        float a = max(dot(n, sd), 0.);
        c += gl * (pow(a, 8.) * .35 + pow(a, 60.) * .6);
        c += vec3(1., .97, .92) * smoothstep(.99955, .9998, a) * 3. * (1. - dm);
        vec3 g = floor(n * 170.);
        float s = step(.9975, h(g)) * (1. - smoothstep(.1, .45, length(fract(n * 170.) - .5)));
        c += s * st * max(sp, smoothstep(0., .25, e));
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }),
);
sky.frustumCulled = false;
sky.renderOrder = -2;
scene.add(sky);

const moon = new T.Mesh(
  new T.IcosahedronGeometry(16, 1),
  new T.MeshBasicMaterial({ color: 0xcdb09c, fog: false, depthWrite: false }),
);
moon.scale.set(1.3, 1, 0.9).multiplyScalar(3);
moon.position.set(-1260, 1170, -1680);
// Draw behind the planet even when the orbit camera is farther than the moon.
moon.renderOrder = -1;
scene.add(moon);

export const halo = new T.Mesh(
  new T.SphereGeometry(75, 48, 32),
  new T.ShaderMaterial({
    side: T.BackSide,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { sd: skyU.sd },
    vertexShader: `
      varying vec3 n, w;
      void main() {
        n = normalize(position);
        w = (modelMatrix * vec4(position, 1.)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec3 n, w;
      uniform vec3 sd;
      void main() {
        float k = abs(dot(normalize(w - cameraPosition), n));
        float a = dot(n, sd);
        vec3 c = mix(vec3(.25, .4, .75), vec3(1., .5, .25), smoothstep(-.1, .5, a));
        gl_FragColor = vec4(c, pow(k / .52, 3.2) * .75 * smoothstep(-.35, .35, a));
      }`,
  }),
);
halo.visible = false;
scene.add(halo);

const mats = new Map();
export function M_(color, options) {
  const key = color + ':' + JSON.stringify(options || 0);
  if (!mats.has(key))
    mats.set(key, surface(new T.MeshStandardMaterial({ color: tone(color), ...finish(color), ...options })));
  return mats.get(key);
}

// Same tileable noise as the original dust shader, independent of the old world state.
function hash(x, y) {
  let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function noise(x, y, period = 0) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const f = T.MathUtils.smoothstep(x - i, 0, 1);
  const g = T.MathUtils.smoothstep(y - j, 0, 1);
  const q = period ? (u, v) => hash((u % period) + period * 31, v % period) : hash;
  const { lerp } = T.MathUtils;
  return lerp(lerp(q(i, j), q(i + 1, j), f), lerp(q(i, j + 1), q(i + 1, j + 1), f), g);
}

export const ntex = (() => {
  const s = 256;
  const a = new Uint8Array(s * s);
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      let v = 0;
      let am = 0.5;
      for (let p = 8; p <= 128; p *= 2) {
        v += am * noise((x * p) / s, (y * p) / s, p);
        am *= 0.55;
      }
      a[y * s + x] = T.MathUtils.clamp(v * 255, 0, 255);
    }
  }
  const t = new T.DataTexture(a, s, s, T.RedFormat);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  setGrain(t);
  return t;
})();

// Preserve the noisy silhouettes of the old Martian boulders.
export function rockGeo(v) {
  const g = new T.IcosahedronGeometry(1, 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i);
    const b = p.getY(i);
    const c = p.getZ(i);
    const k =
      0.72 + 0.5 * noise(a * 1.6 + v * 9, b * 1.6 + c * 1.3 + v) + 0.12 * noise(a * 5 + v, c * 5 + b * 5);
    p.setXYZ(i, a * k, b * k * (v === 2 ? 1.7 : 0.85), c * k);
  }
  g.computeVertexNormals();
  return g;
}
