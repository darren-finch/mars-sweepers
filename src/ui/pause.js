import { ACTIONS, SETTINGS } from '../data/interface.js';
import { canFullscreen, setFullscreen } from './fullscreen.js';
import { createPageTabs } from './page-tabs.js';
import { testingPage } from './testing-panel.js';
import { bind, change, keyName, onSettings, restore, settings } from './settings.js';
import { songCredits } from './song-credits.js';

const get = id => document.getElementById(id);
const GUIDE = 'Guide';
const SETTINGS_PAGE = 'Settings';
const PROFILE = 'Profile';
const FIXED_KEYS = /^(Escape|Digit[1-9]|Arrow|Meta|F\d)/;

function element(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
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

export function createPauseMenu({
  onOpen,
  onClose,
  save,
  quit,
  goHome,
  erase,
  coop,
  testing,
  showProfile,
  hideProfile,
  guide,
}) {
  const dialog = get('menu');
  let inGame = false;
  let busy = false;
  let page = SETTINGS_PAGE;
  let part = SETTINGS[0].page; // Which kind of settings is open.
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

  function showPage(name) {
    page = name;
    capture = null;
    shows = [];
    hideProfile();
    guide.hide();
    get('pageTitle').textContent = name;
    const body = get('page');
    body.replaceChildren();
    body.scrollTop = 0;
    for (const tab of get('tabs').children) {
      const selected = tab.textContent === name;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
    }
    if (name === GUIDE) return guide.show(body);
    if (name === 'Co-op') return coopPage(body);
    if (name === PROFILE) return showProfile(body);
    if (name === 'Testing') return testingPage(body, { ...testing(), say });
    settingsPage(body);
  }

  // One tab for each kind of setting.
  function settingsPage(body) {
    const fields = element('div');
    fields.setAttribute('role', 'tabpanel');
    const open = name => {
      part = name;
      tabs.choose(name);
      fields.setAttribute('aria-labelledby', `settings-${name}`);
      capture = null;
      shows = [];
      body.scrollTop = 0;
      fields.replaceChildren();
      settingsFields(fields, name);
    };
    const tabs = createPageTabs({
      id: 'settings',
      label: 'Settings pages',
      tabs: SETTINGS.map(({ page: name }) => [name, name]),
      open,
    });
    body.append(tabs.bar, fields);
    open(part);
  }
  function settingsFields(body, name) {
    for (const field of SETTINGS.find(p => p.page === name).fields) {
      if (field.id === 'fullscreen' && !canFullscreen()) continue;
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
    if (name === 'Sound') body.append(...songCredits());
    refresh();
  }

  // A world nobody else can join yet.
  function invitePage(body, { ready, signedIn, signIn, open: openUp }) {
    body.append(
      element('h3', { textContent: 'Play this world with others' }),
      element('p', {
        textContent:
          'Open it, and up to three others can join with an invite code. Everything you have built comes along. It keeps going while you’re in this menu, and saves itself.',
      }),
    );
    if (!ready)
      return body.append(
        element('p', { textContent: 'Co-op can’t be reached right now. You can keep playing alone.' }),
      );
    if (!signedIn)
      return body.append(
        element('p', { textContent: 'You need an account, so your crew knows whose world it is.' }),
        element('button', {
          textContent: 'Sign in',
          onclick: () => signIn(() => showPage('Co-op'), { inGame: true }),
        }),
      );
    body.append(
      element('button', {
        id: 'openWorld',
        textContent: 'Open for co-op',
        onclick: () => run(openUp, 'Opening your world…', error => error.message, ''),
      }),
      element('p', {
        textContent: 'To play alone again, leave and choose Close to others in your list of worlds.',
      }),
    );
  }

  function coopPage(body) {
    const info = coop?.();
    if (!info) return;
    if (info.closed) return invitePage(body, info);
    const code = element('p', { textContent: `Invite code: ${info.code}` });
    const copy = element('button', {
      textContent: 'Copy invite code',
      onclick: async () => {
        try {
          await navigator.clipboard.writeText(info.code);
          copy.textContent = 'Copied';
        } catch {
          copy.textContent = info.code;
        }
      },
    });
    body.append(
      element('h3', { textContent: info.name }),
      code,
      copy,
      element('h3', { textContent: 'Crew' }),
    );
    for (const person of info.crew) {
      const row = element(
        'div',
        { className: 'set' },
        element('span', {
          textContent: `${person.name}${person.host ? ', host' : ''}${person.away ? ', watching the story' : ''}`,
        }),
      );
      if (info.host && person.id !== info.self) {
        row.append(
          element('button', { textContent: 'Kick', onclick: () => info.kick(person.id) }),
          element('button', { className: 'danger', textContent: 'Ban', onclick: () => info.ban(person.id) }),
        );
      }
      body.append(row);
    }
    if (info.host && info.bans.length) {
      body.append(element('h3', { textContent: 'Banned' }));
      for (const ban of info.bans) {
        body.append(
          element(
            'div',
            { className: 'set' },
            element('span', { textContent: ban.name }),
            element('button', {
              textContent: 'Lift ban',
              onclick: () => info.unban(ban),
            }),
          ),
        );
      }
    }
  }

  // Pages that only some worlds have, and how to tell.
  const sometimes = { Testing: () => testing?.(), 'Co-op': () => coop?.() };
  for (const name of ['Testing', GUIDE, SETTINGS_PAGE, 'Co-op', PROFILE]) {
    const tab = element('button', { textContent: name, onclick: () => showPage(name) });
    tab.setAttribute('role', 'tab');
    get('tabs').append(tab);
  }
  get('tabs').onkeydown = event => {
    const move = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
    if (!move) return;
    event.preventDefault();
    const tabs = [...get('tabs').children].filter(tab => !tab.hidden);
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
  onSettings(refresh);

  let inWorld = false;
  // Returns whether the open page has just gone. Settings takes its place.
  function drawTabs() {
    let gone = false;
    for (const tab of get('tabs').children) {
      const has = sometimes[tab.textContent];
      if (has) tab.hidden = !inWorld || !has();
      if (!tab.hidden || page !== tab.textContent) continue;
      page = SETTINGS_PAGE;
      gone = true;
    }
    return gone;
  }
  // What an account may open can change while the menu is up.
  function accountChanged() {
    if (dialog.open && drawTabs()) showPage(page);
  }

  // shared is what to say about a co-op world, which has no save or erase button.
  function open(playing, shared = null) {
    if (dialog.open) return;
    inGame = playing && !shared;
    get('menuTitle').textContent = shared ? 'Menu' : playing ? 'Paused' : 'Settings';
    get('save').hidden = !!shared;
    get('quit').textContent = shared ? 'Leave this world' : 'Save and quit to title';
    get('goHome').hidden = !playing;
    get('resume').textContent = playing ? 'Resume' : 'Done';
    dialog.querySelector('footer').hidden = !playing;
    get('saved').textContent = shared ?? '';
    inWorld = playing;
    drawTabs();
    showPage(page);
    dialog.showModal();
    get('resume').focus();
    onOpen();
  }
  function say(text) {
    get('saved').textContent = text;
  }
  function close() {
    if (!busy && dialog.open) dialog.close();
  }

  // Saving can take a moment. Keep the menu open and its buttons still until it ends.
  async function run(action, before, failed, done = 'Saved.') {
    if (busy) return;
    busy = true;
    const buttons = [get('save'), get('quit'), get('resume'), get('goHome')];
    for (const button of buttons) button.disabled = true;
    get('saved').textContent = before;
    try {
      await action();
      get('saved').textContent = done;
    } catch (error) {
      get('saved').textContent = typeof failed === 'function' ? failed(error) : failed;
    } finally {
      busy = false;
      for (const button of buttons) button.disabled = false;
    }
  }
  const unsaved = 'Couldn’t save. Keep the game open and try again.';
  get('save').onclick = () => run(save, 'Saving…', unsaved);
  get('quit').onclick = () => run(quit, get('save').hidden ? 'Leaving…' : 'Saving…', unsaved);
  get('resume').onclick = () => {
    close();
    onClose(true);
  };
  // For anyone caught somewhere they can't walk out of.
  get('goHome').onclick = async () => {
    await run(goHome, 'Going back to Landfall…', error => error.message, '');
    if (get('saved').textContent) return;
    close();
    onClose(true);
  };
  dialog.oncancel = event => {
    if (busy || capture) event.preventDefault();
  };
  dialog.onclose = () => {
    hideProfile();
    guide.hide();
    onClose(false);
  };

  return {
    open,
    close,
    forceClose() {
      dialog.close();
    },
    get isOpen() {
      return dialog.open;
    },
    say,
    accountChanged,
    // Wipes this world, or null where that is not for this player to do.
    get startOver() {
      if (!inGame) return null;
      return () => run(erase, 'Starting over…', 'Couldn’t start over. Please try again.');
    },
  };
}
