// Mouse, keyboard and touch.
import { $, abs, clamp } from '../core/util.js';
import { V, flat } from '../world/terrain.js';
import { audio } from './sound.js';
import { machLock } from '../sim/factory.js';
import { belt, build, cycle, inp, keys, pick, put, spin, use } from '../sim/player.js';
import { hud } from '../sim/progress.js';
import { busy, lock, toggle } from './panels.js';
import { shared } from '../core/shared.js';

{
  const m = $('mapc');
  let on = 0,
    x = 0,
    y = 0;
  m.addEventListener('pointerdown', e => {
    on = 1;
    x = e.clientX;
    y = e.clientY;
    try {
      m.setPointerCapture(e.pointerId);
    } catch (_) {}
  });
  m.addEventListener('pointermove', e => {
    if (!on) return;
    const r = V().crossVectors(shared.OV.u, shared.OV.d).normalize();
    shared.OV.d.applyAxisAngle(shared.OV.u, -(e.clientX - x) * 0.006);
    shared.OV.d.applyAxisAngle(r, -(e.clientY - y) * 0.006).normalize();
    flat(shared.OV.u, shared.OV.d);
    x = e.clientX;
    y = e.clientY;
  });
  for (const t of ['pointerup', 'pointercancel']) m.addEventListener(t, () => (on = 0));
  m.addEventListener(
    'wheel',
    e => {
      e.preventDefault();
      shared.OV.z = clamp(shared.OV.z * (e.deltaY > 0 ? 1.08 : 0.93), 0.72, 1.4);
    },
    { passive: false },
  );
}
document.addEventListener('pointerlockchange', () => {
  const w = shared.locked;
  shared.locked = document.pointerLockElement === $('view');
  if (w && !shared.locked && shared.playing && !busy()) shared.open('menu');
});
const look = (dx, dy, k = 0.0023) => {
  const s = k * +$('sens').value;
  spin(-dx * s);
  shared.P.pitch = clamp(shared.P.pitch - dy * s, -1.45, 1.3);
};
let lx = 0,
  ly = 0,
  lookId = null,
  stickId = null;
const cv = $('view');
const isTouch = () => {
  if (!document.body.classList.contains('touch')) {
    document.body.classList.add('touch');
    $('goal').dataset.g = 'none';
    hud();
  }
};
if (matchMedia('(pointer:coarse)').matches) document.body.classList.add('touch');
cv.addEventListener('pointerdown', e => {
  if (!shared.playing || busy()) return;
  audio();
  if (e.pointerType === 'touch') {
    isTouch();
    if (shared.P.build && e.clientX > innerWidth * 0.4) {
      put();
      return;
    }
    if (e.clientX < innerWidth * 0.4 && stickId === null) {
      stickId = e.pointerId;
      stick(e);
    } else {
      lookId = e.pointerId;
      lx = e.clientX;
      ly = e.clientY;
    }
    try {
      cv.setPointerCapture(e.pointerId);
    } catch (_) {}
    return;
  }
  if (!shared.locked) lock();
  if (shared.P.build) {
    if (e.button === 0) put();
    else {
      shared.P.build = false;
      shared.bar();
    }
    return;
  }
  if (e.button === 0) {
    inp.sweep = true;
    lx = e.clientX;
    ly = e.clientY;
  }
});
const stick = e => {
  const b = $('stick').getBoundingClientRect(),
    x = clamp((e.clientX - b.left - 60) / 48, -1, 1),
    y = clamp((e.clientY - b.top - 60) / 48, -1, 1);
  inp.jx = abs(x) < 0.12 ? 0 : x;
  inp.jz = abs(y) < 0.12 ? 0 : y;
  $('stick').firstChild.style.transform = `translate(${x * 35}px,${y * 35}px)`;
};
addEventListener('pointermove', e => {
  if (!shared.playing || busy()) return;
  if (e.pointerType === 'touch') {
    if (e.pointerId === stickId) stick(e);
    else if (e.pointerId === lookId) {
      look(e.clientX - lx, e.clientY - ly, 0.006);
      lx = e.clientX;
      ly = e.clientY;
    }
    return;
  }
  if (shared.locked) look(clamp(e.movementX, -200, 200), clamp(e.movementY, -200, 200));
  else if (inp.sweep) {
    look(e.clientX - lx, e.clientY - ly, 0.005);
    lx = e.clientX;
    ly = e.clientY;
  }
});
const letGo = e => {
  if (e.pointerId === stickId) {
    stickId = null;
    inp.jx = inp.jz = 0;
    $('stick').firstChild.style.transform = '';
  }
  if (e.pointerId === lookId) lookId = null;
  if (e.pointerType !== 'touch') inp.sweep = false;
};
addEventListener('pointerup', letGo);
addEventListener('pointercancel', letGo);
cv.addEventListener('contextmenu', e => e.preventDefault());
$('tSweep').onclick = e => {
  if (shared.P.car >= 0) {
    shared.P.lift = !shared.P.lift;
    return;
  }
  inp.tog = !inp.tog;
  e.currentTarget.classList.toggle('on', inp.tog);
};
$('tJump').onpointerdown = () => (inp.jump = true);
for (const v of ['pointerup', 'pointercancel', 'pointerleave'])
  $('tJump').addEventListener(v, () => (inp.jump = false));
$('tUse').onclick = () => use();
$('tBuild').onclick = () => build();
addEventListener('keydown', e => {
  if (!shared.playing || (e.target.tagName === 'INPUT' && e.code !== 'Escape')) return;
  const c = e.code;
  if (e.repeat) {
    if (!busy() && /Space|Arrow/.test(c)) e.preventDefault();
    return;
  }
  if (c === 'KeyB' || (c === 'Tab' && !busy())) {
    e.preventDefault();
    return toggle('shop');
  }
  if (c === 'KeyM') return toggle('map');
  if (c === 'Escape' || c === 'KeyP') {
    if (shared.P.build) {
      shared.P.build = false;
      shared.bar();
    } else busy() ? shared.close() : shared.open('menu');
    return;
  }
  if (busy()) return;
  if (/Space|Arrow/.test(c)) e.preventDefault();
  keys[c] = true;
  if (c === 'KeyE') use();
  if (c === 'KeyF') build();
  if (c === 'KeyL') shared.P.lamp = !shared.P.lamp;
  if (c === 'KeyQ') cycle(1);
  if (shared.P.build && c === 'KeyR') shared.BB.t++;
  if (shared.P.build && /^Digit[1-7]$/.test(c)) {
    if (!machLock(c[5] - 1)) shared.startBuild(c[5] - 1);
    return;
  }
  if (/^Digit[1-9]$/.test(c)) {
    const i = belt()[c[5] - 1];
    if (i != null) pick(i);
  }
});
let wh = 0;
cv.addEventListener(
  'wheel',
  e => {
    e.preventDefault();
    const n = performance.now();
    if (shared.playing && !busy() && shared.P.car < 0 && n - wh > 120 && e.deltaY) {
      wh = n;
      cycle(e.deltaY > 0 ? 1 : -1);
    }
  },
  { passive: false },
);
addEventListener('keyup', e => (keys[e.code] = false));
addEventListener('blur', () => {
  for (const k in keys) keys[k] = false;
  inp.sweep = false;
});
