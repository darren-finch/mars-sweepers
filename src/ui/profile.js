// The Profile page: skins, crew name, lifetime figures and both lists of achievements.
// The title screen and the pause menu show the same one.
import { COOP } from '../data/coop.js';
import { ACCOUNT_ACHIEVEMENTS } from '../data/account.js';
import { EMOTE_KEYS, EMOTES, REWARD_EMOTES } from '../data/emotes.js';
import { SKINS, tagOf } from '../data/skins.js';
import { labelOf } from '../render/crew.js';
import { openReports } from '../desktop.js';
import { createSkinStage, onSkinPictures, skinPicture } from '../render/skin-preview.js';
import { moveFocus } from './inventory.js';
import { cap } from './keycap.js';
import {
  accountGroups,
  emoteGroups,
  lifetimeRows,
  SECRET,
  SKIN_KEYS,
  skinCards,
  tally,
  worldGroups,
} from './profile-text.js';

const TABS = {
  skins: 'Skins',
  emotes: 'Emotes',
  name: 'Crew name',
  lifetime: 'Stats',
  world: 'World achievements',
  account: 'Account achievements',
};
// What playtesters get is not counted.
const EMOTE_COUNT = EMOTE_KEYS.length - REWARD_EMOTES.length;
const SKIN_COUNT = SKIN_KEYS.filter(key => SKINS[key].unlock.kind !== 'developer').length;

// Names come from players, so everything that is not markup goes through here.
const safe = text => String(text ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

/* Markup. Each block is one element, and is only drawn again when its words change. */

// Where the achievement is earned outside the game.
const reportButton = (unlock, place) =>
  unlock?.link
    ? `<button type="button" class="report" data-report data-focus="report${place}">Report on GitHub</button>`
    : '';

function skinCard(card) {
  const { index, name, about, hidden, mystery, outline, open, worn, trying, unlock } = card;
  const label = worn ? 'Wearing' : 'Wear';
  const lines = [
    about && `<p>${safe(about)}</p>`,
    worn && trying && '<small class="note">Trying it</small>',
    unlock &&
      `<p class="rule">${unlock.name ? `<span>To unlock:</span> <b>${safe(unlock.name)}</b> ` : ''}${safe(unlock.rule)}</p>`,
    hidden && '<p class="rule">This one is a secret.</p>',
    reportButton(unlock, index),
    open &&
      `<button type="button" data-wear="${index}" data-focus="skin${index}" aria-label="${label} ${safe(name)}">${label}</button>`,
  ];
  const kind = mystery ? ' secret' : open ? '' : ' locked';
  return `<article class="skin${kind}${worn ? ' on' : ''}">
    <button type="button" class="figure" data-look="${index}" data-focus="look${index}" aria-label="Look at ${safe(name)}"><img data-skin="${index}"${mystery || outline ? ' data-hidden' : ''} alt="" hidden /></button>
    <h3>${safe(name)}</h3>${lines.filter(Boolean).join('')}</article>`;
}

// The eight places of the wheel, in the order of the number keys.
function wheelRow(wheel, place) {
  const places = wheel.map((key, n) => {
    const name = key ? EMOTES[key].name : 'Empty';
    return `<button type="button" role="radio" aria-checked="${n === place}" class="${key ? '' : 'none'}" data-place="${n}" data-focus="place${n}" aria-label="Place ${n + 1}: ${safe(name)}"><i>${n + 1}</i> ${safe(name)}</button>`;
  });
  return `<section class="wheelRow"><p>Hold ${cap('emote')} in a world to open the wheel. Choose a place, then an emote to put in it.</p>
    <div role="radiogroup" aria-label="Places on the wheel">${places.join('')}</div></section>`;
}

const toUnlock = ({ name, rule }) =>
  `<p class="rule"><span>To unlock:</span> <b>${safe(name)}</b> ${safe(rule)}</p>`;

function emoteRow(card, { place, looking }) {
  const { index, name, about, hidden, mystery, open, trying, slot, unlock } = card;
  if (hidden)
    return `<li class="emote secret"><div><h4>${SECRET}</h4><p>This one is a secret.</p></div></li>`;
  // No showing it either: only what earns it.
  if (mystery) return `<li class="emote secret"><div><h4>${SECRET}</h4>${toUnlock(unlock)}</div></li>`;
  const put =
    slot < 0 ? `Put in ${place + 1}` : slot === place ? `Take off ${slot + 1}` : `Move to ${place + 1}`;
  return `<li class="emote${open ? '' : ' locked'}${slot >= 0 ? ' on' : ''}${looking ? ' shown' : ''}">
    <button type="button" class="watch" data-watch="${index}" data-focus="watch${index}" aria-label="Show ${safe(name)}"><h4>${safe(name)}${slot >= 0 ? ` <i>${slot + 1}</i>` : ''}</h4>
      <p>${safe(about)}</p>${trying ? '<small class="note">Trying it</small>' : ''}${
        unlock ? toUnlock(unlock) : ''
      }</button>
    ${open ? `<button type="button" class="put" data-put="${index}" data-focus="put${index}" aria-label="${put}: ${safe(name)}">${put}</button>` : ''}${reportButton(unlock, `Emote${index}`)}</li>`;
}

function deed({ title, text, progress, share, done, hidden }) {
  if (hidden) return `<li class="deed secret"><h4>${SECRET}</h4><span class="tag">Secret</span></li>`;
  return `<li class="deed${done ? ' done' : ''}"><h4>${safe(title)}</h4>${
    done ? '<span class="tag">Earned</span>' : progress ? `<b>${safe(progress)}</b>` : ''
  }<p>${safe(text)}</p>${
    done || share === undefined
      ? ''
      : `<progress max="1" value="${share.toFixed(3)}" aria-label="${safe(title)}"></progress>`
  }</li>`;
}

const total = ({ done, total: all }, words) =>
  `<div class="total"><p><b>${done} of ${all}</b> ${words}</p>
    <progress max="${all}" value="${done}" aria-label="${done} of ${all} ${words}"></progress></div>`;

const pages = {
  skins: (view, { wearing }) =>
    skinCards(view, wearing ?? view.worn).map(card => [`skin${card.index}`, skinCard(card)]),

  emotes: (view, { wheel, place, looking }) => [
    ['wheel', wheelRow(wheel, place)],
    ...emoteGroups(view, wheel).map(({ name, cards }, n) => [
      `group${n}`,
      `<section class="emotes"><h3>${name}</h3><ul>${cards
        .map(card => emoteRow(card, { place, looking: EMOTE_KEYS[card.index] === looking }))
        .join('')}</ul></section>`,
    ]),
  ],

  name: view => [
    [
      'name',
      `<form class="crewName"><label for="crewName">Crew name</label>
        <input id="crewName" type="text" name="name" maxlength="${COOP.nameLength}" autocomplete="nickname" required data-focus="crewName" />
        <p>The crew sees you as <b>${tagOf(view)}${safe(view.name)}</b>.</p>
        <button type="submit" class="main" data-focus="saveName">Save name</button></form>`,
    ],
  ],

  lifetime: view => [
    [
      'lifetime',
      `<dl class="figures">${lifetimeRows(view)
        .map(([name, value]) => `<div><dt>${name}</dt><dd>${value}</dd></div>`)
        .join('')}</dl>`,
    ],
    ['about', '<p>These add up every Contract world you have played while signed in.</p>'],
  ],

  world(view, { inContract, touch }) {
    const groups = worldGroups(view);
    const here = touch
      ? 'under Records.'
      : `in Colony records. Close this menu and press ${cap('records')} to read it.`;
    return [
      ['total', total(tally(groups), 'earned, across every world')],
      ...(inContract ? [['here', `<p>This world keeps its own list ${here}</p>`]] : []),
      ...groups.map(({ key, name, done, total: all, rows }) => [
        key,
        `<details><summary data-focus="world-${key}"><h3>${name}</h3><b>${done} of ${all}</b></summary>
          <ul>${rows.map(row => deed({ ...row, share: undefined })).join('')}</ul></details>`,
      ]),
    ];
  },

  account(view) {
    const groups = accountGroups(view);
    return [
      ['total', total(tally(groups), 'earned')],
      ...groups.map(({ key, name, done, total: all, rows }) => [
        key,
        `<section class="deeds"><h3>${name} <small>${done} of ${all}</small></h3>
          <ul>${rows.map(deed).join('')}</ul></section>`,
      ]),
    ];
  },
};

function signedOut(store) {
  if (!store)
    return '<div class="empty"><p>Profiles need the online game, and this copy is not connected to it. World achievements and suit colours still work here.</p></div>';
  if (!store.signedIn)
    return `<div class="empty"><p>Sign in and your record follows you to every world. It keeps your lifetime stats, ${ACCOUNT_ACHIEVEMENTS.length} account achievements, ${SKIN_COUNT} skins and ${EMOTE_COUNT} emotes. It cannot be used as a reference.</p>
      <button type="button" class="main" data-sign-in data-focus="signIn">Sign in</button></div>`;
  if (!store.problem) return '<div class="empty"><p>Fetching your record…</p></div>';
  return '<div class="empty"><p>Your record is safe. It just can’t be shown right now.</p></div>';
}

/* The page */

// The words each block was last drawn from.
const written = new WeakMap();

// Keeps every block whose words are the same, so an open list stays open and a
// half-typed name stays typed.
function fill(parent, blocks) {
  const old = new Map([...parent.children].map(node => [node.dataset.block, node]));
  const next = blocks.map(([id, html]) => {
    const had = old.get(id);
    if (had && written.get(had) === html) return had;
    const box = document.createElement('template');
    box.innerHTML = html.trim();
    const node = box.content.firstElementChild;
    node.dataset.block = id;
    if (had?.open) node.open = true;
    written.set(node, html);
    return node;
  });
  const same = next.length === parent.children.length && next.every((node, i) => node === parent.children[i]);
  if (!same) parent.replaceChildren(...next);
}

// store is null when the game has no server to talk to. state returns the open world, or null.
// inCoop says whether that world is on a server, which needs the sign-in to let anyone back in.
export function createProfilePage({ store, state = () => null, inCoop = () => false, openSignIn, signOut }) {
  let root = null;
  let host = null;
  let unsubscribe = null;
  let page = 'skins';
  let draft = null; // A crew name that has not been saved yet.
  let wheel = null; // The emote wheel as just arranged, until the server agrees.
  let place = 0; // The place on it that the next emote goes into.
  let watching = null; // The emote the large one is showing.
  let wearing = null; // The skin just picked, until the server agrees.
  let turn = 0;
  let notice = '';
  let bad = false;
  let saving = false;
  let switching = false; // Between the developer's view and a player's.

  const part = name => root.querySelector(`.${name}`);
  const say = (text, isBad = false) => {
    notice = text;
    bad = isBad;
  };

  function hangPictures() {
    if (!root) return;
    for (const img of root.querySelectorAll('img[data-skin]')) {
      const url = skinPicture(SKIN_KEYS[img.dataset.skin], { hidden: 'hidden' in img.dataset });
      if (!url || img.src === url) continue;
      img.src = url;
      img.hidden = false;
    }
  }
  onSkinPictures(hangPictures);

  const wheelNow = view => wheel ?? view.wheel ?? store.wheel;

  // The large one follows whatever was picked last, and starts with what is worn.
  const stage = createSkinStage();
  let looking = null;
  function drawStage(view) {
    const holder = part('skinStage');
    holder.hidden = !view || (page !== 'skins' && page !== 'emotes');
    if (holder.hidden) return stage.stop();
    const title = holder.querySelector('b');
    if (page === 'emotes') {
      const play = watching ?? wheelNow(view).find(Boolean) ?? EMOTE_KEYS[0];
      const gray = emoteGroups(view).some(({ cards }) =>
        cards.some(card => card.gray && EMOTE_KEYS[card.index] === play),
      );
      stage.mount(holder, wearing ?? view.worn, {
        play,
        gray,
        label: labelOf({ name: view.name, dev: view.developer, tester: view.tester || gray }),
      });
      if (title.textContent !== EMOTES[play].name) title.textContent = EMOTES[play].name;
      return;
    }
    const cards = skinCards(view, wearing ?? view.worn);
    const card =
      cards.find(({ index }) => SKIN_KEYS[index] === looking) ?? cards.find(({ worn }) => worn) ?? cards[0];
    stage.mount(holder, SKIN_KEYS[card.index], { hidden: !!(card.mystery || card.outline) });
    if (title.textContent !== card.name) title.textContent = card.name;
    for (const node of root.querySelectorAll('[data-look]'))
      node.parentNode.classList.toggle('shown', +node.dataset.look === card.index);
  }

  function drawStatus() {
    const problem = store?.signedIn ? store.problem : '';
    const text = notice || problem || '';
    const status = part('profileStatus');
    status.classList.toggle('bad', notice ? bad : !!problem);
    const [words, again] = status.children;
    if (words.textContent !== text) words.textContent = text;
    again.hidden = !!notice || !problem;
  }

  function drawWho() {
    const who = part('profileWho');
    who.hidden = !store?.signedIn;
    const [words, button] = who.children;
    const text = `Signed in as ${store?.name ?? 'Contractor'}.${inCoop() ? ' Leave this world to sign out.' : ''}`;
    if (words.textContent !== text) words.textContent = text;
    button.hidden = inCoop();
  }

  // Only developers get this switch, and they keep it while they look as a player.
  function drawSeeAs(view) {
    const box = part('seeAs');
    box.hidden = !view?.mayDevelop;
    if (box.hidden) return;
    const text = view.developer ? 'You see the game as a developer.' : 'You see the game as a player.';
    const words = box.querySelector('p');
    if (words.textContent !== text) words.textContent = text;
    for (const button of box.querySelectorAll('button'))
      button.setAttribute('aria-pressed', String((button.dataset.see === 'developer') === view.developer));
  }

  function draw() {
    if (!root) return;
    drawWho();
    const view = store?.signedIn ? store.view : null;
    drawSeeAs(view);
    const body = part('profileBody');
    const active = root.contains(document.activeElement) ? document.activeElement : null;
    const { focus } = active?.dataset ?? {};
    const selection = active?.matches('input') && [active.selectionStart, active.selectionEnd];
    const scrolls = [body, host].map(node => node.scrollTop);

    part('profileTabs').hidden = !view;
    for (const tab of part('profileTabs').children) {
      const chosen = tab.dataset.tab === page;
      tab.setAttribute('aria-selected', String(chosen));
      tab.tabIndex = chosen ? 0 : -1;
    }
    if (view) body.setAttribute('aria-labelledby', `profile-${page}`);
    else body.removeAttribute('aria-labelledby');
    body.dataset.page = view ? page : 'empty';
    const world = state();
    const colony = world?.colony;
    fill(
      body,
      view
        ? pages[page](view, {
            wearing,
            wheel: wheelNow(view),
            place,
            looking: watching,
            inContract: !!colony && !colony.creative && !colony.testing,
            touch: document.body.classList.contains('touch'),
          })
        : [['empty', signedOut(store)]],
    );
    const input = body.querySelector('#crewName');
    const name = draft ?? view?.name ?? '';
    if (input && input.value !== name) input.value = name;
    const save = body.querySelector('.crewName button');
    if (save) save.disabled = saving;
    drawStatus();
    hangPictures();
    drawStage(view);

    [body, host].forEach((node, i) => {
      if (node.scrollTop !== scrolls[i]) node.scrollTop = scrolls[i];
    });
    if (!active || root.contains(document.activeElement)) return;
    const again = focus && body.querySelector(`[data-focus="${focus}"]`);
    (again || body).focus({ preventScroll: true });
    if (again && selection) again.setSelectionRange(...selection);
  }

  function open(next) {
    page = next;
    say('');
    draw();
    part('profileBody').scrollTop = 0;
  }

  async function wear(key) {
    if (key === (wearing ?? store.view?.worn)) return;
    // Two quick picks: only the last one may speak for the page.
    const mine = ++turn;
    wearing = looking = key;
    say('');
    draw();
    try {
      await store.wear(key);
    } catch (error) {
      if (mine === turn) say(error.message, true);
    }
    if (mine !== turn) return;
    wearing = null;
    draw();
  }

  // Puts an emote in the chosen place, or takes it off. One that is already on the wheel
  // swaps with whatever was there.
  async function put(key) {
    const now = wheelNow(store.view);
    const next = [...now];
    const from = now.indexOf(key);
    if (from === place) next[place] = null;
    else {
      if (from >= 0) next[from] = now[place];
      next[place] = key;
      // On to the next empty place, if there is one.
      const empty = next.indexOf(null);
      if (empty >= 0) place = empty;
    }
    const mine = ++turn;
    wheel = next;
    watching = key;
    say('');
    draw();
    try {
      await store.arrange(next);
    } catch (error) {
      if (mine === turn) say(error.message, true);
    }
    if (mine !== turn) return;
    wheel = null;
    draw();
  }

  async function seeAs(developer) {
    if (switching || developer === store.view?.developer) return;
    switching = true;
    // What was picked a moment ago may be locked or secret in the other view.
    turn++;
    wearing = looking = wheel = watching = null;
    say('Switching…');
    draw();
    try {
      await store.seeAs(developer);
      say('');
    } catch (error) {
      say(error.message, true);
    }
    switching = false;
    draw();
  }

  async function leave() {
    draft = wearing = looking = wheel = watching = null;
    turn++;
    say('');
    await signOut?.();
    draw();
    root?.querySelector('[data-sign-in]')?.focus();
  }

  async function rename(name) {
    if (saving) return;
    if (!name) {
      say('Type a name first.', true);
      return draw();
    }
    saving = true;
    say('Saving…');
    draw();
    try {
      await store.rename(name);
      draft = null;
      say('Saved. The badge has been reprinted.');
    } catch (error) {
      say(error.message, true);
    }
    saving = false;
    draw();
  }

  const refresh = () =>
    store
      ?.refresh?.()
      // The store keeps the reason in store.problem.
      ?.catch(() => {})
      .then(draw);

  function build() {
    const node = document.createElement('div');
    node.className = 'profile';
    node.innerHTML = `<div class="profileWho" hidden><span></span><button type="button" data-sign-out>Sign out</button></div>
      <div class="seeAs" hidden><p></p><div class="options" role="group" aria-label="See the game as">
        <button type="button" data-see="developer">Developer</button><button type="button" data-see="player">Player</button></div></div>
      <div class="profileTabs" role="tablist" aria-label="Profile pages">${Object.entries(TABS)
        .map(
          ([key, text]) =>
            `<button type="button" role="tab" id="profile-${key}" data-tab="${key}" aria-controls="profileBody">${text}</button>`,
        )
        .join('')}</div>
      <div class="profileStatus" role="status"><span></span><button type="button" hidden>Try again</button></div>
      <div class="skinStage" hidden><p><b></b>Drag to turn</p></div>
      <div class="profileBody" id="profileBody" role="tabpanel" tabindex="0"></div>`;
    node.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.dataset.tab) open(button.dataset.tab);
      else if (button.dataset.see) seeAs(button.dataset.see === 'developer');
      else if (button.dataset.look) {
        looking = SKIN_KEYS[button.dataset.look];
        draw();
      } else if (button.dataset.watch) {
        watching = EMOTE_KEYS[button.dataset.watch];
        draw();
      } else if (button.dataset.place) {
        place = +button.dataset.place;
        watching = wheelNow(store.view)[place] ?? watching;
        draw();
      } else if (button.dataset.put) put(EMOTE_KEYS[button.dataset.put]);
      else if ('report' in button.dataset) openReports();
      else if (button.dataset.wear) wear(SKIN_KEYS[button.dataset.wear]);
      else if ('signIn' in button.dataset) openSignIn?.();
      else if ('signOut' in button.dataset) leave();
      else if (button.closest('.profileStatus')) refresh();
    });
    node.addEventListener('input', event => {
      if (event.target.id === 'crewName') draft = event.target.value;
    });
    node.addEventListener('submit', event => {
      event.preventDefault();
      rename(event.target.elements.name.value.trim());
    });
    node.addEventListener('keydown', moveAround);
    return node;
  }

  function moveAround(event) {
    if (!event.key.startsWith('Arrow') || event.target.matches('input')) return;
    const tabs = [...part('profileTabs').children];
    const at = tabs.indexOf(event.target);
    if (at >= 0) {
      event.preventDefault();
      const step = ['ArrowRight', 'ArrowDown'].includes(event.key) ? 1 : -1;
      const next = tabs[(at + step + tabs.length) % tabs.length];
      open(next.dataset.tab);
      return next.focus();
    }
    const { wear: wears, look: looks, watch: watches, put: puts, place: places } = event.target.dataset;
    if (![wears, looks, watches, puts, places].some(Boolean) && !('report' in event.target.dataset)) return;
    // From one Wear button to the next. With none left that way, the list scrolls.
    moveFocus(part('profileBody'), event.key);
    if (document.activeElement !== event.target) event.preventDefault();
  }

  function hide() {
    stage.stop();
    looking = watching = wheel = null;
    place = 0;
    unsubscribe?.();
    unsubscribe = null;
    root?.remove();
    root = host = null;
    say('');
  }

  return {
    show(body) {
      hide();
      host = body;
      root = build();
      body.replaceChildren(root);
      unsubscribe = store?.onChange(draw) ?? null;
      draw();
      if (store?.signedIn) refresh();
    },
    hide,
  };
}
