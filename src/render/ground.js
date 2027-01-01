import * as T from 'three';
import { BIOMES } from '../data/planet.js';
import { LANDING } from '../data/landing.js';
import { BIOME_EDGE } from '../data/scenery.js';
import { ntex } from './renderer.js';
import { triangle } from '../world/grid.js';
import { bumpGLSL, dustGLSL } from './dust-field.js';

// One tile per icosahedron face. Duplicate only seam texels so an
// orbit fragment can interpolate its three actual lattice neighbours
// even when the low-detail globe skips 15 out of 16 region centres.
export function groundMaterials(world) {
  const tile = world.F + 1,
    width = 5 * tile,
    height = 4 * tile;
  const pixels = new Uint8Array(width * height * 4);
  const texture = new T.DataTexture(pixels, width, height);
  const colors = BIOMES.slice(1).map(b => new T.Color(b.color).toArray());
  const palette = colors.map(rgb => rgb.map(v => Math.round(v * 255)));
  const address = new Uint32Array(world.count);
  const seams = new Map();
  for (let f = 0; f < 20; f++) {
    const base = (f % 5) * tile + Math.floor(f / 5) * tile * width;
    for (let x = 0; x < tile; x++)
      for (let y = 0; y < tile - x; y++) {
        const id = triangle(world, f, x, y);
        const i = 4 * (base + x + y * width),
          c = palette[world.biome[id] - 1];
        pixels[i] = c[0];
        pixels[i + 1] = c[1];
        pixels[i + 2] = c[2];
        pixels[i + 3] = Math.ceil(world.remaining[id] / 257);
        if (address[id]) {
          if (!seams.has(id)) seams.set(id, []);
          seams.get(id).push(i + 3);
        } else address[id] = i + 3;
      }
  }
  texture.needsUpdate = true;
  // 0 until the end is near, then the brightness of whatever is still dusty.
  const last = { value: 0 };
  // Survey lines fade in while the contractor scans.
  const scan = { value: 0 };
  const atlas = `
    uniform sampler2D regions;
    varying vec2 lattice;
    vec4 sampleRegion(vec2 index) {
      return texture2D(regions,(index+0.5)/vec2(${width}.0,${height}.0));
    }`;
  // slab: distant flat regions. field: brushed ground near the player. far: the
  // horizon seen from the ground. globe: the planet model seen from orbit.
  function material(kind, extra) {
    const far = kind === 'far' || kind === 'globe',
      field = kind === 'field',
      globe = kind === 'globe';
    const grain = globe ? world.radius / 74 : 1;
    const scale = n => (n * grain).toFixed(3);
    const mat = new T.MeshStandardMaterial({ roughness: 0.95, side: T.DoubleSide, envMapIntensity: 0 });
    mat.onBeforeCompile = shader => {
      Object.assign(
        shader.uniforms,
        { regions: { value: texture }, grain: { value: ntex }, last, scan },
        extra,
      );
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
        varying vec3 groundPos;
        varying vec4 soil;
        varying float line;
        ${far ? atlas + 'attribute vec2 region;' : 'attribute vec4 tint; attribute float border; attribute vec3 own; varying vec3 plain;'}
        ${globe ? 'attribute float relief; varying float lie;' : ''}
        ${field ? dustGLSL + 'uniform vec3 dustEast,dustNorth; uniform float dustHalf; varying vec2 dustUv; attribute float lift,sunk; varying float deep,hollow;' : ''}
      `,
        )
        .replace(
          '#include <beginnormal_vertex>',
          field ? 'vec3 objectNormal=normalize(position);' : '#include <beginnormal_vertex>',
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
        groundPos=position;
        ${
          far
            ? `
          lattice=region;
          soil=sampleRegion(region);
          transformed+=normal*soil.a*${LANDING.depth};
          line=0.0;
        `
            : `soil=tint;line=border;plain=own;`
        }
        ${globe ? 'lie=relief;' : ''}
        ${
          field
            ? `
          dustUv=vec2(dot(position,dustEast),dot(position,dustNorth))/(2.*dustHalf)+.5;
          deep=lift;
          hollow=sunk*${bumpGLSL};
          transformed+=objectNormal*(dustHeight(dustAt(dustUv))*lift-hollow);
        `
            : ''
        }
      `,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
        varying vec3 groundPos;
        varying vec4 soil;
        varying float line;
        uniform sampler2D grain;
        uniform float last,scan;
        // Flat, uneven facets, as if the ground had been folded from paper. Returns a
        // tilt along the ground and a shade. They stay put on the planet.
        vec2 pick(vec2 p) { return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
        vec3 facet(vec3 p,float size) {
          vec3 a=abs(p);
          vec2 q=(a.x>a.y&&a.x>a.z ? p.yz : a.y>a.z ? p.zx+91. : p.xy+53.)/size;
          vec2 cell=floor(q),f=q-cell,home=vec2(0.);
          float near=9.;
          for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++) {
            vec2 o=vec2(float(i),float(j)),d=o+pick(cell+o)*.92-f;
            float r=dot(d,d);
            if(r<near) { near=r; home=cell+o; }
          }
          return vec3(pick(home+17.)*2.-1.,pick(home+5.).x);
        }
        ${far ? atlas : 'varying vec3 plain;'}
        ${globe ? 'varying float lie;' : ''}
        ${field ? dustGLSL + 'uniform vec3 dustEast,dustNorth; uniform float dustHalf; varying vec2 dustUv; varying float deep,hollow;' : ''}
        float tri(vec3 w,float s) {
          return dot(w,vec3(texture2D(grain,groundPos.yz/s).r,
            texture2D(grain,groundPos.xz/s).r,texture2D(grain,groundPos.xy/s).r));
        }
      `,
        )
        .replace(
          '#include <map_fragment>',
          `
        vec3 gd=normalize(groundPos),tw=pow(abs(gd),vec3(6.));
        tw/=tw.x+tw.y+tw.z;
        float n1=tri(tw,${scale(globe ? 26 : 9)}),n2=tri(tw,${scale(globe ? 7.3 : 1.7)}),n3=tri(tw,${scale(61)});
        vec4 surface=soil;
        ${
          far
            ? `
          vec2 cell=floor(lattice),q=fract(lattice);
          float signStep=1.;
          if(q.x+q.y>1.) { cell+=1.; q=1.-q; signStep=-1.; }
          vec4 s0=sampleRegion(cell),s1=sampleRegion(cell+vec2(signStep,0.)),s2=sampleRegion(cell+vec2(0.,signStep));
          vec3 part=vec3(1.-q.x-q.y,q.x,q.y);
          surface=s0*part.x+s1*part.y+s2*part.z;
          ${
            globe
              ? ''
              : `// Each region keeps its own colour for most of the way out.
          part=pow(max(part,0.),vec3(${BIOME_EDGE.far.toFixed(2)}));
          surface.rgb=(s0.rgb*part.x+s1.rgb*part.y+s2.rgb*part.z)/(part.x+part.y+part.z);`
          }
        `
            : `
          // The colour handed over mixes evenly from the middle to the edge. Hold it back
          // until near the edge, where both sides still agree exactly.
          float out1=clamp(line,0.,1.);
          float wander=(n1-.5)*${BIOME_EDGE.ragged.toFixed(2)}+(n2-.5)*.25;
          float mixed=smoothstep(${BIOME_EDGE.from.toFixed(2)},1.,out1+wander*(1.-out1)*out1*2.);
          surface.rgb=plain+(soil.rgb-plain)*(out1>.001 ? mixed/out1 : 1.);
        `
        }
        ${
          field
            ? `
          // A little grain keeps the smooth edge looking like dust, not paint.
          float spread=dustAt(dustUv)+(n2-.5)*.018;
          surface.a=dustHeight(spread);
          float texel=1.5/float(textureSize(dustMap,0).x);
          vec2 slope=vec2(
            dustHeight(dustAt(dustUv+vec2(texel,0.)))-dustHeight(dustAt(dustUv-vec2(texel,0.))),
            dustHeight(dustAt(dustUv+vec2(0.,texel)))-dustHeight(dustAt(dustUv-vec2(0.,texel)))
          )*deep/(4.*texel*dustHalf);
          float rim=.04+fwidth(surface.a);
          float present=smoothstep(.012,.012+rim,surface.a);
        `
            : `float present=smoothstep(.0,${far ? '.75' : '.09'},surface.a);`
        }
        float range=length(vViewPosition);
        float crisp=${globe ? '0.' : '1.-smoothstep(45.,130.,range)'};
        vec3 fold=crisp>0. ? facet(groundPos,1.9) : vec3(0.,0.,.5);
        vec3 broad=${globe ? 'vec3(0.,0.,.5)' : 'facet(groundPos+31.,6.5)'};
        float shade=.9+.2*(fold.z-.5)*crisp+.16*(broad.z-.5);
        vec3 dusty=surface.rgb*(shade-.04+.16*n1+.04*n2)*mix(.74,1.04,smoothstep(.1,.85,surface.a));
        float vein=(1.-smoothstep(.0,.02,abs(n1-.5)))*smoothstep(.42,.62,n3);
        vec3 clean=mix(vec3(.105,.095,.1),vec3(.17,.155,.16),n3*.6+n2*.4)*(shade+.12)+vein*vec3(.09,.115,.13);
        ${
          field
            ? `
          // Wind combs shallow ridges into the powder. Keep the pattern in
          // planet coordinates so it never swims as the local mesh moves.
          float phase=dot(groundPos,vec3(7.4,19.2,-11.6))+n1*8.+n3*13.;
          float closeUp=(1.-smoothstep(4.,17.,range))*(1.-smoothstep(.7,2.,fwidth(phase)));
          float ridges=sin(phase+n2*.45)*smoothstep(.23,.72,n1);
          dusty*=1.+closeUp*(.045*ridges+.08*(n2-.5));
          clean+=vec3(.04,.05,.065)*smoothstep(.82,.94,n2)*closeUp;
        `
            : ''
        }
        float band=smoothstep(.97-fwidth(line),.99,line)*(1.-smoothstep(22.,65.,range));
        clean=mix(clean,vec3(.1,.34,.6),band*.85*scan);
        dusty=mix(dusty,vec3(.16,.42,.66),band*.7*scan);
        ${field ? 'clean*=1.-.45*smoothstep(-.02,.13,spread);' : ''}
        ${globe ? 'float low=smoothstep(-1.,.9,lie); dusty*=mix(.5,1.22,low); clean*=mix(.6,1.5,low);' : ''}
        diffuseColor.rgb=mix(clean,dusty,present);
        ${field ? '// Less sky reaches the bottom of a hollow, and the wind keeps the ridges pale.\n        diffuseColor.rgb*=1.1-.42*smoothstep(.05,.85,hollow);' : ''}
        vec3 east=normalize(cross(abs(gd.y)>.99 ? vec3(0.,0.,1.) : vec3(0.,1.,0.),gd)),up2=cross(gd,east);
        vec3 lean=(east*(fold.x*.15*crisp+broad.x*.09)+up2*(fold.y*.15*crisp+broad.y*.09))*mix(.55,1.,present);
        float bump=n2*${scale(globe ? 0.12 : 0.02)}*present${field ? '/(1.+9.*dot(slope,slope))' : ''};
      `,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `totalEmissiveRadiance+=vec3(.12,.42,.8)*band*scan*.55;
          totalEmissiveRadiance+=vec3(1.,.52,.14)*last*present*${field ? '.16' : globe ? '.75' : '.3'};`,
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.66+n2*.2,.97,present);')
        .replace(
          '#include <normal_fragment_maps>',
          `
          ${field ? 'normal=normalize(normal-mat3(viewMatrix)*(dustEast*slope.x+dustNorth*slope.y)*present);' : ''}
          ${
            field
              ? `vec3 shape=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
          normal=normalize(mix(normal,shape*sign(dot(shape,normal)),mix(.9,.4*present,smoothstep(.01,.2,dot(slope,slope)))));`
              : ''
          }
          normal=normalize(normal+mat3(viewMatrix)*lean);
          vec3 sx=dFdx(vViewPosition),sy=dFdy(vViewPosition);
          vec3 r1=cross(sy,normal),r2=cross(normal,sx);
          float det=dot(sx,r1);
          vec3 gradient=sign(det)*(dFdx(bump)*r1+dFdy(bump)*r2);
          normal=normalize(mix(normal,normalize(abs(det)*normal+gradient),${globe ? '.8' : '1.-smoothstep(20.,55.,range)'}));
        `,
        );
    };
    mat.customProgramCacheKey = () => `${kind}-${tile}`;
    return mat;
  }
  const near = material('slab'),
    far = material('far'),
    globe = material('globe');
  let field;
  return {
    near,
    far,
    globe,
    field: uniforms => (field ??= material('field', uniforms)),
    palette: colors,
    last,
    scan,
    refresh(ids) {
      for (const id of ids) {
        const amount = Math.ceil(world.remaining[id] / 257);
        pixels[address[id]] = amount;
        if (seams.has(id)) for (const i of seams.get(id)) pixels[i] = amount;
      }
      texture.needsUpdate = true;
    },
    dispose() {
      near.dispose();
      far.dispose();
      globe.dispose();
      field?.dispose();
      texture.dispose();
    },
  };
}
