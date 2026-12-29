import test from 'node:test';
import assert from 'node:assert/strict';
import { PLANETS } from '../src/data/planet.js';
import { triangle } from '../src/world/grid.js';
import { regionOverlay } from '../src/render/region-overlay.js';

for (const { name, F } of PLANETS) {
  test(`${name} orbit maps every region, including both sides of seams and the poles`, () => {
    const count = 10 * F * F + 2;
    const remaining = new Uint16Array(count).fill(65535);
    const world = { F, count, remaining };
    const overlay = regionOverlay(world);
    const texture = overlay.material.uniforms.statusMap.value;
    const { data, width } = texture.image;
    const tile = F + 1;
    function check() {
      for (let f = 0; f < 20; f++) {
        const base = ((f % 5) + Math.floor(f / 5) * width) * tile;
        for (let i = 0; i <= F; i++)
          for (let j = 0; i + j <= F; j++) {
            const dust = remaining[triangle(world, f, i, j)];
            assert.equal(data[base + i + j * width], dust === 0 ? 0 : dust === 65535 ? 255 : 128);
          }
      }
    }
    check();
    const ids = [0, 11, 12, triangle(world, 16, 4, 5), count - 1];
    for (const amount of [65534, 12000, 0, 65535]) {
      const version = texture.version;
      for (const id of ids) remaining[id] = amount;
      overlay.refresh(ids);
      check();
      // More sweeping in an already partial region doesn't upload the map again.
      assert.equal(texture.version, version + Number(amount !== 12000));
    }
    overlay.dispose();
  });
}
