// The five local weathers. Each belongs to one biome and has its own shape, so a player
// knows what is coming from across the plain: a twisting column, a low sheet of iron sand,
// a crackling cloud, a stream of glass, and a frost vent.
//
// They are drawn in a frame where Y is up and Z follows the wind.
import * as T from 'three';
import { LOCAL_WEATHER as rules, WEATHERS } from '../data/local-weather.js';
import { hash } from '../world/biomes.js';
import { regionAt } from '../world/grid.js';
import { heightAt } from '../world/surface.js';
import { createPuffs } from './clouds.js';

const { cos, floor, max, min, PI, sin } = Math;
const tau = 2 * PI;
const part = v => v - floor(v);
const GOLD = 0.618034;
// Six dice for each grain. Steps of one fixed angle line up into neat spirals; these do not.
const CHANCE = Array.from({ length: rules.particles }, (_, i) =>
  [1, 2, 3, 4, 5, 6].map(n => hash(4711, i, n, 7)),
);

/* ---------- The whirl's own column ---------- */

// Nested tubes that taper, sway and twist. The shader cuts them into spiral bands.
function column() {
  const { height, foot, head } = rules.whirl;
  const group = new T.Group();
  const uniforms = { time: { value: 0 } };
  [1, 0.7, 0.42].forEach((share, layer) => {
    const [rows, sides] = [26, 18];
    const at = [],
      uv = [],
      index = [];
    for (let row = 0; row <= rows; row++)
      for (let i = 0; i <= sides; i++) {
        at.push(row / rows, share, (i / sides) * tau);
        uv.push(i / sides, row / rows);
      }
    for (let row = 0; row < rows; row++)
      for (let i = 0; i < sides; i++) {
        const a = row * (sides + 1) + i;
        index.push(a, a + 1, a + sides + 1, a + 1, a + sides + 2, a + sides + 1);
      }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(at, 3));
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geometry.setIndex(index);
    const material = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: {
        ...uniforms,
        speed: { value: 1.5 + layer * 0.9 },
        dark: { value: new T.Color([0x8a4326, 0x75361d, 0x5c2814][layer]) },
        light: { value: new T.Color(0xcf8252) },
        strength: { value: [0.85, 0.95, 1][layer] },
      },
      vertexShader: `varying vec2 at; varying float rim; uniform float time;
        void main() {
          float h=position.x, a=position.z;
          at=vec2(uv.x,h);
          float wide=mix(${foot.toFixed(2)},${head.toFixed(2)},pow(h,1.45))*position.y;
          wide*=1.+.12*sin(h*17.-time*3.)+.3*exp(-h*22.);
          vec2 sway=vec2(sin(h*3.6-time*1.15),cos(h*2.9-time*.9))*h*${(head * 0.62).toFixed(2)};
          vec3 p=vec3(cos(a)*wide+sway.x,h*${height.toFixed(1)},sin(a)*wide+sway.y);
          vec4 eye=modelViewMatrix*vec4(p,1.);
          vec3 n=normalize(normalMatrix*vec3(cos(a),0.,sin(a)));
          rim=abs(dot(n,normalize(eye.xyz)));
          gl_Position=projectionMatrix*eye;
        }`,
      fragmentShader: `varying vec2 at; varying float rim;
        uniform float time,speed,strength; uniform vec3 dark,light;
        float h2(vec2 p) { return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453); }
        float cloud(vec2 p,float w) {
          vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
          float a=h2(vec2(mod(i.x,w),i.y)), b=h2(vec2(mod(i.x+1.,w),i.y));
          float c=h2(vec2(mod(i.x,w),i.y+1.)), d=h2(vec2(mod(i.x+1.,w),i.y+1.));
          return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
        }
        void main() {
          // Bands wind upwards as the whole thing turns.
          float turn=at.x-time*speed*.42+at.y*1.7;
          float n=.62*cloud(vec2(turn*5.,at.y*9.-time*1.1),5.)+.38*cloud(vec2(turn*11.,at.y*21.-time*2.),11.);
          float body=smoothstep(.26+at.y*.2,.5+at.y*.16,n);
          float fade=(1.-smoothstep(.5,1.,at.y))*smoothstep(0.,.015,at.y);
          float soft=smoothstep(.02,.55,rim);
          // A few flat tones, like the rest of the game.
          float tone=floor((n*.75+at.y*.35)*5.)/4.;
          gl_FragColor=vec4(mix(dark,light,clamp(tone,0.,1.)),(body*.82+.18)*fade*soft*strength);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    material.uniforms.time = uniforms.time;
    const mesh = new T.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 3 + layer * 0.1;
    group.add(mesh);
  });
  group.time = uniforms.time;
  return group;
}

/* ---------- Everything else ---------- */

function batch(geometry, material, count, group) {
  const mesh = new T.InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.renderOrder = 4;
  group.add(mesh);
  return mesh;
}
// One piece of broken window: a flat, uneven triangle with a little thickness.
function shardGeometry() {
  const front = [0, 0.62, -0.4, -0.38, 0.46, -0.24];
  const geometry = new T.ExtrudeGeometry(
    new T.Shape([0, 1, 2].map(i => new T.Vector2(front[i * 2], front[i * 2 + 1]))),
    {
      depth: 0.05,
      bevelEnabled: false,
    },
  );
  geometry.center();
  return geometry;
}

export function createLocalWeather(world, root) {
  const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const group = new T.Group();
  group.visible = group.matrixAutoUpdate = false;
  root.add(group);
  const whirl = column();
  const puffs = createPuffs(rules.puffs, { opacity: 0.66, glow: 0.34, near: 1.4 });
  const grains = batch(
    new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.95 }),
    rules.particles,
    group,
  );
  const shards = batch(
    shardGeometry(),
    new T.MeshStandardMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.86,
      roughness: 0.06,
      metalness: 0.25,
      flatShading: true,
      emissive: 0x4f8fa0,
      emissiveIntensity: 0.35,
      side: T.DoubleSide,
      depthWrite: false,
    }),
    rules.shards,
    group,
  );
  const bolts = batch(
    new T.BoxGeometry(1, 1, 1),
    new T.MeshBasicMaterial({ color: new T.Color(0xc9c2ff).multiplyScalar(3.2) }),
    rules.bolts,
    group,
  );
  group.add(whirl, puffs.mesh);
  const piece = new T.Object3D();
  const color = new T.Color();
  const up = new T.Vector3(),
    across = new T.Vector3(),
    wind = new T.Vector3(),
    point = new T.Vector3(),
    from = new T.Vector3(),
    to = new T.Vector3();
  let last, caught, burst;

  function put(mesh, i, at, size, turn, tint) {
    piece.position.set(...at);
    if (Array.isArray(size)) piece.scale.set(...size);
    else piece.scale.setScalar(size);
    piece.rotation.set(...(turn ?? [0, 0, 0]));
    piece.updateMatrix();
    mesh.setMatrixAt(i, piece.matrix);
    if (tint !== undefined) mesh.setColorAt(i, color.set(tint));
  }

  const KINDS = {
    // A dust devil: a skirt of thrown dust, a dense foot and a loose, leaning top.
    whirl(t, colors) {
      whirl.time.value = t;
      const { foot, head, height } = rules.whirl;
      for (let i = 0; i < puffs.count; i++) {
        const n = part(i * GOLD);
        if (i % 4) {
          const spin = i * 2.4 + t * (3.1 - 1.4 * n);
          const out = foot * (1.5 + 2.7 * n);
          puffs.set(
            i,
            [cos(spin) * out, 0.25 + 0.75 * n, sin(spin) * out],
            0.5 + 0.95 * n,
            t + i,
            colors[i % 2 ? 1 : 0],
            0.95 - 0.62 * n,
          );
        } else {
          const h = part(n + t * 0.09);
          const spin = i + t * 2.2;
          const out = (foot + (head - foot) * h ** 1.45) * 0.95;
          const [sx, sz] = [
            sin(h * 3.6 - t * 1.15) * h * head * 0.62,
            cos(h * 2.9 - t * 0.9) * h * head * 0.62,
          ];
          puffs.set(
            i,
            [cos(spin) * out + sx, h * height, sin(spin) * out + sz],
            0.7 + 1.5 * h,
            t + i,
            0xd48a58,
            0.6 * sin(PI * h),
          );
        }
      }
      for (let i = 0; i < grains.count; i++) {
        // Every grain is thrown by itself: its own climb, reach, speed and tumble. Each time
        // it comes round again it starts from another side.
        const [a, b, c, d, e, f] = CHANCE[i];
        const age = a + t * (0.1 + 0.16 * b);
        const h = part(age);
        const lap = part(floor(age) * 0.7548777 + c);
        const spin = tau * lap + t * (2.6 + 3.6 * d) * (1 - 0.45 * h) + 0.5 * sin(t * (1 + 2 * e) + tau * f);
        const wide = foot * 0.7 + (head * 1.15 - foot) * h ** 1.3;
        const out =
          wide * (0.55 + 1.15 * e) + (d > 0.8 ? 1.6 * f : 0) + 0.25 * sin(t * (2 + 3 * b) + tau * c);
        const tall = height * (0.22 + 0.68 * f * f) * h ** (0.65 + 0.7 * d);
        const [sx, sz] = [sin(h * 3.6 - t * 1.15) * h * head * 0.5, cos(h * 2.9 - t * 0.9) * h * head * 0.5];
        const size = (0.036 + 0.1 * c ** 2) * min(1, 9 * h, 5 * (1 - h));
        put(
          grains,
          i,
          [
            cos(spin) * out + sx,
            0.08 + tall + 0.3 * h * sin(t * (1.5 + 3 * e) + tau * a),
            sin(spin) * out + sz,
          ],
          [size * (0.7 + 1.5 * d), size * (0.5 + 0.8 * e), size * (0.6 + 0.9 * f)],
          [tau * a + t * (1 + 6 * b), tau * b + t * (5 * c - 2), tau * c + t * 4 * e],
          colors[floor(3 * f)],
        );
      }
    },
    // A wedge of heavy sand, tearing along close to the ground and rising behind.
    iron(t, colors) {
      for (let i = 0; i < puffs.count; i++) {
        const [n, m] = [part(i * GOLD), part(i * 0.7548777)];
        const back = part(n + t * 0.16);
        const size = 0.5 + 1.9 * back;
        puffs.set(
          i,
          [(m - 0.5) * (3.4 + 5 * back), size * 0.4 + 3.1 * back * back * m, 4.6 - 11 * back],
          [size, size * 0.62, size * 1.7],
          t * 0.8 + i,
          colors[m > 0.72 ? 2 : i % 2],
          min(1, back * 5) * (1 - back) * 1.25,
        );
      }
      for (let i = 0; i < grains.count; i++) {
        const [n, m] = [part(i * GOLD), part(i * 0.5698403)];
        const go = part(n + t * (0.75 + 0.35 * m));
        const lift = 0.08 + 1.9 * m * m * (1 - go * 0.6);
        const hot = i % 6 === 0;
        put(
          grains,
          i,
          [(part(i * 0.7548777) - 0.5) * 7 + 0.15 * sin(t * 6 + i), lift, 12 * (go - 0.56)],
          [0.028, 0.022, hot ? 0.22 : 0.34 + 0.4 * n],
          [0.06, 0.1 * sin(i), 0],
          hot ? 0xffb066 : colors[0],
        );
      }
    },
    // A dark cloud charged with violet, and lightning that jumps to the ground.
    static(t, colors) {
      for (let i = 0; i < puffs.count; i++) {
        const [n, m] = [part(i * GOLD), part(i * 0.7548777)];
        const spin = i * 2.4 + t * (0.5 + 0.5 * n);
        const out = 0.6 + 2.6 * n;
        const size = 0.8 + 1.1 * m;
        puffs.set(
          i,
          [cos(spin) * out, 1 + 2.9 * m + 0.25 * sin(t * 1.3 + i), sin(spin) * out],
          [size * 1.15, size * 0.85, size],
          t * 0.5 + i,
          i % 5 ? colors[i % 2] : 0x7c6f9c,
          0.85 - 0.35 * n,
        );
      }
      for (let i = 0; i < grains.count; i++) {
        const [n, m] = [part(i * GOLD), part(i * 0.5698403)];
        const spin = i * 1.7 + t * (1.4 + n);
        const out = 1 + 3.2 * n;
        const lit = part(i * 0.31 + t * 1.9) < 0.16;
        put(
          grains,
          i,
          [cos(spin) * out, 0.3 + 4.4 * m, sin(spin) * out],
          lit ? 0.075 : 0.034,
          [spin, i, 0],
          lit ? 0xf4efff : colors[2],
        );
      }
      // Four strikes, each a jagged line that lasts a moment.
      const joints = bolts.count / 4;
      for (let b = 0; b < 4; b++) {
        const beat = t * 1.7 + b * 0.37;
        const alive = part(beat) < 0.2;
        const seed = floor(beat) * 7.3 + b * 3.1;
        from.set(0.6 * sin(seed), 3.4, 0.6 * cos(seed));
        for (let k = 0; k < joints; k++) {
          const down = (k + 1) / joints;
          const out = 0.6 + 2.4 * down;
          to.set(
            sin(seed) * out + 0.55 * sin(seed * 5 + k * 4.1),
            3.4 * (1 - down) + (down < 1 ? 0.2 * sin(seed + k * 9) : 0),
            cos(seed) * out + 0.55 * cos(seed * 3 + k * 5.3),
          );
          const i = b * joints + k;
          piece.position.copy(from).add(to).multiplyScalar(0.5);
          piece.scale.set(0.045, 0.045, alive ? from.distanceTo(to) : 0.0001);
          piece.lookAt(to);
          // lookAt works in the scene's axes. The strike is in the weather's own.
          piece.quaternion.setFromUnitVectors(point.set(0, 0, 1), to.clone().sub(from).normalize());
          piece.updateMatrix();
          bolts.setMatrixAt(i, piece.matrix);
          from.copy(to);
        }
      }
    },
    // A river of broken glass, flashing as it turns.
    glass(t, colors) {
      for (let i = 0; i < shards.count; i++) {
        const [n, m, q] = [part(i * GOLD), part(i * 0.7548777), part(i * 0.5698403)];
        const go = part(n + t * (0.2 + 0.12 * q));
        const size = 0.24 + 0.85 * q ** 3;
        const swirl = i * 2.4 + t * 0.9;
        put(
          shards,
          i,
          [
            (m - 0.5) * (2.5 + 5 * go) + 0.5 * cos(swirl),
            0.3 + 4.6 * m * go + 0.8 * q + 0.35 * sin(swirl),
            12 * (go - 0.5),
          ],
          size * min(1, 6 * go, 6 * (1 - go)),
          [t * (1.2 + n * 2) + i, t * (0.8 + m) + i * 2, t * q * 2],
          i % 3 ? 0xdff6f7 : colors[1],
        );
      }
      for (let i = 0; i < puffs.count; i++) {
        const [n, m] = [part(i * GOLD), part(i * 0.7548777)];
        const go = part(n + t * 0.17);
        puffs.set(
          i,
          [(m - 0.5) * (3 + 5 * go), 0.4 + 1.5 * m * go, 12 * (go - 0.5)],
          [1.1 + go, 0.5, 1.5 + go],
          t * 0.4 + i,
          0xcfd9cf,
          0.42 * sin(PI * go),
        );
      }
      for (let i = 0; i < grains.count; i++) {
        const [n, m] = [part(i * GOLD), part(i * 0.5698403)];
        const go = part(n + t * 0.42);
        const flash = part(i * 0.27 + t * 1.3) < 0.12;
        put(
          grains,
          i,
          [(m - 0.5) * 7, 0.2 + 4 * part(i * 0.7548777) * go, 13 * (go - 0.5)],
          flash ? 0.07 : 0.022,
          [t * 3 + i, i, 0],
          flash ? 0xffffff : 0xa9dfe6,
        );
      }
    },
    // The ground breathes out: a white plume that rises, bends over and falls as ice.
    frost(t, colors, period, phase) {
      const push = 0.72 + 0.28 * sin(phase + (t * tau) / period);
      const path = (go, side, lift) => [
        side * (0.3 + 3.4 * go),
        (6.6 * push * go * (1.5 - go) + 0.2) * lift,
        0.4 + 6.2 * go * go,
      ];
      for (let i = 0; i < puffs.count; i++) {
        const [n, m] = [part(i * GOLD), part(i * 0.7548777)];
        const go = part(n + t * 0.24);
        const size = 0.35 + 1.7 * go;
        puffs.set(
          i,
          path(go, m - 0.5, 0.75 + 0.5 * m),
          size,
          t * 0.6 + i,
          i % 3 ? 0xeef6fb : colors[1],
          min(1, go * 7) * (1 - go) * 1.1,
        );
      }
      for (let i = 0; i < grains.count; i++) {
        const [n, m, a, b] = CHANCE[i];
        const go = part(n + t * (0.36 + 0.26 * a));
        const [x, y, z] = path(go, (m - 0.5) * 1.6, 0.65 + 0.8 * b);
        const flash = i % 5 === 0;
        put(
          grains,
          i,
          [x + 0.6 * (a - 0.5), max(0.05, y - 1.6 * go * go), z + 0.9 * (b - 0.5) * go],
          flash ? [0.05, 0.11, 0.05] : [0.022, 0.06, 0.022],
          [t * 2 + i, i, t],
          flash ? 0xffffff : colors[1],
        );
      }
    },
  };

  // Caught: everything it carried flies apart.
  function scatter(flash, colors) {
    for (let i = 0; i < grains.count; i++) {
      const a = i * 2.4;
      const n = part(i * GOLD);
      const r = flash * (1.5 + 5 * n);
      put(
        grains,
        i,
        [r * sin(a), 0.6 + 9 * flash * (1 - flash) * n, r * cos(a)],
        0.15 * (1 - flash),
        [a, a, 0],
        i % 2 ? 0xffcc56 : 0xf4efe9,
      );
    }
    for (let i = 0; i < puffs.count; i++) {
      const a = i * 2.4;
      const r = flash * (2 + 3.5 * part(i * GOLD));
      puffs.set(
        i,
        [r * sin(a), 0.6 + 1.6 * flash, r * cos(a)],
        0.6 + 1.6 * flash,
        a,
        colors[i % 3],
        0.8 * (1 - flash),
      );
    }
  }

  function blow(event, age, flash) {
    const { colors, period } = WEATHERS[event.biome];
    const t = reduced?.matches ? 6 : age + 20;
    whirl.visible = event.kind === 'whirl' && !burst;
    shards.visible = event.kind === 'glass' && !burst;
    bolts.visible = event.kind === 'static' && !burst && !reduced?.matches;
    if (burst) scatter(flash, colors);
    else KINDS[event.kind](t, colors, period, event.phase);
    puffs.done();
    for (const mesh of [grains, shards, bolts]) {
      if (!mesh.visible) continue;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  function update({ colony, players: [player] }, orbit) {
    group.visible = false;
    const current = colony.localWeather;
    if (current || orbit || reduced?.matches) burst = null;
    else if (last && player.weatherCaught > caught) burst = { event: last, time: colony.time };
    last = current;
    caught = player.weatherCaught ?? 0;
    const flash = burst ? (colony.time - burst.time) / rules.burstSeconds : 0;
    if (flash >= 1) burst = null;
    const event = current ?? burst?.event;
    if (!event || orbit) return;
    up.fromArray(event.p);
    if (point.fromArray(player.p).distanceTo(up) * world.radius > rules.drawRange) return;
    wind.fromArray(event.forward);
    across.crossVectors(up, wind);
    const height = heightAt(world, regionAt(world, ...event.p), event.p);
    group.matrix
      .makeBasis(across, up, wind)
      .setPosition(point.copy(up).multiplyScalar(world.radius + height));
    group.matrixWorldNeedsUpdate = true;
    group.visible = true;
    // It rises out of the ground, and shrinks as someone catches it.
    const age = colony.time - event.start;
    const grown = min(1, 0.15 + age / 2.2, reduced?.matches ? 1 : max(0.05, (rules.duration - age) / 2));
    const size = burst ? 1 : (1 - (0.6 * event.swept) / rules.catchSeconds) * grown;
    group.matrix.scale(point.setScalar(size));
    blow(event, age, flash);
  }

  return {
    update,
    dispose() {
      group.removeFromParent();
      puffs.dispose();
      for (const mesh of [grains, shards, bolts, ...whirl.children]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
        mesh.dispose?.();
      }
    },
  };
}
