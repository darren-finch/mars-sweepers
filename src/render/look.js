// The look of the whole game: muted paint, flat facets, worn surfaces and soft light.
// Every model colour passes through `tone`, and every solid material through `surface`,
// so the art direction can be changed here without touching a single model.
import * as T from 'three';

/* ---------- Paint ---------- */

// The colours the models are written in, and what they look like on Mars.
const PAINT = new Map([
  [0xf4efe9, 0xd3c6b5], // Cream shell.
  [0xffffff, 0xe6dccf],
  [0x2f8fe0, 0x32658f], // BCI blue.
  [0xc9532a, 0x9c4530], // Rust.
  [0xf2b632, 0xc48f3a], // Caution yellow.
  [0x33272e, 0x3b3639], // Rubber and vents.
  [0x9aa0ab, 0x8d9096], // Bare steel.
  [0x989fab, 0x8d9096],
  [0x565b6b, 0x57545a], // Decks.
  [0x183949, 0x14222c], // Window glass.
  [0x18303f, 0x14222c],
  [0x57c9d3, 0x4f9ba1],
]);
const METALS = new Set([
  0x9aa0ab, 0x989fab, 0x565b6b, 0xb0c5d8, 0xcad6e5, 0x8d9096, 0x69788b, 0x68617d, 0xa29ca8, 0x8c8a8c,
]);
const GLASS = new Set([0x183949, 0x18303f, 0x71e0eb]);
const RUBBER = new Set([0x33272e, 0x3b3639]);
const COPPER = new Set([0xe97c39, 0xffac51]);

export function tone(hex) {
  const known = PAINT.get(hex);
  if (known !== undefined) return known;
  const rgb = [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
  const grey = 0.3 * rgb[0] + 0.59 * rgb[1] + 0.11 * rgb[2];
  // Everything else loses a quarter of its colour and the very top of its brightness.
  const [r, g, b] = rgb.map(v => Math.round((v + (grey - v) * 0.24) * 0.93));
  return (r << 16) | (g << 8) | b;
}

// How a paint reflects light, unless a model says otherwise.
export const finish = hex =>
  METALS.has(hex)
    ? { metalness: 0.88, roughness: 0.28 }
    : COPPER.has(hex)
      ? { metalness: 0.8, roughness: 0.34 }
      : GLASS.has(hex)
        ? { metalness: 0.08, roughness: 0.08 }
        : RUBBER.has(hex)
          ? { metalness: 0, roughness: 0.94 }
          : { metalness: 0.04, roughness: 0.58 };

/* ---------- Surfaces ---------- */

let grain; // A tileable noise picture. Set by renderer.js, which draws it.
export const setGrain = texture => (grain = texture);

// Hand-painted unevenness, small chips, and Mars settling on whatever stands on it.
// The pattern is fixed to the model, so it never swims.
const lit = new Set();
export function surface(material, { dust = 0, painted = false } = {}) {
  material.flatShading = true;
  material.envMapIntensity = AMBIENT;
  lit.add(material);
  material.addEventListener('dispose', () => lit.delete(material));
  material.onBeforeCompile = shader => {
    shader.uniforms.grain = { value: grain };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 made; varying vec3 face;
        ${painted ? 'attribute vec3 glow; varying vec3 lamps;' : ''}`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        made=position; face=normal;
        ${painted ? 'lamps=glow;' : ''}`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 made; varying vec3 face;
        ${painted ? 'varying vec3 lamps;' : ''}
        uniform sampler2D grain;
        float worn(vec3 w,vec3 p) {
          return dot(w,vec3(texture2D(grain,p.yz).r,texture2D(grain,p.xz).r,texture2D(grain,p.xy).r));
        }
        // Large metal faces used to show the same blot every metre. Warp the grain
        // and mix sizes that never line up, so the worn patches wander.
        float blot(vec3 w,vec3 p) {
          float warp=worn(w,p*.041+1.9);
          vec3 q=p+(warp-.5)*2.8;
          vec3 r=vec3(q.x*.71-q.z*.70,q.y*.97+q.x*.11,q.x*.70+q.z*.71);
          vec3 s=vec3(q.z*.83+q.x*.19,q.y*.91-q.z*.07,-q.x*.83+q.z*.56);
          float a=worn(w,q*.173+1.7);
          float b=worn(w,r*.097+8.1);
          float c=worn(w,s*.061+4.6);
          float d=worn(w,q*.029+11.2);
          return a*.27+b*.26+c*.25+d*.22;
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 side=pow(abs(normalize(face)),vec3(4.));
        side/=side.x+side.y+side.z;
        float wash=worn(side,made*.13),scuff=blot(side,made);
        // Seams between panels: courses of plates, some of them split.
        vec2 sheet=side.y>.5 ? made.xz : side.x>.5 ? made.zy : made.xy;
        vec2 fine=fwidth(sheet);
        float course=floor(sheet.y/1.18+.31);
        float odd=fract(sin(course*12.9898+floor(sheet.x/2.3+course*.37)*78.233)*43758.5453);
        vec2 gap=vec2(abs(fract(sheet.x/2.3+course*.37)-.5)-.5,abs(fract(sheet.y/1.18+.31)-.5)-.5)*vec2(-2.3,-1.18);
        vec2 seams=1.-smoothstep(vec2(.004),vec2(.009)+fine*1.2,gap);
        float seam=max(seams.y*step(.3,fract(odd*7.13)),seams.x*step(.5,odd))*(1.-smoothstep(.012,.05,max(fine.x,fine.y)));
        // Classify in display colour. Linear RGB makes a pale iron plate look too
        // colourful, so it would otherwise stay as dull as painted cream.
        vec3 paint=pow(max(diffuseColor.rgb,vec3(1e-5)),vec3(.4545));
        float high=max(max(paint.r,paint.g),paint.b);
        float low=min(min(paint.r,paint.g),paint.b);
        float sat=(high-low)/max(high,.001);
        float cool=smoothstep(-.04,.02,paint.b-paint.r);
        float steel=(1.-smoothstep(.12,.32,sat))*smoothstep(.16,.3,high)*cool*(1.-smoothstep(.88,.96,high));
        float copper=smoothstep(.62,.74,paint.r)*smoothstep(.16,.28,paint.r-paint.g)*(1.-steel);
        float glass=smoothstep(.55,.7,paint.g)*smoothstep(.18,.32,paint.g-paint.r)*(1.-steel);
        float metal=max(steel,copper);
        diffuseColor.rgb*=(.9+.2*wash)*(1.-.07*smoothstep(.55,.7,scuff))*(.965+.07*odd);
        diffuseColor.rgb*=1.-.34*seam;
        ${
          dust
            ? `float settled=smoothstep(.2,.62,scuff+.55*(1.-made.y/.5)-.35)*(1.-smoothstep(.1,.62,made.y))*.55
          +.1*smoothstep(.55,.95,face.y)*smoothstep(.4,.7,wash);
        settled*=${dust.toFixed(2)};
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.27,.115,.06),settled);
        metal*=1.-settled;`
            : 'const float settled=0.;'
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float roughMetal=mix(.2,.56,smoothstep(.32,.78,scuff));
        roughnessFactor=mix(roughnessFactor,roughMetal,metal);
        roughnessFactor=mix(roughnessFactor,.1,glass);
        roughnessFactor=clamp(roughnessFactor+(scuff-.5)*.22+settled*.5,.06,1.);`,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        metalnessFactor=mix(mix(metalnessFactor,.9,metal),.08,glass)*(1.-settled);`,
      );
    if (painted)
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        'totalEmissiveRadiance+=lamps;',
      );
  };
  material.customProgramCacheKey = () => `surface-${dust}-${painted}-blot2`;
  return material;
}

// The same paint with dust on its boots, for things that live outdoors.
const outdoors = new Map();
export function weathered(material, dust = 1) {
  if (!material.isMeshStandardMaterial || material.transparent || material.emissiveIntensity > 1.01)
    return material;
  const key = `${material.uuid}:${dust}`;
  if (!outdoors.has(key)) outdoors.set(key, surface(material.clone(), { dust }));
  return outdoors.get(key);
}
export function weatherModel(model, dust) {
  model.traverse(part => {
    if (part.isMesh && !Array.isArray(part.material)) part.material = weathered(part.material, dust);
  });
  return model;
}

/* ---------- Light ---------- */

const AMBIENT = 0.78;
let ambient = 1;
// Reflections come from a still picture of the sky, so they have to dim with it.
export function dimReflections(share) {
  if (Math.abs(share - ambient) < 0.02) return;
  ambient = share;
  for (const material of lit) material.envMapIntensity = AMBIENT * share;
}

// A tiny Mars to reflect: rusty ground, a pale horizon, and a soft window of light.
export function skyReflection(ren) {
  const scene = new T.Scene();
  const dome = new T.Mesh(
    new T.SphereGeometry(10, 24, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      vertexShader: `varying vec3 d; void main() { d=normalize(position);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec3 d; void main() {
        vec3 n=normalize(d);
        vec3 c=n.y<0. ? mix(vec3(.52,.26,.15),vec3(.2,.09,.055),min(1.,-n.y*1.6))
          : mix(vec3(1.05,.72,.5),vec3(.62,.44,.36),pow(n.y,.5));
        c+=vec3(2.6,2.1,1.6)*smoothstep(.86,.97,dot(n,normalize(vec3(-.55,.6,.45))));
        gl_FragColor=vec4(c,1.); }`,
    }),
  );
  scene.add(dome);
  const maker = new T.PMREMGenerator(ren);
  const { texture } = maker.fromScene(scene, 0.05);
  maker.dispose();
  dome.geometry.dispose();
  dome.material.dispose();
  return texture;
}

// Film-like highlights that keep their hue, with a little contrast put back.
T.ShaderChunk.tonemapping_pars_fragment = T.ShaderChunk.tonemapping_pars_fragment.replace(
  'vec3 CustomToneMapping( vec3 color ) { return color; }',
  `vec3 CustomToneMapping( vec3 color ) {
    vec3 c=pow(max(AgXToneMapping(color),0.),vec3(1./2.2));
    c=clamp((c-.46)*1.2+.46,0.,1.);
    float grey=dot(c,vec3(.2126,.7152,.0722));
    c=clamp(mix(vec3(grey),c,1.02),0.,1.);
    return pow(c,vec3(2.2));
  }`,
);
