// The launcher network from above. Every launcher, receiver and catching hopper has a
// label. Pick a launcher, then click the place its capsules should go.
import { LAUNCHER } from '../data/power.js';
import { OVERHEAD } from '../data/interface.js';
import { catches, linkMetres, linkProblem } from '../sim/launchers.js';
import { siteOf } from '../world/lattice.js';
import { escape } from './keycap.js';
import { whole } from './numbers.js';
import { titleOf } from './site-panel.js';
import { createSkyCamera, LOOK_HELP } from './sky-camera.js';

const farText = metres => (metres < 1000 ? `${whole(metres)} m` : `${(metres / 1000).toFixed(1)} km`);

export function createOverhead({ send, close, view, feedback }) {
  const dialog = document.createElement('dialog');
  dialog.id = 'overhead';
  dialog.className = 'sky';
  dialog.setAttribute('aria-labelledby', 'overheadTitle');
  dialog.innerHTML = `
    <div class="o-marks"></div>
    <section class="o-side">
      <h2 id="overheadTitle">Launcher network</h2>
      <p class="o-now" role="status"></p>
      <div class="o-list" data-scroll role="group" aria-label="Places in range"></div>
      <p class="o-help">Click another launcher to give it orders. ${LOOK_HELP}</p>
      <button data-act="close"><kbd class="cap">Esc</kbd>Back</button>
    </section>`;
  document.body.append(dialog);
  const find = selector => dialog.querySelector(selector);
  const marks = find('.o-marks'),
    list = find('.o-list'),
    now = find('.o-now');
  let state, id;
  let busy = false,
    problem = '';

  const ends = () => state.colony.buildings.filter(b => !b.planned && (b.kind === 'launcher' || catches(b)));
  const byId = key => state.colony.buildings.find(b => b.id === key);
  const sky = createSkyCamera({
    dialog,
    marks,
    view,
    world: () => state.world,
    building: byId,
    tap: choose,
    close,
  });

  async function choose(key) {
    const b = byId(key);
    if (!b || busy) return;
    problem = '';
    if (b.kind === 'launcher') {
      id = sky.spot.id = key;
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
    const rows = all.map(b => {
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
      const style = [
        shoots ? 'shoots' : 'catches',
        b.id === id && 'chosen',
        b.id === launcher.link && 'target',
        !shoots && linkProblem(world, launcher, b) && 'far',
      ]
        .filter(Boolean)
        .join(' ');
      return { id: b.id, html, style };
    });
    sky.label(rows);
    const places = all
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
    const html = places || '<p>Nothing in range can catch a capsule.</p>';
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

  dialog.onclick = event => {
    const button = event.target.closest('.o-side button');
    if (!button) return;
    if (button.dataset.act === 'close') return close();
    choose(Number(button.dataset.id));
  };

  return {
    show(next, launcher) {
      state = next;
      id = launcher;
      problem = '';
      const b = byId(id);
      const target = byId(b.link);
      const metres = target ? linkMetres(state.world, b, target) : 0;
      sky.start(siteOf(state.world, b), Math.max(OVERHEAD.start, metres * 1.1), { id });
      render();
      (list.querySelector('[aria-pressed="true"]') ?? find('[data-act="close"]')).focus();
    },
    hide: sky.stop,
    update(next) {
      state = next;
      render();
    },
  };
}
