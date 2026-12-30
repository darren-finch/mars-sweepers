// Title-screen settings use the left menu panel. Pause in a world keeps the card.
import { ACTIONS, SETTINGS } from '../data/interface.js';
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
  request?.catch(() => {});
}

export function createTitleSettings() {
  const tabs = get('titleTabs');
  const body = get('titleSettings');
  let page = SETTINGS[0].page;
  let shows = [];
  let capture = null;
  let open = false;

  function refresh() {
    for (const show of shows) show();
  }
  function settingRow(field) {
    const id = `title-set-${field.id}`;
    const label = element('label', { textContent: field.label, htmlFor: id });
    if (field.options) {
      const name = element('span', { textContent: field.label, id });
      const buttons = field.options.map(([value, text]) =>
        element('button', { type: 'button', textContent: text, onclick: () => change(field.id, value) }),
      );
      const group = element('div', { className: 'options' }, ...buttons);
      group.setAttribute('role', 'group');
      group.setAttribute('aria-labelledby', id);
      const show = () =>
        field.options.forEach(([value], i) => {
          const chosen = settings[field.id] === value;
          buttons[i].setAttribute('aria-pressed', String(chosen));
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
  function keyRow({ id, label }) {
    const button = element('button', { type: 'button', className: 'key' });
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
  function guide() {
    const node = get('guide').content.cloneNode(true);
    for (const item of node.querySelectorAll('[id]')) item.removeAttribute('id');
    body.append(node);
    const erase = body.querySelector('button');
    if (erase) erase.hidden = true;
    const note = [...body.querySelectorAll('p')].at(-1);
    if (note) note.hidden = true;
    const heading = [...body.querySelectorAll('h3')].at(-1);
    if (heading) heading.hidden = true;
  }
  function showPage(name) {
    page = name;
    capture = null;
    shows = [];
    body.replaceChildren();
    body.scrollTop = 0;
    for (const tab of tabs.children) {
      const selected = tab.textContent === name;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
    }
    if (name === GUIDE) {
      guide();
      return;
    }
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
        type: 'button',
        className: 'reset',
        textContent: `Reset ${name.toLowerCase()} settings`,
        onclick: () => restore(name),
      }),
    );
    refresh();
  }

  for (const name of [...SETTINGS.map(p => p.page), GUIDE]) {
    const tab = element('button', { type: 'button', textContent: name, onclick: () => showPage(name) });
    tab.setAttribute('role', 'tab');
    tabs.append(tab);
  }
  addEventListener(
    'keydown',
    event => {
      if (!open || !capture) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.code === 'Escape') {
        capture = null;
        refresh();
        return;
      }
      if (FIXED_KEYS.test(event.code) || !event.code) return;
      const action = capture;
      capture = null;
      bind(action, event.code);
    },
    true,
  );
  onSettings(() => open && refresh());

  return {
    show() {
      open = true;
      showPage(page);
    },
    hide() {
      open = false;
      capture = null;
    },
  };
}
