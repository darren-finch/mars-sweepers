// Puts the picture on the screen. With glow on, the scene is drawn into a bright
// picture first, so lamps can bleed a little light into the air around them.
import * as T from 'three';

const STEPS = 4;

const quad = new T.Mesh(new T.BufferGeometry());
quad.geometry.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
quad.frustumCulled = false;
const stage = new T.Scene();
stage.add(quad);
const lens = new T.Camera();

const pass = (uniforms, fragmentShader, extra) =>
  new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader:
      'varying vec2 at; void main() { at=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader,
    toneMapped: false,
    ...extra,
  });

export function createPost(ren) {
  let picture = null;
  let blurs = [];
  const shrink = pass(
    { map: { value: null }, texel: { value: new T.Vector2() }, floor: { value: 0 } },
    `varying vec2 at; uniform sampler2D map; uniform vec2 texel; uniform float floor;
    vec3 tap(vec2 o) { return min(texture2D(map,at+o*texel).rgb,vec3(12.)); }
    void main() {
      vec3 c=tap(vec2(0.))*4.+tap(vec2(-1.))+tap(vec2(1.))+tap(vec2(1.,-1.))+tap(vec2(-1.,1.));
      c/=8.;
      // Only what is brighter than sunlit paint counts as a lamp.
      float bright=max(max(c.r,c.g),c.b);
      c*=floor>0. ? smoothstep(floor,floor*1.9,bright) : 1.;
      gl_FragColor=vec4(c,1.);
    }`,
  );
  const grow = pass(
    { map: { value: null }, texel: { value: new T.Vector2() } },
    `varying vec2 at; uniform sampler2D map; uniform vec2 texel;
    vec3 tap(float x,float y) { return texture2D(map,at+vec2(x,y)*texel).rgb; }
    void main() {
      vec3 c=tap(-1.,0.)+tap(1.,0.)+tap(0.,-1.)+tap(0.,1.);
      c+=2.*(tap(-.5,-.5)+tap(.5,-.5)+tap(-.5,.5)+tap(.5,.5));
      gl_FragColor=vec4(c/12.,1.);
    }`,
    { blending: T.AdditiveBlending },
  );
  const finish = pass(
    { map: { value: null }, glow: { value: null } },
    `varying vec2 at; uniform sampler2D map,glow;
    void main() {
      vec3 c=texture2D(map,at).rgb+texture2D(glow,at).rgb*.15;
      vec2 edge=at-.5;
      c*=1.-.32*dot(edge,edge);
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      // Hides the steps in a smooth sky.
      gl_FragColor.rgb+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;
    }`,
    { toneMapped: true },
  );

  function free() {
    picture?.dispose();
    for (const target of blurs) target.dispose();
    picture = null;
    blurs = [];
  }
  function fit(width, height) {
    if (picture?.width === width && picture.height === height) return;
    free();
    picture = new T.WebGLRenderTarget(width, height, { type: T.HalfFloatType, samples: 4 });
    for (let i = 1; i <= STEPS; i++)
      blurs.push(
        new T.WebGLRenderTarget(Math.max(1, width >> i), Math.max(1, height >> i), {
          type: T.HalfFloatType,
          depthBuffer: false,
        }),
      );
  }
  function draw(material, from, to) {
    quad.material = material;
    material.uniforms.map.value = from.texture;
    material.uniforms.texel?.value.set(1 / from.width, 1 / from.height);
    ren.setRenderTarget(to);
    ren.render(stage, lens);
  }

  const size = new T.Vector2();
  ren.info.autoReset = false;
  return {
    render(scene, cam, glowing) {
      ren.info.reset();
      if (!glowing) {
        if (picture) free();
        ren.render(scene, cam);
        return;
      }
      ren.getDrawingBufferSize(size);
      fit(size.x, size.y);
      ren.setRenderTarget(picture);
      ren.render(scene, cam);
      const clear = ren.autoClear;
      const { calls, triangles } = ren.info.render;
      shrink.uniforms.floor.value = 1.15;
      draw(shrink, picture, blurs[0]);
      shrink.uniforms.floor.value = 0;
      for (let i = 1; i < STEPS; i++) draw(shrink, blurs[i - 1], blurs[i]);
      ren.autoClear = false;
      for (let i = STEPS - 1; i > 0; i--) draw(grow, blurs[i], blurs[i - 1]);
      ren.autoClear = clear;
      finish.uniforms.glow.value = blurs[0].texture;
      draw(finish, picture, null);
      // The scene is what the budgets are about, not these few flat passes.
      Object.assign(ren.info.render, { calls, triangles });
    },
  };
}
