// Multiplayer on the title screen: sign in, then join or return to a co-op world.
import { COOP } from '../data/coop.js';
import { PLANETS } from '../data/planet.js';

const get = id => document.getElementById(id);

function element(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function field(label, props) {
  const input = element('input', props);
  return element('label', { className: 'field' }, element('span', { textContent: label }), input);
}

export function createTogether({ account, servers, join, showPlay, onNewWorld }) {
  const box = get('together');
  const status = element('p', { className: 'status' });
  status.setAttribute('role', 'status');
  let page = 'signIn';
  let busy = false;
  let picked = null;

  const say = (text, bad = false) => {
    status.textContent = text;
    status.classList.toggle('bad', bad);
  };

  async function run(before, job) {
    if (busy) return;
    busy = true;
    say(before);
    const buttons = [...box.querySelectorAll('button')].filter(button => !button.disabled);
    for (const button of buttons) button.disabled = true;
    let failure;
    try {
      await job();
    } catch (error) {
      failure = error;
    }
    busy = false;
    for (const button of buttons) button.disabled = false;
    if (failure) say(failure.message, true);
    if (failure && !account.signedIn && page === 'worlds') show('signIn', failure.message, true);
    return failure;
  }

  function form(title, fields, action, submit) {
    const node = element(
      'form',
      {
        onsubmit(event) {
          event.preventDefault();
          submit(Object.fromEntries(new FormData(node)));
        },
      },
      element('h2', { textContent: title }),
      ...fields,
      element('button', { type: 'submit', textContent: action }),
    );
    return node;
  }
  const email = () =>
    field('Email', {
      name: 'email',
      type: 'email',
      required: true,
      autocomplete: 'email',
      value: account.email ?? '',
    });
  const password = autocomplete =>
    field('Password', { name: 'password', type: 'password', required: true, minLength: 8, autocomplete });
  const crewName = () =>
    field('Your name, as the crew sees it', {
      name: 'name',
      required: true,
      maxLength: COOP.nameLength,
      autocomplete: 'nickname',
    });
  const link = (text, to) =>
    element('button', { type: 'button', textContent: text, onclick: () => show(to) });

  const pages = {
    guest: () => [
      form('Who’s sweeping?', [crewName()], 'Continue', ({ name }) => {
        account.playAsGuest(name.trim());
        show('worlds');
      }),
    ],
    signIn: () => [
      form('Sign in', [email(), password('current-password')], 'Sign in', data =>
        run('Signing in…', async () => {
          await account.signIn(data.email, data.password);
          await show('worlds');
        }),
      ),
      element(
        'div',
        { className: 'links' },
        link('Create an account', 'signUp'),
        link('Forgot password', 'forgot'),
      ),
    ],
    signUp: () => [
      form('Create an account', [crewName(), email(), password('new-password')], 'Create account', data =>
        run('Creating your account…', async () => {
          const ready = await account.signUp(data.email, data.password, data.name.trim());
          if (ready) await show('worlds');
          else show('signIn', 'Check your email and open the link, then sign in.');
        }),
      ),
      element('div', { className: 'links' }, link('I have an account', 'signIn')),
    ],
    forgot: () => [
      form('Forgot your password?', [email()], 'Email me a link', data =>
        run('Sending…', async () => {
          await account.forgot(data.email);
          show('signIn', 'If that account exists, a link is on its way.');
        }),
      ),
      element('div', { className: 'links' }, link('Back', 'signIn')),
    ],
    newPassword: () => [
      form('Choose a new password', [password('new-password')], 'Save password', data =>
        run('Saving…', async () => {
          await account.setPassword(data.password);
          await show('worlds');
        }),
      ),
    ],
    worlds: () => {
      const list = element('div', { className: 'worldList' });
      run('Finding your worlds…', async () => {
        const worlds = await servers.list();
        list.replaceChildren(...worlds.sort((a, b) => b.online - a.online).map(card));
        say(worlds.length ? '' : 'No co-op worlds yet. Make one, or join a friend with their code.');
      });
      get('bNewCoop').hidden = false;
      return [
        element(
          'div',
          { className: 'who' },
          element('span', { textContent: `Signed in as ${account.name}.` }),
          element('button', {
            type: 'button',
            textContent: 'Sign out',
            onclick() {
              account.signOut();
              show(account.guests ? 'guest' : 'signIn');
            },
          }),
        ),
        form(
          'Join with an invite code',
          [
            field('Invite code', {
              name: 'code',
              required: true,
              maxLength: 12,
              autocomplete: 'off',
              spellcheck: false,
            }),
          ],
          'Join',
          ({ code }) => enter(code.trim().toUpperCase()),
        ),
        element('p', { className: 'hint', textContent: 'Worlds you already belong to' }),
        list,
      ];
    },
  };

  const enter = code => run('Travelling to Mars…', () => join(code));

  function card({ code, name, size: planet, creative, finished, crew, online, mine }) {
    const about = [
      `${PLANETS[planet].name} planet`,
      `${(100 * finished).toFixed(1)}% clean`,
      creative && 'Creative',
      `Code ${code}`,
      online ? `${online} there now` : crew.join(', '),
    ];
    const pick = element(
      'button',
      {
        type: 'button',
        className: 'pick',
        onclick() {
          picked = code;
          for (const button of box.querySelectorAll('.pick')) button.classList.toggle('on', button === pick);
        },
      },
      element('b', { textContent: name }),
      element('small', { textContent: about.filter(Boolean).join(' · ') }),
    );
    const joinButton = element('button', {
      type: 'button',
      className: 'on',
      textContent: 'Join',
      onclick: () => enter(code),
    });
    const node = element('article', {}, pick, joinButton);
    if (mine) {
      let armed = false;
      const drop = element('button', { type: 'button', textContent: 'Delete' });
      drop.onclick = () => {
        if (!armed) {
          armed = true;
          drop.textContent = 'Delete it for everyone?';
          return;
        }
        run('Deleting…', async () => {
          await servers.remove(code);
          node.remove();
          say('Deleted.');
        });
      };
      node.append(drop);
    }
    return node;
  }

  function show(next, text = '', bad = false) {
    // Leaving a world opens Multiplayer twice. A second draw would drop the list
    // the first fetch is still filling, because run() ignores a call while busy.
    if (busy && next === page && box.childElementCount) {
      if (text) say(text, bad);
      get('bNewCoop').hidden = next !== 'worlds';
      return;
    }
    page = next;
    picked = null;
    get('bNewCoop').hidden = next !== 'worlds';
    say(text, bad);
    box.replaceChildren(...pages[page](), status);
  }

  function open() {
    box.hidden = false;
    get('coopNote').hidden = true;
    show(account.signedIn ? 'worlds' : account.guests ? 'guest' : 'signIn');
  }

  get('bNewCoop').onclick = () => onNewWorld?.();

  account
    .returnFromEmail()
    .then(type => {
      if (!type) return;
      showPlay?.();
      open();
      if (type === 'recovery') show('newPassword');
    })
    .catch(error => {
      showPlay?.();
      open();
      say(error.message, true);
    });

  return {
    open,
    async create({ name, size, creative }) {
      const failure = await run('Preparing the planet…', async () => {
        const world = await servers.create({ name, size, creative: !!creative });
        await join(world.code);
      });
      if (failure) throw failure;
    },
    back(reason) {
      open();
      if (reason) setTimeout(() => !busy && say(reason, true), 600);
    },
  };
}
