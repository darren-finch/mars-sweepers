// Photographs the 3D kit for icons, and runs the shop inspector the player can turn.
import * as T from 'three';
import { calm } from '../core/util.js';
import { freeKitModel, kitKeys, kitModel } from './kit-models.js';

const pictures = new Map();
const listeners = new Set();
let warming = false;
let shot = null;

function shotKit() {
  if (shot) return shot;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = T.SRGBColorSpace;
  shot = { canvas, renderer };
  return shot;
}

function lights(scene) {
  const key = new T.DirectionalLight(0xffead0, 2.35);
  key.position.set(-3, 5, 4);
  scene.add(key, new T.HemisphereLight(0xfff4e5, 0xc28a78, 1.65));
}

function fit(model, camera, pad = 1.35) {
  const bounds = new T.Box3().setFromObject(model);
  const size = bounds.getSize(new T.Vector3());
  const centre = bounds.getCenter(new T.Vector3());
  model.position.sub(centre);
  const radius = Math.max(size.x, size.y, size.z, 0.2) * pad;
  camera.near = radius / 40;
  camera.far = radius * 20;
  camera.position.set(radius * 0.85, radius * 0.48, radius * 1.15);
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  return radius;
}

function snapshot(key) {
  const { canvas, renderer } = shotKit();
  const scene = new T.Scene();
  lights(scene);
  const camera = new T.PerspectiveCamera(32, 1, 0.05, 40);
  const { model, shared } = kitModel(key);
  scene.add(model);
  fit(model, camera);
  renderer.render(scene, camera);
  const url = canvas.toDataURL('image/png');
  scene.remove(model);
  freeKitModel(model, shared);
  return url;
}

export function kitPicture(key) {
  return pictures.get(key) ?? '';
}

export function onKitPictures(listener) {
  listeners.add(listener);
}

function announce() {
  for (const listener of listeners) listener();
}

export function warmKitPictures() {
  if (warming || typeof document === 'undefined') return;
  warming = true;
  const keys = kitKeys().filter(key => !pictures.has(key));
  let i = 0;
  const step = () => {
    const end = Math.min(keys.length, i + 2);
    try {
      for (; i < end; i++) pictures.set(keys[i], snapshot(keys[i]));
    } catch {
      // One model that will not photograph must not leave the rest as drawings.
      i = end;
    }
    announce();
    if (i < keys.length) requestAnimationFrame(step);
  };
  step();
}

export function createInspector() {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-label', 'Drag to turn the selected kit');
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene();
  lights(scene);
  const camera = new T.PerspectiveCamera(32, 1, 0.05, 80);
  const pivot = new T.Group();
  scene.add(pivot);
  let current = null,
    shared = false,
    key = '',
    yaw = 0.7,
    pitch = 0.28,
    radius = 1,
    dragging = false,
    lastX = 0,
    lastY = 0,
    frame = 0,
    running = false;

  function resize() {
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function draw() {
    if (!running) return;
    resize();
    pivot.rotation.set(pitch, yaw, 0);
    if (!calm && !dragging) yaw += 0.006;
    renderer.render(scene, camera);
    frame = requestAnimationFrame(draw);
  }

  function clear() {
    if (!current) return;
    pivot.remove(current);
    freeKitModel(current, shared);
    current = null;
  }

  canvas.addEventListener('pointerdown', event => {
    dragging = true;
    lastX = event.clientX;
    lastY = event.clientY;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (!dragging) return;
    yaw += (event.clientX - lastX) * 0.01;
    pitch = Math.max(-0.9, Math.min(0.9, pitch + (event.clientY - lastY) * 0.01));
    lastX = event.clientX;
    lastY = event.clientY;
  });
  const stopDrag = () => {
    dragging = false;
  };
  canvas.addEventListener('pointerup', stopDrag);
  canvas.addEventListener('pointercancel', stopDrag);

  return {
    canvas,
    mount(host, next) {
      if (canvas.parentNode !== host) host.prepend(canvas);
      if (next !== key) {
        key = next;
        yaw = 0.7;
        pitch = 0.28;
        clear();
        const built = kitModel(next);
        current = built.model;
        shared = built.shared;
        pivot.add(current);
        radius = fit(current, camera, 1.45);
        camera.position.set(radius * 0.85, radius * 0.48, radius * 1.15);
        camera.lookAt(0, 0, 0);
      }
      if (!running) {
        running = true;
        draw();
      }
    },
    stop() {
      running = false;
      cancelAnimationFrame(frame);
      clear();
      key = '';
      canvas.remove();
    },
  };
}
