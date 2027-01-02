// Photographs account skins for the locker. Pictures are taken one at a time between
// frames, so a menu never stutters, and each is taken once.
import * as T from 'three';
import { calm } from '../core/util.js';
import { EMOTES, lengthOf } from '../data/emotes.js';
import { LANDING } from '../data/landing.js';
import { PLAIN } from '../data/skins.js';
import { contractorFigure } from './cast.js';
import { skyReflection } from './look.js';
import { pose } from './pose.js';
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

const nameOf = (key, hidden, gray) => (gray ? 'gray' : hidden ? `${key}:hidden` : key);

function openStudio(options = { preserveDrawingBuffer: true }) {
  const canvas = document.createElement('canvas');
  canvas.width = WIDE;
  canvas.height = TALL;
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, ...options });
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
  return { canvas, renderer, scene, camera };
}

function pack({ scene, renderer }) {
  scene.environment.dispose();
  renderer.dispose();
  renderer.forceContextLoss();
}
function closeStudio() {
  if (studio) pack(studio);
  studio = null;
}
// A mystery is one flat grey shape: what sticks out can be seen, and nothing else about it.
const SHADOW = new T.MeshBasicMaterial({ color: 0x8a7f80 });
// Somebody showing a reward that is not theirs yet. They have no colours, but can be read.
const GRAY = new T.MeshStandardMaterial({ color: 0x8a7f80, roughness: 0.9 });
function paintOver(figure, paint) {
  figure.traverse(part => {
    if (!part.material) return;
    // Light has no outline.
    if (part.material.blending === T.AdditiveBlending) part.visible = false;
    part.material = paint;
  });
  return figure;
}
// There is no ground in here. This cannot be seen, and hides what falls through it.
function makeFloor() {
  const floor = new T.Mesh(new T.CircleGeometry(7, 32), new T.MeshBasicMaterial({ colorWrite: false }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.01;
  floor.renderOrder = -1;
  return floor;
}
const dressed = (key, hidden) => {
  const figure = wearing(key, () => contractorFigure());
  return hidden ? paintOver(figure, SHADOW) : figure;
};
const discard = figure => figure.traverse(part => part.geometry?.dispose());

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
  const figure = dressed(key, hidden);
  stance(figure);
  scene.add(figure);
  try {
    // The first picture has shaders to prepare. Let the menu carry on meanwhile.
    await renderer.compileAsync(scene, camera);
    renderer.render(scene, camera);
    return canvas.toDataURL('image/png');
  } finally {
    scene.remove(figure);
    discard(figure);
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
// mystery as a flat grey shape.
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

const TURN = 0.45; // Radians a second, while nobody is holding it.
const TILT = 0.7;
const LIVELY = 5;
const FACING = -0.35;
const AGAIN = 0.9; // Seconds between one showing of an emote and the next.
const HELLO = 0.5; // Seconds after a skin is chosen, before it gives the Wave emote, once.

// One skin, large. It turns slowly by itself, and by dragging or the arrow keys.
export function createSkinStage() {
  let set = null,
    figure = null,
    member = null, // Who pose.js moves. Nobody, for a secret or with reduced motion.
    since = 0,
    shown = '',
    emote = null, // The one being shown: { key, tick }.
    frame = 0,
    last = 0,
    yaw = FACING,
    pitch = 0,
    held = null;
  const pivot = new T.Group();
  // Radians a second. Hair swings as if he were turned this much faster, so that it shows.
  pivot.userData.lively = LIVELY;

  function open(host) {
    set = openStudio({});
    const { canvas, scene, camera } = set;
    canvas.tabIndex = 0;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'The chosen skin. Drag, or use the arrow keys, to turn it.');
    scene.add(pivot);
    camera.position.set(0, 1.25, 5.4);
    camera.lookAt(0, 0.98, 0);
    canvas.addEventListener('pointerdown', event => {
      held = [event.clientX, event.clientY];
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove', event => {
      if (!held) return;
      turn((event.clientX - held[0]) * 0.01, (event.clientY - held[1]) * 0.006);
      held = [event.clientX, event.clientY];
    });
    for (const end of ['pointerup', 'pointercancel']) canvas.addEventListener(end, () => (held = null));
    canvas.addEventListener('keydown', event => {
      const step = { ArrowLeft: [-0.2, 0], ArrowRight: [0.2, 0], ArrowUp: [0, -0.12], ArrowDown: [0, 0.12] };
      if (!step[event.key]) return;
      event.preventDefault();
      event.stopPropagation();
      turn(...step[event.key]);
    });
    host.prepend(canvas);
    last = performance.now();
    frame = requestAnimationFrame(draw);
  }
  function turn(x, y) {
    yaw += x;
    pitch = Math.max(-TILT, Math.min(TILT, pitch + y));
  }
  function draw(now) {
    frame = requestAnimationFrame(draw);
    const { canvas, renderer, scene, camera } = set;
    if (!calm && !held && !emote && document.activeElement !== canvas)
      yaw += (TURN * Math.min(100, now - last)) / 1000;
    last = now;
    const [w, h] = [Math.max(1, canvas.clientWidth), Math.max(1, canvas.clientHeight)];
    const ratio = Math.min(2, devicePixelRatio);
    if (canvas.width !== Math.floor(w * ratio) || canvas.height !== Math.floor(h * ratio)) {
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // Keep the shoulders in view when the space is narrow.
      camera.fov = camera.aspect < 0.62 ? 26 * (0.62 / camera.aspect) : 26;
      camera.updateProjectionMatrix();
    }
    pivot.rotation.set(pitch, yaw, 0);
    // A broom is taller than whoever holds it.
    const { wide = 1, across = 0 } = EMOTES[emote?.key] ?? {};
    const fits = across / 2 / (Math.tan((camera.fov * Math.PI) / 360) * camera.aspect);
    camera.position.set(0, 1.25, emote ? Math.max(7.2 * wide, fits) : 5.4);
    if (member) {
      const start = since / 1000 + HELLO;
      const hello = { key: 'wave', tick: start * LANDING.hz };
      const greets = !emote && now / 1000 > start && now / 1000 < start + lengthOf(hello);
      if (emote && now / 1000 - emote.tick / LANDING.hz > lengthOf(emote) + AGAIN)
        emote = { ...emote, tick: (now / 1000) * LANDING.hz };
      // With reduced motion nothing moves, except into the pose of an emote.
      if (!calm || emote)
        pose(
          member,
          { id: 0, tool: null, pitch: 0, modules: [], emote: emote ?? (greets ? hello : null) },
          now / 1000,
        );
    }
    renderer.render(scene, camera);
  }
  function clear() {
    if (figure) {
      pivot.remove(figure);
      discard(figure);
    }
    figure = member = emote = null;
    shown = '';
  }

  return {
    // `play` is the key of an emote to show, over and over. `gray` shows it on somebody with
    // no colours, whatever the skin. `label` is the name over their head, as in crew.js.
    mount(host, key, { hidden = false, gray = false, play = null, label = null } = {}) {
      if (!set) open(host);
      if (member) member.label = label;
      if (shown === nameOf(key, hidden, gray)) return this.play(play);
      clear();
      shown = nameOf(key, hidden, gray);
      if (gray) key = PLAIN;
      figure = dressed(key, hidden);
      if (gray) paintOver(figure, GRAY);
      stance(figure);
      // A secret keeps still, so that it gives nothing else away.
      if (!hidden)
        member = { figure, outfit: key, hand: new T.Group(), tools: new Map(), speed: 0, altitude: 0, label };
      if (gray) member.repaint = model => paintOver(model, GRAY);
      figure.add(makeFloor());
      since = performance.now();
      // Tilt about the middle, not the boots.
      figure.position.y = -0.98;
      pivot.position.y = 0.98;
      pivot.add(figure);
      this.play(play);
    },
    play(key) {
      if (!member || (emote?.key ?? null) === key) return;
      emote = key && { key, tick: (performance.now() / 1000) * LANDING.hz };
      if (key) [yaw, pitch] = [FACING, 0];
      since = performance.now();
      if (key || !calm) return;
      // One last time, to put the hands and hips back.
      pose(member, { id: 0, tool: null, pitch: 0, modules: [] }, since / 1000);
      stance(figure);
    },
    stop() {
      if (!set) return;
      cancelAnimationFrame(frame);
      clear();
      set.canvas.remove();
      pivot.removeFromParent();
      pack(set);
      set = held = null;
      yaw = FACING;
      pitch = 0;
    },
  };
}
