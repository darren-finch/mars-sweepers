import { ACTIONS, BUILD_KEYS, SETTINGS } from '../data/interface.js';
import { bind, change, keyName, onSettings, restore, settings } from './settings.js';

const get = id => document.getElementById(id);
const GUIDE = 'Help';
const FIXED_KEYS = /^(Escape|Digit[1-9]|Arrow|Meta|F\d)/;

function element(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function setFullscreen(on) {
  const request = on ? document.documentElement.requestFullscreen?.() : document.exitFullscreen?.();
  request?.catch(() => {
    // The browser refused. The fullscreenchange listener keeps the switch honest.
  });
}

// One row for each entry in SETTINGS. Returns the row and a function that shows the current value.
function settingRow(field) {
  const id = `set-${field.id}`;
  const label = element('label', { textContent: field.label, htmlFor: id });
  if (field.options) {
    const name = element('span', { textContent: field.label, id });
    const buttons = field.options.map(([value, text]) =>
      element('button', { textContent: text, onclick: () => change(field.id, value) }),
    );
    const group = element('div', { className: 'options' }, ...buttons);
    group.setAttribute('role', 'group');
    group.setAttribute('aria-labelledby', id);
    const show = () =>
      field.options.forEach(([value], i) => {
        const chosen = settings[field.id] === value;
        buttons[i].setAttribute('aria-pressed', String(chosen));
        // Custom is a result of changing other options, not something to pick.
        if (value === 'custom') buttons[i].hidden = !chosen;
      });
    return [element('div', { className: 'set' }, name, group), show];
  }
  if (typeof field.value === 'boolean') {
    const input = element('input', { type: 'checkbox', className: 'switch', id });
    input.onchange = () =>
      field.id === 'fullscreen' ? setFullscreen(input.checked) : change(field.id, input.checked);
    const show = () => (input.checked = settings[field.id]);
    return [element('div', { className: 'set' }, label, input), show];
  }
  const { min, max, step } = field;
  const input = element('input', { type: 'range', id, min, max, step });
  const output = element('output', { htmlFor: id });
  input.oninput = () => change(field.id, input.valueAsNumber);
  const show = () => {
    input.value = settings[field.id];
    output.textContent = field.text(settings[field.id]);
    input.setAttribute('aria-valuetext', output.textContent);
  };
  return [
    element('div', { className: 'set' }, label, element('div', { className: 'slide' }, input, output)),
    show,
  ];
}

export function createPauseMenu({ onOpen, onClose, save, quit, erase }) {
  const dialog = get('menu');
  let inGame = false;
  let busy = false;
  let page = SETTINGS[0].page;
  let shows = [];
  let capture = null;

  function endCapture() {
    capture = null;
    refresh();
  }
  function refresh() {
    for (const show of shows) show();
  }
  function keyRow({ id, label }) {
    const button = element('button', { className: 'key' });
    button.onclick = () => {
      capture = id;
      refresh();
    };
    shows.push(() => {
      const waiting = capture === id;
      button.textContent = waiting ? 'Press a key…' : keyName(settings.keys[id]);
      button.classList.toggle('waiting', waiting);
      button.setAttribute('aria-label', `${label}: ${button.textContent}`);
    });
    return element('div', { className: 'set' }, element('span', { textContent: label }), button);
  }

  function guide(body) {
    body.append(get('guide').content.cloneNode(true));
    const { keys } = settings;
    get('unload').textContent =
      `Hold ${keyName(keys.interact)} by the deposit station inside Landfall to unload every tool and everything in your backpack.`;
    get('capsules').textContent =
      `Each tool has its own tank. When it fills up, press ${keyName(keys.pack)} to pack the dust into 1 kg capsules. Ten of a kind fit in one slot of your hotbar or backpack. Hold a stack and press ${keyName(keys.pack)} to drop it, or ${keyName(keys.pickup)} to pick one up.`;
    get('building').textContent =
      `Take the build hammer in hand, then press ${keyName(keys.build)}. Far from Landfall, build a hopper: hold ${keyName(keys.interact)} to empty every tool and your backpack, and a belt carries the goods home.`;
    const walk = [keys.forward, keys.left, keys.back, keys.right].map(keyName).join(' ');
    for (const [key, text] of [
      ['Mouse', 'look around'],
      ['Left click', `sweep (or ${keyName(keys.sweep)})`],
      [walk, 'walk'],
      [keyName(keys.run), 'run'],
      [keyName(keys.jump), 'jump'],
      ['1 to 9', 'choose a hotbar slot, or scroll to cycle through them'],
      [keyName(keys.inventory), 'open your backpack and move things to or from your hotbar'],
      [keyName(keys.pack), 'pack dust into capsules, or drop the stack in your hand'],
      [keyName(keys.pickup), 'pick up capsules and packages'],
      [
        keyName(keys.interact),
        'open the shop, the research lab, a machine or a crate, or climb into a vehicle',
      ],
      ['Right click', 'with the resource monitor in hand: check hub stock and production'],
      [keyName(keys.build), 'build, with the hammer in hand'],
      ['Scroll', 'while building: rotate'],
      [
        `${keyName(BUILD_KEYS.demolish)} / ${keyName(BUILD_KEYS.move)} / ${keyName(BUILD_KEYS.grade)}`,
        'while building: demolish, move, change Mk or upgrade',
      ],
      [keyName(BUILD_KEYS.belt), 'while building: lay a belt'],
      [
        `${keyName(BUILD_KEYS.lower)} / ${keyName(BUILD_KEYS.higher)}`,
        'while laying belts: go lower or higher, from 1 to 4 m',
      ],
      ['Middle click', 'while building: copy what you’re aiming at'],
      ['Right click', 'while building: cancel, or go back to the blueprints'],
      [keyName(keys.pound), 'ground pound in midair with the module fitted'],
      [keyName(keys.recall), 'recall to Landfall with the module fitted'],
      [keyName(keys.scan), 'scan for dust'],
      [keyName(keys.map), 'see the planet from orbit'],
      ['Esc', 'pause, or go back'],
    ])
      get('controlList').append(
        element('dt', {}, element('kbd', { textContent: key })),
        element('dd', { textContent: text }),
      );
    let armed = false;
    const button = get('erase');
    button.hidden = get('eraseNote').hidden = !inGame;
    button.previousElementSibling.previousElementSibling.hidden = !inGame;
    button.onclick = () => {
      if (armed) return run(erase, 'Starting over…', 'Couldn’t start over. Please try again.');
      armed = true;
      button.textContent = 'Erase it all? Press again to confirm';
    };
  }

  function showPage(name) {
    page = name;
    capture = null;
    shows = [];
    const body = get('page');
    body.replaceChildren();
    body.scrollTop = 0;
    for (const tab of get('tabs').children) {
      const selected = tab.textContent === name;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
    }
    if (name === GUIDE) return guide(body);
    for (const field of SETTINGS.find(p => p.page === name).fields) {
      if (field.id === 'fullscreen' && !document.fullscreenEnabled) continue;
      const [row, show] = settingRow(field);
      body.append(row);
      shows.push(show);
    }
    if (name === 'Controls')
      body.append(
        element('h3', { textContent: 'Keys' }),
        element('p', { textContent: 'Choose an action, then press the key you want for it.' }),
        ...ACTIONS.map(keyRow),
      );
    body.append(
      element('button', {
        className: 'quiet reset',
        textContent: `Reset ${name.toLowerCase()} settings`,
        onclick: () => restore(name),
      }),
    );
    refresh();
  }

  for (const name of [...SETTINGS.map(p => p.page), GUIDE]) {
    const tab = element('button', { textContent: name, onclick: () => showPage(name) });
    tab.setAttribute('role', 'tab');
    get('tabs').append(tab);
  }
  get('tabs').onkeydown = event => {
    const move = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
    if (!move) return;
    event.preventDefault();
    const tabs = [...get('tabs').children];
    const next = tabs[(tabs.indexOf(document.activeElement) + move + tabs.length) % tabs.length];
    next.focus();
    next.click();
  };

  // Listen before the game and the dialog, so a captured key does nothing else.
  addEventListener(
    'keydown',
    event => {
      if (!capture) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.code === 'Escape') return endCapture();
      if (FIXED_KEYS.test(event.code) || !event.code) return;
      const action = capture;
      capture = null;
      bind(action, event.code);
    },
    true,
  );
  document.addEventListener('fullscreenchange', () => change('fullscreen', !!document.fullscreenElement));
  onSettings(refresh);

  function open(playing) {
    if (dialog.open) return;
    inGame = playing;
    get('menuTitle').textContent = playing ? 'Paused' : 'Settings';
    get('resume').textContent = playing ? 'Resume' : 'Done';
    dialog.querySelector('footer').hidden = !playing;
    get('saved').textContent = '';
    showPage(page);
    dialog.showModal();
    get('resume').focus();
    onOpen();
  }
  function close() {
    if (!busy && dialog.open) dialog.close();
  }

  // Saving can take a moment. Keep the menu open and its buttons still until it ends.
  async function run(action, before, failed) {
    if (busy) return;
    busy = true;
    const buttons = [get('save'), get('quit'), get('resume')];
    for (const button of buttons) button.disabled = true;
    get('saved').textContent = before;
    try {
      await action();
      get('saved').textContent = 'Saved.';
    } catch {
      get('saved').textContent = failed;
    } finally {
      busy = false;
      for (const button of buttons) button.disabled = false;
    }
  }
  const unsaved = 'Couldn’t save. Keep the game open and try again.';
  get('save').onclick = () => run(save, 'Saving…', unsaved);
  get('quit').onclick = () => run(quit, 'Saving…', unsaved);
  get('resume').onclick = () => {
    close();
    onClose(true);
  };
  dialog.oncancel = event => {
    if (busy || capture) event.preventDefault();
  };
  dialog.onclose = () => onClose(false);

  return {
    open,
    close,
    forceClose() {
      dialog.close();
    },
    get isOpen() {
      return dialog.open;
    },
    say(text) {
      get('saved').textContent = text;
    },
  };
}
