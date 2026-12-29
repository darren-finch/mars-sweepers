import * as T from 'three';
import { calm } from '../core/util.js';
import { FINDS } from '../data/finds.js';
import { LANDING } from '../data/landing.js';
import { SCENERY } from '../data/scenery.js';
import { bareHeight } from '../world/surface.js';
import { batchModel, BLUE, box, cyl, DARK, mk, relicModel, RUST, STEEL, WHITE, YEL } from './models.js';
import { surfaceFrame } from './scenery.js';

const SKY = 0x7cc8ff,
  LEAF = 0x5b9978,
  WOOD = 0xa96139;
const turn = Math.PI / 2;

// Small keepsakes share the depot's paints. Model in the XY plane, front facing
// +Z; the same objects are fitted to the large field markers and the shelf slots.
function keepsake(kind) {
  if (typeof kind === 'number') {
    const model = relicModel(kind);
    if ([0, 1, 4].includes(kind)) model.rotation.y = turn;
    if (kind === 3) model.rotation.x = turn;
    if (kind === 5) model.rotation.y = Math.PI;
    return model;
  }
  const g = new T.Group();
  const block = (color, w, h, d, x, y, z) => mk(g, box(w, h, d), color, x, y, z);
  const drum = (color, r, h, x, y, z, base = r) => mk(g, cyl(r, base, h, 14), color, x, y, z);
  const ball = (color, r, x, y, z) => mk(g, new T.SphereGeometry(r, 12, 8), color, x, y, z);
  const loop = (color, r, t, x, y, z) => mk(g, new T.TorusGeometry(r, t, 6, 18), color, x, y, z);
  const disc = (color, r, x, y, z, depth = 0.05) => {
    const part = drum(color, r, depth, x, y, z);
    part.rotation.x = turn;
    return part;
  };
  const sides = [-1, 1];
  switch (kind) {
    case 'mug':
    case 'teacup': {
      const china = kind === 'teacup';
      if (china) drum(WHITE, 0.49, 0.05, 0, -0.21);
      drum(china ? WHITE : BLUE, 0.34, 0.5, 0, 0.06, china ? 0.18 : 0.34);
      drum(china ? BLUE : WHITE, 0.35, 0.06, 0, 0.3);
      drum(DARK, 0.3, 0.01, 0, 0.33);
      loop(WHITE, 0.14, 0.045, 0.37, 0.1);
      break;
    }
    case 'key':
      loop(YEL, 0.17, 0.055, 0, 0.35);
      block(YEL, 0.1, 0.65, 0.08, 0, -0.1);
      for (const y of [-0.38, -0.2]) block(YEL, 0.2, 0.1, 0.08, 0.09, y);
      g.rotation.z = -0.68;
      break;
    case 'bear':
      ball(WOOD, 0.28, 0, -0.12);
      ball(WOOD, 0.29, 0, 0.27);
      ball(WHITE, 0.13, 0, 0.2, 0.22);
      ball(DARK, 0.05, 0, 0.24, 0.34);
      for (const s of sides) {
        ball(WOOD, 0.12, s * 0.23, 0.48);
        ball(DARK, 0.032, s * 0.11, 0.32, 0.26);
        ball(WOOD, 0.13, s * 0.29, -0.03);
        ball(WOOD, 0.15, s * 0.18, -0.33, 0.09);
      }
      break;
    case 'camera':
    case 'radio':
    case 'tape':
      block(kind === 'radio' ? RUST : DARK, 0.94, 0.57, 0.26);
      block(WHITE, 0.86, 0.36, 0.03, 0, 0, 0.14);
      if (kind === 'camera') {
        block(STEEL, 0.33, 0.14, 0.22, 0, 0.33);
        disc(DARK, 0.26, 0, 0, 0.22, 0.2);
        disc(BLUE, 0.18, 0, 0, 0.32);
        drum(RUST, 0.065, 0.07, -0.32, 0.3);
      } else if (kind === 'radio') {
        for (let i = 0; i < 5; i++) block(DARK, 0.38, 0.035, 0.02, -0.17, i * 0.07 - 0.14, 0.16);
        disc(DARK, 0.12, 0.23, 0, 0.17);
        drum(STEEL, 0.02, 0.58, -0.2, 0.49).rotation.z = -0.48;
      } else {
        block(RUST, 0.85, 0.08, 0.02, 0, 0.13, 0.16);
        for (const s of sides) loop(DARK, 0.07, 0.034, s * 0.18, -0.03, 0.16);
      }
      break;
    case 'plant':
    case 'flower':
    case 'vase':
      if (kind === 'vase') {
        ball(SKY, 0.3).scale.y = 1.3;
        drum(BLUE, 0.18, 0.36, 0, 0.4, 0, 0.1);
        drum(WHITE, 0.19, 0.05, 0, 0.58);
      } else {
        drum(RUST, 0.3, 0.38, 0, -0.18, 0, 0.2);
        drum(WHITE, 0.33, 0.09);
        drum(LEAF, kind === 'plant' ? 0.115 : 0.025, 0.59, 0, 0.31);
        if (kind === 'plant') {
          ball(LEAF, 0.115, 0, 0.6);
          for (const s of sides) ball(LEAF, 0.1, s * 0.15, 0.33).scale.y = 1.6;
        } else {
          for (let i = 0; i < 6; i++) ball(YEL, 0.11, Math.cos(i) * 0.17, 0.65 + Math.sin(i) * 0.17);
          ball(RUST, 0.12, 0, 0.65, 0.08);
        }
      }
      break;
    case 'clock':
    case 'compass':
    case 'watch':
      if (kind === 'watch') block(WOOD, 0.38, 1.2, 0.08);
      if (kind === 'clock')
        for (const s of sides) {
          ball(RUST, 0.17, s * 0.27, 0.33).scale.y = 0.7;
          drum(DARK, 0.045, 0.2, s * 0.22, -0.34).rotation.z = s * 0.42;
        }
      disc(kind === 'clock' ? RUST : YEL, 0.39, 0, 0, 0.05, 0.22);
      disc(WHITE, 0.33, 0, 0, 0.16);
      block(DARK, 0.045, 0.28, 0.03, 0.06, 0.11, 0.19).rotation.z = -0.5;
      block(RUST, 0.05, 0.23, 0.03, -0.08, kind === 'compass' ? -0.09 : 0.07, 0.21).rotation.z =
        kind === 'compass' ? -0.56 : 0.9;
      break;
    case 'journal':
    case 'book':
      block(WHITE, 0.6, 0.84, 0.19);
      for (const s of sides) block(kind === 'book' ? LEAF : RUST, 0.65, 0.89, 0.04, 0, 0, s * 0.11);
      block(WOOD, 0.1, 0.89, 0.29, -0.29);
      block(YEL, 0.4, 0.17, 0.02, 0.04, 0.18, 0.14);
      if (kind === 'book') block(RUST, 0.075, 0.25, 0.03, 0.18, -0.42);
      break;
    case 'rocket':
      drum(WHITE, 0.22, 0.72);
      drum(RUST, 0, 0.36, 0, 0.53, 0, 0.22);
      disc(BLUE, 0.12, 0, 0.11, 0.2);
      for (const s of sides) block(BLUE, 0.14, 0.36, 0.09, s * 0.23, -0.28).rotation.z = s * 0.51;
      break;
    case 'bell':
    case 'dome':
    case 'helmet':
      drum(kind === 'helmet' ? YEL : DARK, 0.47, 0.075);
      mk(
        g,
        new T.SphereGeometry(0.4, 16, 8, 0, Math.PI * 2, 0, turn),
        kind === 'helmet' ? YEL : kind === 'bell' ? STEEL : SKY,
        0,
        0.025,
      );
      if (kind === 'helmet') block(YEL, 0.11, 0.43, 0.26, 0, 0.22);
      else drum(kind === 'bell' ? DARK : BLUE, 0.09, 0.12, 0, 0.45);
      break;
    case 'spade':
    case 'trowel':
    case 'brush':
    case 'broom':
    case 'paddle':
      drum(WOOD, 0.055, 0.8, 0, 0.22);
      if (kind === 'paddle') disc(RUST, 0.3, 0, -0.17, 0, 0.1).scale.z = 1.25;
      else if (kind === 'spade' || kind === 'trowel') {
        block(STEEL, 0.38, 0.36, 0.06, 0, -0.24);
        if (kind === 'spade') loop(RUST, 0.12, 0.044, 0, 0.69);
        else block(STEEL, 0.26, 0.26, 0.06, 0, -0.4).rotation.z = Math.PI / 4;
      } else {
        const w = kind === 'brush' ? 0.32 : 0.8;
        block(BLUE, w, 0.15, 0.21, 0, -0.15);
        for (let i = -3; i <= 3; i++) block(i % 2 ? YEL : WHITE, w / 8, 0.24, 0.18, (i * w) / 7, -0.34);
      }
      g.rotation.z = 0.32;
      break;
    case 'can':
    case 'flask':
    case 'shaker':
    case 'bottle':
    case 'bellJar': {
      const r = kind === 'bottle' ? 0.18 : kind === 'shaker' ? 0.21 : 0.29;
      const h = kind === 'flask' ? 0.94 : 0.64;
      const paint = { can: YEL, flask: BLUE, shaker: WHITE, bottle: LEAF, bellJar: SKY }[kind];
      drum(paint, r, h, 0, h / 2, 0, kind === 'shaker' ? 0.27 : r);
      drum(STEEL, r + 0.01, 0.045, 0, 0.02);
      if (kind === 'bottle') {
        drum(paint, 0.08, 0.16, 0, h + 0.08, 0, r);
        drum(WOOD, 0.08, 0.13, 0, h + 0.22);
      } else drum(STEEL, r + 0.01, kind === 'flask' ? 0.22 : 0.08, 0, h);
      if (kind === 'shaker') for (let i = -1; i <= 1; i++) drum(DARK, 0.025, 0.02, i * 0.09, h + 0.04);
      else if (kind === 'bellJar') for (const s of sides) ball(YEL, 0.085, s * 0.09, 0.32, r).scale.y = 1.55;
      else block(WHITE, r * 1.42, 0.19, 0.08, 0, h / 2, r - 0.02);
      break;
    }
    case 'letter':
    case 'seeds':
    case 'photo':
    case 'badge':
    case 'ticket': {
      const tall = kind === 'badge' || kind === 'seeds';
      block(WHITE, tall ? 0.6 : 0.98, tall ? 0.86 : 0.61, 0.07);
      if (kind === 'letter') {
        for (const s of sides) block(STEEL, 0.56, 0.025, 0.03, 0.22 * s, 0.11, 0.04).rotation.z = 0.68 * s;
        disc(RUST, 0.08, 0, -0.04, 0.05);
      } else if (kind === 'seeds') {
        block(LEAF, 0.59, 0.16, 0.03, 0, 0.31, 0.05);
        disc(RUST, 0.2, 0, -0.08, 0.05);
        block(LEAF, 0.2, 0.06, 0.04, 0, 0.1, 0.08);
      } else if (kind === 'ticket') {
        block(RUST, 0.23, 0.61, 0.03, 0.38, 0, 0.05);
        for (let i = -1; i <= 1; i++) block(DARK, 0.45, 0.034, 0.02, -0.12, i * 0.1, 0.05);
      } else if (kind === 'badge') {
        loop(STEEL, 0.1, 0.028, 0, 0.45);
        block(BLUE, 0.6, 0.15, 0.03, 0, 0.32, 0.05);
        disc(DARK, 0.12, 0, 0.06, 0.06);
        block(DARK, 0.33, 0.16, 0.03, 0, -0.12, 0.05);
      } else {
        block(SKY, 0.87, 0.48, 0.03, 0, 0, 0.05);
        for (let i = -2; i <= 2; i++) disc(i % 2 ? BLUE : DARK, 0.08, i * 0.16, -0.04, 0.08);
      }
      break;
    }
    case 'boot':
    case 'duckBoot':
    case 'sock': {
      const color = kind === 'boot' ? WOOD : kind === 'sock' ? WHITE : YEL;
      drum(color, 0.19, 0.65, -0.13, 0.18);
      ball(color, 0.2, 0.09, -0.11).scale.x = 1.9;
      drum(RUST, 0.2, 0.08, -0.13, 0.48);
      if (kind !== 'sock') block(DARK, 0.77, 0.09, 0.41, 0.07, -0.29);
      break;
    }
    case 'medal':
      for (const s of sides)
        block(s < 0 ? BLUE : RUST, 0.12, 0.52, 0.05, s * 0.1, 0.36).rotation.z = -s * 0.4;
      disc(YEL, 0.28, 0, -0.1, 0);
      loop(WHITE, 0.21, 0.02, 0, -0.1, 0.03);
      block(WHITE, 0.05, 0.2, 0.03, 0, -0.1, 0.04);
      break;
    case 'case':
    case 'lunch':
    case 'toaster':
      block(kind === 'case' ? WOOD : kind === 'lunch' ? SKY : STEEL, 0.92, 0.58, 0.43);
      if (kind === 'toaster') {
        for (const s of sides) block(DARK, 0.74, 0.02, 0.1, 0, 0.29, s * 0.1);
        disc(RUST, 0.09, 0.29, 0, 0.22);
      } else {
        loop(DARK, 0.11, 0.03, 0, 0.29).scale.x = 1.5;
        if (kind === 'lunch') block(BLUE, 0.97, 0.12, 0.46, 0, 0.23);
        for (const s of sides) block(YEL, 0.07, kind === 'case' ? 0.6 : 0.16, 0.45, s * 0.26, 0.01);
      }
      break;
    case 'ball':
      ball(RUST, 0.43);
      for (const a of [0, turn]) loop(DARK, 0.43, 0.018).rotation.y = a;
      loop(WHITE, 0.43, 0.022).rotation.x = turn;
      break;
    case 'lamp':
    case 'mic':
      drum(DARK, 0.25, 0.09);
      drum(STEEL, 0.04, 0.7, 0, 0.35);
      if (kind === 'lamp') drum(YEL, 0.22, 0.43, 0, 0.72, 0, 0.4);
      else {
        ball(STEEL, 0.21, 0, 0.76).scale.y = 1.38;
        for (let i = -1; i <= 1; i++) drum(DARK, 0.22, 0.035, 0, 0.76 + i * 0.08);
      }
      break;
    case 'cup':
      drum(DARK, 0.26, 0.12);
      drum(YEL, 0.065, 0.39, 0, 0.24, 0, 0.17);
      drum(YEL, 0.34, 0.47, 0, 0.61, 0, 0.12);
      for (const s of sides) loop(YEL, 0.15, 0.033, s * 0.29, 0.63);
      break;
    case 'house':
      block(WHITE, 0.8, 0.58, 0.69);
      mk(g, cyl(0, 0.72, 0.42, 4), RUST, 0, 0.5).rotation.y = Math.PI / 4;
      block(WOOD, 0.22, 0.4, 0.04, -0.18, -0.09, 0.36);
      block(SKY, 0.21, 0.21, 0.04, 0.17, 0.05, 0.36);
      break;
    case 'binoculars':
      block(DARK, 0.56, 0.15, 0.25);
      for (const s of sides) {
        disc(DARK, 0.22, s * 0.25, 0, 0, 0.62);
        disc(BLUE, 0.17, s * 0.25, 0, 0.31);
      }
      g.rotation.x = -0.33;
      break;
    case 'pot':
    case 'dish':
    case 'pail':
    case 'drum': {
      const h = kind === 'dish' ? 0.25 : kind === 'pail' ? 0.81 : 0.5;
      const color = { pot: STEEL, dish: BLUE, pail: YEL, drum: RUST }[kind];
      drum(color, 0.41, h, 0, h / 2, 0, kind === 'dish' ? 0.5 : kind === 'pail' ? 0.3 : 0.41);
      drum(WHITE, 0.44, 0.06, 0, h);
      if (kind === 'pot') {
        drum(DARK, 0.1, 0.09, 0, h + 0.07);
        for (const s of sides) block(DARK, 0.18, 0.07, 0.15, s * 0.48, 0.38);
      } else if (kind === 'drum') {
        drum(WHITE, 0.44, 0.06);
        for (const s of sides) block(YEL, 0.04, 0.55, 0.04, s * 0.14, 0.25, 0.4).rotation.z = s * 0.45;
      } else {
        drum(DARK, 0.36, 0.025, 0, h + 0.03);
        if (kind === 'pail') loop(STEEL, 0.43, 0.03, 0, 0.67);
      }
      break;
    }
    case 'train':
    case 'toyCar':
      block(kind === 'train' ? LEAF : RUST, 1, 0.32, 0.45);
      block(BLUE, 0.45, 0.32, 0.43, -0.15, 0.31);
      block(SKY, 0.34, 0.22, 0.04, -0.15, 0.31, 0.22);
      if (kind === 'train') drum(DARK, 0.14, 0.4, 0.31, 0.34, 0, 0.07);
      for (const s of sides)
        for (const z of [-0.23, 0.23]) {
          disc(DARK, 0.17, s * 0.31, -0.16, z, 0.1);
          disc(YEL, 0.08, s * 0.31, -0.16, z, 0.11);
        }
      break;
    case 'pencil':
      drum(YEL, 0.09, 0.88);
      drum(RUST, 0.095, 0.15, 0, 0.5);
      drum(WOOD, 0.09, 0.22, 0, -0.55, 0, 0);
      g.rotation.z = 0.53;
      break;
    case 'pinwheel':
      drum(WOOD, 0.035, 0.85);
      for (let i = 0; i < 4; i++) {
        const a = i * turn;
        block(
          i % 2 ? BLUE : YEL,
          0.17,
          0.38,
          0.06,
          Math.sin(a) * 0.22,
          0.43 + Math.cos(a) * 0.22,
          0.05,
        ).rotation.z = 0.45 - a;
      }
      ball(RUST, 0.08, 0, 0.43, 0.11);
      break;
    case 'spanner':
      block(STEEL, 0.14, 0.8, 0.08);
      loop(STEEL, 0.12, 0.04, 0, -0.46);
      block(STEEL, 0.44, 0.17, 0.1, 0, 0.34);
      for (const s of sides) block(STEEL, 0.11, 0.27, 0.1, s * 0.17, 0.51);
      g.rotation.z = -0.4;
      break;
    case 'chess':
      drum(WHITE, 0.27, 0.1);
      drum(WHITE, 0.11, 0.49, 0, 0.28, 0, 0.21);
      drum(WHITE, 0.22, 0.17, 0, 0.59, 0, 0.14);
      block(WHITE, 0.08, 0.28, 0.07, 0, 0.79);
      block(WHITE, 0.25, 0.07, 0.07, 0, 0.82);
      break;
    case 'stool':
      block(RUST, 0.85, 0.11, 0.51, 0, 0.38);
      for (const s of sides)
        for (const z of [-0.2, 0.2]) block(STEEL, 0.07, 0.92, 0.07, 0, 0, z).rotation.z = s * 0.63;
      break;
    case 'plane':
      block(WHITE, 1.14, 0.13, 0.12);
      block(BLUE, 0.24, 0.06, 1.14, 0.16, 0.06);
      block(RUST, 0.15, 0.24, 0.07, -0.47, 0.12);
      g.rotation.set(0.43, -0.38, 0.14);
      break;
    case 'phone':
      block(RUST, 0.7, 0.43, 0.52);
      loop(WHITE, 0.15, 0.04, 0, 0, 0.27);
      block(DARK, 0.77, 0.1, 0.15, 0, 0.36);
      for (const s of sides) drum(DARK, 0.13, 0.2, s * 0.35, 0.31);
      break;
    case 'puzzle':
      block(DARK, 0.89, 0.89, 0.89);
      for (let x = -1; x <= 1; x++)
        for (let y = -1; y <= 1; y++) {
          block(RUST, 0.27, 0.27, 0.92, x * 0.3, y * 0.3);
          block(RUST, 0.92, 0.27, 0.27, 0, x * 0.3, y * 0.3);
          block(RUST, 0.27, 0.92, 0.27, x * 0.3, 0, y * 0.3);
        }
      g.rotation.y = 0.3;
      break;
    case 'spool':
      for (const s of sides) drum(WOOD, 0.33, 0.09, 0, s * 0.33);
      for (let i = -3; i <= 3; i++) drum(BLUE, 0.26, 0.078, 0, i * 0.084);
      break;
    case 'horn':
      ball(DARK, 0.19, -0.35);
      drum(YEL, 0.3, 0.7, 0.13, 0, 0, 0.045).rotation.z = -turn;
      g.rotation.z = 0.33;
      break;
    case 'cake':
      drum(WHITE, 0.44, 0.35);
      drum(RUST, 0.45, 0.06);
      drum(WHITE, 0.29, 0.26, 0, 0.3);
      for (const s of sides) {
        drum(BLUE, 0.026, 0.21, s * 0.13, 0.52);
        ball(YEL, 0.05, s * 0.13, 0.66).scale.y = 1.4;
      }
      break;
    case 'telescope':
      for (const s of sides) drum(DARK, 0.04, 0.7, s * 0.18, 0.3).rotation.z = s * 0.59;
      drum(BLUE, 0.18, 0.93, 0, 0.64, 0, 0.08).rotation.z = -1.15;
      drum(STEEL, 0.19, 0.08, 0.41, 0.82).rotation.z = -1.15;
      break;
    case 'ship':
      drum(RUST, 0.51, 0.24, 0, 0, 0, 0.32).scale.z = 0.5;
      drum(WOOD, 0.028, 0.83, 0, 0.47);
      drum(WHITE, 0, 0.62, 0.13, 0.52, 0, 0.31).scale.z = 0.15;
      break;
    case 'ring':
      loop(YEL, 0.28, 0.059);
      mk(g, new T.OctahedronGeometry(0.14), SKY, 0, 0.39);
      break;
    case 'mailbox':
      block(WOOD, 0.12, 0.6, 0.12);
      block(BLUE, 0.8, 0.46, 0.4, 0, 0.5);
      block(RUST, 0.06, 0.5, 0.05, -0.1, 0.74, 0.23);
      block(RUST, 0.25, 0.14, 0.05, 0, 0.97, 0.23);
      break;
  }
  return g;
}

function fitted(id, size) {
  const model = keepsake(FINDS[id].model);
  const bounds = new T.Box3().setFromObject(model);
  const extent = bounds.getSize(new T.Vector3());
  const center = bounds.getCenter(new T.Vector3());
  const scale = size / Math.max(extent.x, extent.y, extent.z);
  model.scale.setScalar(scale);
  model.position.set(-center.x, -bounds.min.y, -center.z).multiplyScalar(scale);
  const stand = new T.Group();
  stand.add(model);
  return stand;
}

function nameStrip(names, width, height) {
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d');
  const slot = width / names.length;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  names.forEach((name, i) => {
    ctx.fillStyle = name ? '#0b6fc4' : '#2b1216';
    ctx.fillRect(slot * i, 0, slot - 2, height);
    ctx.fillStyle = name ? '#f4efe9' : '#7cc8ff';
    const split = names.length > 10 && name.length > 9 ? name.indexOf(' ') : -1;
    const lines = split < 0 ? [name || '·'] : [name.slice(0, split), name.slice(split + 1)];
    const lineHeight = height / lines.length;
    ctx.font = `700 ${Math.floor(lineHeight * 0.72)}px "Barlow Condensed", "Arial Narrow", sans-serif`;
    lines.forEach((text, row) =>
      ctx.fillText(text, slot * (i + 0.5), lineHeight * (row + 0.53), slot * 0.92),
    );
  });
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function shelf(world, found) {
  const display = new T.Group();
  display.name = 'Lost property';
  const total = world.findSites.length;
  const levels = total === 20 ? [1.75, 0.75] : [1.75, 1.25, 0.75, 0.25];
  const columns = total / levels.length;
  const pitch = 3.76 / columns;
  function plate(map, w, h, y, z) {
    const paint = new T.MeshBasicMaterial({ map, toneMapped: false });
    mk(display, new T.PlaneGeometry(w, h), paint, 0, y, z).castShadow = false;
  }
  for (const x of [-0.4, 0.4]) mk(display, box(0.04, 0.25, 0.04), STEEL, x, 2.57, -0.1);
  mk(display, box(1.08, 0.23, 0.1), WHITE, 0, 2.4, -0.1);
  const progress = nameStrip([`${found.length} of ${total} found`], 512, 96);
  plate(progress, 1.02, 0.19, 2.4, -0.045);
  // The existing rack has two boards. Insert two more between them and the
  // floor on bigger planets. Empty spots keep their position until filled.
  const collected = new Set(found);
  levels.forEach((y, row) => {
    if (y === 1.25 || y === 0.25) mk(display, box(3.8, 0.08, 0.6), STEEL, 0, y);
    const labels = [];
    for (let i = 0; i < columns; i++) {
      const id = row * columns + i;
      labels.push(collected.has(id) ? FINDS[id].name : '');
      if (!collected.has(id)) continue;
      const item = fitted(id, pitch * 0.85);
      item.position.set((i + 0.5 - columns / 2) * pitch, y + 0.04, 0.11);
      display.add(item);
    }
    plate(nameStrip(labels, 4096, 76), 3.76, 0.071, y, 0.305);
  });
  batchModel(display);
  // Match baseCamp's rack origin in Landfall's flat deck coordinates.
  display.position.set(0, 0.06, -8.3);
  const frame = new T.Matrix4();
  surfaceFrame(frame, new T.Vector3(0, 0, 1), world.radius + world.height[world.sites[0].id]);
  display.applyMatrix4(frame);
  return display;
}

function exposedFind(world, id) {
  const { region, p } = world.findSites[id];
  const group = new T.Group();
  group.name = FINDS[id].name;
  const model = fitted(id, 0.82);
  const marker = new T.Sprite(
    new T.SpriteMaterial({
      map: nameStrip([group.name], 512, 96),
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  marker.position.y = 1.52;
  marker.renderOrder = 3;
  group.add(model, marker);
  const frame = new T.Matrix4();
  surfaceFrame(frame, new T.Vector3(...p), world.radius + bareHeight(world, region, p));
  group.applyMatrix4(frame);
  return { group, model, marker };
}

function remove(group) {
  if (!group) return;
  group.removeFromParent();
  group.traverse(part => {
    // Sprites share geometry; the model kit shares opaque paint. Only signs
    // and the snow globe's glass have private materials.
    if (part.isMesh) part.geometry.dispose();
    if (part.material?.map || part.material?.transparent) {
      part.material.map?.dispose();
      part.material.dispose();
    }
  });
}

export function createFinds(world, root) {
  const nearby = new Map();
  const observer = new T.Vector3();
  const point = new T.Vector3();
  let rack,
    displayed = -1;
  function update({ players, colony }, orbit) {
    const { found, exposed } = colony.finds;
    observer.fromArray(players[0].p);
    const atHome = !orbit && observer.z > Math.cos(SCENERY.smallRange / world.radius);
    if (atHome && displayed !== found.length) {
      remove(rack);
      rack = shelf(world, found);
      root.add(rack);
      displayed = found.length;
    }
    if (rack) rack.visible = atHome;
    for (const [id, { group }] of nearby) {
      if (
        orbit ||
        !exposed.includes(id) ||
        observer.distanceTo(point.fromArray(world.findSites[id].p)) * world.radius > SCENERY.smallRange
      ) {
        remove(group);
        nearby.delete(id);
      }
    }
    if (orbit) return;
    for (const id of exposed) {
      const distance = observer.distanceTo(point.fromArray(world.findSites[id].p)) * world.radius;
      if (distance > SCENERY.smallRange) continue;
      if (!nearby.has(id)) {
        const item = exposedFind(world, id);
        nearby.set(id, item);
        root.add(item.group);
      }
      const { model, marker } = nearby.get(id);
      const width = Math.max(1.65, distance * 0.23);
      marker.scale.set(width, (width * 96) / 512, 1);
      model.position.y = LANDING.depth + 0.1 + (calm ? 0 : 0.06 * Math.sin(colony.time * 2));
      model.rotation.y = calm ? 0 : colony.time;
    }
  }
  return {
    update,
    dispose() {
      remove(rack);
      for (const { group } of nearby.values()) remove(group);
      nearby.clear();
    },
  };
}
