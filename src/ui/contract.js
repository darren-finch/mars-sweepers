import { PLANETS, BIOMES } from '../data/planet.js';
import { LANDING } from '../data/landing.js';
import { ITEMS } from '../data/factory.js';
import { HAMMER, TOOLS } from '../data/kit.js';
import { equipment } from '../sim/kit.js';
import { createHub } from './hub-panel.js';
import { createInventory } from './inventory.js';
import { createBuilder } from './build-menu.js';
import { DISPLAY } from '../data/interface.js';
import { createControls } from './controls.js';
import { describeSlot } from './icons.js';
import { createPauseMenu } from './pause.js';
import { change, keyName, onSettings, settings } from './settings.js';
import { createSurvey, dustPercent } from './survey.js';

const get = id => document.getElementById(id);
const count = new Intl.NumberFormat('en-US');
const isTouch = () => document.body.classList.contains('touch');
// The buttons down the right-hand edge double as key hints.
const hintKeys = {
  bInventory: 'inventory',
  bPack: 'pack',
  bPickUp: 'pickup',
  bBuild: 'build',
  bScan: 'scan',
  bMap: 'map',
  bColony: 'colony',
};

function write(id, value) {
  const node = get(id);
  if (node.textContent !== value) node.textContent = value;
}

// Key hints follow the player's own key choices.
function showKeys({ keys, hints }) {
  for (const [id, action] of Object.entries(hintKeys))
    get(id).querySelector('kbd').textContent = keyName(keys[action]);
  get('goal').hidden = !hints;
  get('hud').classList.toggle('nohints', !hints);
}

// Round hotbar slots: a tool with its tank as a ring, or capsules with a count.
function drawBelt(player, select, openBag) {
  get('belt').replaceChildren(
    ...player.hotbar.map((entry, index) => {
      const { name, picture, count } = describeSlot(entry);
      const button = document.createElement('button');
      button.innerHTML = `${picture}<i>${index + 1}</i><b>${count}</b>`;
      button.setAttribute('aria-pressed', String(index === player.slot));
      button.setAttribute('aria-label', `Slot ${index + 1}: ${name}${count && `, ${count}`}`);
      button.classList.toggle('empty', entry === null);
      button.onclick = () => (index === player.slot ? openBag() : select(index));
      return button;
    }),
  );
  get('belt').querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

function fillBelt(player, colony) {
  player.hotbar.forEach((entry, index) => {
    if (typeof entry !== 'number' || !TOOLS[entry].tank) return;
    const capacity = equipment(colony, { ...player, tool: entry, vehicle: null }).tank;
    const load = entry === player.tool ? player.tank : (player.tanks[entry]?.tank ?? 0);
    const fill = `${Math.round(Math.min(1, load / capacity) * 100)}%`;
    const { style } = get('belt').children[index];
    if (style.getPropertyValue('--fill') !== fill) style.setProperty('--fill', fill);
  });
}

function targetText(world, target, mk) {
  const type = world.biome[target];
  if (!type || !world.remaining[target]) return '';
  const dust = BIOMES[type].dust;
  const left = dustPercent(world.remaining[target]);
  return `${dust} · ${left}% left${type > mk ? ` · Needs Mk.${type}` : ''}`;
}

export function createUI({ choose, save, orbit, quit, erase, command, view, feedback }) {
  const options = [...document.querySelectorAll('#planets button')];
  const survey = createSurvey();
  let overlay = '',
    latest,
    beltKey,
    promptKey,
    wasLocked = false;
  const attempt = async order => {
    try {
      await command(order);
    } catch (error) {
      feedback({ type: 'deny' });
      message(error.message);
    }
  };
  const player = () => latest.players[0];
  const held = () => player().hotbar[player().slot] ?? null;
  const holdsStack = () => held() !== null && typeof held() === 'object';
  const select = slot => attempt({ type: 'select', slot });
  const pack = () => attempt({ type: holdsStack() ? 'drop' : 'pack' });
  const pickUp = () => attempt({ type: 'pickUp' });

  const hub = createHub({ send: command, close, focus });
  const inventory = createInventory({ send: command, close });
  const builder = createBuilder({
    send: command,
    close,
    view,
    message,
    feedback,
    controls: () => controls,
    // Leaving through the hotbar or the backpack puts building away first.
    select(slot) {
      close();
      if (slot < player().hotbar.length) select(slot);
    },
    cycle(sign) {
      close();
      controls.cycle(sign);
    },
    openBag() {
      const locked = wasLocked || controls.locked();
      close(false);
      panel('inventory');
      wasLocked = locked;
    },
  });

  // Take the mouse back after a panel, unless Escape closed it: then the
  // player probably wants the pointer.
  function close(recapture = true) {
    if (!overlay) return;
    if (overlay === 'build') builder.hide();
    else if (overlay === 'inventory') inventory.hide();
    else if (overlay === 'focus') {
      get('returnView').hidden = true;
      view().focus(null);
    } else hub.hide();
    overlay = '';
    setOrbit(inOrbit);
    if (recapture === true && wasLocked && playing && !inOrbit && !controls.locked()) controls.lock();
    wasLocked = false;
    refresh = 0;
  }
  function focus(region) {
    close(false);
    overlay = 'focus';
    controls.setMode('off');
    get('hud').hidden = true;
    view().focus(region);
    get('returnView').hidden = false;
    get('returnView').focus();
  }
  get('returnView').onclick = () => close();
  window.addEventListener('keydown', e => {
    if (overlay === 'focus' && e.code === 'Escape') {
      e.preventDefault();
      close();
    }
  });
  function hammerHint() {
    const p = player();
    if (!p.owned.includes(HAMMER)) return 'Unlock the build hammer in Colony first.';
    const slot = p.hotbar.indexOf(HAMMER);
    if (slot >= 0) return `Take the build hammer in hand first. It’s in slot ${slot + 1}.`;
    if (p.backpack.includes(HAMMER)) return 'Move the build hammer from your backpack to your hotbar first.';
    return 'The build hammer is on the rack. Take it from Colony, in Suit and fleet.';
  }
  function panel(tab) {
    if (!playing || !latest || menu.isOpen || inOrbit || overlay) return;
    if (tab === 'build' && player().tool !== HAMMER) return message(hammerHint());
    wasLocked = controls.locked();
    overlay = tab;
    if (tab === 'build') return builder.show(latest);
    controls.setMode('off');
    get('hud').hidden = true;
    if (tab === 'inventory') inventory.show(latest);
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
    select,
    pack,
    pickUp,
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
    close(false);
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
    close(false);
    beltKey = promptKey = '';
    playing = true;
    busy = false;
    menu.forceClose();
    get('title').hidden = true;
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
  // With a free pointer or a touch screen, one tap also takes the hammer in hand.
  get('bBuild').onclick = async () => {
    if (player().tool !== HAMMER) await attempt({ type: 'equip', tool: HAMMER });
    panel('build');
  };
  get('bColony').onclick = () => panel('advancements');
  get('bInventory').onclick = () => panel('inventory');
  get('bPack').onclick = get('tPack').onclick = pack;
  get('bPickUp').onclick = get('tPickUp').onclick = pickUp;
  get('hud').addEventListener('click', () => {
    if (!overlay && !menu.isOpen && !inOrbit) get('view').focus({ preventScroll: true });
  });

  function updateInteract({ action, hold }) {
    const prompt = get('tInteract');
    prompt.hidden = !action || overlay === 'build';
    if (prompt.hidden) return;
    const key = isTouch() ? 'Hold' : `Hold ${keyName(settings.keys.interact)}`;
    const text = `${key} · ${action.label}`;
    if (prompt.firstElementChild.textContent !== text) prompt.firstElementChild.textContent = text;
    prompt.lastElementChild.value = hold;
  }

  // The row beneath the hotbar only offers what works right now.
  function updatePrompts({ colony, inventory: inv, kit }, vehicle) {
    const { keys } = settings;
    const rows = [];
    const stack = holdsStack();
    if (!vehicle && !colony.advancements.length)
      rows.push([['forward', 'left', 'back', 'right'].map(id => keyName(keys[id])).join(''), 'Walk']);
    if (vehicle) rows.push([keyName(keys.run), 'Lift the brushes']);
    else if (player().tool === HAMMER) rows.push([keyName(keys.build), 'Build']);
    else if (kit.mk) rows.push(['Left click', 'Sweep']);
    if (!vehicle && stack) rows.push([keyName(keys.pack), 'Drop']);
    else if (!vehicle && inv.packable)
      rows.push([keyName(keys.pack), `Pack ${inv.packable} ${inv.packable === 1 ? 'capsule' : 'capsules'}`]);
    if (inv.parcel) rows.push([keyName(keys.pickup), inv.blocked ? 'No room to pick up' : 'Pick up']);
    const key = rows.join('|');
    get('tPickUp').hidden = !inv.parcel;
    get('tPack').hidden = !stack && !kit.tank;
    get('tPack').textContent = stack ? 'Drop' : 'Pack';
    write('packLabel', stack ? 'Drop' : 'Pack capsules');
    get('bPack').classList.toggle('dim', !stack && !inv.packable);
    get('bPickUp').classList.toggle('dim', !inv.parcel);
    get('bBuild').classList.toggle('dim', player().tool !== HAMMER);
    if (key === promptKey) return;
    promptKey = key;
    get('prompts').replaceChildren(
      ...rows.map(([key, text]) => {
        const node = document.createElement('span');
        const kbd = document.createElement('kbd');
        kbd.textContent = key;
        node.append(kbd, text);
        return node;
      }),
    );
  }

  function updateTank({ kit, full }, load) {
    const tank = get('tank');
    tank.classList.toggle('full', full);
    tank.classList.toggle('tankless', !kit.tank);
    const stack = holdsStack() && !kit.kind;
    write('tool', stack ? describeSlot(held()).name : kit.name);
    write('kg', kit.tank ? load.toFixed(1) : '');
    write('capacity', kit.tank ? `/ ${Math.round(kit.tank)} kg` : '');
    get('tbar').style.height = `${Math.min(100, (load * 100) / (kit.tank || 1))}%`;
  }

  function hint({ colony, world, inventory: inv, kit }, vehicle, load) {
    const { keys } = settings;
    const p = player();
    if (vehicle) return 'Hold Run to lift the brushes. Leave the vehicle in Colony.';
    if (p.tool === HAMMER) return `Press ${keyName(keys.build)} to choose what to build.`;
    if (!kit.mk && !holdsStack()) return 'Pick a tool with 1 to 9, or open your backpack.';
    if (load > 0 || holdsStack() || inv.packable)
      return `Take it to the deposit station inside Landfall and hold ${keyName(keys.interact)}.`;
    return colony.hub.red > 0 || colony.finished > world.sites[0].regions.length || p.owned.includes(HAMMER)
      ? 'Open Colony for projects, equipment and research.'
      : 'Find red dust beyond the blue lines. The depot floor is clean enough.';
  }

  function update(state, orbitMode) {
    if (!playing) return;
    if (inOrbit !== orbitMode) setOrbit(orbitMode);
    latest = state;
    if (menu.isOpen) return;
    const { world, colony, target, storm, inventory: inv } = state;
    const p = player();
    updateInteract(inv);
    if (scanning && !inOrbit) survey.locate(world, p.p);
    const key = JSON.stringify([p.hotbar, p.slot]);
    const now = performance.now();
    if (now < refresh && key === beltKey && target === currentTarget && Math.abs(p.tank - lastTank) < 1)
      return;
    currentTarget = target;
    lastTank = p.tank;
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
    const vehicle = colony.vehicles.find(v => v.id === p.vehicle);
    const load = (vehicle ?? p).tank;
    if (key !== beltKey) {
      beltKey = key;
      drawBelt(p, select, () => panel('inventory'));
      controls.setSlots(p.hotbar.length, p.slot);
    }
    fillBelt(p, colony);
    get('dock').classList.toggle('driving', !!vehicle);
    get('bBuild').hidden = !p.owned.includes(HAMMER);
    get('tPound').hidden = !p.modules.includes('pound');
    get('tRecall').hidden = !p.modules.includes('recall');
    updateTank(state, load);
    updatePrompts(state, vehicle);
    write('pct', `${(100 * progress).toFixed(1)}%`);
    write('regions', regions);
    get('ring').style.setProperty('--fill', `${100 * progress}%`);
    get('storm').hidden = !storm;
    const { levelName, nearest } = state.progress;
    const red = count.format(Math.floor(colony.hub.red || 0));
    write('hub', `${levelName} · ${red} kg red · ${count.format(colony.hub.salvage || 0)} salvage`);
    const needs = Object.entries(nearest?.missing ?? {})
      .filter(([, n]) => n > 0)
      .map(([k, n]) => `${count.format(Math.ceil(n))} ${ITEMS[k].toLowerCase()}`);
    write('nextUnlock', nearest ? `${nearest.name} · ${needs.join(', ') || 'Ready in Colony'}` : '');
    let text = '';
    if (state.full && !inv.action)
      text = vehicle || isTouch() ? 'Tank full' : `Full · ${keyName(settings.keys.pack)} to pack capsules`;
    else if (!inv.action && state.kit.mk) text = targetText(world, target, state.kit.mk);
    get('say').hidden = !text;
    get('say').classList.toggle('alert', state.full);
    write('say', text);
    write('hint', hint(state, vehicle, load));
    survey.draw(world, p, scanning, colony);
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
