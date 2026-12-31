// Photographs account skins for the locker. Pictures are taken one at a time between
// frames, so a menu never stutters, and each is taken once.
import * as T from 'three';
import { contractorFigure } from './cast.js';
import { skyReflection } from './look.js';
import { wearing } from './suits.js';

const WIDE = 240,
  TALL = 320;
const REST = 8000; // Milliseconds without a new picture before the camera is packed away.

const pictures = new Map(); // null while a picture is waiting its turn.
const queue = [];
const listeners = new Set();
let studio = null,
  working = false,
  packing = 0;

const nameOf = (key, hidden) => (hidden ? `${key}:hidden` : key);

function openStudio() {
  const canvas = document.createElement('canvas');
  canvas.width = WIDE;
  canvas.height = TALL;
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene();
  scene.environment = skyReflection(renderer);
  const key = new T.DirectionalLight(0xffead0, 2.7);
  key.position.set(-2.4, 4, 4);
  const rim = new T.DirectionalLight(0xbfd8ff, 1.1);
  rim.position.set(3, 2.5, -3);
  scene.add(key, rim, new T.HemisphereLight(0xfff4e5, 0xc28a78, 1.25));
  const camera = new T.PerspectiveCamera(25, WIDE / TALL, 0.5, 20);
  camera.position.set(-1.9, 1.75, 4.75);
  camera.lookAt(0, 1.06, 0);
  return { canvas, renderer, scene, camera, key };
}

function closeStudio() {
  if (!studio) return;
  studio.scene.environment.dispose();
  studio.renderer.dispose();
  studio.renderer.forceContextLoss();
  studio = null;
}

// Arms a little away from the sides, so that sleeves and pockets can be seen.
export function stance({ joints }) {
  const turn = (name, x, y, z) => joints[name].rotation.set(x, y, z);
  turn('upperArmL', -0.12, 0, 0.2);
  turn('upperArmR', -0.05, 0, -0.2);
  turn('foreArmL', -0.32, 0, 0);
  turn('foreArmR', -0.24, 0, 0);
  turn('thighL', -0.06, 0.12, 0.04);
  turn('thighR', 0.04, -0.12, -0.04);
  turn('head', 0.02, -0.16, 0);
}

async function photograph({ key, hidden }) {
  studio ??= openStudio();
  const { canvas, renderer, scene, camera } = studio;
  // Cooler light on a secret, so that its grey suit looks grey.
  studio.key.color.set(hidden ? 0xc4d6ff : 0xffead0);
  const figure = wearing(key, () => contractorFigure({ secret: hidden }));
  stance(figure);
  scene.add(figure);
  try {
    // The first picture has shaders to prepare. Let the menu carry on meanwhile.
    await renderer.compileAsync(scene, camera);
    renderer.render(scene, camera);
    return canvas.toDataURL('image/png');
  } finally {
    scene.remove(figure);
    figure.traverse(part => part.geometry?.dispose());
  }
}

const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));

async function work() {
  working = true;
  clearTimeout(packing);
  while (queue.length) {
    await nextFrame();
    const shot = queue.shift();
    try {
      pictures.set(nameOf(shot.key, shot.hidden), await photograph(shot));
    } catch (error) {
      // One skin that will not photograph must not leave the others without a picture.
      console.warn(`No picture of ${shot.key}`, error);
    }
    for (const listener of [...listeners]) listener(shot.key);
  }
  working = false;
  packing = setTimeout(closeStudio, REST);
}

// A picture of the whole contractor in a skin, 240 by 320 with a clear background. Null
// until it has been taken, and `onSkinPictures` says when that is. `hidden` shows a
// mystery in grey, with only a hint of colour.
export function skinPicture(key, { hidden = false } = {}) {
  const name = nameOf(key, hidden);
  if (!pictures.has(name)) {
    pictures.set(name, null);
    if (typeof document === 'undefined') return null;
    queue.push({ key, hidden });
    if (!working) work();
  }
  return pictures.get(name);
}

// Called with a skin's key after each new picture. Returns a way to stop.
export function onSkinPictures(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
