// Everything around the contractor in the three emotes for playtesters and developers: the
// bug, the hammer, the holograms, the holes in the world and the light. Each effect is worked
// out from the time alone, so any moment can be drawn on its own.
//
// All of it is light or paint. A real lamp would make the game prepare every material in the
// world again. Each part is built when it is first needed.
import * as T from 'three';
import { MERGED } from '../data/emotes.js';
import { BUG_FAR, BUG_YAW, DROP, hammerAt, HOLE, LANDS, SLAM, WIDE } from './emote-dev-moves.js';
import { clamp, ease, mix } from './emote-moves.js';

const { beat: Q, split: SPLIT, clap: CLAP, drop: DANCE, merge: MERGE } = MERGED;
const { PI, sin, cos, abs, max, min, floor, hypot, exp } = Math;
const TAU = 2 * PI;
const chance = (i, k = 12.9898) => abs(sin((i + 1) * k) * 43758.5453) % 1;
const bump = (t, a, b, c, d) => ease(t, a, b) - ease(t, c, d);
const LIME = 0xa6ff2e;
const CYAN = 0x27c9ff;
const PINK = 0xff3fb4;
const slowing = k => 1 - (1 - k) ** 3;
// Light adds to what is behind it. Its alpha is worked out as well, for the locker, where
// there is nothing behind it but the page.
const LIGHT = { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor };

/* ---------- Blocks ---------- */

const spot = new T.Object3D();
const tint = new T.Color();
// Many small cubes in one draw. Their own colour can glow.
function blocks(most) {
  const material = new T.MeshStandardMaterial({ roughness: 0.55, flatShading: true });
  const glow = { value: 0 };
  material.onBeforeCompile = shader => {
    shader.uniforms.glow = glow;
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform float glow;\nvoid main() {')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor * glow;');
  };
  const mesh = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), material, most);
  mesh.setColorAt(0, tint.set(0xffffff));
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  let n = 0;
  return {
    mesh,
    glow,
    begin: () => (n = 0),
    put(at, size, color, turn) {
      if (size < 0.001 || n >= most) return;
      spot.position.copy(at);
      spot.quaternion.identity();
      if (turn?.isQuaternion) spot.quaternion.copy(turn);
      else if (turn) spot.rotation.set(...turn);
      spot.scale.setScalar(size);
      spot.updateMatrix();
      mesh.setMatrixAt(n, spot.matrix);
      mesh.setColorAt(n++, color.isColor ? color : tint.set(color));
    },
    end() {
      mesh.count = n;
      mesh.visible = n > 0;
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    },
  };
}

// The bug from the developer skin's hat, drawn in cubes. It looks along +z.
const CELL = 0.066;
function bugCells() {
  const cells = [];
  const size = [0.35, 0.37, 0.47];
  const inside = (x, y, z) =>
    y >= 0 && hypot((x * CELL) / size[0], (y * CELL) / size[1], (z * CELL) / size[2]) < 1;
  const SPOTS = [
    [3, 1],
    [-3, 1],
    [3, -3],
    [-3, -3],
    [1.5, -6],
    [-1.5, -6],
  ];
  for (let x = -6; x <= 6; x++)
    for (let y = 0; y <= 6; y++)
      for (let z = -8; z <= 8; z++) {
        if (!inside(x, y, z)) continue;
        const hidden = [
          [1, 0, 0],
          [-1, 0, 0],
          [0, 1, 0],
          [0, 0, 1],
          [0, 0, -1],
        ].every(([a, b, c]) => inside(x + a, y + b, z + c));
        if (hidden) continue;
        const ink = x === 0 || SPOTS.some(([a, b]) => hypot(x - a, z - b) < 1.6);
        cells.push({
          at: [x * CELL, y * CELL + 0.13, z * CELL],
          color: z > 3 ? 0x1b1218 : ink ? 0x1b1218 : 0xe3261c,
        });
      }
  for (const s of [-1, 1]) {
    for (let a = 0; a < 2; a++)
      for (let b = 0; b < 3; b++)
        cells.push({
          at: [s * (0.1 + a * CELL), 0.22 + b * CELL, 0.45 - b * 0.03],
          color: a === 0 && b < 2 ? 0x1b1218 : 0xffffff,
          eye: true,
        });
    for (let i = 0; i < 4; i++)
      cells.push({
        at: [s * (0.1 + i * 0.035), 0.44 + i * 0.06, 0.34 + i * 0.045],
        color: i === 3 ? 0xffb020 : 0x1b1218,
        feeler: i,
      });
    for (let leg = 0; leg < 3; leg++)
      for (let i = 0; i < 3; i++)
        cells.push({
          at: [s * (0.36 + i * 0.06), 0.15 - i * 0.06, -0.24 + leg * 0.24],
          color: 0x1b1218,
          leg: leg + (s > 0 ? 1 : 0),
        });
  }
  return cells;
}
const TICK = 0.05;
const GROWN = 1.3; // The tick is drawn this much larger.
function tickCells() {
  const line = [
    [-0.52, 0.02],
    [-0.16, -0.36],
    [0.6, 0.48],
  ];
  const cells = [];
  for (let x = -14; x <= 14; x++)
    for (let y = -10; y <= 12; y++) {
      const [px, py] = [x * TICK, y * TICK];
      let far = 9;
      for (let i = 0; i < 2; i++) {
        const [a, b] = [line[i], line[i + 1]];
        const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
        const k = clamp(((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy));
        far = min(far, hypot(px - a[0] - dx * k, py - a[1] - dy * k));
      }
      if (far < 0.088) for (let z = 0; z < 2; z++) cells.push([px, py, (z - 0.5) * TICK]);
    }
  // Mixed up, so that it fills in everywhere at once.
  return cells
    .map((cell, i) => [chance(i), cell])
    .sort((a, b) => a[0] - b[0])
    .map(([, cell]) => cell);
}
function hammerCells() {
  const cells = [];
  for (let i = 0; i < 24; i++)
    cells.push({
      at: [0, 0, i * 0.05],
      size: i % 6 === 0 ? 0.068 : 0.05,
      color: i % 6 === 0 ? LIME : 0x2a2528,
      lit: i % 6 === 0,
    });
  const C = 0.072;
  for (let x = -2; x <= 2; x++)
    for (let y = -4; y <= 4; y++)
      for (let z = -2; z <= 2; z++) {
        if (abs(x) < 2 && abs(y) < 4 && abs(z) < 2) continue;
        const lit = abs(y) === 2;
        const color = lit ? LIME : abs(y) > 2 ? ((x + z + y + 40) % 4 < 2 ? 0xf2c014 : 0x2a2528) : 0xe9e4d8;
        cells.push({ at: [x * C, y * C, 1.3 + z * C], size: C, color, lit });
      }
  return cells;
}

/* ---------- On the ground ---------- */

const ABOVE = 0.025; // Metres over the ground, so that it is not lost in it.
const flat = (size, fragment, uniforms, more = {}) => {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(size, size, size * 2, size * 2),
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader:
        'varying vec2 at; void main() { vec4 w = modelMatrix * vec4(position, 1.); at = position.xy; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `varying vec2 at; ${fragment}`,
      ...more,
    }),
  );
  mesh.rotation.x = -PI / 2;
  mesh.position.y = ABOVE;
  mesh.frustumCulled = false;
  // Lays it over the bumps. `level` is how high the ground is at a place.
  const at = mesh.geometry.getAttribute('position');
  mesh.userData.drape = level => {
    for (let i = 0; i < at.count; i++) at.setZ(i, level(at.getX(i), -at.getY(i)));
    at.needsUpdate = true;
  };
  return mesh;
};
// The grid under the world, which shows wherever something hits it.
function makeGrid() {
  const u = {
    rings: { value: [0, 1, 2].map(() => new T.Vector4()) },
    tone: { value: new T.Color(LIME) },
    t: { value: 0 },
  };
  const mesh = flat(
    16,
    `uniform vec4 rings[3]; uniform vec3 tone; uniform float t;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec2 q = at / .25, d = abs(fract(q - .5) - .5) / fwidth(q);
      float line = 1. - min(min(d.x, d.y) * .7, 1.), sum = 0.;
      float block = step(.72, hash(floor(q) + floor(t * 14.)));
      for (int i = 0; i < 3; i++) {
        float r = length(at - rings[i].xy), gap = rings[i].z - r;
        float edge = exp(-gap * gap * 22.), behind = step(0., gap) * exp(-gap * 1.5);
        sum += rings[i].w * (edge * (line * 2.4 + .22) + behind * (line * .8 + block * .22));
      }
      gl_FragColor = vec4(tone * sum, min(1., sum));
    }`,
    u,
    LIGHT,
  );
  // Each is [when, x, z, how strong]. They grow and fade by themselves.
  mesh.userData.show = (t, list, color = LIME) => {
    mesh.visible = true;
    u.tone.value.set(color);
    u.t.value = t;
    u.rings.value.forEach((ring, i) => {
      const [when, x, z, power] = list[i] ?? [1e9, 0, 0, 0];
      const age = t - when;
      ring.set(x, -z, 5.2 * (1 - exp(-max(0, age) * 1.9)), age < 0 ? 0 : power * exp(-age * 2.1));
    });
  };
  return mesh;
}
// A square where the world is missing.
function makeHole() {
  const u = { open: { value: 0 }, t: { value: 0 } };
  const mesh = flat(
    3,
    `uniform float open, t;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec2 cell = floor(at / .2);
      float far = max(abs(cell.x + .5), abs(cell.y + .5)) * .2;
      float here = open * 1.12 + (hash(cell + floor(t * 9.)) - .5) * .5 * (1. - abs(open * 2. - 1.)) ;
      if (far > here || open < .01) discard;
      float k = mod(cell.x + cell.y, 2.);
      vec2 in2 = abs(fract(at / .2) - .5);
      float rim = smoothstep(.0, .22, far + .2 - open * 1.12);
      vec3 c = k < .5 ? vec3(1.1, .02, .85) : vec3(.012, .0, .02);
      c *= .55 + .45 * smoothstep(.0, 1., length(at));
      c += step(.44, max(in2.x, in2.y)) * vec3(.5, .05, .45) + rim * (1. - k) * vec3(.9, .25, 1.1);
      gl_FragColor = vec4(c, 1.);
    }`,
    u,
    { side: T.DoubleSide, transparent: false, depthWrite: true },
  );
  mesh.userData.show = (t, open) => {
    u.open.value = open;
    u.t.value = t;
    mesh.visible = open > 0.01;
  };
  return mesh;
}
// Nobody is seen above the hole in the sky before they come through it. This cannot be seen,
// but hides what is behind it from anybody below, if that is drawn later.
function makeCeiling() {
  const mesh = new T.Mesh(new T.CircleGeometry(6, 24), new T.MeshBasicMaterial({ colorWrite: false }));
  mesh.rotation.x = PI / 2;
  mesh.position.y = HOLE;
  mesh.renderOrder = 1;
  return mesh;
}
// Three lines that leave one, and come back to it.
function makeBranches() {
  const u = {
    head: { value: 0 },
    tail: { value: 0 },
    beat: { value: 0 },
    t: { value: 0 },
    wide: { value: WIDE },
  };
  const mesh = flat(
    7,
    `uniform float head, tail, beat, t, wide;
    float lane(float side) {
      float z = -at.y, w = smoothstep(-1.75, -.55, z) * (1. - smoothstep(.55, 1.75, z));
      float slope = 1. + .9 * abs(side) * (w * (1. - w) * 4.);
      return abs(at.x - side * wide * w) / slope;
    }
    void main() {
      float z = -at.y;
      float shown = step(-2.6, z) * smoothstep(head, head - .1, z) * smoothstep(tail - .1, tail, z);
      vec3 sum = vec3(0.);
      vec3 tones[3]; tones[0] = vec3(.1, .75, 1.4); tones[1] = vec3(.75, 1.25, .18); tones[2] = vec3(1.4, .18, .85);
      for (int i = 0; i < 3; i++) {
        float side = 1. - float(i), d = lane(side);
        float flow = .65 + .5 * step(.55, fract(z * 2.2 - t * 2.4));
        sum += tones[i] * (smoothstep(.034, .018, d) * 1.5 * flow + exp(-d * d * 130.) * .28) * shown;
        vec2 c = at - vec2(side * wide, 0.);
        float r = length(c), ring = smoothstep(.03, .0, abs(r - .5 - .14 * beat));
        sum += tones[i] * (ring * (.5 + 1.3 * (1. - beat)) + smoothstep(.5, .0, r) * .12) * step(0., head) * step(tail, 0.);
      }
      for (int i = 0; i < 2; i++) {
        vec2 c = at - vec2(0., i == 0 ? 1.85 : -1.85);
        float r = length(c), on = i == 0 ? step(-1.85, head) * step(tail, -1.85) : step(1.85, head) * step(tail, 1.85);
        sum += on * vec3(1.3, 1.3, 1.1) * (smoothstep(.13, .11, r) * step(.07, r) + smoothstep(.045, .03, r));
      }
      gl_FragColor = vec4(sum, clamp(max(sum.r, max(sum.g, sum.b)), 0., 1.));
    }`,
    u,
    LIGHT,
  );
  mesh.userData.show = t => {
    mesh.visible = t > 0.5 && t < MERGE + 1.1;
    u.t.value = t;
    u.head.value = -2.6 + 2.5 * ease(t, 0.5, 1.15) + 2.7 * ease(t, MERGE - 0.9, MERGE - 0.05);
    u.tail.value = -2.7 + 5.4 * ease(t, MERGE - 0.2, MERGE + 0.6);
    u.beat.value = ((t + 10 * Q - DANCE) / Q) % 1;
  };
  return mesh;
}

/* ---------- In the air ---------- */

// What a flash does to the ground under it.
function makePool() {
  const u = { tone: { value: new T.Color() }, power: { value: 0 }, at: { value: new T.Vector2() } };
  const mesh = flat(
    12,
    `uniform vec3 tone; uniform float power; uniform vec2 at0;
    void main() {
      float r = length(at - at0);
      gl_FragColor = vec4(tone * power * smoothstep(6., 1., r) / (1. + r * r * 1.6), power * smoothstep(6., 1., r) * .2);
    }`,
    { tone: u.tone, power: u.power, at0: u.at },
    LIGHT,
  );
  mesh.userData.show = ([x, , z], power, color) => {
    mesh.visible = power > 0.01;
    u.at.value.set(x, -z);
    u.power.value = power * 0.5;
    u.tone.value.set(color);
  };
  return mesh;
}
// A column of code.
function makeColumn() {
  const sheet = document.createElement('canvas');
  [sheet.width, sheet.height] = [1024, 1024];
  const ctx = sheet.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, 1024, 1024);
  ctx.font = 'bold 30px Consolas, monospace';
  const LETTERS = '01{}[]()<>;=+*/&|!?#%$x7f';
  for (let x = 0; x < 32; x++)
    for (let y = 0; y < 32; y++) {
      const run = (y + floor(chance(x) * 32)) % (9 + floor(chance(x, 7.1) * 8));
      ctx.fillStyle = `rgba(255,255,255,${run === 0 ? 1 : max(0, 0.75 - run * 0.09)})`;
      ctx.fillText(LETTERS[floor(chance(x * 32 + y, 3.77) * LETTERS.length)], x * 32 + 6, y * 32 + 27);
    }
  const map = new T.CanvasTexture(sheet);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 8;
  const u = {
    map: { value: map },
    tone: { value: new T.Color(LIME) },
    power: { value: 0 },
    t: { value: 0 },
    top: { value: 1 },
  };
  const mesh = new T.Mesh(
    new T.CylinderGeometry(1, 1, 1, 48, 1, true),
    new T.ShaderMaterial({
      uniforms: u,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      ...LIGHT,
      vertexShader:
        'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform sampler2D map; uniform vec3 tone; uniform float power, t; varying vec2 at;
        void main() {
          float lane = floor(at.x * 64.), speed = .25 + .5 * fract(sin(lane * 12.9898) * 43758.5);
          float on = texture2D(map, vec2(at.x * 2., at.y * 1.1 + t * speed)).r;
          vec3 sum = mix(tone, vec3(1.), on * on * .35) * on * power * pow(max(0., 1. - at.y), 1.3) * 2.4;
          gl_FragColor = vec4(sum, clamp(max(sum.r, max(sum.g, sum.b)), 0., 1.));
        }`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.userData.show = (t, { at = [0, 0, 0], radius, height, power, color = LIME }) => {
    mesh.visible = power > 0.01;
    mesh.position.set(at[0], at[1] + height / 2, at[2]);
    mesh.scale.set(radius, height, radius);
    u.t.value = t;
    u.power.value = power;
    u.tone.value.set(color);
  };
  return mesh;
}
// Brings a point nearer without moving it on the screen, so that light and words are not cut
// off by what they are on, but still stay behind a hill.
const NEARER = eye => `${eye}.xyz *= 1. - 1.1 / max(2.2, -${eye}.z);`;
// A soft ball of light that always faces the camera.
function makeFlash() {
  const u = { tone: { value: new T.Color() }, power: { value: 0 }, size: { value: 1 } };
  const mesh = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.ShaderMaterial({
      uniforms: u,
      transparent: true,
      depthWrite: false,
      ...LIGHT,
      vertexShader: `uniform float size; varying vec2 at;
        void main() {
          at = uv - .5;
          vec4 eye = modelViewMatrix * vec4(0., 0., 0., 1.);
          eye.xy += at * size;
          ${NEARER('eye')}
          gl_Position = projectionMatrix * eye;
        }`,
      fragmentShader: `uniform vec3 tone; uniform float power; varying vec2 at;
        void main() {
          float r = length(at) * 2., a = atan(at.y, at.x);
          float rays = .6 + .4 * pow(abs(sin(a * 5.) * sin(a * 3. + 1.)), 2.);
          vec3 sum = mix(tone, vec3(1.), exp(-r * 7.)) * power * (exp(-r * 6.) * 3. + exp(-r * 3.) * rays * .7) * smoothstep(1., .5, r);
          gl_FragColor = vec4(sum, clamp(max(sum.r, max(sum.g, sum.b)), 0., 1.));
        }`,
    }),
  );
  mesh.renderOrder = 5;
  mesh.frustumCulled = false;
  mesh.userData.show = (at, size, power, color) => {
    mesh.visible = power > 0.01;
    mesh.position.set(...at);
    u.size.value = size;
    u.power.value = power;
    u.tone.value.set(color);
  };
  return mesh;
}
// Words that hang in the air. They are drawn again only when they change.
function makeLabel() {
  const sheet = document.createElement('canvas');
  [sheet.width, sheet.height] = [768, 160];
  const map = new T.CanvasTexture(sheet);
  map.colorSpace = T.SRGBColorSpace;
  const sprite = new T.Sprite(
    new T.SpriteMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, fog: false }),
  );
  sprite.material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace(
      'gl_Position = projectionMatrix * mvPosition;',
      `${NEARER('mvPosition')}\ngl_Position = projectionMatrix * mvPosition;`,
    );
  };
  sprite.renderOrder = 8;
  let said = '';
  sprite.userData.show = (
    at,
    high,
    alpha,
    { words, mark = '', color = '#a6ff2e', back = 'rgba(43,18,22,.86)', mono = false },
  ) => {
    sprite.visible = alpha > 0.01;
    if (!sprite.visible) return;
    sprite.position.set(...at);
    sprite.scale.set((high * 768) / 160, high, 1);
    sprite.material.opacity = alpha;
    const key = [words, mark, color, back].join('|');
    if (key === said) return;
    said = key;
    const ctx = sheet.getContext('2d');
    ctx.clearRect(0, 0, 768, 160);
    ctx.font = mono ? 'bold 78px Consolas, monospace' : '600 88px "Barlow Condensed", "Arial Narrow", Arial';
    const [a, b] = [mark ? ctx.measureText(`${mark} `).width : 0, ctx.measureText(words).width];
    const wide = a + b + 56;
    const left = 384 - wide / 2;
    ctx.fillStyle = back;
    ctx.fillRect(left, 20, wide, 120);
    ctx.fillStyle = color;
    ctx.fillRect(left, 20, 8, 120);
    ctx.textBaseline = 'middle';
    if (mark) ctx.fillText(mark, left + 32, 84);
    ctx.fillStyle = mark || back[0] === '#' ? '#f4efe9' : color;
    ctx.fillText(words, left + 32 + a, 84);
    map.needsUpdate = true;
  };
  return sprite;
}
// A contractor made of coloured light. `amount` runs from 0 to 1 as it is drawn in.
export function hologram(color) {
  return new T.ShaderMaterial({
    uniforms: {
      tone: { value: new T.Color(color) },
      t: { value: 0 },
      amount: { value: 1 },
      tear: { value: 0 },
      // From the ground they stand on to the world, and back. Up is not up everywhere.
      ground: { value: new T.Matrix4() },
      back: { value: new T.Matrix4() },
    },
    vertexShader: `uniform float t, tear; uniform mat4 ground, back; varying vec3 n, eye, w;
      float hash(float k) { return fract(sin(k * 12.9898) * 43758.5453); }
      void main() {
        vec4 at = vec4(position, 1.);
        #ifdef USE_INSTANCING
          at = instanceMatrix * at;
        #endif
        at = back * modelMatrix * at;
        w = at.xyz;
        at.x += tear * (hash(floor(at.y * 11.) + floor(t * 24.)) - .5);
        vec4 v = viewMatrix * ground * at;
        eye = -v.xyz; n = normalMatrix * normal;
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `uniform vec3 tone; uniform float t, amount; varying vec3 n, eye, w;
      float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      void main() {
        if (hash(floor(w * 22.)) > amount) discard;
        vec3 m = normalize(n), e = normalize(eye);
        float facing = abs(dot(m, e)), rim = pow(1. - facing, 2.2);
        float line = .78 + .22 * step(.5, fract(w.y * 34. - t * 1.6));
        float sweep = exp(-pow((fract(w.y * .42 - t * .55) - .5) * 14., 2.));
        float light = .16 + .5 * max(0., dot(m, normalize(vec3(-.4, .7, .6))));
        gl_FragColor = vec4(tone * (light * line + rim * 1.9 + sweep * .7) + rim * rim * .45, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

/* ---------- All of it together ---------- */

const MAKERS = {
  grid: makeGrid,
  holeLow: makeHole,
  holeHigh: makeHole,
  ceiling: makeCeiling,
  branches: makeBranches,
  column: makeColumn,
  flash: makeFlash,
  pool: makePool,
  tag: makeLabel,
  sign: makeLabel,
  left: makeLabel,
  right: makeLabel,
  bug: () => blocks(620),
  hammer: () => blocks(260),
  bits: () => blocks(260),
};
let cells = null; // Worked out once, for everybody.

export function createEffects() {
  const root = new T.Group();
  const made = new Map();
  let level = () => 0;
  let lie = null; // Which ground everything was last laid over.
  cells ??= { bug: bugCells(), tick: tickCells(), hammer: hammerCells() };
  const { bug: bugAt, tick: tickAt, hammer: hammerParts } = cells;
  const parts = {};
  for (const [name, make] of Object.entries(MAKERS))
    Object.defineProperty(parts, name, {
      get() {
        if (!made.has(name)) {
          const part = make();
          made.set(name, part);
          root.add(part.mesh ?? part);
          part.userData?.drape?.(level);
          if (name === 'holeHigh') part.position.y = HOLE - 0.02;
        }
        return made.get(name);
      },
    });
  const lit = new T.Color(LIME).multiplyScalar(2.6);
  const eyes = new T.Color().setRGB(2.2, 2.1, 1.7);
  const p = new T.Vector3();
  const q = new T.Quaternion();
  const from = new T.Vector3();

  const quiet = () => {
    for (const part of root.children) part.visible = false;
  };

  const BUG = [sin(BUG_YAW) * BUG_FAR, 0, cos(BUG_YAW) * BUG_FAR];
  const TICK_AT = [1.5, 1.42, 0.25];
  const mixed = new T.Color();
  const done = new T.Color(0x6fe01a);

  // A flash, and what it does to the ground.
  const flashAt = (at, size, power, color) => {
    parts.flash.userData.show(at, size, power, color);
    parts.pool.userData.show(at, power, color);
  };
  // Who it is. `label` is { mark, words, color }, for those who have a mark.
  const nameTag = (label, head, alpha) => {
    if (label)
      parts.tag.userData.show([head.x, head.y + 0.72, head.z], 0.21, alpha, {
        ...label,
        back: 'rgba(43,18,22,.6)',
      });
  };

  const SHOWS = {
    closedAsFixed(t, { stage, head, label }) {
      nameTag(label, head, 1 - ease(t, 0.3, 0.5) + ease(t, 5.6, 5.9));
      const { bug, hammer, sign, grid, column } = parts;
      BUG[1] = level(BUG[0], BUG[2]);
      /* The bug jumps off the hat and grows up. */
      const jump = clamp((t - 0.35) / 0.5);
      const big =
        0.1 + 0.25 * ease(t, 0.35, 0.8) + 0.65 * ease(t, 0.86, 1.06) + 0.12 * bump(t, 0.95, 1.06, 1.08, 1.2);
      const scared = ease(t, 2.9, 3.1);
      const hop = abs(sin(t * 9)) * 0.07 * bump(t, 1.2, 1.3, 2.7, 2.9);
      const body = [
        mix(0.1, BUG[0], jump),
        mix(1.95, BUG[1], jump ** 2) + 0.5 * sin(jump * PI) + hop,
        mix(0.2, BUG[2], jump),
      ];
      const face = BUG_YAW + PI + 0.25 * sin(t * 5) * (1 - scared);
      q.setFromEuler(new T.Euler(-0.3 * scared - 0.12 * sin(t * 9) * (1 - scared), face, 0, 'YXZ'));
      const glitch = (t > 0.84 && t < 1.1) || floor(t * 11) % 9 === 0 ? 0.16 : 0;
      bug.begin();
      const gone = t - SLAM;
      if (t > 0.35)
        bugAt.forEach((cell, i) => {
          const [x, y, z] = cell.at;
          p.set(x, y, z);
          if (cell.leg != null) p.y += 0.05 * max(0, sin(t * 26 + cell.leg * PI)) * (1 - scared);
          if (cell.feeler) p.x += 0.02 * cell.feeler * sin(t * 13);
          if (cell.eye) p.z += 0.02;
          if (glitch) p.x += glitch * (chance(floor(y * 15) + floor(t * 20) * 7) - 0.5);
          if (gone > 0) p.y *= 0.3; // Flat, for a moment.
          p.multiplyScalar(big).applyQuaternion(q);
          p.x += body[0];
          p.y += body[1];
          p.z += body[2];
          if (gone <= 0)
            return bug.put(p, CELL * big * 1.02, cell.eye && cell.color === 0xffffff ? eyes : cell.color, q);
          /* Burst. Everything slows near the top, then goes where the tick wants it. */
          const age = min(gone, 1.1);
          const a = chance(i) * TAU;
          const out = (0.7 + 2.3 * chance(i, 78.233)) * (1 - exp(-age * 2.4)) * 0.62;
          p.x += cos(a) * out;
          p.z += sin(a) * out;
          p.y = max(BUG[1] + 0.035, p.y + (2.4 + 3.6 * chance(i, 37.719)) * age - 5.2 * age * age);
          const home = tickAt[i];
          const k = ease(gone, 0.62 + 0.45 * chance(i, 5.13), 1.05 + 0.5 * chance(i, 5.13));
          const over = ease(t, 6.85 + 0.25 * chance(i, 3.3), 7.15 + 0.25 * chance(i, 3.3));
          mixed.set(cell.color).lerp(done, max(k, exp(-gone * 7)));
          if (!home) return bug.put(p, CELL * (1 - k), mixed, [a + age * 6, a, age * 5]);
          const bob = 0.03 * sin(t * 2.2);
          const pop = 1 + 0.16 * exp(-(((t - 5.28) / 0.1) ** 2));
          from
            .set(home[0] * pop * GROWN, home[1] * pop * GROWN, home[2] * GROWN)
            .applyAxisAngle(new T.Vector3(0, 1, 0), -0.12 + 0.1 * sin(t * 1.4));
          from.x += TICK_AT[0];
          from.y += TICK_AT[1] + bob + over * (0.7 + chance(i));
          from.z += TICK_AT[2];
          p.lerp(from, k);
          const turn = 1 - k;
          bug.put(p, mix(CELL, TICK * GROWN * 0.95, k) * (1 - over), mixed, [
            turn * (a + age * 6),
            turn * a - 0.12 * k,
            turn * age * 5,
          ]);
        });
      bug.glow.value = gone > 0 ? 0.95 + 1.6 * exp(-(((t - 5.28) / 0.12) ** 2)) : 0.12 + (glitch ? 0.5 : 0);
      bug.end();

      /* The hammer puts itself together out of nothing much. */
      hammer.begin();
      if (t > 1.3 && t < 7.3) {
        const { butt, way } = hammerAt(t);
        const side = new T.Vector3(1, 0, 0).addScaledVector(way, -way.x).normalize();
        const basis = new T.Matrix4().makeBasis(side, way.clone().cross(side), way);
        const turn = new T.Quaternion().setFromRotationMatrix(basis);
        const whole = stage.quaternion.clone().multiply(turn);
        hammerParts.forEach((cell, i) => {
          const d = cell.at[2] / 1.5;
          const k = ease(t, 1.32 + d * 0.28 + 0.1 * chance(i), 1.58 + d * 0.3 + 0.1 * chance(i));
          const end = ease(t, 7.0 - d * 0.1 + 0.15 * chance(i), 7.12 + 0.15 * chance(i));
          p.fromArray(cell.at).applyQuaternion(turn);
          p.x += butt[0];
          p.y += butt[1];
          p.z += butt[2];
          p.applyQuaternion(stage.quaternion).add(stage.position);
          const a = chance(i, 91.7) * TAU + t * 3;
          p.x += (1 - k) * cos(a) * 1.1 + end * 0.3 * cos(a);
          p.y += (1 - k) * (chance(i, 4.7) * 1.6 - 0.9) + end * 0.6;
          p.z += (1 - k) * sin(a) * 1.1 + end * 0.3 * sin(a);
          mixed.set(cell.color);
          if (cell.lit) mixed.copy(lit);
          mixed.lerp(lit, max(1 - k, end));
          hammer.put(p, cell.size * k * (1 - end) * 1.01, mixed, whole);
        });
      }
      hammer.glow.value = 0.35 + 0.8 * exp(-(((t - 2.02) / 0.12) ** 2)) + 0.6 * bump(t, 2.9, 3.3, SLAM, 3.8);
      hammer.end();

      const open = t < SLAM;
      const shown = open ? ease(t, 1.1, 1.22) : 1 - ease(t, 6.8, 7.1);
      sign.userData.show(
        open
          ? [BUG[0], BUG[1] + 0.98 + hop, BUG[2]]
          : [TICK_AT[0], mix(0.9, 0.62, ease(t, SLAM, 4.5)), TICK_AT[2] + 0.1],
        0.26,
        shown,
        open
          ? { words: 'Open', mark: 'Bug 1', color: '#ff7a5c' }
          : { words: 'Closed', mark: 'Bug 1', color: '#a6ff2e' },
      );
      grid.userData.show(
        t,
        [
          [0.95, BUG[0], BUG[2], 0.5],
          [SLAM, BUG[0], BUG[2], 1.5],
          [5.28, TICK_AT[0], TICK_AT[2], 0.6],
        ],
        t < SLAM - 0.01 ? 0xff5a30 : LIME,
      );
      const hit = gone > -0.01 ? exp(-max(0, gone) * 7) : 0;
      const ding = 0.3 * exp(-(((t - 5.28) / 0.12) ** 2));
      flashAt(hit > ding ? [BUG[0], BUG[1] + 0.35, BUG[2]] : TICK_AT, 5, max(hit * 1.5, ding), LIME);
      const low = {
        at: BUG,
        radius: 0.55 + 1.4 * (1 - exp(-max(0, gone) * 3)),
        height: 2.6,
        power: gone > 0 ? 1.1 * exp(-gone * 2.6) : 0,
      };
      column.userData.show(t, low);
      return { shake: gone > 0 ? 0.075 * exp(-gone * 5) : 0 };
    },

    mergeConflict(t, { copies, head, label }) {
      nameTag(label, head, 1 - ease(t, 0.6, 0.8) + ease(t, MERGE + 6.2 * Q, MERGE + 6.8 * Q));
      const { branches, left, right, sign, bits, grid, column } = parts;
      branches.userData.show(t);
      const apart = t > SPLIT - 0.02 && t < MERGE;
      copies.forEach(({ figure, paint }, i) => {
        figure.visible = apart;
        paint.uniforms.ground.value.copy(root.matrixWorld);
        paint.uniforms.back.value.copy(root.matrixWorld).invert();
        paint.uniforms.t.value = t;
        paint.uniforms.amount.value = ease(t, SPLIT - 0.02, SPLIT + 0.2);
        const clap = exp(-(((t - CLAP - 0.06) / 0.1) ** 2));
        paint.uniforms.tear.value =
          0.5 * (1 - ease(t, SPLIT, SPLIT + 0.35)) +
          0.35 * clap +
          0.5 * ease(t, MERGE - 0.4, MERGE) +
          (floor(t * 9 + i * 4) % 13 === 0 && t < CLAP ? 0.12 : 0);
      });
      const names = ease(t, 1.45, 1.6) - ease(t, CLAP, CLAP + 0.1);
      left.userData.show([WIDE, 2.42, 0], 0.26, names, { words: 'Theirs', color: '#27c9ff' });
      right.userData.show([-WIDE, 2.42, 0], 0.26, names, { words: 'Yours', color: '#ff5fc2' });
      sign.userData.show(
        [0, 2.42, 0],
        0.26,
        names + bump(t, MERGE + Q, MERGE + 1.3 * Q, MERGE + 3.7 * Q, MERGE + 4 * Q),
        t < 5 ? { words: '?', color: '#f4efe9' } : { words: 'Both', color: '#a6ff2e' },
      );
      /* Bits of both colours that come together and are thrown out again. */
      bits.begin();
      for (let i = 0; i < 240; i++) {
        const color = [CYAN, PINK, LIME][i % 3];
        const a = chance(i) * TAU;
        const age = t - MERGE;
        const early = t - SPLIT;
        if (age > 0 && age < 1.5) {
          const far = (0.5 + 2.4 * chance(i, 78.2)) * (1 - exp(-age * 3));
          p.set(
            cos(a) * far,
            max(0.02, 0.9 + (chance(i, 4.1) * 4.6 - 0.6) * age - 3.4 * age * age),
            sin(a) * far,
          );
          bits.put(p, 0.05 * (1 - age / 1.5), tint.set(color).multiplyScalar(2), [a + age * 7, a, 0]);
        } else if (i < 120 && early > 0 && early < 0.7) {
          const side = i % 2 ? 1 : -1;
          const k = clamp(early / 0.7);
          p.set(
            side * WIDE * chance(i, 9.1) * slowing(k),
            0.3 + 1.4 * chance(i, 4.1),
            (chance(i, 5.7) - 0.5) * 0.5,
          );
          bits.put(p, 0.045 * (1 - k), tint.set(side > 0 ? CYAN : PINK).multiplyScalar(2.2), [a, a, k * 4]);
        }
      }
      bits.glow.value = 1;
      bits.end();
      grid.userData.show(
        t,
        [
          [SPLIT, 0, 0, 0.7],
          // The ground jumps on every slow beat of the dance.
          t < DANCE ? [CLAP, 0, 0, 0.55] : [DANCE + floor((t - DANCE) / (2 * Q)) * 2 * Q, 0, 0, 0.6],
          [MERGE, 0, 0, 1.7],
        ],
        t < 2.8
          ? 0x9fd8ff
          : t < DANCE
            ? 0xf4efe9
            : t > MERGE
              ? LIME
              : [CYAN, PINK][floor((t - DANCE) / (2 * Q)) % 2],
      );
      const age = t - MERGE;
      const split = exp(-(((t - SPLIT) / 0.09) ** 2));
      const power = max(0.8 * split, age > -0.05 ? 1.6 * exp(-max(0, age) * 4.5) : 0);
      flashAt([0, 1, 0.1], 5.5, power, split > 0.1 ? 0xbfe9ff : LIME);
      const aura =
        (age > 0 ? exp(-age * 1.5) : 0) +
        0.5 * bump(t, MERGE + 5.9 * Q, MERGE + 6.1 * Q, MERGE + 7 * Q, MERGE + 8.3 * Q);
      column.userData.show(t, { radius: 0.62 + 0.5 * (1 - exp(-max(0, age) * 3)), height: 3.2, power: aura });
      return {
        shake:
          0.07 * (age > 0 ? exp(-age * 5) : 0) +
          0.014 * (t > DANCE && t < MERGE + 6.5 * Q ? exp(-((t - DANCE) % (2 * Q)) * 9) : 0),
      };
    },

    outOfBounds(t, { head, feet, label }) {
      const above = head.y > 0.2 && head.y < 3;
      nameTag(label, head, above ? 1 - ease(t, 0.5, 0.7) + ease(t, 7.2, 7.5) : 0);
      const { holeLow, holeHigh, ceiling, sign, grid, column, bits } = parts;
      holeLow.userData.show(t, ease(t, 1.1, 1.5) - ease(t, 3.55, 3.8));
      holeHigh.userData.show(t, ease(t, 4.2, 4.42) - ease(t, 5.0, 5.3));
      /* The height, which runs out of numbers and comes back at the other end. */
      const FLIP = 4.02;
      const down = feet < 0 ? (t < 3.12 ? feet : -1 - 32767 * clamp((t - 3.12) / (FLIP - 3.12)) ** 3) : feet;
      const fell = t < FLIP ? down : t < 4.5 ? 32767 : feet;
      const warn = t > 3.12 && t < LANDS;
      const number = fell < -9 || fell > 9 ? Math.round(fell).toLocaleString('en-US') : fell.toFixed(1);
      const beside = t < 3.12 ? [1.25, max(1.2, head.y - 0.55), 0.2] : [1.25, 1.3, 0.2];
      sign.userData.show(beside, 0.27, ease(t, 1.2, 1.35) - ease(t, 5.55, 5.75), {
        mark: 'Height',
        words: `${number.replace('-', '\u2212')} m`,
        color: warn && floor(t * 10) % 2 ? '#ff5fc2' : '#a6ff2e',
        mono: true,
      });
      const age = t - LANDS;
      grid.userData.show(
        t,
        [
          [1.15, 0, 0, 0.5],
          [3.2, 0, 0, 0.5],
          [LANDS, 0, 0, 1.8],
        ],
        t < 4 ? PINK : LIME,
      );
      const power = (age > -0.02 ? 0.85 * exp(-max(0, age) * 9) : 0) + 0.35 * bump(t, 4.2, 4.4, 4.9, 5.1);
      flashAt(age > -0.02 ? [0, 0.25, 0.3] : [0, HOLE - 0.3, 0], 5, power, age > -0.02 ? LIME : PINK);
      const wave = age > 0 ? exp(-age * 1.9) * 1.3 : 0.55 * bump(t, 4.3, 4.5, LANDS, LANDS + 0.02);
      const around = 0.5 * bump(t, 6.6, 6.9, 7.5, 7.9);
      column.userData.show(
        t,
        age > 0
          ? { radius: 0.75 + 1.1 * (1 - exp(-age * 2.2)), height: 3.4, power: max(wave, around) }
          : { radius: 0.7, height: HOLE, power: wave, color: PINK },
      );
      bits.begin();
      for (let i = 0; i < 260; i++) {
        const a = chance(i) * TAU;
        const late = t - 3.2 - 0.3 * chance(i, 2.3);
        if (age > 0 && age < 1.7) {
          // Real dust, and broken squares of what was not there.
          const dust = i % 3;
          const far = 0.35 + (0.7 + 1.9 * chance(i, 78.2)) * (1 - exp(-age * 2.6));
          p.set(
            cos(a) * far,
            max(0.02, 0.05 + (0.5 + 2.8 * chance(i, 4.1)) * age * (dust ? 0.6 : 1.1) - 2.6 * age * age),
            sin(a) * far,
          );
          bits.put(
            p,
            (dust ? 0.05 : 0.065) * (1 - age / 1.7),
            dust ? tint.set(0xc8744a) : tint.set(i % 2 ? PINK : LIME).multiplyScalar(2),
            [a + age * 5, a, 0],
          );
        } else if (i < 90 && late > 0 && late < 0.9) {
          p.set(cos(a) * chance(i, 6.6), late * (1.2 + 1.5 * chance(i, 4.1)), sin(a) * chance(i, 6.6));
          bits.put(
            p,
            0.06 * (1 - late / 0.9),
            i % 2 ? tint.set(PINK).multiplyScalar(2) : tint.set(0x14060f),
            [0, 0, 0],
          );
        }
      }
      bits.glow.value = 0.25;
      bits.end();
      ceiling.visible = t > 4.1 && t < LANDS + 0.1;
      return { shake: age > 0 ? 0.1 * exp(-age * 5) : 0, roof: ceiling.visible };
    },
  };
  return {
    object: root,
    // `head` is where the helmet is, `feet` how high the boots are and `stage` what the hands
    // measure from. `copies` are the holograms. `ground` is the { level } they stand on.
    // Returns how much the camera shakes, in metres, and whether the contractor is above the
    // ceiling, which hides whatever is drawn later than it.
    show(key, t, { ground, ...place }) {
      if (ground !== lie) {
        lie = ground;
        level = ground?.level ?? (() => 0);
        for (const part of made.values()) part.userData?.drape?.(level);
      }
      quiet();
      return SHOWS[key](t, place);
    },
  };
}
