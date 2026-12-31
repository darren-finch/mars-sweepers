// Dust, smoke and frost in the game's own style: faceted puffs with soft edges, drawn in
// one batch. Storms, whirlwinds, rockets and jump jets all use them.
import * as T from 'three';

// See-through where a face turns away from the eye, so a lump of cloud never looks like
// a boulder. `glow` is light that has scattered around inside.
export function cloudMaterial({ opacity = 0.8, glow = 0.3, near = 0 } = {}) {
  const material = new T.MeshLambertMaterial({ transparent: true, depthWrite: false, flatShading: true });
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float fade; varying float seen;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nseen=fade;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float seen;')
      .replace(
        '#include <normal_fragment_begin>',
        `#include <normal_fragment_begin>
        float rim=abs(dot(normal,normalize(vViewPosition)));
        diffuseColor.a*=seen*${opacity.toFixed(2)}*smoothstep(.08,.8,rim);
        // Thin out in front of the eyes instead of cutting off.
        diffuseColor.a*=smoothstep(${(near * 0.3).toFixed(2)},${(near + 0.6).toFixed(2)},length(vViewPosition));
        totalEmissiveRadiance+=diffuseColor.rgb*${glow.toFixed(2)};`,
      );
  };
  material.customProgramCacheKey = () => `cloud-${opacity}-${glow}-${near}`;
  return material;
}

// A pool of puffs. Set each one every frame, or hide it with `set(i, null)`.
export function createPuffs(count, options) {
  const geometry = new T.IcosahedronGeometry(1, 1);
  const fade = new T.InstancedBufferAttribute(new Float32Array(count), 1);
  fade.setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('fade', fade);
  const mesh = new T.InstancedMesh(geometry, cloudMaterial(options), count);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  const piece = new T.Object3D();
  const color = new T.Color();
  return {
    mesh,
    count,
    // `size` is one number or three. `turn` spins it about a slanted axis.
    set(i, at, size = 1, turn = 0, tint = 0xffffff, seen = 1) {
      fade.array[i] = at ? seen : 0;
      if (at) piece.position.set(...at);
      if (Array.isArray(size)) piece.scale.set(...size);
      else piece.scale.setScalar(at ? size : 0);
      if (!at) piece.scale.setScalar(0);
      piece.rotation.set(turn, turn * 0.7 + i, turn * 0.4);
      piece.updateMatrix();
      mesh.setMatrixAt(i, piece.matrix);
      mesh.setColorAt(i, color.set(tint));
    },
    done() {
      mesh.instanceMatrix.needsUpdate = fade.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      mesh.material.dispose();
      mesh.dispose();
    },
  };
}
