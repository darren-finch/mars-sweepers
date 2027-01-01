import { ACTIONS, SETTINGS } from '../data/interface.js';
import { canFullscreen, setFullscreen } from './fullscreen.js';
import { cap } from './keycap.js';
import { testingPage } from './testing-panel.js';
import { bind, change, keyName, onSettings, restore, settings } from './settings.js';

const get = id => document.getElementById(id);
const GUIDE = 'Help';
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
}) {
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
      `Hold ${keyName(keys.interact)} by the deposit station inside Landfall, or inside any base you have restored, to unload every tool and everything in your backpack.`;
    get('capsules').textContent =
      `Each tool has its own tank. When it fills up, press ${keyName(keys.pack)} to pack the dust into 1 kg capsules. Ten of a kind fit in one slot of your hotbar or backpack. Hold a stack and press ${keyName(keys.pack)} to drop it, or ${keyName(keys.pickup)} to pick one up.`;
    get('building').textContent =
      `Take the build hammer in hand. Right click or ${keyName(keys.build)} opens the blueprints. V lays a belt, R moves or rotates a building, and X demolishes. Scroll rotates while placing or moving, and otherwise changes hotbar slots. ` +
      `Start or end a belt on the ground, the end or start of a belt, or a port. Goods leave blue ports and enter orange ports. Drop a splitter or merger onto a straight run. A ramp tower changes a belt’s height by 1 m. A belt bridge lets one belt hop over another at the same height. ` +
      `Hold ${keyName(keys.interact)} at a hopper to empty every tool and your backpack. Run a belt to one of the six deposits outside Landfall.`;
    const walk = ['forward', 'left', 'back', 'right'].map(cap).join('');
    for (const [key, text] of [
      ['Mouse', 'look around'],
      [cap('leftClick'), `sweep (or ${keyName(keys.sweep)})`],
      [walk, 'walk'],
      [cap('run'), 'run'],
      [cap('jump'), 'jump'],
      ['1 to 9', 'choose a hotbar slot, or scroll to cycle through them'],
      [cap('inventory'), 'open your backpack and move things to or from your hotbar'],
      [cap('pack'), 'pack dust into capsules, or drop the stack in your hand'],
      [cap('pickup'), 'pick up capsules and packages'],
      [
        keyName(keys.interact),
        'open the shop, the research lab, a machine or a crate, or climb into a vehicle',
      ],
      [cap('rightClick'), 'with the resource monitor in hand: check hub stock and production'],
      [cap('build'), 'open blueprints, with the hammer in hand'],
      [cap('rightClick'), 'with the hammer in hand: open blueprints'],
      [cap('belt'), 'with the hammer in hand: lay a belt'],
      [cap('demolish') + cap('move'), 'with the hammer in hand: demolish, or move and rotate'],
      [cap('scroll'), 'while placing or moving a building: rotate. Otherwise: change hotbar slots'],
      [cap('grade'), 'while building: change Mk or upgrade'],
      [cap('lower') + cap('higher'), 'while laying belts: go lower or higher, from 1 to 4 m'],
      ['Middle click', 'while building: copy what you’re aiming at'],
      [cap('rightClick'), 'while placing: cancel, or go back to the blueprints'],
      [cap('pound'), 'crouch. In midair, with the module fitted: ground pound'],
      [cap('grapple'), 'fire the grapple line at a rock, a ruin or a building, with the module fitted'],
      [cap('records'), 'read memos, recordings and statistics'],
      [cap('scan'), 'scan for dust'],
      [cap('map'), 'see the planet from orbit'],
      [cap('esc'), 'pause, or go back'],
    ])
      get('controlList').append(element('dt', { innerHTML: key }), element('dd', { textContent: text }));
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
    hideProfile();
    get('pageTitle').textContent = name;
    const body = get('page');
    body.replaceChildren();
    body.scrollTop = 0;
    for (const tab of get('tabs').children) {
      const selected = tab.textContent === name;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
    }
    if (name === GUIDE) return guide(body);
    if (name === 'Co-op') return coopPage(body);
    if (name === PROFILE) return showProfile(body);
    if (name === 'Testing') return testingPage(body, { ...testing(), say });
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
  for (const name of ['Testing', ...SETTINGS.map(p => p.page), 'Co-op', PROFILE, GUIDE]) {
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
    for (const tab of get('tabs').children) {
      const has = sometimes[tab.textContent];
      if (has) tab.hidden = !playing || !has();
      if (tab.hidden && page === tab.textContent) page = SETTINGS[0].page;
    }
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
  };
}
