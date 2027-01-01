// Looking down on the factory: a full-screen dialog whose camera slides, turns and zooms
// over the ground, with labels that stay over their buildings. The launcher network and the
// robot controller both use it.
import { calm } from '../core/util.js';
import { OVERHEAD } from '../data/interface.js';
import { siteOf } from '../world/lattice.js';
import { cross, dot, mix, slerp, unit } from '../world/surface.js';
import { settings } from './settings.js';

export const LOOK_HELP =
  'Drag to look around and scroll to zoom. Drag with the right mouse button, or hold Q or E, to turn.';

// `world` gives the planet, `building` finds one by its id, and `tap` is told the id of a
// building that was clicked. `frame` runs before every picture.
export function createSkyCamera({ dialog, marks, view, world, building, tap, close, frame = () => {} }) {
  const labels = new Map(); // Building id to its label.
  const held = new Set();
  let spot = null, // What the camera looks at. The view reads it every frame.
    last,
    flight = null, // On its way to a building: where from, where to and how far along.
    drag = null;

  const metresPerPixel = () => (1.2 * spot.height) / innerHeight;
  const flat = (v, p) => unit(mix(v, p, 1, -dot(v, p)));

  function moveTo(p) {
    spot.north = flat(spot.north, p);
    spot.p = p;
  }
  // Slide over the ground: metres to the right of the picture, and up it.
  function pan(right, ahead) {
    flight = null;
    const side = cross(spot.north, spot.p);
    moveTo(unit(mix(mix(spot.p, side, world().radius, right), spot.north, 1, ahead)));
  }
  function zoom(by) {
    const most = Math.min(OVERHEAD.highest, world().radius * 0.8);
    spot.height = Math.max(OVERHEAD.lowest, Math.min(most, spot.height * by));
  }
  function turn(radians) {
    const side = cross(spot.north, spot.p);
    spot.north = flat(mix(spot.north, side, Math.cos(radians), Math.sin(radians)), spot.p);
  }
  function goTo(b) {
    const to = siteOf(world(), b);
    if (calm) moveTo(to);
    else flight = { from: spot.p, to, t: 0 };
  }

  function place() {
    for (const [id, node] of labels) {
      const b = building(id);
      const at = b && view().onScreen(siteOf(world(), b), OVERHEAD.label);
      node.hidden = !at;
      node.at = at;
      if (at) node.style.transform = `translate(${at[0].toFixed(1)}px, ${at[1].toFixed(1)}px)`;
    }
  }
  function run(time) {
    if (!dialog.open || !spot) return;
    const seconds = Math.min(0.1, (time - (last ?? time)) / 1000);
    last = time;
    const { keys } = settings;
    const on = (...codes) => codes.some(code => held.has(code));
    const step = OVERHEAD.pan * spot.height * seconds;
    const right = on(keys.right, 'ArrowRight') - on(keys.left, 'ArrowLeft');
    const ahead = on(keys.forward, 'ArrowUp') - on(keys.back, 'ArrowDown');
    if (right || ahead) pan(right * step, ahead * step);
    if (on('Equal', 'NumpadAdd')) zoom(Math.exp(-seconds * 1.5));
    if (on('Minus', 'NumpadSubtract')) zoom(Math.exp(seconds * 1.5));
    const way = on('KeyE') - on('KeyQ');
    if (way) turn(way * OVERHEAD.turn * seconds);
    if (flight) {
      const { from, to } = flight;
      flight.t = Math.min(1, flight.t + seconds / OVERHEAD.fly);
      moveTo(slerp(from, to, flight.t * flight.t * (3 - 2 * flight.t)));
      if (flight?.t === 1) flight = null;
    }
    frame(spot);
    place();
    requestAnimationFrame(run);
  }

  // The label over the building nearest to a click on the ground.
  function under(x, y) {
    let best = null,
      least = OVERHEAD.tap;
    for (const [id, node] of labels) {
      const away = node.at ? Math.hypot(node.at[0] - x, node.at[1] - y) : Infinity;
      if (away < least) [best, least] = [id, away];
    }
    return best;
  }

  const onGround = event => event.target === dialog || event.target === marks;
  dialog.addEventListener('pointerdown', event => {
    if (!onGround(event)) return;
    drag = { x: event.clientX, y: event.clientY, turns: event.button === 2, moved: 0 };
    dialog.setPointerCapture(event.pointerId);
  });
  dialog.addEventListener('pointermove', event => {
    if (!drag) return;
    const x = event.clientX - drag.x,
      y = event.clientY - drag.y;
    Object.assign(drag, { x: event.clientX, y: event.clientY, moved: drag.moved + Math.hypot(x, y) });
    if (drag.turns) turn(-x * OVERHEAD.swing);
    else pan(-x * metresPerPixel(), y * metresPerPixel());
  });
  dialog.addEventListener('pointerup', event => {
    const still = drag && !drag.turns && drag.moved < 4;
    drag = null;
    const id = still ? under(event.clientX, event.clientY) : null;
    if (id !== null) tap(id);
  });
  dialog.addEventListener('pointercancel', () => (drag = null));
  dialog.addEventListener('contextmenu', event => event.preventDefault());
  dialog.addEventListener(
    'wheel',
    event => {
      if (event.target.closest('[data-scroll]')) return;
      event.preventDefault();
      zoom(Math.exp(Math.sign(event.deltaY) * OVERHEAD.zoom));
    },
    { passive: false },
  );
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    close();
  });
  dialog.addEventListener('keydown', event => {
    const { code } = event;
    event.stopPropagation();
    if (event.target.matches('input')) return;
    if (code === 'Escape') {
      event.preventDefault();
      if (!event.repeat) close(false);
      return;
    }
    if (code.startsWith('Arrow')) event.preventDefault();
    held.add(code);
  });
  dialog.addEventListener('keyup', ({ code }) => held.delete(code));
  // A key let go of in another window would hold the camera in a turn for ever.
  addEventListener('blur', () => held.clear());

  return {
    goTo,
    // Begin over a place, this many metres up. `more` is for the view.
    start(p, height, more = {}) {
      const north = Math.abs(p[1]) > 0.98 ? [0, 0, 1] : [0, 1, 0];
      spot = { p, north: flat(north, p), height, ...more };
      zoom(1);
      last = undefined;
      flight = null;
      view().overhead(spot);
      dialog.showModal();
      requestAnimationFrame(run);
      return spot;
    },
    stop() {
      dialog.close();
      held.clear();
      drag = spot = flight = null;
      for (const node of labels.values()) node.remove();
      labels.clear();
      view().overhead(null);
    },
    get spot() {
      return spot;
    },
    // One label for each row: { id, html, style }.
    label(rows) {
      const ids = new Set(rows.map(row => row.id));
      for (const [id, node] of labels)
        if (!ids.has(id)) {
          node.remove();
          labels.delete(id);
        }
      for (const { id, html, style } of rows) {
        if (!labels.has(id)) {
          const node = document.createElement('button');
          node.dataset.id = id;
          node.tabIndex = -1; // The list at the side is the way in for the keyboard.
          node.hidden = true;
          node.onclick = () => tap(id);
          labels.set(id, node);
          marks.append(node);
        }
        const node = labels.get(id);
        if (node.dataset.html !== html) node.innerHTML = node.dataset.html = html;
        if (node.className !== style) node.className = style;
      }
    },
  };
}
