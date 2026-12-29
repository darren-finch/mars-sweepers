import * as T from 'three';
import { DUST } from '../data/factory.js';
import { BLUE, DARK, GLOW, RUST, STEEL, WHITE, YEL, box, cyl, mk } from './models.js';

// Cargo is made at its resting height: local Y=0 touches the tread, +Z is
// travel. These are kit parts for baking, never individual scene objects.
const dustPaint = [null, 0xe55828, 0xa73b23, 0x534b68, 0xf7ba52, 0x84dcfa];
const navy = 0x19324a;
const copper = 0xe97c39;
const { PI, sin, cos } = Math;

function drum(g, tier) {
  const color = dustPaint[tier];
  mk(g, cyl(0.31, 0.31, 0.55, 12), color, 0, 0.285);
  for (const y of [0.035, 0.53]) mk(g, cyl(0.33, 0.33, 0.07, 12), navy, 0, y);
  for (const y of [0.12, 0.45]) mk(g, cyl(0.318, 0.318, 0.027, 12), WHITE, 0, y);
  mk(g, cyl(0.273, 0.273, 0.035, 12), color, 0, 0.573);
  // Contrasting tier stencils on the lid and both sides, readable without colour.
  mk(g, box(0.34, 0.018, 0.21), navy, 0, 0.594);
  for (const s of [-1, 1]) mk(g, box(0.053, 0.21, 0.34), navy, s * 0.292, 0.285);
  for (let i = 0; i < tier; i++) {
    const x = (i - (tier - 1) / 2) * 0.06;
    mk(g, box(0.035, 0.014, 0.14), WHITE, x, 0.607);
    for (const s of [-1, 1]) mk(g, box(0.012, 0.14, 0.035), WHITE, s * 0.32, 0.285, x);
  }
}

function gear(g) {
  const outline = new T.Shape();
  for (let i = 0; i < 40; i++) {
    const a = (i * PI) / 20;
    const r = i % 4 < 2 ? 0.37 : 0.283;
    if (!i) outline.moveTo(r, 0);
    else outline.lineTo(cos(a) * r, sin(a) * r);
  }
  const bore = new T.Path();
  bore.absarc(0, 0, 0.108, 0, PI * 2, true);
  outline.holes.push(bore);
  const cog = new T.ExtrudeGeometry(outline, {
    depth: 0.16,
    bevelSize: 0.012,
    bevelThickness: 0.014,
    bevelSegments: 1,
    curveSegments: 8,
  });
  mk(g, cog.rotateX(-PI / 2), STEEL, 0, 0.014);
  mk(g, new T.TorusGeometry(0.14, 0.022, 5, 16).rotateX(PI / 2), YEL, 0, 0.19);
}

export function cargoModel(item) {
  const g = new T.Group();
  const tier = DUST.indexOf(item);
  if (tier > 0) {
    drum(g, tier);
    return g;
  }
  switch (item) {
    case 'brick':
      for (const z of [-0.18, 0.18]) {
        mk(g, box(0.72, 0.22, 0.34), z < 0 ? 0xe16b43 : 0xc74b28, 0, 0.11, z);
        mk(g, box(0.69, 0.035, 0.31), 0xf38650, 0, 0.229, z);
        for (const x of [-0.215, 0, 0.215]) mk(g, box(0.13, 0.012, 0.17), 0x6c2b22, x, 0.247, z);
      }
      break;
    case 'ingot':
      for (const z of [-0.18, 0.18]) {
        const cast = cyl(0.365, 0.52, 0.245, 4)
          .rotateY(PI / 4)
          .scale(1, 1, 0.45);
        mk(g, cast, 0xcad6e5, 0, 0.1225, z);
        mk(g, box(0.2, 0.015, 0.105), 0x69788b, 0, 0.246, z);
      }
      break;
    case 'gear':
      gear(g);
      break;
    case 'wire':
    case 'fiber':
      for (const y of [0.035, 0.49]) mk(g, cyl(0.347, 0.347, 0.07, 14), STEEL, 0, y);
      for (let i = 0; i < 6; i++) {
        const c = item === 'wire' ? (i % 2 ? copper : 0xffac51) : i % 2 ? 0x68617d : 0xa29ca8;
        mk(g, cyl(0.295, 0.31, 0.067, 14), c, 0, 0.097 + i * 0.066);
      }
      mk(g, cyl(0.12, 0.12, 0.047, 12), navy, 0, 0.536);
      break;
    case 'plate':
    case 'tile':
    case 'glass':
    case 'concrete': {
      const c = { plate: 0xb0c5d8, tile: 0x60566d, glass: 0x71e0eb, concrete: 0xc3b3a5 }[item];
      const h = item === 'concrete' ? 0.13 : 0.075;
      for (let i = 0; i < 3; i++) mk(g, box(0.715, h, 0.72), c, 0, (i + 0.5) * h).rotation.y = i * 0.042;
      for (const x of [-0.235, 0.235])
        mk(g, box(0.047, h * 3 + 0.02, 0.8), item === 'tile' ? YEL : navy, x, h * 1.5 + 0.01);
      break;
    }
    case 'motor':
      mk(g, box(0.56, 0.12, 0.56), STEEL, 0, 0.06);
      mk(g, cyl(0.238, 0.238, 0.53, 12), BLUE, 0, 0.292).rotation.x = PI / 2;
      for (const z of [-0.245, 0.245])
        mk(g, cyl(0.257, 0.257, 0.067, 12), navy, 0, 0.292, z).rotation.x = PI / 2;
      mk(g, cyl(0.078, 0.078, 0.22, 8), STEEL, 0, 0.292, 0.349).rotation.x = PI / 2;
      break;
    case 'frame':
      for (const s of [-1, 1]) {
        mk(g, box(0.12, 0.2, 0.76), STEEL, s * 0.3, 0.1);
        mk(g, box(0.49, 0.2, 0.12), YEL, 0, 0.1, s * 0.32);
      }
      break;
    case 'photocell':
    case 'panel2':
    case 'panel4': {
      const count = item === 'photocell' ? 1 : item === 'panel2' ? 2 : 4;
      mk(g, box(0.73, 0.14, 0.88), STEEL, 0, 0.07);
      for (let i = 0; i < count; i++)
        for (let j = 0; j < 3; j++)
          mk(
            g,
            box(0.69 / count - 0.018, 0.04, 0.255),
            i % 2 ? 0x2666bc : 0x203f85,
            ((i + 0.5) / count - 0.5) * 0.69,
            0.15,
            (j - 1) * 0.275,
          );
      break;
    }
    case 'water':
    case 'hydrogen':
    case 'core':
      mk(g, cyl(0.255, 0.255, 0.6, 12), item === 'water' ? BLUE : item === 'core' ? navy : WHITE, 0, 0.3);
      for (const y of [0.08, 0.49]) mk(g, cyl(0.28, 0.28, 0.073, 12), STEEL, 0, y);
      mk(g, cyl(0.135, 0.22, 0.1, 12), item === 'hydrogen' ? YEL : WHITE, 0, 0.65);
      if (item === 'core') mk(g, cyl(0.26, 0.26, 0.18, 12), BLUE, 0, 0.285, 0, GLOW);
      break;
    case 'silicon':
      for (let i = 0; i < 4; i++)
        mk(g, cyl(0.325, 0.34, 0.061, 12), i % 2 ? 0x818fc2 : navy, 0, (i + 0.5) * 0.061);
      break;
    case 'circuit':
      mk(g, box(0.7, 0.11, 0.76), 0x278466, 0, 0.055);
      mk(g, box(0.32, 0.09, 0.38), navy, 0, 0.153);
      for (let j = -2; j <= 2; j++) mk(g, box(0.58, 0.045, 0.038), YEL, 0, 0.132, j * 0.07);
      break;
    case 'habitat':
      mk(g, box(0.69, 0.48, 0.8), WHITE, 0, 0.24);
      mk(g, box(0.71, 0.14, 0.82), navy, 0, 0.32);
      mk(g, box(0.54, 0.08, 0.65), BLUE, 0, 0.51);
      break;
    case 'satellite':
      mk(g, box(0.315, 0.36, 0.48), YEL, 0, 0.18);
      for (const x of [-0.257, 0.257]) mk(g, box(0.207, 0.07, 0.76), BLUE, x, 0.23);
      mk(g, cyl(0.226, 0.067, 0.16, 10), WHITE, 0, 0.44);
      break;
    case 'salvage':
      mk(g, box(0.71, 0.25, 0.67), RUST, 0, 0.125);
      for (let i = 0; i < 4; i++)
        mk(g, box(0.13, 0.18, 0.57), i % 2 ? STEEL : DARK, (i - 1.5) * 0.155, 0.285).rotation.x =
          sin(i) * 0.35;
      break;
  }
  return g;
}
