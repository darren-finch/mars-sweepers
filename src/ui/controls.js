import { CLICK_PIXELS, CONTROLS, TAP_MS } from '../data/interface.js';
import { LANDING } from '../data/landing.js';
import { settings } from './settings.js';

const byId = id => document.getElementById(id);
const axis = n => Math.max(-1, Math.min(1, n));

export function createControls({
  orbit,
  place, // A click on the globe, as opposed to a drag.
  select,
  pack,
  pickUp,
  scan,
  night,
  camera,
  pause,
  lockFailed,
  panel,
  tap,
  rightClick,
  emotes, // The wheel: it can borrow the mouse and the number keys.
  driving = () => false,
  aloft = () => false,
}) {
  const view = byId('view');
  const stick = byId('stick');
  const held = new Set();
  const drags = new Map();
  let poke = null; // A click on the globe that has not turned into a drag yet.
  let mode = 'off';
  let stickId, mouseId, interactId, onUnlock, onWheel;
  let pressed = -Infinity; // When the interact key or button last went down.
  let liftBrushes = false;
  let mx = 0,
    my = 0;
  let yaw = 0,
    pitch = 0,
    zoom = 0;
  let dragX = 0,
    dragY = 0;
  let sweeping = false,
    running = false,
    crouched = false;
  let wasLocked = false;
  let jumpUntil = 0;
  let lastRead = performance.now();
  let lastWheel = -Infinity;
  let slot = 0,
    slotCount = 1;
  let jets = false,
    pound = false,
    hover = false,
    grapple = false;
  // Escape always drops pointer lock. Building asks to take it back afterwards.
  let resumeLock = false;
  let captureTimer;
  const locked = () => document.pointerLockElement === view;
  const canLock = () => mode === 'ground' || (mode === 'build' && !!onUnlock);
  const toggled = id => byId(id).getAttribute('aria-pressed') === 'true';
  const toggle = id => byId(id).setAttribute('aria-pressed', String(!toggled(id)));
  const touch = () => document.body.classList.add('touch');
  if (matchMedia('(pointer: coarse)').matches) touch();

  function centreStick() {
    stickId = undefined;
    mx = my = 0;
    stick.firstElementChild.style.transform = '';
  }

  function reset() {
    emotes?.shut();
    held.clear();
    drags.clear();
    centreStick();
    mouseId = interactId = undefined;
    jumpUntil = 0;
    jets = pound = hover = grapple = false;
    yaw = pitch = zoom = dragX = dragY = 0;
    sweeping = running = crouched = false;
    byId('tRun').setAttribute('aria-pressed', 'false');
    byId('tSweep').setAttribute('aria-pressed', 'false');
  }

  // The hammer can also be used with a free cursor while browsing blueprints.
  function setMode(next, options = {}) {
    clearTimeout(captureTimer);
    reset();
    mode = next;
    onUnlock = options.onUnlock;
    onWheel = options.onWheel;
    liftBrushes = !!options.liftBrushes;
    lastRead = performance.now();
    if (!canLock() && locked()) {
      // A panel can reopen before the asynchronous unlock event arrives.
      wasLocked = false;
      document.exitPointerLock();
    }
    if (mode !== 'off') view.focus({ preventScroll: true });
  }

  function look(dx, dy, scale) {
    if (emotes?.steer(dx, dy)) return;
    const speed = scale * settings.lookSpeed;
    yaw += dx * speed * (settings.invertDriving && driving() ? -1 : 1);
    pitch += dy * speed * (settings.invert ? 1 : -1);
  }

  function cycle(sign) {
    slot = (slot + sign + slotCount) % slotCount;
    select(slot);
  }

  // Several UI reads can occur before the next simulation tick on fast displays.
  function jump() {
    jumpUntil = performance.now() + 1000 / LANDING.hz;
  }

  const down = action => held.has(settings.keys[action]);
  // Either Shift key runs unless one of them has been given another job.
  const runDown = () =>
    down('run') || (settings.keys.run === 'ShiftLeft' && held.has('ShiftRight') && !uses('ShiftRight'));
  const uses = code => Object.values(settings.keys).includes(code);
  // Either Ctrl key works unless Right Ctrl has been given another job.
  const poundCode = code =>
    code === settings.keys.pound ||
    (settings.keys.pound === 'ControlLeft' && code === 'ControlRight' && !uses('ControlRight'));

  // One key does both: it crouches on the ground, and pounds in midair.
  const crouchDown = () => [...held].some(poundCode);
  function press(code) {
    if (code === settings.keys.jump) crouched = false;
    if (poundCode(code) && settings.crouchMode === 'toggle' && !aloft()) crouched = !crouched;
  }
  // A browser closes the page on Ctrl+W, which is also crouching forward. Ask first.
  window.addEventListener('beforeunload', event => crouchDown() && event.preventDefault());

  window.addEventListener('keydown', event => {
    if (event.metaKey || mode === 'off' || event.defaultPrevented) return;
    const { code } = event;
    const { keys } = settings;
    // Ctrl with another key is a shortcut, unless Ctrl is being held to crouch.
    if (event.ctrlKey && !code.startsWith('Control') && !crouchDown()) return;
    if (event.target.matches?.('input, select, textarea')) return;
    if (event.target.tagName === 'BUTTON' && (code === 'Space' || code === 'Enter')) return;
    if (mode === 'build') {
      // The builder handles its own keys, the backpack and the hotbar. Don't
      // dispatch the same keys to the grapple or orbit.
      if (code === keys.jump && !event.repeat) jump();
      if (code === keys.run && settings.runMode === 'toggle' && !event.repeat) running = !running;
      if (code.startsWith('Arrow') || uses(code) || poundCode(code)) event.preventDefault();
      if (!event.repeat) {
        press(code);
        held.add(code);
      }
      return;
    }
    if (uses(code) || poundCode(code) || code.startsWith('Arrow')) event.preventDefault();
    if (event.repeat) return;
    if (code === keys.interact && mode === 'ground') pressed = performance.now();
    if (code === 'Escape') {
      // While the mouse is captured the browser uses Escape to release it, and
      // pointerlockchange pauses. preventDefault stops this same key press from
      // closing the menu it opens.
      if (locked()) return;
      event.preventDefault();
      return mode === 'orbit' ? orbit() : pause();
    }
    if (code === keys.map) return orbit();
    if (mode === 'orbit') {
      if (code === 'Equal' || code === 'NumpadAdd') zoom -= CONTROLS.zoomStep;
      if (code === 'Minus' || code === 'NumpadSubtract') zoom += CONTROLS.zoomStep;
    } else {
      if (code === keys.scan) return scan();
      if (code === keys.night) return night();
      if (code === keys.camera) return camera();
      if (code === keys.emote) return emotes?.press();
      if (code === keys.inventory) return panel('inventory');
      if (code === keys.records) return panel('records');
      if (code === keys.build) return panel('build');
      if (code === keys.pack) return pack();
      if (code === keys.pickup) return pickUp();
      if (poundCode(code)) pound = true;
      press(code);
      if (code === keys.hover) hover = true;
      if (code === keys.grapple) grapple = true;
      if (/^Digit[1-9]$/.test(code)) {
        const index = Number(code[5]) - 1;
        if (emotes?.number(index)) return;
        if (index < slotCount) select(index);
        return;
      }
      if (code === keys.jump) jump();
      if (code === keys.sweep && code !== keys.interact && settings.sweepMode === 'toggle')
        sweeping = !sweeping;
      if (code === keys.run && settings.runMode === 'toggle') running = !running;
    }
    held.add(code);
  });
  function letGo() {
    const quick = performance.now() - pressed < TAP_MS;
    pressed = -Infinity;
    if (quick && mode === 'ground') tap();
  }
  window.addEventListener('keyup', e => {
    held.delete(e.code);
    if (e.code === settings.keys.interact) letGo();
    if (e.code === settings.keys.emote) emotes?.release();
  });
  window.addEventListener('blur', () => {
    clearTimeout(captureTimer);
    resumeLock = false;
    reset();
  });
  document.addEventListener('visibilitychange', reset);
  document.addEventListener('pointerlockchange', () => {
    const lost = wasLocked && !locked();
    wasLocked = locked();
    if (wasLocked) clearTimeout(captureTimer);
    if (locked() && !canLock()) {
      wasLocked = false;
      return document.exitPointerLock();
    }
    if (!lost) {
      resumeLock = false;
      return;
    }
    reset();
    if (resumeLock) {
      resumeLock = false;
      resumeBuilding();
      return;
    }
    // Escape leaves the hammer before normal ground controls can pause.
    if (mode === 'ground') pause();
    else if (mode === 'build') onUnlock?.();
  });

  // Escape can release a new lock requested during the same keydown. Wait
  // for that event to finish. Check the actual lock (older browsers return
  // void), and stop on success, a mode change, blur or a persistent denial.
  function resumeBuilding() {
    clearTimeout(captureTimer);
    captureTimer = setTimeout(() => lock(true), 0);
  }
  function lock(building = false, attempt = 0) {
    clearTimeout(captureTimer);
    if (!canLock() || locked() || document.hidden || !document.hasFocus()) return;
    const delays = building ? [120, 400, 850, 1200] : [1300];
    if (attempt === delays.length) {
      if (!building) lockFailed();
      return;
    }
    captureTimer = setTimeout(() => lock(building, attempt + 1), delays[attempt]);
    try {
      view.requestPointerLock?.()?.catch(() => {});
    } catch {
      // Click-drag remains available where browsers forbid pointer lock.
    }
  }
  view.addEventListener('contextmenu', e => e.preventDefault());
  view.addEventListener('pointerdown', e => {
    if (mode === 'off' || e.defaultPrevented) return;
    if (e.pointerType === 'touch') touch();
    // Before asking for the mouse: a pending lock refuses pointer capture.
    if (!locked()) {
      drags.set(e.pointerId, { x: e.clientX, y: e.clientY });
      view.setPointerCapture(e.pointerId);
    }
    // A second finger is a pinch.
    poke = mode === 'orbit' && e.button === 0 && drags.size === 1 ? { x: e.clientX, y: e.clientY } : null;
    if (mode === 'ground' && e.pointerType === 'mouse') {
      if (emotes?.click()) return;
      if (e.button === 0) {
        mouseId = e.pointerId;
        if (settings.sweepMode === 'toggle' && locked()) sweeping = !sweeping;
      }
      if (e.button === 2 && rightClick()) return;
      if (!locked()) lock();
    }
  });
  document.addEventListener('mousemove', e => {
    if (canLock() && locked()) look(e.movementX, e.movementY, CONTROLS.mouse);
  });
  view.addEventListener('pointermove', e => {
    const point = drags.get(e.pointerId);
    if (!point || locked()) return;
    if (poke && Math.hypot(e.clientX - poke.x, e.clientY - poke.y) > CLICK_PIXELS) poke = null;
    if (mode === 'orbit' && drags.size === 2) {
      const [first, second] = drags.values();
      const anchor = first === point ? second : first;
      const before = Math.hypot(point.x - anchor.x, point.y - anchor.y);
      const after = Math.hypot(e.clientX - anchor.x, e.clientY - anchor.y);
      if (before && after) zoom += Math.log(before / after);
    } else if (mode === 'orbit') {
      dragX += e.clientX - point.x;
      dragY += e.clientY - point.y;
    } else look(e.clientX - point.x, e.clientY - point.y, CONTROLS.drag);
    point.x = e.clientX;
    point.y = e.clientY;
  });
  function release(e) {
    if (poke && mode === 'orbit' && e.type === 'pointerup' && drags.has(e.pointerId)) place(poke.x, poke.y);
    poke = null;
    drags.delete(e.pointerId);
    if (e.pointerId === mouseId) mouseId = undefined;
    if (e.pointerId === stickId) centreStick();
  }
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  view.addEventListener(
    'wheel',
    e => {
      if (mode === 'off' || !e.deltaY) return;
      e.preventDefault();
      const sign = Math.sign(e.deltaY);
      if (mode === 'orbit') zoom += sign * CONTROLS.zoomStep;
      else if (e.timeStamp - lastWheel >= CONTROLS.wheelDelay) {
        lastWheel = e.timeStamp;
        if (mode === 'build') onWheel?.(sign);
        else cycle(sign);
      }
    },
    { passive: false },
  );

  function steer(e) {
    if (stickId !== e.pointerId) return;
    const { left, top, width } = stick.getBoundingClientRect();
    const x = (e.clientX - left - width / 2) / (width * 0.4);
    const y = (e.clientY - top - width / 2) / (width * 0.4);
    const length = Math.hypot(x, y);
    const scale = length < CONTROLS.deadZone ? 0 : 1 / Math.max(1, length);
    mx = x * scale;
    my = -y * scale;
    const reach = width * 0.3;
    stick.firstElementChild.style.transform = `translate(${mx * reach}px, ${-my * reach}px)`;
  }
  stick.onpointerdown = e => {
    if (stickId !== undefined) return;
    stickId = e.pointerId;
    stick.setPointerCapture(stickId);
    steer(e);
  };
  stick.onpointermove = steer;
  stick.onlostpointercapture = release;
  const interact = byId('tInteract');
  interact?.addEventListener('pointerdown', e => {
    if (mode !== 'ground' || interactId !== undefined) return;
    interactId = e.pointerId;
    // The browser refuses this while it holds the mouse.
    if (!locked()) interact.setPointerCapture(interactId);
    pressed = performance.now();
  });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
    interact?.addEventListener(event, e => {
      if (e.pointerId !== interactId) return;
      interactId = undefined;
      if (event === 'pointerup') letGo();
    });
  byId('tSweep').onclick = () => toggle('tSweep');
  byId('tRun').onclick = () => toggle('tRun');
  byId('tJump').onpointerdown = e => {
    e.currentTarget.setPointerCapture(e.pointerId);
    jets = true;
    jump();
  };
  byId('tJump').onlostpointercapture = () => {
    jets = false;
  };
  byId('tJump').onclick = e => {
    if (!e.detail) jump();
  };
  byId('tPound').onclick = () => {
    pound = true;
  };
  byId('tHover').onclick = () => {
    hover = true;
  };
  byId('tGrapple').onclick = () => {
    grapple = true;
  };
  byId('closer').onclick = () => {
    zoom -= CONTROLS.zoomStep;
  };
  byId('farther').onclick = () => {
    zoom += CONTROLS.zoomStep;
  };

  function read(ticks) {
    const now = performance.now();
    const turn = Math.min(0.05, (now - lastRead) / 1000) * CONTROLS.turn;
    const ground = mode === 'ground';
    const walking = ground || mode === 'build';
    const interact = ground && (interactId !== undefined || down('interact'));
    const hold = settings.sweepMode === 'hold';
    const input = {
      move: walking ? axis(my + down('forward') - down('back')) : 0,
      strafe: walking ? axis(mx + down('right') - down('left')) : 0,
      yaw: yaw + turn * (held.has('ArrowRight') - held.has('ArrowLeft')),
      pitch: pitch + turn * (held.has('ArrowUp') - held.has('ArrowDown')),
      jump: walking && lastRead < jumpUntil,
      holdJump: walking && (jets || down('jump')),
      pound: ground && pound,
      crouch: walking && (crouched || (settings.crouchMode === 'hold' && crouchDown())),
      hover: walking && hover,
      grapple: ground && grapple,
      interact,
      sweep:
        ground &&
        !interact &&
        (sweeping || toggled('tSweep') || (hold && (mouseId !== undefined || down('sweep')))),
      // Vehicle brushes are automatic unless Run is held, including in a panel.
      run:
        liftBrushes ||
        (walking && (running || toggled('tRun') || (settings.runMode === 'hold' && runDown()))),
      zoom,
      dragX,
      dragY,
    };
    lastRead = now;
    if (ticks) pound = hover = grapple = false;
    yaw = pitch = zoom = dragX = dragY = 0;
    return input;
  }
  return {
    read,
    setMode,
    lock,
    resumeBuilding,
    tilt(radians) {
      pitch += radians;
    },
    locked,
    keep() {
      resumeLock = locked();
    },
    cycle,
    setSlots(count, selected) {
      slotCount = count;
      slot = selected;
    },
  };
}
