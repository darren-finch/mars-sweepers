import { PLANETS, BIOMES } from '../data/planet.js';
import { BRUSHES, LANDING } from '../data/landing.js';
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
      ['1–4', 'brushes'],
    ],
    [['Esc', 'pause and settings']],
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
}

// Small belt illustrations; the equipped tool itself is drawn in the 3D view.
function brushIcon(index) {
  const heads = [
    '<path fill="#fff" d="M18 5h5v15h-5z"/><path fill="#309ad8" d="M23 5h7v12h-7z"/>',
    '<path fill="#b4481f" d="M9 8h22v9H9z"/><path fill="#fff" d="M9 4h22v6H9z"/>',
    '<path fill="#fff" d="M5 7h30v8H5z"/><path fill="#236699" d="M6 15h28l3 7H3z"/>',
    '<path fill="#0b6fc4" d="M2 7h36v7H2z"/><path fill="#fff" d="M2 14h36v9H2z"/><path d="M10 16v7m10-7v7m10-7v7"/>',
  ];
  return `<svg viewBox="0 0 42 42" aria-hidden="true">
    <g transform="rotate(35 21 21)" stroke="#2b1216" stroke-width="1.4" stroke-linejoin="round">
      <rect x="18" y="11" width="5" height="29" rx="2" fill="#fff"/>
      <rect x="17" y="27" width="7" height="11" rx="2" fill="#0b6fc4"/>
      ${heads[index]}
    </g>
  </svg><span>${index + 1}</span>`;
}

function createBelt(equip) {
  return BRUSHES.map((brush, index) => {
    const button = document.createElement('button');
    button.innerHTML = brushIcon(index);
    button.title = `${brush.name} · ${brush.width} m · ${brush.tank} kg`;
    button.setAttribute('aria-label', button.title);
    button.onclick = () => equip(index);
    get('belt').append(button);
    return button;
  });
}

function targetText(world, target, full) {
  if (full) return 'Tank full · Return to Landfall';
  const type = world.biome[target];
  if (!type) return '';
  if (!world.remaining[target]) return '';
  const dust = BIOMES[type].dust;
  const left = dustPercent(world.remaining[target]);
  return `${dust} · ${left}% left${type > 1 ? ` · Needs Mk.${type}` : ''}`;
}

export function createUI({ choose, save, orbit, quit, erase, equip }) {
  const options = [...document.querySelectorAll('#planets button')];
  const survey = createSurvey();
  const belt = createBelt(equip);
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
    equip,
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
  get('hud').addEventListener('click', () => {
    if (!menu.isOpen && !inOrbit) get('view').focus({ preventScroll: true });
  });

  function update(state, orbitMode) {
    if (!playing) return;
    if (inOrbit !== orbitMode) setOrbit(orbitMode);
    if (menu.isOpen) return;
    const { world, colony, players, target, storm } = state;
    const player = players[0];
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
    const progress = colony.finished / world.count;
    const regions = `${count.format(colony.finished)} / ${count.format(world.count)} regions`;
    if (inOrbit) {
      write('mapProgress', `${PLANETS[world.size].name} planet · ${regions}`);
      return;
    }
    const brush = BRUSHES[player.tool];
    if (currentTool !== player.tool) {
      currentTool = player.tool;
      controls.setTool(currentTool);
      belt.forEach((button, i) => button.setAttribute('aria-pressed', String(i === currentTool)));
      write('tool', brush.name);
    }
    write('pct', `${(100 * progress).toFixed(1)}%`);
    write('regions', regions);
    get('pbar').style.width = `${100 * progress}%`;
    get('storm').hidden = !storm;
    write('hub', `Hub · ${colony.red.toFixed(1)} kg red dust`);
    const full = player.tank >= brush.tank - 0.001;
    get('tank').classList.toggle('full', full);
    get('tbar').style.width = `${Math.min(100, (player.tank * 100) / brush.tank)}%`;
    write('kg', `${player.tank.toFixed(1)} / ${brush.tank} kg`);
    const text = targetText(world, target, full);
    get('say').hidden = !text;
    write('say', text);
    write(
      'hint',
      player.tank > 0
        ? `Walk within ${LANDING.deposit} m of Landfall to unload.`
        : colony.red > 0 || colony.finished > world.sites[0].regions.length
          ? 'Keep sweeping red dust. Other dust needs later equipment.'
          : 'Find red dust beyond the blue lines. The depot floor is clean enough.',
    );
    survey.draw(world, player, scanning);
  }

  return {
    showTitle,
    loading,
    play,
    message,
    read: controls.read,
    update,
    setOrbit,
    get paused() {
      return playing && menu.isOpen;
    },
  };
}
