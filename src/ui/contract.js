import { PLANETS, BIOMES } from '../data/planet.js';
import { LANDING } from '../data/landing.js';
import { ITEMS } from '../data/factory.js';
import { TOOLS } from '../data/kit.js';
import { createHub } from './hub-panel.js';
import { createInventory } from './inventory.js';
import { createBuilder } from './build-menu.js';
import { DISPLAY } from '../data/interface.js';
import { createControls } from './controls.js';
import { createPauseMenu } from './pause.js';
import { change, keyName, onSettings, settings } from './settings.js';
import { createSurvey, dustPercent } from './survey.js';

const get = id => document.getElementById(id);
const count = new Intl.NumberFormat('en-US');

function write(id, value) {
  const node = get(id);
  if (node.textContent !== value) node.textContent = value;
}

// The corner reminder follows the player's own key choices.
function showKeys({ keys, hints }) {
  const name = id => keyName(keys[id]);
  const rows = [
    [['Left click', 'sweep']],
    [
      [['forward', 'left', 'back', 'right'].map(name).join(''), 'walk'],
      [name('run'), 'run'],
    ],
    [
      [name('jump'), 'jump'],
      [name('inventory'), 'backpack'],
    ],
    [
      [name('interact'), 'hold to unload'],
      ['Esc', 'pause'],
    ],
  ];
  get('keys').replaceChildren(
    ...rows.map(row => {
      const line = document.createElement('div');
      for (const [key, text] of row) {
        const kbd = document.createElement('kbd');
        kbd.textContent = key;
        line.append(kbd, `${text} `);
      }
      return line;
    }),
  );
  get('goal').hidden = get('keys').hidden = !hints;
  get('bScan').querySelector('span').textContent = ` (${name('scan')})`;
  get('bMap').querySelector('span').textContent = ` (${name('map')})`;
  get('bColony').querySelector('span').textContent = ` (${name('colony')})`;
  get('bBuild').querySelector('span').textContent = ` (${name('build')})`;
}

// Small belt illustrations; the equipped tool itself is drawn in the 3D view.
function toolIcon(id, slot) {
  const index = id % 4;
  const heads = [
    '<path fill="#fff" d="M18 5h5v15h-5z"/><path fill="#309ad8" d="M23 5h7v12h-7z"/>',
    '<path fill="#b4481f" d="M9 8h22v9H9z"/><path fill="#fff" d="M9 4h22v6H9z"/>',
    '<path fill="#fff" d="M5 7h30v8H5z"/><path fill="#236699" d="M6 15h28l3 7H3z"/>',
    '<path fill="#0b6fc4" d="M2 7h36v7H2z"/><path fill="#fff" d="M2 14h36v9H2z"/><path d="M10 16v7m10-7v7m10-7v7"/>',
  ];
  const families = [
    heads[index],
    '<path fill="#b4481f" d="M8 4h8v9a5 5 0 0 0 10 0V4h8v10a13 13 0 0 1-26 0Z"/><path fill="#fff" d="M8 4h8v6H8zm18 0h8v6h-8z"/>',
    '<path fill="#45515e" d="M3 13 16 5h16l6 12-13-5v7h-8v-7L3 16Z"/><path fill="#ffb854" d="M15 4h12v13H15Z"/>',
    '<path fill="#0b6fc4" d="M14 8h14l-4 14h-6Z"/><path d="M11 7Q21 0 31 7M10 12q11-7 22 0" stroke="#fff" stroke-width="3" fill="none"/>',
    '<path fill="#b4481f" d="M10 6h22l-4 16H14Z"/><path d="M15 7v11m6-11v11m6-11v11" stroke="#ffd25e" stroke-width="3"/>',
    [
      '<path fill="#fff" d="M10 4h22l-8 18h-6Z"/><path fill="#0b6fc4" d="M9 4h24v6H9Z"/>',
      '<circle fill="#506476" cx="21" cy="15" r="13"/><circle fill="#7cc8ff" cx="21" cy="15" r="7"/>',
      '<circle fill="#0b6fc4" cx="21" cy="14" r="11"/><path d="M5 6Q0 15 5 22M37 6q5 9 0 16" stroke="#fff" stroke-width="3" fill="none"/>',
    ][index],
  ];
  return `<svg viewBox="0 0 42 42" aria-hidden="true">
    <g transform="rotate(35 21 21)" stroke="#2b1216" stroke-width="1.4" stroke-linejoin="round">
      <rect x="18" y="11" width="5" height="29" rx="2" fill="#fff"/>
      <rect x="17" y="27" width="7" height="11" rx="2" fill="#0b6fc4"/>
      ${families[Math.floor(id / 4)]}
    </g>
  </svg><span>${slot + 1}</span>`;
}

function createBelt(player, equip, open) {
  const quick = player.hotbar;
  get('belt').replaceChildren();
  quick.forEach((id, index) => {
    const brush = TOOLS[id];
    const button = document.createElement('button');
    button.innerHTML = brush ? toolIcon(id, index) : `<span>${index + 1}</span>+`;
    button.classList.toggle('empty', !brush);
    button.setAttribute('aria-pressed', String(!!brush && id === player.tool));
    button.title = brush
      ? `${brush.name} · Right-click to clear this slot`
      : 'Choose a tool from your backpack';
    button.setAttribute('aria-label', button.title);
    button.onclick = () => (brush ? equip(id) : open(index));
    button.oncontextmenu = event => {
      event.preventDefault();
      if (brush) equip(null, index);
    };
    get('belt').append(button);
  });
  get('belt').querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  return quick;
}

function targetText(world, target, full, mk) {
  if (full) return 'Tank full · Find a hub, hopper or crate';
  const type = world.biome[target];
  if (!type) return '';
  if (!world.remaining[target]) return '';
  const dust = BIOMES[type].dust;
  const left = dustPercent(world.remaining[target]);
  return `${dust} · ${left}% left${type > mk ? ` · Needs Mk.${type}` : ''}`;
}

export function createUI({ choose, save, orbit, quit, erase, equip, command, view }) {
  const options = [...document.querySelectorAll('#planets button')];
  const survey = createSurvey();
  const selectTool = (id, slot) =>
    (id == null ? command({ type: 'unequip', slot }) : equip(id)).catch(e => message(e.message));
  let overlay = '',
    latest,
    beltKey;
  const hub = createHub({ send: command, close, focus });
  const inventory = createInventory({ send: command, close, toolIcon });
  const builder = createBuilder({ send: command, close, view, message, controls: () => controls });
  function close() {
    if (!overlay) return;
    if (overlay === 'build') builder.hide();
    else if (overlay === 'inventory') inventory.hide();
    else if (overlay === 'focus') {
      get('returnView').hidden = true;
      view().focus(null);
    } else hub.hide();
    overlay = '';
    setOrbit(inOrbit);
    refresh = 0;
  }
  function focus(region) {
    close();
    overlay = 'focus';
    controls.setMode('off');
    get('hud').hidden = true;
    view().focus(region);
    get('returnView').hidden = false;
    get('returnView').focus();
  }
  get('returnView').onclick = close;
  window.addEventListener('keydown', e => {
    if (overlay === 'focus' && e.code === 'Escape') {
      e.preventDefault();
      close();
    }
  });
  function panel(tab, slot) {
    if (!playing || !latest || menu.isOpen || inOrbit) return;
    if (tab === 'build' && !latest.players[0].hammer) {
      message('Buy the build hammer in Advancements first.');
      tab = 'advancements';
    }
    overlay = tab;
    controls.setMode('off');
    get('hud').hidden = true;
    if (tab === 'build') builder.show(latest);
    else if (tab === 'inventory') inventory.show(latest, slot);
    else {
      hub.update(latest);
      hub.show(tab);
    }
  }
  const menu = createPauseMenu({
    onOpen: () => controls.setMode('off'),
    onClose(clicked) {
      if (!playing) return;
      setOrbit(inOrbit);
      // Only a click may capture the mouse again. After Escape, the next click does it.
      if (clicked && !inOrbit && matchMedia('(pointer: fine)').matches) controls.lock();
    },
    save,
    quit,
    erase,
  });
  const controls = createControls({
    orbit,
    equip: selectTool,
    panel,
    scan: toggleScan,
    pause: () => menu.open(true),
    lockFailed: () => message('Click to look around.'),
  });
  onSettings(showKeys);
  get('allowLarge').checked = settings.allowLarge;
  let playing = false;
  let inOrbit = false;
  let scanning = false;
  let busy = true;
  let refresh = 0;
  let toastTimer;
  let currentTool = -1;
  let currentTarget = -1;
  let lastTank = 0;

  function message(text) {
    if (menu.isOpen) return menu.say(text);
    clearTimeout(toastTimer);
    write('toasts', text);
    get('toasts').hidden = !text;
    if (text)
      toastTimer = setTimeout(() => {
        get('toasts').hidden = true;
      }, DISPLAY.noticeMs);
  }

  function enableChoices() {
    options.forEach((button, i) => {
      button.disabled = busy || (i === 2 && !get('allowLarge').checked);
    });
  }

  function showTitle(saves = []) {
    playing = busy = false;
    close();
    menu.forceClose();
    setOrbit(false);
    get('title').hidden = false;
    get('load').hidden = true;
    get('largeOption').hidden = false;
    options.forEach((button, i) => {
      button.querySelector('span').textContent = saves[i] ? 'Continue' : 'New game';
    });
    enableChoices();
  }

  function loading(size) {
    busy = true;
    enableChoices();
    get('largeOption').hidden = true;
    write('load', `Preparing the ${PLANETS[size].name.toLowerCase()} planet…`);
    get('load').hidden = false;
  }

  get('allowLarge').addEventListener('change', event => {
    change('allowLarge', event.target.checked);
    enableChoices();
  });
  options.forEach((button, i) => {
    const { radius, F } = PLANETS[i];
    const minutes = Math.round((2 * Math.PI * radius) / LANDING.walk / 60);
    button.querySelector('small').textContent =
      `${count.format(10 * F * F + 2)} regions · ${minutes} min lap`;
    button.onclick = async () => {
      loading(i);
      try {
        await choose(i);
      } catch {
        busy = false;
        enableChoices();
        get('largeOption').hidden = false;
        write('load', 'Couldn’t open this planet. Please try again.');
      }
    };
  });

  function play() {
    close();
    beltKey = '';
    playing = true;
    busy = false;
    menu.forceClose();
    get('title').hidden = true;
    currentTool = -1;
    survey.reset();
    setScan(false);
    setOrbit(false);
  }

  function setOrbit(value) {
    inOrbit = value;
    get('map').hidden = !playing || !inOrbit;
    get('hud').hidden = !playing || inOrbit;
    document.body.classList.toggle('orbit', playing && inOrbit);
    controls.setMode(!playing || menu.isOpen ? 'off' : inOrbit ? 'orbit' : 'ground');
    refresh = 0;
  }

  function setScan(value) {
    scanning = value;
    get('survey').hidden = !scanning;
    get('hud').classList.toggle('scanning', scanning);
    get('bScan').setAttribute('aria-pressed', String(scanning));
    refresh = 0;
  }

  function toggleScan() {
    setScan(!scanning);
  }

  get('bMenu').onclick = () => menu.open(true);
  get('bSettings').onclick = () => menu.open(false);
  get('bMap').onclick = get('back').onclick = () => orbit();
  get('bScan').onclick = toggleScan;
  get('bBuild').onclick = () => panel('build');
  get('bColony').onclick = () => panel('advancements');
  get('bInventory').onclick = () => panel('inventory');
  get('hud').addEventListener('click', () => {
    if (!overlay && !menu.isOpen && !inOrbit) get('view').focus({ preventScroll: true });
  });

  function update(state, orbitMode) {
    if (!playing) return;
    if (inOrbit !== orbitMode) setOrbit(orbitMode);
    if (menu.isOpen) return;
    const { world, colony, players, target, storm } = state;
    const player = players[0];
    latest = state;
    const { action, hold, used, capacity } = state.inventory;
    const prompt = get('tInteract');
    prompt.hidden = !action;
    if (action) {
      const text = action.full
        ? 'Backpack full · Make room first'
        : `${document.body.classList.contains('touch') ? 'Hold' : `Hold ${keyName(settings.keys.interact)}`} · ${action.label}`;
      if (prompt.firstElementChild.textContent !== text) prompt.firstElementChild.textContent = text;
      prompt.lastElementChild.value = hold;
    }
    if (scanning && !inOrbit) survey.locate(world, player.p);
    const now = performance.now();
    if (
      now < refresh &&
      currentTool === player.tool &&
      target === currentTarget &&
      Math.abs(player.tank - lastTank) < 1
    )
      return;
    currentTarget = target;
    lastTank = player.tank;
    refresh = now + DISPLAY.refreshMs;
    if (overlay === 'build') builder.update(state);
    else if (overlay === 'inventory') inventory.update(state);
    else if (overlay && overlay !== 'focus') hub.update(state);
    const progress = colony.finished / world.count;
    const regions = `${count.format(colony.finished)} / ${count.format(world.count)} regions`;
    if (inOrbit) {
      write('mapProgress', `${PLANETS[world.size].name} planet · ${regions}`);
      return;
    }
    const brush = state.kit;
    const vehicle = colony.vehicles.find(v => v.id === player.vehicle);
    const load = (vehicle ?? player).tank;
    const key = `${player.tool}:${player.hotbar.join()}`;
    if (key !== beltKey) {
      beltKey = key;
      currentTool = player.tool;
      controls.setTool(
        currentTool,
        player.hotbar.filter(id => id != null),
        createBelt(player, selectTool, slot => panel('inventory', slot)),
      );
    }
    get('bBuild').hidden = !player.hammer;
    get('tPound').hidden = !player.modules.includes('pound');
    get('tRecall').hidden = !player.modules.includes('recall');
    get('belt').hidden = !!vehicle;
    write('bInventory', `Backpack (${keyName(settings.keys.inventory)}) · ${Math.ceil(used)} / ${capacity}`);
    write('tool', brush.name);
    write('pct', `${(100 * progress).toFixed(1)}%`);
    write('regions', regions);
    get('pbar').style.width = `${100 * progress}%`;
    get('storm').hidden = !storm;
    const { levelName, nearest } = state.progress;
    write(
      'hub',
      `${levelName} · ${Math.floor(colony.hub.red || 0)} kg red · ${colony.hub.salvage || 0} salvage`,
    );
    const needs = Object.entries(nearest?.missing ?? {})
      .filter(([, n]) => n > 0)
      .map(([k, n]) => `${count.format(Math.ceil(n))} ${ITEMS[k].toLowerCase()}`);
    write('nextUnlock', nearest ? `${nearest.name} · ${needs.join(', ') || 'Ready in Colony'}` : '');
    const full = state.full;
    get('tank').classList.toggle('full', full);
    get('tbar').style.width = `${Math.min(100, (load * 100) / (brush.tank || 1))}%`;
    write(
      'kg',
      brush.tank ? `${load.toFixed(1)} / ${Math.round(brush.tank)} kg` : `Tank · ${load.toFixed(1)} kg`,
    );
    const text = action || !brush.mk ? '' : targetText(world, target, full, brush.mk);
    get('say').hidden = !text;
    write('say', text);
    write(
      'hint',
      vehicle
        ? 'Hold Run to lift the brushes. Leave the vehicle in Colony.'
        : !brush.mk
          ? 'Open your backpack to put a tool in your hand.'
          : load > 0 || used > 0
            ? `Hold ${keyName(settings.keys.interact)} at the deposit station inside Landfall.`
            : colony.hub.red > 0 || colony.finished > world.sites[0].regions.length || player.hammer
              ? 'Open Colony for projects, equipment and research.'
              : 'Find red dust beyond the blue lines. The depot floor is clean enough.',
    );
    survey.draw(world, player, scanning, colony);
  }

  return {
    showTitle,
    loading,
    play,
    message,
    read: controls.read,
    afterDraw: builder.frame,
    update,
    setOrbit,
    get paused() {
      return playing && menu.isOpen;
    },
  };
}
