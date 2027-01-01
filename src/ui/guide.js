// The Guide in the pause menu: the mission briefing, the control cheat sheet, and trees that
// grow as the game reveals more. The title screen shows only the first two.
import { keepsScore, GUIDE_TABS, guideSections } from './guide-text.js';
import { esc, grove } from './guide-tree.js';
import { cap, withKeys } from './keycap.js';
import { createPageTabs } from './page-tabs.js';
import { controlText, keyName, settings } from './settings.js';

const LOOK_MS = 1000;
const template = id => document.getElementById(id).content.cloneNode(true);

function element(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

/* The briefing and the controls */

// `startOver` erases this world, and is null where there is none to erase.
function briefing(body, startOver) {
  body.append(template('briefing'));
  const { keys } = settings;
  const write = (name, text) => (body.querySelector(`[data-say=${name}]`).textContent = text);
  const key = id => keyName(keys[id]);
  write(
    'capsules',
    `Every tool has its own tank. When it’s full, press ${key('pack')} to pack the dust into 1 kg capsules, which go in your hotbar or backpack. Ten of the same kind fit in a slot. If you need to put some down, hold the stack and press ${key('pack')}, and use ${key('pickup')} to pick it up again.`,
  );
  write(
    'unload',
    `To hand everything in, go to the deposit station inside Landfall and hold ${key('interact')}. That empties all your tools and your backpack in one go. Any other base you’ve repaired works the same way.`,
  );
  write(
    'hammer',
    `Hold the build hammer and right click, or press ${key('build')}, to choose something to build. You can turn it with the scroll wheel before you put it down. R moves or turns a building that’s already there, and X demolishes one.`,
  );
  write(
    'belts',
    'Press V to lay a belt. It can begin and end on the ground, at the end of another belt, or at a port on a building. Goods come out of blue ports and go into orange ones. To split a line or join two together, drop a splitter or merger onto a straight piece of belt. If belts get in each other’s way, a ramp tower moves one up or down by 1 m, and a belt bridge carries one over another.',
  );
  write(
    'hopper',
    `A hopper saves you the walk. Hold ${key('interact')} next to it to empty all your tools and your backpack, and connect it by belt to one of the six deposits around the outside of Landfall.`,
  );
  write(
    'scan',
    `Press ${key('scan')} to scan. You’ll see the edges of each region and how much dust is left in the ones nearby, with arrows pointing to the closest patch of each kind.`,
  );
  if (!startOver) return;
  let armed = false;
  const button = element('button', {
    type: 'button',
    className: 'danger',
    textContent: 'Start this world over',
  });
  button.onclick = () => {
    if (armed) return startOver();
    armed = true;
    button.textContent = 'Erase it all? Press again to confirm';
  };
  body.append(
    element('h3', { textContent: 'Start again' }),
    element('p', { textContent: 'Erases this world’s save and starts it from the beginning.' }),
    button,
  );
}

function controls(body) {
  const { keys } = settings;
  const walk = ['forward', 'left', 'back', 'right'].map(cap).join('');
  const rows = [
    ['Mouse', 'look around'],
    [cap('leftClick'), `sweep (or ${keyName(keys.sweep)})`],
    [walk, 'walk'],
    [cap('run'), 'run'],
    [cap('jump'), 'jump'],
    ['1 to 9', 'choose a hotbar slot, or scroll to cycle through them'],
    [cap('inventory'), 'open your backpack and move things to or from your hotbar'],
    [cap('pack'), 'pack dust into capsules, or drop the stack in your hand'],
    [cap('pickup'), 'pick up capsules and packages'],
    [cap('interact'), 'open the shop, the research lab, a machine or a crate, or climb into a vehicle'],
    [cap('rightClick'), 'with the resource monitor in hand: check hub stock and production'],
    [cap('rightClick'), 'with the robot controller in hand: see your robots from above and give them orders'],
    [cap('build'), 'open blueprints, with the hammer in hand'],
    [cap('rightClick'), 'with the hammer in hand: open blueprints'],
    [cap('belt'), 'with the hammer in hand: lay a belt'],
    [cap('demolish') + cap('move'), 'with the hammer in hand: demolish, or move and rotate'],
    [cap('scroll'), 'while placing or moving a building: rotate. Otherwise: change hotbar slots'],
    [cap('upgrade'), 'with the build hammer: upgrade mode, on and off'],
    [cap('gradeDown') + cap('gradeUp'), 'while placing: change Mk'],
    [cap('lower') + cap('higher'), 'while laying belts: go lower or higher, from 1 to 4 m'],
    ['Middle click', 'while building: copy what you’re aiming at'],
    [cap('rightClick'), 'while placing: cancel, or go back to the blueprints'],
    [cap('pound'), 'crouch. In midair, with the module fitted: ground pound'],
    [cap('grapple'), 'fire the grapple line at a rock, a ruin or a building, with the module fitted'],
    [cap('records'), 'read memos, recordings and statistics'],
    [cap('scan'), 'scan for dust'],
    [cap('map'), 'see the planet from orbit'],
    [cap('esc'), 'pause, or go back'],
  ];
  body.append(
    element(
      'dl',
      { className: 'cheats' },
      ...rows.flatMap(([key, text]) => [
        element('dt', { innerHTML: key }),
        element('dd', { textContent: text }),
      ]),
    ),
    element('p', { textContent: 'You can change any of these keys under Settings, on the Controls page.' }),
  );
}

/* The trees */

const list = rows =>
  `<dl class="guideList">${rows.map(([name, text]) => `<dt>${esc(name)}</dt><dd>${esc(text)}</dd>`).join('')}</dl>`;
const stage = ({ title, about, todo, trees }) =>
  `<div class="stageAbout">${about.map(text => `<p>${esc(text)}</p>`).join('')}</div>
    <h4>What to do</h4><ul class="todo">${todo
      .map(
        ([text, done]) =>
          `<li${done ? ' class="done"' : ''}>${esc(text)}${done ? '<small> Done</small>' : ''}</li>`,
      )
      .join('')}</ul>${trees
      .map(tree => `<h4>${esc(tree.title)}</h4>${grove(tree.nodes, `${title}: ${tree.title}`)}`)
      .join('')}`;
function sectionHtml(section) {
  const { title, count, note, nodes, rows } = section;
  if (section.about)
    return controlText(
      `<summary><h3>${esc(title)}</h3>${count ? `<b>${esc(count)}</b>` : ''}</summary>${stage(section)}`,
    );
  const full = rows ? rows.length : nodes.length;
  return controlText(`<summary><h3>${esc(title)}</h3>${count ? `<b>${esc(count)}</b>` : ''}</summary>
    ${note ? `<p class="guideNote">${withKeys(esc(note))}</p>` : ''}${
      full ? (rows ? list(rows) : grove(nodes, title)) : '<p class="guideNote">Nothing yet.</p>'
    }`);
}

const INTRO = {
  stages:
    'The colony grows in stages, and each one gives you a new kind of dust to deal with. Open a stage to read what it’s about and what’s worth doing first. In the trees, each card unlocks the ones joined to its right.',
  upgrades: 'This is everything you own that can still be made better, along with what the next step costs.',
  buildings:
    'These are the buildings for the stages you’ve reached. The cards to the right of a machine show what it can make and what you need to put in.',
  rewards: 'Achievements also give you things to wear and do. You can change your look on the Profile page.',
  found:
    'This is where the odds and ends go: memos Ledger has sent, recordings left behind, and junk you’ve dug up.',
};
function introOf(page, state, view) {
  if (page !== 'achievements') return INTRO[page];
  return [
    keepsScore(state)
      ? 'Most achievements come in a series, so once you earn one you’ll see the next. New kinds appear as the colony grows.'
      : 'Creative and testing worlds don’t keep score, so you can’t earn achievements here.',
    view ? '' : 'If you sign in on the Profile page, your account achievements will show up here too.',
  ].join(' ');
}

// state returns the open world or null, and view the signed-in account's record or null.
// study asks for the figures again, for a world that is paused.
export function createGuide({ state = () => null, view = () => null, study, startOver = () => null } = {}) {
  let root = null;
  let bar = null;
  let page = 'briefing';
  let looked = 0;
  const written = new Map(); // What each section was last drawn from.
  const openSections = new Map(); // Sections the player opened or closed.

  const tabs = () =>
    Object.keys(GUIDE_TABS).filter(key => state() || key === 'briefing' || key === 'controls');

  function draw() {
    const body = root.querySelector('.guideBody');
    const world = state();
    const account = view();
    const sections = guideSections(page, world, account);
    const ids = sections.map(({ title }) => `${page} ${title}`);
    for (const node of [...body.querySelectorAll('details')])
      if (!ids.includes(node.dataset.id)) node.remove();
    body.querySelector('.guideIntro').textContent = introOf(page, world, account);
    sections.forEach((section, i) => {
      const id = ids[i];
      const html = sectionHtml(section);
      const nodes = body.querySelectorAll('details');
      let node = [...nodes].find(other => other.dataset.id === id);
      if (!node) {
        node = element('details');
        node.dataset.id = id;
        node.open = openSections.get(id) ?? section.open ?? page !== 'achievements';
        node.addEventListener('toggle', () => openSections.set(id, node.open));
        body.insertBefore(node, nodes[i] ?? null);
      } else if (written.get(id) === html) return;
      const focused = node.contains(document.activeElement) && document.activeElement.className;
      const along = [...node.querySelectorAll('.tree')].map(tree => tree.scrollLeft);
      node.innerHTML = html;
      node.querySelectorAll('.tree').forEach((tree, n) => (tree.scrollLeft = along[n] ?? 0));
      if (focused !== false)
        (node.querySelector(focused === 'tree' ? '.tree' : 'summary') ?? node).focus({ preventScroll: true });
      written.set(id, html);
    });
  }

  function open(next) {
    page = next;
    written.clear();
    const body = root.querySelector('.guideBody');
    body.replaceChildren();
    body.scrollTop = 0;
    bar.choose(page);
    body.setAttribute('aria-labelledby', `guide-${page}`);
    if (page === 'briefing') return briefing(body, startOver());
    if (page === 'controls') return controls(body);
    body.append(element('p', { className: 'guideIntro' }));
    draw();
    if (page === 'achievements' || page === 'rewards') Promise.resolve(study?.()).then(update, console.error);
  }
  function update() {
    if (!root || !state() || page === 'briefing' || page === 'controls') return;
    looked = performance.now();
    draw();
  }

  return {
    show(parent) {
      if (!tabs().includes(page)) page = 'briefing';
      bar = createPageTabs({
        id: 'guide',
        label: 'Guide pages',
        tabs: tabs().map(key => [key, GUIDE_TABS[key]]),
        open,
      });
      const body = element('div', { className: 'guideBody', tabIndex: -1 });
      body.setAttribute('role', 'tabpanel');
      root = element('div', { className: 'guide' }, bar.bar, body);
      parent.replaceChildren(root);
      open(page);
    },
    hide() {
      root = null;
    },
    // A shared world carries on while the menu is open.
    update() {
      if (performance.now() - looked >= LOOK_MS) update();
    },
    // Whether the achievements on show need their figures sent.
    get counting() {
      return !!root && (page === 'achievements' || page === 'rewards');
    },
  };
}
