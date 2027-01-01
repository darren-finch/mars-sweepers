// Moving textures for the rarest skins. Each one is a little drawing program that runs on
// the graphics card, over the paint the skin already has. It knows:
//   p     how far through the loop it is, from 0 to 1. Whole numbers of turns repeat cleanly.
//   body  the place on a contractor who stands still, in metres, with the feet at 0
//   limb  the same place measured from the joint it hangs on
//   zone  which drawing this corner belongs to, or 0 for none
// It changes diffuseColor, and adds light of its own to `extra`.
//
// `zones` says where: the body parts, the paints to cover, and the number of the drawing.
// `lights` is the paint of lamps round the cuffs in first person, which are drawing 5.
import * as T from 'three';
import { tone } from '../look.js';
import { finished } from './finish.js';
import { LOOP, STILL } from './motion.js';

const { abs } = Math;
const GOLD = 0xf0a83a;
const LINEN = 0xfdf4e6;
const LIMBS = ['thigh', 'shin', 'upperArm', 'foreArm'];
const SUIT = ['torso', 'hips', ...LIMBS];

// A paint as it comes out on the model.
const c = hex => {
  const { r, g, b } = new T.Color(tone(hex));
  return `vec3(${r.toFixed(4)}, ${g.toFixed(4)}, ${b.toFixed(4)})`;
};

const TOOLS = `
  uniform float p;
  varying vec3 body, limb;
  varying float zone;
  const float TAU = 6.2831853;
  bool is(float n) { return abs(zone - n) < .25; }
  float turnOf(vec3 v) { return atan(v.x, v.z) / TAU; }
  float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
  float hash(vec2 v) { return fract(sin(dot(v, vec2(12.9898, 78.233))) * 43758.5453); }
  float hash(vec3 v) { return fract(sin(dot(v, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
  float cloudy(vec3 x) {
    vec3 i = floor(x), f = fract(x);
    f = f * f * (3. - 2. * f);
    vec2 o = vec2(0., 1.);
    return mix(
      mix(mix(hash(i), hash(i + o.yxx), f.x), mix(hash(i + o.xyx), hash(i + o.yyx), f.x), f.y),
      mix(mix(hash(i + o.xxy), hash(i + o.yxy), f.x), mix(hash(i + o.xyy), hash(i + o.yyy), f.x), f.y),
      f.z);
  }
  // The middle of the nearest hexagon, and the way to it from here.
  vec4 hexagon(vec2 q) {
    vec2 s = vec2(1., 1.7320508);
    vec4 k = floor(vec4(q, q - vec2(.5, .8660254)) / s.xyxy) + .5;
    vec4 h = vec4(q - k.xy * s, q - vec2(.5, .8660254) - k.zw * s);
    return dot(h.xy, h.xy) < dot(h.zw, h.zw) ? vec4(h.xy, k.xy) : vec4(h.zw, k.zw + .5);
  }`;

export const TEXTURES = {
  // Toothpaste winds up the arms and legs.
  toothpaste: {
    zones: [[LIMBS, [0x8fe0c4, 0x2a78bd], 1]],
    draw: `
      if (is(1.)) {
        float k = fract(limb.y / .145 + turnOf(limb) - p * 3.);
        diffuseColor.rgb = k > .35 && k < .5 ? ${c(0x2a78bd)} : k > .85 ? ${c(0x34a893)} : ${c(LINEN)};
      }`,
  },

  // Raindrops with wet trails, and a flash when the cloud overhead lets go.
  rain: {
    zones: [[['torso', 'hips', 'upperArm', 'foreArm', 'head'], [0xffc41e], 1]],
    draw: `
      if (is(1.)) {
        float around = turnOf(limb), lanes = body.y > 1.4 ? 34. : 26.;
        for (float row = 0.; row < 2.; row++) {
          float u = around * lanes + row * .5;
          float x = fract(u) - .5, r = hash(mod(floor(u), lanes) + row * 91. + 3.);
          if (r < .25) continue;
          float y = fract(body.y * 1.5 + r + p * (2. + floor(r * 3.)));
          float wide = .3 * (.6 + .5 * r);
          float trail = step(.05, y) * (1. - smoothstep(.05, .4, y)) * step(abs(x), wide * .45 * (1. - y));
          diffuseColor.rgb = mix(diffuseColor.rgb, ${c(0x9a6a10)}, trail * .75);
          if (length(vec2(x / wide, (y - .05) / .035)) < 1.) {
            diffuseColor.rgb = ${c(0xd6efff)};
            extra += vec3(.12, .2, .28);
          }
        }
        float flash = step(.46, p) * step(p, .49) + step(.52, p) * step(p, .55);
        extra += flash * .25 * max(0., body.y - .9) * vec3(.7, .85, 1.);
      }`,
  },

  // A whole Martian day climbs the suit, and the stars come out where it is night.
  day: {
    zones: [[[...SUIT, 'head'], [0x6a5fae], 1]],
    draw: `
      if (is(1.)) {
        vec3 hours[8];
        hours[0] = ${c(0x23284f)};
        hours[1] = ${c(0x32386e)};
        hours[2] = ${c(0x4c4c96)};
        hours[3] = ${c(0x7f63ae)};
        hours[4] = ${c(0xc27a98)};
        hours[5] = ${c(0xf0a878)};
        hours[6] = ${c(0xf08a4c)};
        hours[7] = ${c(0x6a4a80)};
        float hour = mod((1.72 - body.y) * 3.9 + p * 8., 8.);
        int now = int(floor(hour)), next = int(mod(float(now) + 1., 8.));
        diffuseColor.rgb = mix(hours[now], hours[next], smoothstep(.8, 1., fract(hour)));
        float night = 1. - smoothstep(1.8, 3.3, hour) + smoothstep(7.5, 8., hour);
        bool wide = body.y > 1.38 || (abs(body.x) < .2 && body.y > .8);
        vec2 grid = vec2(turnOf(limb) * (wide ? 24. : 12.), body.y * 18.), id = floor(grid);
        float r = hash(id);
        vec2 from = fract(grid) - .5 - .5 * (vec2(hash(id + 7.), hash(id + 13.)) - .5);
        float twinkle = .5 + .5 * sin(TAU * (p * (2. + floor(r * 4.)) + r * 9.));
        if (r > .45 && length(from) < .08 + .11 * twinkle * r) {
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.9, .95, 1.), night);
          extra += night * twinkle * vec3(.9, 1., 1.2);
        }
      }`,
  },

  // Water surges down the hose, and light sweeps over the reflective tape.
  surge: {
    zones: [
      [['torso'], [0xe6d6a4, 0xd8c48a], 2],
      [SUIT, [0xe8e04a], 3],
    ],
    lights: 0x3fa4ff,
    draw: `
      if (is(2.)) {
        float along = (.235 - turnOf(limb)) / .44;
        if (fract(along * 7. - p * 6.) < .28) diffuseColor.rgb = ${c(0xb8262a)};
        float water = smoothstep(.55, 1., fract(along * 2. - p * 4.));
        diffuseColor.rgb = mix(diffuseColor.rgb, ${c(0x4fa8ea)}, water * .8);
        extra += water * vec3(.05, .25, .5);
      }
      if (is(3.)) {
        float beam = body.y + body.x * .5 - (fract(p * 2.) * 3.2 - .6);
        extra += (1. - smoothstep(0., .16, abs(beam))) * vec3(1.5, 1.45, .7);
      }
      if (is(5.)) {
        float lamp = floor(turnOf(limb) * 8. + .5) / 8.;
        extra += ${c(0x3fa4ff)} * 1.9 * (.14 + .86 * max(0., 1. - fract(p * 3. - lamp) * 2.4));
      }`,
  },

  // The helmet is a planet with a dust storm crossing it. The belt has yellow chevrons.
  planet: {
    zones: [
      [['head'], [0xc4683c], 1],
      [['torso'], [0x2f2a2c], 3],
    ],
    draw: `
      if (is(1.)) {
        vec3 d = normalize(limb - vec3(0., .18, 0.));
        float a = TAU * p;
        vec3 land = vec3(d.x * cos(a) - d.z * sin(a), d.y, d.x * sin(a) + d.z * cos(a));
        float n = floor((cloudy(land * 2.6 + 4.) * .62 + cloudy(land * 6. + 9.) * .38) * 9.) / 9.;
        diffuseColor.rgb = n < .36 ? ${c(0x7a3a28)} : n < .46 ? ${c(0xa9502e)}
          : n < .57 ? ${c(0xc4683c)} : ${c(0xe09a62)};
        vec3 sky = vec3(d.x * cos(a * 2.) - d.z * sin(a * 2.), d.y, d.x * sin(a * 2.) + d.z * cos(a * 2.));
        float round = atan(sky.x, sky.z);
        vec2 eye = vec2(round * .9, (sky.y - .5) * 1.5);
        float away = length(eye + vec2(0., .12 * sin(round * 3.)));
        if (away < .5 + .08 * cloudy(sky * 9.))
          diffuseColor.rgb = fract(atan(eye.y, eye.x) / TAU * 3. + away * 3.2) < .5 ? ${c(0xf3d9b0)} : ${c(0xdcae7c)};
      }
      if (is(3.)) {
        float along = (.21 - turnOf(limb)) / .42;
        float k = fract(along * 9. - p * 6. + abs(body.y - (1.32 - .35 * along)) * 9.);
        diffuseColor.rgb = k < .3 ? ${c(0xf0b52f)} : ${c(0x2f2a2c)};
      }`,
  },

  // Dust creeps up the trousers. Then it is swept off, and they shine for a moment.
  creep: {
    zones: [[['hips', 'thigh', 'shin'], [0x4c6b3c, 0x5d3f2b], 1]],
    draw: `
      if (is(1.)) {
        float ragged = cloudy(body * vec3(22., 16., 22.)) * .16 + cloudy(body * 60.) * .05 - .1;
        float top = .08 + .78 * smoothstep(0., .55, p) + ragged;
        float wipe = .95 - 1.05 * smoothstep(.62, .9, p);
        if (body.y < top && body.y < wipe)
          diffuseColor.rgb = cloudy(body * 34.) < .45 ? ${c(0xb26f47)} : ${c(0xcb8a60)};
        if (p > .62 && p < .9 && abs(body.y - wipe) < .014) {
          diffuseColor.rgb = vec3(1.);
          extra += vec3(1.1, 1.05, .8);
        }
        float above = body.y - wipe;
        if (p > .62 && above > 0. && above < .16) extra += vec3(.16, .17, .1) * (1. - above / .16);
      }`,
  },

  // Chevrons march down the sash. Dust settles on the brim behind the robots.
  parade: {
    zones: [
      [['torso'], [0xc9532a], 3],
      [['head'], [0xbe7b52], 4],
    ],
    draw: `
      if (is(3.) && body.y < 1.34) {
        float along = (.2 - turnOf(limb)) / .415;
        float k = fract(along * 9. - p * 4. + abs(body.y - (1.325 - .355 * along)) * 7.);
        if (k < .24) diffuseColor.rgb = ${c(0xf6d27a)};
        else if (k < .32) diffuseColor.rgb = ${c(0x7d2c14)};
      }
      if (is(4.)) {
        float since = fract((p - atan(-limb.z, limb.x) / TAU) * 2.);
        if (since < .3 || cloudy(limb * 70.) > (since - .3) * 2.4) discard;
        diffuseColor.rgb = cloudy(limb * 90.) < .5 ? ${c(0xb26f47)} : ${c(0xcb8a60)};
      }`,
  },

  // Regions of the coat turn gold one at a time. At the end the whole thing flashes.
  regions: {
    zones: [
      [['torso', 'hips'], [0x234a34], 1],
      [['upperArm', 'foreArm'], [0x234a34], 1.5],
      [[...SUIT, 'head'], [GOLD], 2],
    ],
    draw: `
      if (is(1.) || is(1.5)) {
        float around = is(1.) ? 18. : 8., wide = .07;
        vec4 h = hexagon(vec2(turnOf(limb) * around, body.y / wide));
        vec2 id = vec2(mod(h.z, around), h.w);
        float turn = hash(id + .5) * .25 + .55 * clamp((id.y * 1.7320508 * wide - .62) / .8, 0., 1.);
        vec2 q = abs(h.xy);
        float edge = max(dot(q, vec2(.5, .8660254)), q.x), age = p - turn - .03;
        if (age > 0. && p < .95) {
          if (edge < .43) {
            diffuseColor.rgb = mix(${c(0x2f6b49)}, ${c(GOLD)}, max(0., 1. - age * 7.) * .9);
            extra += max(0., 1. - age * 9.) * vec3(.7, .42, .1);
          } else diffuseColor.rgb = ${c(0xd9982f)};
        }
        if (p > .86 && p < .95) extra += sin((p - .86) / .09 * 3.14159) * vec3(.5, .24, .02);
      }
      if (is(2.)) {
        float shine = abs(fract(body.y * .55 + body.x * .35 - p * 2.) - .5);
        extra += (1. - smoothstep(0., .07, shine)) * vec3(1.1, .85, .4);
      }`,
  },

  // The engines heat the suit from the boots up. The nose cone is a turning spiral.
  launch: {
    zones: [
      [[...SUIT, 'head'], [0xffc040], 1],
      [['shin'], [0xb8492a], 1],
      [['head'], [0xb8492a], 4],
    ],
    draw: `
      if (is(1.)) {
        float burn = .5 + .5 * sin(TAU * p - 1.57);
        float flicker = cloudy(vec3(body.x * 14., body.y * 7. - p * 18., body.z * 14.)) * .5
          + .5 * cloudy(vec3(body.x * 30., body.y * 15. - p * 36., body.z * 30.));
        float k = body.y / (.1 + .62 * burn) + (flicker - .5) * .9;
        if (k < .3) {
          diffuseColor.rgb = ${c(0xffe08a)};
          extra += vec3(1.3, .8, .25);
        } else if (k < .7) {
          diffuseColor.rgb = ${c(0xff8a2a)};
          extra += vec3(1.1, .32, .04);
        } else if (k < 1.) {
          diffuseColor.rgb = ${c(0xc43a1a)};
          extra += vec3(.35, .05, 0.);
        } else {
          float shine = abs(fract(body.y * .8 - p * 3. + body.x * .25) - .5);
          extra += (1. - smoothstep(0., .06, shine)) * vec3(.9, .6, .2);
        }
      }
      if (is(4.))
        diffuseColor.rgb = fract(turnOf(limb) * 2. + limb.y * 5. - p * 3.) < .5 ? ${c(0xb8492a)} : ${c(LINEN)};`,
  },

  // Gold climbs the pinstripes, and the lights of an office cross the visor.
  pinstripes: {
    zones: [
      [SUIT, [0x34363f], 1],
      [['head'], [0xffa41c], 2],
    ],
    draw: `
      if (is(1.)) {
        vec3 way = abs(face);
        float u = (way.x > way.y ? limb.z : body.x) / .039;
        float x = abs(fract(u) - .5) * .039, r = hash(floor(u) + 40.);
        float k = fract(body.y * .9 - p * (2. + floor(r * 2.)) + r);
        if (x < .0026) {
          diffuseColor.rgb = k < .72 ? ${c(0xb8b0a4)} : ${c(0xffc95a)};
          extra += smoothstep(.72, 1., k) * vec3(1.8, 1.1, .3);
        } else if (x < .006 && k > .94) {
          diffuseColor.rgb = ${c(0xffe08a)};
          extra += vec3(1.6, 1., .3);
        }
      }
      if (is(2.)) {
        float q = fract((limb.x + limb.y * .35) * 2.2 - p * 2.);
        float light = step(.42, q) * step(q, .6) + step(.66, q) * step(q, .7);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1., .93, .75), light * .75);
        extra += light * vec3(.55, .48, .3);
      }`,
  },

  // Everything a developer sees when it goes wrong: falling code, the wires of the model,
  // the colours of its surfaces, and squares where a texture is missing.
  debug: {
    zones: [
      [[...SUIT, 'head'], [0xc6f01e, 0x3c4a63, 0x9b6a43], 1],
      [['torso', 'thigh'], [0xe9e4d8], 3],
    ],
    draw: `
      if (is(1.)) {
        float wave = p * 4. - body.y / 2.05 * .55;
        float mode = mod(floor(wave), 4.), since = fract(wave);
        vec3 n = normalize(face);
        if (mode < .5) {
          float lanes = abs(limb.x) < .14 && abs(limb.z) < .14 && body.y < 1.35 ? 14. : 30.;
          vec2 grid = vec2(turnOf(limb) * lanes, body.y * 34.);
          vec2 id = vec2(mod(floor(grid.x), lanes), floor(grid.y));
          float speed = 1. + floor(hash(id.x + 3.) * 3.);
          float fall = fract(id.y / 22. + p * speed * 3. + hash(id.x * 7.1));
          vec2 dot5 = floor(fract(grid) * vec2(5., 6.));
          float letter = hash(vec3(dot5, id.x * 3. + id.y * 17. + floor(p * 24. + hash(id) * 9.)));
          float on = step(.45, letter) * step(.5, dot5.x) * step(.5, dot5.y);
          diffuseColor.rgb = vec3(.004, .02, .012);
          extra += on * (pow(1. - fall, 2.2) * vec3(.12, 1.9, .55) + step(fall, .05) * vec3(1.6, 2., 1.7));
        } else if (mode < 1.5) {
          vec3 k = body * 18., w = abs(fract(k) - .5), fine = fwidth(k), way = abs(n);
          vec3 wire = step(.5 - fine * 1.1, w) * vec3(step(way.x, .8), 1., step(way.y, .8));
          float g = max(wire.x, max(wire.y, wire.z));
          float charge = pow(.5 + .5 * sin(TAU * (body.y * 2.2 + hash(floor(k.x) + floor(k.z) * 5.) - p * 6.)), 6.);
          diffuseColor.rgb = vec3(.008, .01, .05);
          extra += g * (vec3(.05, .75, 1.5) + charge * vec3(2.2, .1, 1.6));
          extra += step(.965, hash(floor(k) + floor(p * 12.))) * (1. - g) * vec3(1., .05, .8);
        } else if (mode < 2.5) {
          float flow = cloudy(body * 4.5 - vec3(0., p * 6., 0.)) + .5 * cloudy(body * 9. + vec3(p * 6., 0., 0.));
          float h = (flow * 1.15 + dot(n, vec3(.22, .13, .3)) + body.y * .35 - p * 2.) * 14.;
          vec3 rainbow = .5 + .5 * cos(TAU * (floor(h) / 14. + vec3(0., .33, .67)));
          rainbow = rainbow * rainbow * (3. - 2. * rainbow);
          diffuseColor.rgb = rainbow * .35;
          extra += rainbow * vec3(1.05, .8, 1.3) * (.75 + .5 * step(.9, fract(h)));
        } else if (hash(floor(body * vec3(7., 6., 7.) + .5) + floor(p * 18.) * 1.7) > .95) {
          vec3 q = floor(body * 34.);
          float k = mod(q.x + q.y + q.z, 2.);
          diffuseColor.rgb = k < .5 ? vec3(.75, 0., .62) : vec3(.015);
          extra += (1. - k) * vec3(.5, 0., .4);
        }
        if (since < .035) {
          diffuseColor.rgb = vec3(1.);
          extra += vec3(1.8, 2.2, 2.4);
        } else if (since < .16) extra += (1. - since / .16) * vec3(.3, .55, .7);
      }
      if (is(3.)) {
        float k = fract((body.x + body.y) * 9. - p * 6.);
        diffuseColor.rgb = k < .5 ? ${c(0xe9e4d8)} : ${c(0x2a2528)};
        extra += step(k, .5) * vec3(.25, .24, .2);
      }`,
  },
};

/* ---------- On the model ---------- */

const made = new Map();

// Which drawing a corner belongs to, by the paint it has.
export function paintAt(color, i, zones) {
  const [r, g, b] = [color.getX(i), color.getY(i), color.getZ(i)];
  const same = paint => abs(r - paint.r) + abs(g - paint.g) + abs(b - paint.b) < 0.004;
  return zones.find(({ paints }) => paints.some(same))?.zone ?? 0;
}
const zonesOf = name =>
  TEXTURES[name].zones.map(([joints, paints, zone]) => ({
    joints,
    zone,
    paints: paints.map(hex => new T.Color(tone(hex))),
  }));

// One clock for everybody who wears the skin, so that they all show the same picture.
const clocks = new Map();
function clockOf(name) {
  if (!clocks.has(name)) clocks.set(name, { value: STILL / LOOP });
  return clocks.get(name);
}
export function setClock(name, time) {
  clockOf(name).value = (time / LOOP) % 1;
}

// One material for everybody who wears the skin. Hands on a tool lie at any angle, so they
// bring the way their sleeve would face on a contractor who stands still.
function materialFor(name, finish, onTool = false) {
  const key = `${name}:${finish}:${onTool}`;
  if (made.has(key)) return made.get(key);
  const clock = clockOf(name);
  const material = finished(finish);
  const plain = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    plain(shader, renderer);
    shader.uniforms.p = clock;
    shader.vertexShader = shader.vertexShader
      .replace(
        'void main() {',
        `attribute vec3 bodyAt, limbAt;
        attribute float zoneAt;
        varying vec3 body, limb;
        varying float zone;
        void main() {
          body = bodyAt;
          limb = limbAt;
          zone = zoneAt;`,
      )
      // Wear stays where it is on a loose part, instead of sliding over it.
      .replace('made=position;', 'made=limbAt;');
    if (onTool)
      shader.vertexShader = shader.vertexShader
        .replace('void main() {', 'attribute vec3 faceAt;\nvoid main() {')
        .replace('face=normal;', 'face=faceAt;');
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${TOOLS}\nvoid main() {\nvec3 extra = vec3(0.);`)
      .replace('vec3 side=pow(', `${TEXTURES[name].draw}\nvec3 side=pow(`)
      .replace(
        '#include <lights_physical_fragment>',
        'totalEmissiveRadiance += extra;\n#include <lights_physical_fragment>',
      );
  };
  material.customProgramCacheKey = () => `skin-${name}-${onTool}`;
  made.set(key, material);
  return material;
}

/* For the hands in first person. See hands.js. */

export const handPaint = (name, finish) => materialFor(name, finish, true);
export function handZones(name) {
  const zones = zonesOf(name).filter(({ joints }) => joints.includes('foreArm'));
  const { lights } = TEXTURES[name];
  if (lights) zones.push({ zone: 5, paints: [new T.Color(tone(lights))] });
  return zones;
}

// Puts a moving texture on a finished figure that still stands straight. `covers` says
// whether a joint takes part. Returns a function that sets the time.
export function textured(figure, name, finish, covers = () => true) {
  const material = materialFor(name, finish);
  const zones = zonesOf(name);
  figure.updateMatrixWorld(true);
  const joints = new Map(Object.entries(figure.joints).map(([key, joint]) => [joint, key]));
  const inverse = new T.Matrix4();
  const at = new T.Vector3();
  figure.traverse(mesh => {
    if (!mesh.isMesh || !mesh.material.vertexColors) return;
    let joint = mesh;
    while (!joints.has(joint)) joint = joint.parent;
    const key = joints.get(joint);
    const here = covers(key) ? zones.filter(zone => zone.joints.includes(key.replace(/[LR]$/, ''))) : [];
    inverse.copy(joint.matrixWorld).invert();
    const { position, color } = mesh.geometry.attributes;
    const [body, limb] = [new Float32Array(position.count * 3), new Float32Array(position.count * 3)];
    const drawn = new Float32Array(position.count);
    for (let i = 0; i < position.count; i++) {
      at.fromBufferAttribute(position, i)
        .applyMatrix4(mesh.matrixWorld)
        .toArray(body, i * 3);
      at.applyMatrix4(inverse).toArray(limb, i * 3);
      drawn[i] = paintAt(color, i, here);
    }
    mesh.geometry.setAttribute('bodyAt', new T.BufferAttribute(body, 3));
    mesh.geometry.setAttribute('limbAt', new T.BufferAttribute(limb, 3));
    mesh.geometry.setAttribute('zoneAt', new T.BufferAttribute(drawn, 1));
    mesh.material = material;
  });
  return time => setClock(name, time);
}
