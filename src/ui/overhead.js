// The launcher network from above. Every launcher, receiver and catching hopper has a
// label. Pick a launcher, then click the place its capsules should go.
import { LAUNCHER } from '../data/power.js';
import { OVERHEAD } from '../data/interface.js';
import { catches, linkMetres, linkProblem } from '../sim/launchers.js';
import { siteOf } from '../world/lattice.js';
import { cross, dot, mix, unit } from '../world/surface.js';
import { escape } from './keycap.js';
import { whole } from './numbers.js';
import { titleOf } from './site-panel.js';
import { settings } from './settings.js';

const farText = metres => (metres < 1000 ? `${whole(metres)} m` : `${(metres / 1000).toFixed(1)} km`);

export function createOverhead({ send, close, view, feedback }) {
  const dialog = document.createElement('dialog');
  dialog.id = 'overhead';
  dialog.setAttribute('aria-labelledby', 'overheadTitle');
  dialog.innerHTML = `
    <div class="o-marks"></div>
    <section class="o-side">
      <h2 id="overheadTitle">Launcher network</h2>
      <p class="o-now" role="status"></p>
      <div class="o-list" role="group" aria-label="Places in range"></div>
      <p class="o-help">Drag to look around, and scroll to zoom. Click another launcher to give it orders.</p>
      <button data-act="close"><kbd class="cap">Esc</kbd>Back</button>
    </section>`;
  document.body.append(dialog);
  const find = selector => dialog.querySelector(selector);
  const marks = find('.o-marks'),
    list = find('.o-list'),
    now = find('.o-now');
  const labels = new Map(); // Building id to its label.
  const held = new Set();
  let state, id, last;
  let spot = null; // What the camera looks at. The view reads it every frame.
  let busy = false,
    problem = '';

  const ends = () => state.colony.buildings.filter(b => !b.planned && (b.kind === 'launcher' || catches(b)));
  const byId = key => state.colony.buildings.find(b => b.id === key);
  const metresPerPixel = () => (1.2 * spot.height) / innerHeight;

  // Slide over the ground: metres to the right of the picture, and up it.
  function pan(right, ahead) {
    const { radius } = state.world;
    const side = cross(spot.north, spot.p);
    const p = unit(mix(mix(spot.p, side, radius, right), spot.north, 1, ahead));
    spot.north = unit(mix(spot.north, p, 1, -dot(spot.north, p)));
    spot.p = p;
  }
  function zoom(by) {
    const most = Math.min(OVERHEAD.highest, state.world.radius * 0.8);
    spot.height = Math.max(OVERHEAD.lowest, Math.min(most, spot.height * by));
  }
  function lookAt(b) {
    const p = siteOf(state.world, b);
    const north = Math.abs(p[1]) > 0.98 ? [0, 0, 1] : [0, 1, 0];
    Object.assign(spot, { p, north: unit(mix(north, p, 1, -dot(north, p))) });
  }

  async function choose(key) {
    const b = byId(key);
    if (!b || busy) return;
    problem = '';
    if (b.kind === 'launcher') {
      id = spot.id = key;
      feedback({ type: 'rotate' });
      return render();
    }
    busy = true;
    try {
      // Choosing the same place again breaks the link.
      await send({ type: 'link', target: id, to: byId(id).link === key ? null : key });
    } catch (error) {
      feedback({ type: 'deny' });
      problem = error.message;
    } finally {
      busy = false;
      if (dialog.open) render();
    }
  }

  function render() {
    const { world, colony } = state;
    const launcher = byId(id);
    if (!launcher) return close();
    const all = ends();
    const reach = LAUNCHER.range[launcher.mk];
    for (const [key, node] of labels)
      if (!all.some(b => b.id === key)) {
        node.remove();
        labels.delete(key);
      }
    for (const b of all) {
      if (!labels.has(b.id)) {
        const node = document.createElement('button');
        node.dataset.id = b.id;
        node.tabIndex = -1; // The list at the side is the way in for the keyboard.
        labels.set(b.id, node);
        marks.append(node);
      }
      const node = labels.get(b.id);
      const shoots = b.kind === 'launcher';
      const target = shoots && b.link != null ? byId(b.link) : null;
      const from = shoots ? 0 : colony.buildings.filter(other => other.link === b.id).length;
      const note = shoots
        ? target
          ? `Fires at ${titleOf(target)}`
          : 'Fires at nothing'
        : from
          ? `${from} ${from === 1 ? 'launcher fires' : 'launchers fire'} here`
          : 'Nothing fires here';
      const html = `<b>${escape(titleOf(b))}</b><small>${escape(note)}</small>`;
      if (node.dataset.html !== html) node.innerHTML = node.dataset.html = html;
      node.className = [
        shoots ? 'shoots' : 'catches',
        b.id === id && 'chosen',
        b.id === launcher.link && 'target',
        !shoots && linkProblem(world, launcher, b) && 'far',
      ]
        .filter(Boolean)
        .join(' ');
    }
    const rows = all
      .filter(catches)
      .map(b => ({ b, metres: linkMetres(world, launcher, b) }))
      .filter(row => row.metres <= reach)
      .sort((a, b) => a.metres - b.metres || a.b.id - b.b.id)
      .slice(0, 40)
      .map(
        ({ b, metres }) =>
          `<button data-id="${b.id}" aria-pressed="${b.id === launcher.link}"><b>${escape(titleOf(b))}</b><small>${farText(metres)} away</small></button>`,
      )
      .join('');
    const html = rows || '<p>Nothing in range can catch a capsule.</p>';
    if (list.dataset.html !== html) {
      const key = document.activeElement?.dataset.id;
      list.innerHTML = list.dataset.html = html;
      if (key) list.querySelector(`[data-id="${key}"]`)?.focus();
    }
    const target = byId(launcher.link);
    const text =
      problem ||
      (target
        ? `${titleOf(launcher)} fires at ${titleOf(target)}.`
        : `Choose where ${titleOf(launcher)} should fire.`);
    if (now.textContent !== text) now.textContent = text;
    now.classList.toggle('bad', !!problem);
  }

  // Labels follow the ground, and the keys slide the camera while they are down.
  function frame(time) {
    if (!dialog.open) return;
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
    for (const [key, node] of labels) {
      const b = byId(key);
      const at = b && view().onScreen(siteOf(state.world, b), OVERHEAD.label);
      node.hidden = !at;
      if (at) node.style.transform = `translate(${at[0].toFixed(1)}px, ${at[1].toFixed(1)}px)`;
    }
    requestAnimationFrame(frame);
  }

  dialog.onclick = event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.act === 'close') return close();
    choose(Number(button.dataset.id));
  };
  let drag = null;
  dialog.onpointerdown = event => {
    if (event.target.closest('button, .o-side')) return;
    drag = [event.clientX, event.clientY];
    dialog.setPointerCapture(event.pointerId);
  };
  dialog.onpointermove = event => {
    if (!drag) return;
    const scale = metresPerPixel();
    pan((drag[0] - event.clientX) * scale, (event.clientY - drag[1]) * scale);
    drag = [event.clientX, event.clientY];
  };
  dialog.onpointerup = dialog.onpointercancel = () => (drag = null);
  dialog.addEventListener(
    'wheel',
    event => {
      if (event.target.closest('.o-list')) return;
      event.preventDefault();
      zoom(Math.exp(Math.sign(event.deltaY) * OVERHEAD.zoom));
    },
    { passive: false },
  );
  dialog.oncancel = event => {
    event.preventDefault();
    close();
  };
  dialog.onkeydown = event => {
    const { code } = event;
    event.stopPropagation();
    if (code === 'Escape' || code === settings.keys.interact) {
      event.preventDefault();
      if (!event.repeat) close(code !== 'Escape');
      return;
    }
    if (code.startsWith('Arrow')) event.preventDefault();
    held.add(code);
  };
  dialog.onkeyup = ({ code }) => held.delete(code);

  return {
    show(next, launcher) {
      state = next;
      id = launcher;
      problem = '';
      last = undefined;
      const b = byId(id);
      const target = byId(b.link);
      const metres = target ? linkMetres(state.world, b, target) : 0;
      spot = { id, height: OVERHEAD.start };
      lookAt(b);
      zoom(Math.max(1, (metres * 1.1) / OVERHEAD.start));
      view().overhead(spot);
      dialog.showModal();
      render();
      (list.querySelector('[aria-pressed="true"]') ?? find('[data-act="close"]')).focus();
      requestAnimationFrame(frame);
    },
    hide() {
      dialog.close();
      held.clear();
      drag = null;
      for (const node of labels.values()) node.remove();
      labels.clear();
      view().overhead(null);
    },
    update(next) {
      state = next;
      render();
    },
  };
}
