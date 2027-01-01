// The robot controller: every robot dock from above, with lines to the robots that belong to
// the one that was picked, and everything the shop can do for robots.
import { calm } from '../core/util.js';
import { OVERHEAD } from '../data/interface.js';
import { ROBOTS } from '../data/robots.js';
import { siteOf } from '../world/lattice.js';
import { dot } from '../world/surface.js';
import { asksHtml, askText, dockOrder, dustsHtml } from './dock-orders.js';
import { robotCards, robotDetail } from './fleet-page.js';
import { cap, escape } from './keycap.js';
import { whole } from './numbers.js';
import { createSkyCamera, LOOK_HELP } from './sky-camera.js';
import { problemOf, titleOf } from './site-panel.js';

const DOING = { sweep: 'sweeping', drive: 'driving', unload: 'unloading', refit: 'getting new parts' };

export function createRobotController({ send, close, view, feedback }) {
  const dialog = document.createElement('dialog');
  dialog.id = 'robotController';
  dialog.className = 'sky';
  dialog.setAttribute('aria-labelledby', 'robotControllerTitle');
  dialog.innerHTML = `
    <div class="o-marks"></div>
    <section class="o-side">
      <h2 id="robotControllerTitle">Robot controller</h2>
      <nav aria-label="Robot controller"><button data-tab="docks">Docks</button><button data-tab="robots">Robots</button></nav>
      <div class="c-page" data-scroll tabindex="-1"></div>
      <p class="o-now" role="status"></p>
      <p class="o-help">${LOOK_HELP}</p>
      <button data-close><kbd class="cap">Esc</kbd>Close</button>
    </section>`;
  document.body.append(dialog);
  const find = selector => dialog.querySelector(selector);
  const page = find('.c-page'),
    status = find('.o-now');
  let state,
    tab = 'docks',
    picked = null, // The dock whose robots are shown.
    kind = 'crumb', // The robot on the Robots tab.
    actions = [],
    drawn = '',
    busy = false;

  const byId = id => state.colony.buildings.find(b => b.id === id);
  const rowOf = id => state.fleet?.docks.find(dock => dock.id === id);
  const sky = createSkyCamera({
    dialog,
    marks: find('.o-marks'),
    view,
    world: () => state.world,
    building: byId,
    tap: id => pick(id === picked ? null : id),
    close,
  });

  function pick(id, fly = false) {
    picked = id;
    tab = 'docks';
    status.textContent = '';
    sky.spot.crew = { dock: id };
    if (fly && id !== null) sky.goTo(byId(id));
    feedback({ type: 'rotate' });
    render();
    page.scrollTop = 0;
  }

  const short = dock => Object.values(dock.asks).some(ask => ask.crew < ask.need);
  const asked = ([key, ask]) =>
    `${ROBOTS[key].plural}: ${whole(ask.crew)}${ask.wanted ? ` of ${whole(ask.wanted)}` : ''}`;
  const countsOf = dock => Object.entries(dock.asks).map(asked).join(', ') || 'No robots';

  function listHtml() {
    const { docks } = state.fleet;
    if (!docks.length) return '<p>Build a robot dock with the hammer, and it shows up here.</p>';
    const rows = docks
      .map(dock => {
        const note = dock.reason
          ? 'Its output is blocked'
          : short(dock)
            ? 'Waiting for more robots'
            : dock.open
              ? `${whole(dock.open)} regions left`
              : 'Everything near it is clean';
        return `<button data-dock="${dock.id}" class="${dock.reason || short(dock) ? 'short' : ''}"><b>${escape(titleOf(byId(dock.id)))}</b><small>${countsOf(dock)}. ${note}.</small></button>`;
      })
      .join('');
    const roaming = Object.entries(state.fleet.kinds)
      .filter(([, row]) => row.total)
      .map(([key, row]) => `${ROBOTS[key].plural}: ${whole(row.working)} of ${whole(row.total)} working`)
      .join('. ');
    return `<p>${roaming ? `${roaming}.` : 'You have no robots yet. Buy some on the Robots tab.'}</p><div class="c-docks">${rows}</div>`;
  }

  // What the robots of the picked dock are doing right now.
  function doingText(dock) {
    const counts = {};
    for (const robot of state.nearRobots.values()) {
      if (robot.dock !== dock.id) continue;
      const doing = DOING[robot.job.type] ?? 'waiting';
      counts[doing] = (counts[doing] ?? 0) + 1;
    }
    const parts = Object.entries(counts).map(([doing, n]) => `${whole(n)} ${doing}`);
    return parts.length ? `Right now: ${parts.join(', ')}.` : '';
  }

  function dockHtml(dock) {
    const b = byId(dock.id);
    const held = `It holds ${whole(dock.held)} of ${whole(dock.buffer)} kg.`;
    return `<button data-dock="" class="c-back">All docks</button>
      <h3>${escape(titleOf(b))}, Mk.${dock.mk}</h3>
      <p class="${dock.reason ? 'bad' : ''}">${dock.reason ? problemOf(dock.reason) : held}</p>
      <p>${doingText(dock)}</p>
      ${asksHtml(dock, state)}${dustsHtml(dock, state)}
      ${dock.idle && state.fleet.docks.length > 1 ? '<button data-act="moveCrew">Send waiting Crumbs to another dock</button>' : ''}`;
  }

  const button = (text, command, { disabled = false, style = '' } = {}) =>
    `<button class="${style}" data-cmd="${actions.push(command) - 1}" ${disabled ? 'disabled' : ''}>${text}</button>`;
  function robotsHtml() {
    const cards = robotCards(state);
    const card = cards.find(row => row.key === kind);
    return `<div class="c-kinds" role="group" aria-label="Robots">${cards
      .map(row => `<button data-robot="${row.key}" aria-pressed="${row.key === kind}">${row.name}</button>`)
      .join('')}</div>${robotDetail(card, { state, button }, { docks: false })}`;
  }

  function render() {
    if (!dialog.open || !state.fleet) return;
    const dock = rowOf(picked);
    if (picked !== null && !dock) {
      picked = null;
      sky.spot.crew = { dock: null };
    }
    sky.label(
      state.fleet.docks.map(row => ({
        id: row.id,
        html: `<b>${escape(titleOf(byId(row.id)))}</b><small>${countsOf(row)}</small>`,
        style: [row.id === picked && 'chosen', (row.reason || short(row)) && 'short']
          .filter(Boolean)
          .join(' '),
      })),
    );
    actions = [];
    const html = tab === 'robots' ? robotsHtml() : dock ? dockHtml(dock) : listHtml();
    for (const node of dialog.querySelectorAll('[data-tab]'))
      node.setAttribute('aria-pressed', String(node.dataset.tab === tab));
    page.classList.toggle('shop', tab === 'robots');
    if (html === drawn) return;
    drawn = html;
    // The same button keeps the focus when the numbers around it change.
    const { act, kind: key, value, cmd, dock: to, robot } = document.activeElement?.dataset ?? {};
    const again = act
      ? `[data-act="${act}"]${key ? `[data-kind="${key}"]` : ''}${value ? `[data-value="${value}"]` : ''}`
      : cmd
        ? `[data-cmd="${cmd}"]`
        : to
          ? `[data-dock="${to}"]`
          : robot && `[data-robot="${robot}"]`;
    const scroll = page.scrollTop;
    page.innerHTML = html;
    page.scrollTop = scroll;
    if (!dialog.contains(document.activeElement) || document.activeElement === document.body)
      (again && page.querySelector(again))?.focus({ preventScroll: true });
  }

  async function run(command, done = '') {
    if (busy) return;
    busy = true;
    status.classList.remove('bad');
    try {
      await send(command);
      status.textContent = done;
    } catch (error) {
      feedback({ type: 'deny' });
      status.textContent = error.message;
      status.classList.add('bad');
    } finally {
      busy = false;
      render();
    }
  }

  dialog.addEventListener('click', event => {
    const node = event.target.closest('.o-side button');
    if (!node || node.disabled) return;
    const { dataset } = node;
    if ('close' in dataset) return close();
    if (dataset.tab) {
      tab = dataset.tab;
      status.textContent = '';
      render();
      page.scrollTop = 0;
      return;
    }
    if ('dock' in dataset) return pick(dataset.dock ? Number(dataset.dock) : null, true);
    if (dataset.robot) {
      kind = dataset.robot;
      return render();
    }
    if (dataset.cmd !== undefined) {
      const command = actions[dataset.cmd];
      const bought = command.type === 'buyRobot';
      return run(
        command,
        bought ? 'Built. It starts from Landfall.' : 'Unlocked. They will come in for parts.',
      );
    }
    const order = dockOrder(dataset, rowOf(picked), state);
    if (order) run(order);
  });

  return {
    show(next) {
      state = next;
      const [player] = state.players;
      const sites = state.colony.buildings.filter(b => b.kind === 'dock' && !b.planned);
      const near = b => dot(siteOf(state.world, b), player.p);
      const first = sites.length ? sites.reduce((a, b) => (near(b) > near(a) ? b : a)) : null;
      if (picked !== null && !byId(picked)) picked = null;
      const at = byId(picked) ?? first;
      drawn = '';
      status.textContent = '';
      sky.start(at ? siteOf(state.world, at) : player.p, OVERHEAD.robots, { crew: { dock: picked } });
      render();
      find(`[data-tab="${tab}"]`).focus();
    },
    hide: sky.stop,
    update(next) {
      state = next;
      render();
    },
    // What the simulation should report robots around.
    get watching() {
      const { spot } = sky;
      if (!spot) return undefined;
      const reach = Math.min(OVERHEAD.reach, spot.height * 1.5 + 60);
      return { robots: { p: spot.p, reach, dock: picked } };
    },
  };
}
