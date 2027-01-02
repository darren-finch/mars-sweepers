import { PLANETS, BIOMES } from '../data/planet.js';
import { LANDING } from '../data/landing.js';
import { FACTORY, goods, ITEMS, RECIPES } from '../data/factory.js';
import { CONTROLLER, HAMMER, KIT, MONITOR, TOOLS, VEHICLES } from '../data/kit.js';
import { ADVANCEMENTS } from '../data/progression.js';
import { STATIONS } from '../data/scenery.js';
import { BRIEFING, chat, FIRST_GOAL, LINES, WELCOME } from '../data/story.js';
import { TUTORIAL } from '../data/tutorial.js';
import { hatchFrame, rampFrame } from '../render/home.js';
import { HOME } from '../render/story.js';
import { hourAt } from '../world/clock.js';
import { equipment } from '../sim/kit.js';
import { BASE_STATIONS, LANDFALL_POD } from '../data/colonies.js';
import { createControlsPanel, createRecords, createTransitPanel } from './base-panels.js';
import { createCinema } from './cinema.js';
import { createDialogue } from './dialogue.js';
import { createLab } from './lab-panel.js';
import { createMonitor } from './monitor-panel.js';
import { kitPicture, onKitPictures, warmKitPictures } from '../render/kit-preview.js';
import { createShop } from './shop-panel.js';
import { createInventory } from './inventory.js';
import { createBuilder } from './build-menu.js';
import { createGuide } from './guide.js';
import { price } from './guide-tree.js';

import { slotMismatch } from './machine-slots.js';
import { beltBlockage, createSitePanel, problemOf, siteName } from './site-panel.js';
import { cap, withKeys } from './keycap.js';
import { whole } from './numbers.js';
import { achievementText, goalLine, projectLine, rowOf } from './goal.js';
import { createMilestones } from './milestones.js';
import { BUILD_KEYS, DISPLAY, LOOK_METRES, pickSplash, VIEWS } from '../data/interface.js';
import { createControls } from './controls.js';
import { describeSlot, useKitPictures } from './icons.js';
import { blockReason, rechargeLines } from './tool-status.js';
import { createPauseMenu } from './pause.js';
import { createProfilePage } from './profile.js';
import { mayTest } from './testing-panel.js';
import { keyName, onSettings, settings } from './settings.js';
import { createEmoteWheel } from './emote-wheel.js';
import { FREE_EMOTES, WHEEL_SLOTS } from '../data/emotes.js';
import { joinable } from '../sim/emotes.js';
import { createTitleSettings } from './title-settings.js';
import { createOverhead } from './overhead.js';
import { createRobotController } from './robot-controller.js';
import { catchRate } from '../sim/robots.js';
import { createSurvey, dustPercent } from './survey.js';

const get = id => document.getElementById(id);
const count = new Intl.NumberFormat('en-US');
const isTouch = () => document.body.classList.contains('touch');
function write(id, value) {
  const node = get(id);
  if (node.textContent !== value) node.textContent = value;
}

// The same for lines with keys drawn in them.
function paint(id, html) {
  const node = get(id);
  if (node.dataset.html !== html) node.innerHTML = node.dataset.html = html;
}

// Key hints follow the player's own key choices.
function showKeys({ hints }) {
  for (const node of document.querySelectorAll('[data-cap]')) node.innerHTML = cap(node.dataset.cap);
  get('goal').hidden = !hints;
  get('hud').classList.toggle('nohints', !hints);
}

// Round hotbar slots: a tool with its tank as a ring, or capsules with a count.
function drawBelt(player, select, openBag) {
  get('belt').replaceChildren(
    ...player.hotbar.map((entry, index) => {
      const { name, picture, count, help } = describeSlot(entry);
      const button = document.createElement('button');
      button.innerHTML = `${picture}<i>${index + 1}</i><b>${count}</b>`;
      button.setAttribute('aria-pressed', String(index === player.slot));
      button.setAttribute('aria-label', `Slot ${index + 1}: ${name}${count && `, ${count}`}`);
      if (help) button.dataset.tip = help;
      button.classList.toggle('empty', entry === null);
      button.onclick = () => (index === player.slot ? openBag() : select(index));
      return button;
    }),
  );
  get('belt').querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

const tip = get('toolTip');
function hideTip() {
  tip.hidden = true;
}
function showTip(button) {
  const text = button.dataset.tip;
  if (!text) return hideTip();
  tip.hidden = false;
  tip.textContent = text;
  const box = button.getBoundingClientRect();
  const pad = 8;
  const left = Math.min(
    window.innerWidth - tip.offsetWidth - pad,
    Math.max(pad, box.left + box.width / 2 - tip.offsetWidth / 2),
  );
  tip.style.left = `${left}px`;
  tip.style.top = `${Math.max(pad, box.top - tip.offsetHeight - 8)}px`;
}
get('belt').addEventListener('pointerover', event => {
  const button = event.target.closest('button');
  if (button) showTip(button);
});
get('belt').addEventListener('pointerleave', hideTip);
get('belt').addEventListener('focusin', event => {
  if (event.target.matches('button')) showTip(event.target);
});
get('belt').addEventListener('focusout', hideTip);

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
  const left = `${BIOMES[type].dust}, ${dustPercent(world.remaining[target])}% left.`;
  return type > mk ? `${left} It needs a Mk.${type} tool.` : left;
}

const TEACH_MS = 20000; // How long a lesson waits before it moves on by itself.

export function createUI({
  choose,
  save,
  orbit,
  quit,
  erase,
  command,
  study, // Asks for the achievements' figures while the world is paused.
  view,
  feedback,
  cue,
  speak,
  renameWorld,
  onArrival,
  shelf, // Every world the player has. See net/shelf.js.
  enter, // Joins the world with this invite code.
  online, // Whether co-op can be reached, and whether anyone is signed in.
  shared = () => null,
  coop,
  testing,
  playerName = () => null,
  together = () => null,
  // The signed-in account's record, or null when there is no server to keep one.
  profile = () => null,
  signIn,
  signOut,
}) {
  const options = [...document.querySelectorAll('#planets button')];
  let worlds = [];
  let picked = 0;
  let selected = null;
  let creative = false;
  let skippable = false;
  let lookup = 0; // Counts the times the list was asked for, so a late answer is dropped.
  let newFrom = 'home';
  let titlePage = 'home';
  let homeIndex = 0;
  const titleSettings = createTitleSettings();
  const survey = createSurvey();
  let overlay = '',
    latest,
    beltKey,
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

  const stations = {
    shop: createShop({ send: command, close }),
    lab: createLab({ send: command, close }),
    monitor: createMonitor({ close, focus }),
    controls: createControlsPanel({ send: command, close, site: () => controlSite }),
    transit: createTransitPanel({ send: command, close }),
    overhead: createOverhead({ send: command, close, view, feedback }),
    controller: createRobotController({ send: command, close, view, feedback }),
    records: createRecords({ send: command, close, watch: () => startStory('home', latest), profile }),
  };
  useKitPictures(kitPicture);
  let controlSite = 0; // The dark base whose controls are open.
  const dialogue = createDialogue({ cue, speak });
  const cinema = createCinema({
    dialogue,
    cue,
    onEnd() {
      overlay = '';
      document.body.classList.remove('scene');
      milestones.hold(false);
      if (playing) setOrbit(false);
      if (unsaid) message(unsaid);
      unsaid = '';
    },
  });
  const aloud = (id, more) => ({ ...LINES[id], id, ...more });

  const nextStories = []; // Scenes that came up while another one was playing.
  let unsaid = ''; // The last message that came during a scene.

  // A story scene. Everything else makes way for it.
  function startStory(name, state, then) {
    if (!playing) return;
    if (cinema.playing) return void nextStories.push([name, then]);
    latest = state;
    const { world, colony } = state;
    const frame = name === 'opening' ? rampFrame(player(), world.radius, HOME) : hatchFrame(world, colony);
    if (!frame) return then?.();
    if (inOrbit) orbit();
    menu.forceClose();
    close(false);
    overlay = 'story';
    controls.setMode('off');
    get('hud').hidden = true;
    milestones.hold(true);
    // Ledger and the others wait until the player is back on Mars.
    dialogue.hold(true);
    document.body.classList.add('scene');
    cinema.start(name, {
      state,
      view: view(),
      frame,
      who: playerName(),
      then() {
        then?.();
        const next = nextStories.shift();
        if (next) startStory(next[0], latest, next[1]);
      },
    });
  }
  // From the Testing page: any scene, at any time.
  function watchScene(name) {
    startStory(name, latest, name === 'crew' ? undefined : () => seen(name));
  }
  // The world being left behind takes its scenes with it, unfinished.
  function dropStories() {
    nextStories.length = 0;
    unsaid = '';
    cinema.cancel();
  }
  // A scene is only over once the world knows it, so a lost connection tries again.
  async function seen(scene, tries = 20) {
    const { worldId } = latest;
    try {
      await command({ type: 'seen', scene });
    } catch {
      if (tries)
        setTimeout(() => playing && latest.worldId === worldId && seen(scene, tries - 1), DISPLAY.noticeMs);
    }
  }

  // The first minutes on Mars. The host has just been sent here. Everyone else joins a
  // crew that is already at work, so they only meet Ledger.
  function arrive(state, { host = true } = {}) {
    latest = state;
    const p = player();
    const { colony } = state;
    if (p.seen?.opening) {
      // The crew cleaned the last region and flew the rocket while the host was away, or
      // the host left halfway through. The office has been waiting.
      if (host && colony.promoted && !p.seen.home && !colony.creative)
        return startStory('home', state, () => seen('home'));
      // Whoever left in the middle of the tutorial hears it from the top.
      if (!p.seen.tutorial && !colony.creative && !colony.level && !colony.advancements?.length) teach(host);
      return;
    }
    if (colony.creative) return seen('opening');
    if (host)
      return startStory('opening', state, () => {
        seen('opening');
        view()?.arrive(player());
        teach(true);
      });
    seen('opening');
    view().greet(p);
    teach(
      false,
      WELCOME.map(id => aloud(id)),
    );
  }

  // The first minute: what the game is about, what to do now, and where the Guide is.
  function teach(host, before = []) {
    const { hammer } = Object.fromEntries(ADVANCEMENTS[0].map(row => [row.key, price(row.cost)]));
    const words = { hammer, leftClick: 'the left mouse button', pause: 'Escape' };
    const lessons = TUTORIAL.filter(lesson => host || !lesson.host).map(lesson => ({
      ...lesson,
      text: lesson.text.replace(/\{(\w+)\}/g, (_, id) => words[id] ?? keyName(settings.keys[id])),
      title: 'Getting started',
      more: { label: `${isTouch() ? '' : `${cap('interact')} `}Next`, next: true },
      hold: TEACH_MS,
    }));
    Object.assign(lessons.at(-1), {
      more: { ...lessons.at(-1).more, label: lessons.at(-1).more.label.replace('Next', 'Got it') },
      then: () => playing && seen('tutorial'),
    });
    dialogue.now([...before, ...lessons]);
  }
  // Somebody has flown the Earth rocket home. Whoever the story is about sees the office.
  function flight(state, { first, host = true }) {
    if (host) return startStory('home', state, () => seen('home'));
    if (first) startStory('crew', state);
  }

  // Ledger in the hall: a joke, and the whole briefing for whoever wants it.
  const heard = new Map();
  // The colony notices who asked Ledger to speak. Nobody needs to hear if that fails.
  const listened = () => command({ type: 'heard' }).catch(() => {});
  function talkToLedger() {
    if (dialogue.place === 'face') return dialogue.more && !dialogue.more.next ? brief() : dialogue.press();
    const { world, colony, storm } = latest;
    const line = chat(
      {
        hour: hourAt(colony, player().p),
        share: colony.finished / world.count,
        storm,
        robots: latest.fleet?.robots?.length ?? 0,
        level: colony.level,
        promoted: !!colony.promoted,
      },
      heard,
    );
    heard.set(line.id, (heard.get(line.id) ?? 0) + 1);
    listened();
    dialogue.now([
      {
        ...line,
        greeted: true,
        more: { label: `${isTouch() ? '' : `${cap('interact')} `}Hear the briefing`, run: brief },
        hold: 5200,
      },
    ]);
  }
  function brief() {
    listened();
    dialogue.now(BRIEFING.map(id => aloud(id)));
  }
  function boardRocket() {
    const { colony, world } = latest;
    if (colony.promoted || colony.finished >= world.count) return attempt({ type: 'flyHome' });
    dialogue.now([aloud('rocket.dusty')]);
  }

  const inventory = createInventory({ send: command, close });
  onKitPictures(() => {
    beltKey = '';
    if (overlay === 'shop') stations.shop.redraw();
    if (overlay === 'inventory' && latest) inventory.update(latest);
    if (overlay === 'lab') stations.lab.redraw();
    if (overlay === 'monitor') stations.monitor.redraw();
  });
  warmKitPictures();
  const site = createSitePanel({
    send: command,
    close,
    feedback,
    fromAbove(id) {
      const locked = wasLocked || controls.locked();
      close(false);
      panel('overhead', id);
      wasLocked = locked;
    },
  });
  const fresh = []; // Parts of the HUD that just got a new goal.
  const milestones = createMilestones({
    cue: name => feedback({ type: name }),
    assigned: kind => fresh.push({ phase: 'project', achievement: 'closest' }[kind] ?? 'goal'),
  });
  let look = null; // The building, belt, station or vehicle in front of the player.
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

  // Take the mouse back after a panel. Escape from the backpack or a station
  // still leaves the pointer free; the build window asks for the mouse again.
  function close(recapture = true) {
    if (!overlay) return;
    const building = overlay === 'build' && matchMedia('(pointer: fine)').matches;
    if (overlay === 'build') builder.hide();
    else if (overlay === 'inventory') inventory.hide();
    else if (overlay === 'site') site.hide();
    else if (overlay === 'focus') {
      get('returnView').hidden = true;
      view().focus(null);
    } else if (overlay === 'story') return;
    else stations[overlay].hide();
    overlay = '';
    setOrbit(inOrbit);
    if (recapture && playing && !inOrbit && !menu.isOpen && !controls.locked()) {
      if (building) controls.resumeBuilding();
      else if (wasLocked) controls.lock();
    }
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
    if (!p.owned.includes(HAMMER)) return 'Buy the build hammer at the shop first.';
    const slot = p.hotbar.indexOf(HAMMER);
    if (slot >= 0) return `Take the build hammer in hand first. It’s in slot ${slot + 1}.`;
    if (p.backpack.includes(HAMMER)) return 'Move the build hammer from your backpack to your hotbar first.';
    return 'The build hammer is on the shop rack at Landfall.';
  }
  function panel(tab, job) {
    if (!playing || !latest || menu.isOpen || inOrbit || overlay) return;
    if (player().ride) return;
    if (tab === 'build' && player().tool !== HAMMER) return message(hammerHint());
    if (tab === 'controls') controlSite = look?.site ?? 0;
    wasLocked = controls.locked();
    overlay = tab;
    if (tab === 'build') {
      if (builder.show(latest, job) === false) {
        overlay = '';
        wasLocked = false;
      }
      return;
    }
    controls.setMode('off');
    get('hud').hidden = true;
    if (tab === 'inventory') feedback({ type: 'bag' });
    if (tab === 'inventory') inventory.show(latest);
    else if (tab === 'site') site.show(latest, job ?? look.id);
    else if (tab === 'overhead') stations.overhead.show(latest, job);
    else stations[tab].show(latest, tab === 'monitor' ? look?.station !== 'monitor' : undefined);
  }
  const HAMMER_JOBS = {
    [BUILD_KEYS.belt]: 'belt',
    [BUILD_KEYS.demolish]: 'remove',
    [BUILD_KEYS.move]: 'move',
    [BUILD_KEYS.upgrade]: 'upgrade',
  };
  // Belt, demolish, move and upgrade work as soon as the hammer is in hand.
  window.addEventListener(
    'keydown',
    event => {
      if (overlay || !playing || !latest || menu.isOpen || inOrbit || event.repeat) return;
      if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
      if (event.target.matches?.('input, select, textarea')) return;
      if (player().tool !== HAMMER || player().vehicle != null) return;
      const job = HAMMER_JOBS[event.code];
      if (!job) return;
      event.preventDefault();
      panel('build', job);
    },
    true,
  );
  // One Profile page, for the title screen and the pause menu.
  let profilePage = null;
  let profileStore = null;
  function showProfile(body) {
    const store = profile();
    if (!profilePage || store !== profileStore) {
      profilePage?.hide();
      profileStore = store;
      profilePage = createProfilePage({
        store,
        state: () => (playing ? latest : null),
        inCoop: () => playing && !!shared(),
        signOut,
        openSignIn: () => (signIn ? signIn(() => showScreen('profile')) : showScreen('multi')),
      });
    }
    profilePage.show(body);
  }
  const hideProfile = () => profilePage?.hide();
  const guide = createGuide({
    state: () => (playing ? latest : null),
    view: () => (profile()?.signedIn ? profile().view : null),
    study,
    startOver: () => menu.startOver,
  });
  const menu = createPauseMenu({
    guide,
    onOpen: () => controls.setMode('off'),
    onClose(clicked) {
      if (!playing) return;
      setOrbit(inOrbit);
      // Only a click may capture the mouse again. After Escape, the next click does it.
      if (clicked && !inOrbit && overlay !== 'story' && matchMedia('(pointer: fine)').matches)
        controls.lock();
    },
    save,
    quit,
    goHome: () => command({ type: 'home' }),
    erase,
    coop,
    showProfile,
    hideProfile,
    testing: () => testing?.({ watch: watchScene }),
  });
  const wheel = createEmoteWheel({
    wheel: () => profile()?.wheel ?? Array.from({ length: WHEEL_SLOTS }, (_, n) => FREE_EMOTES[n] ?? null),
    signedIn: () => !!profile()?.signedIn,
    allowed() {
      const p = player();
      return !overlay && !inOrbit && p.vehicle == null && !p.ride && !p.velocity && !p.hovering;
    },
    play: key => attempt({ type: 'emote', key }),
    cue: name => feedback({ type: name }),
  });
  const controls = createControls({
    emotes: wheel,
    orbit,
    place: placeWaypoint,
    select,
    pack,
    pickUp,
    panel,
    scan: toggleScan,
    night: toggleNight,
    camera: turnCamera,
    // Tapping E uses whatever is in front of the player.
    // While he is teaching, and there is nothing in reach, it turns to the next lesson.
    tap() {
      const thing = use();
      if (thing) thing.run();
      else if (dialogue.more?.next) dialogue.press();
    },
    rightClick() {
      if (player().vehicle != null) return false;
      if (player().tool === HAMMER) {
        panel('build');
        return true;
      }
      if (![MONITOR, CONTROLLER].includes(player().tool)) return false;
      panel(player().tool === MONITOR ? 'monitor' : 'controller');
      return true;
    },
    driving: () => player().vehicle != null,
    aloft: () => !!player().velocity,
    pause: () => menu.open(true, shared()),
    lockFailed: () => message('Click to look around.'),
  });
  onSettings(showKeys);
  onSettings(({ emoteView }) => view()?.showEmotes(emoteView));
  let playing = false;
  let inOrbit = false;
  let scanning = false;
  let watching = 0; // Which of VIEWS the camera has on foot.
  let busy = true;
  let refresh = 0;
  let toastTimer;
  let currentTarget = -1;
  let lastTank = 0;

  function message(text) {
    if (cinema.playing) return void (unsaid = text);
    // A co-op world keeps talking behind the menu. Leave the invite code in view.
    if (menu.isOpen) return shared() ? undefined : menu.say(text);
    clearTimeout(toastTimer);
    write('toasts', text);
    get('toasts').hidden = !text;
    if (text)
      toastTimer = setTimeout(() => {
        get('toasts').hidden = true;
      }, DISPLAY.noticeMs);
  }

  const SIZE_LINES = ['Best for a first clean.', 'A longer contract.', 'The whole planet.'];
  const homeButtons = () => [...get('homeScreen').querySelectorAll('.titleMenu button')];

  function planetFacts(size) {
    const { radius, F, name } = PLANETS[size];
    const minutes = Math.round((2 * Math.PI * radius) / LANDING.walk / 60);
    return {
      name: `${name} planet`,
      regions: count.format(10 * F * F + 2),
      minutes,
    };
  }
  function lastPlayed(updated) {
    if (!updated) return '';
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    if (updated >= start.getTime()) return 'Last played today';
    if (updated >= start.getTime() - 86400000) return 'Last played yesterday';
    return `Last played ${new Date(updated).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`;
  }
  function paintHome() {
    homeButtons().forEach((button, i) => button.classList.toggle('on', i === homeIndex));
  }
  function rollSplash() {
    write('splash', pickSplash(get('splash').textContent));
  }
  function paintCreate() {
    const facts = planetFacts(picked);
    options.forEach((button, i) => button.setAttribute('aria-pressed', String(i === picked)));
    get('createKind').textContent = skippable
      ? 'Testing · Skip ahead whenever you like. No achievements. Change'
      : creative
        ? 'Creative · No achievements. Change'
        : 'Contract · Achievements count. Change';
    get('planetReadout').hidden = titlePage !== 'create';
    get('planetReadout').querySelector('b').textContent = facts.name;
    get('planetReadout').querySelector('span').textContent =
      `${facts.regions} regions · ${facts.minutes} min lap`;
    get('createWorld').disabled = busy;
  }
  function enableChoices() {
    options.forEach(button => {
      button.disabled = busy;
    });
    get('createWorld').disabled = busy;
    paintWorldActs();
    paintCreate();
  }

  const chosen = () => worlds.find(world => world.id === selected) ?? null;
  const tellWorlds = (text, bad = false) => {
    write('worldsHint', text);
    get('worldsHint').classList.toggle('bad', bad);
  };
  const plainHint = () =>
    tellWorlds(worlds.length ? 'Pick a world, then continue.' : 'No saved worlds yet. Make one to start.');
  const newest = () => [...worlds].sort((a, b) => (b.updated || 0) - (a.updated || 0))[0]?.id ?? null;
  let touched = false; // The player has picked a world, so a late answer leaves it picked.

  // What to know about a world that is open for co-op.
  function aboutCrew({ code, away, mine, online: there, crew = [], finished = 0 }) {
    if (away) return ['Open for co-op', online().signedIn ? `Code ${code}` : 'Sign in to play'];
    return [
      `${(100 * finished).toFixed(1)}% clean`,
      mine ? 'Open for co-op' : 'Someone else’s world',
      `Code ${code}`,
      there ? `${there} there now` : crew.length > 1 && crew.join(', '),
    ];
  }

  // What can be done with the picked world. Asking twice is for what can't be undone.
  function paintWorldActs() {
    const world = chosen();
    const theirs = !!world?.code && !world.mine;
    for (const id of ['bContinue', 'bShare', 'bRename', 'bDelete']) {
      get(id).disabled = busy || !world;
      delete get(id).dataset.armed;
    }
    get('bShare').textContent = world?.code ? 'Close to others' : 'Open for co-op';
    get('bShare').hidden = theirs || !!world?.away;
    get('bRename').hidden = !!world?.code;
    get('bDelete').textContent = 'Delete';
    get('bDelete').hidden = theirs || !!world?.away;
  }
  function askTwice(button, words) {
    if (button.dataset.armed) return true;
    button.dataset.armed = '1';
    button.textContent = words;
    return false;
  }

  // Shows the worlds on this computer, then adds the ones on the servers.
  async function findWorlds(note = '', bad = false) {
    const mine = ++lookup;
    const settle = found => {
      if (mine !== lookup || titlePage !== 'worlds' || playing || busy) return false;
      worlds = found;
      if (!touched) selected = newest();
      drawWorlds();
      return true;
    };
    touched = false;
    if (note) tellWorlds(note, bad);
    else plainHint();
    if (!settle(await shelf().here())) return;
    if (!note) plainHint();
    if (!online().signedIn) return;
    try {
      if (settle(await shelf().all()) && !note) plainHint();
    } catch {
      if (mine === lookup && !note) tellWorlds('Your co-op worlds can’t be reached right now.', true);
    }
  }
  // Something that takes a moment, from the list of worlds.
  async function work(before, job) {
    if (busy) return;
    busy = true;
    lookup++;
    enableChoices();
    tellWorlds(before);
    let failure;
    const after = await job().catch(error => (failure = error));
    busy = false;
    enableChoices();
    if (playing) return;
    if (titlePage !== 'worlds') return showScreen('worlds', failure?.message ?? after, !!failure);
    return findWorlds(failure?.message ?? after, !!failure);
  }

  function drawWorlds() {
    const list = get('worlds');
    const ordered = [...worlds].sort((a, b) => (b.updated || 0) - (a.updated || 0));
    if (!ordered.some(world => world.id === selected)) selected = ordered[0]?.id ?? null;
    paintWorldActs();
    list.replaceChildren(
      ...ordered.map(world => {
        const facts = planetFacts(world.size);
        const button = document.createElement('button');
        button.type = 'button';
        button.classList.toggle('on', world.id === selected);
        button.setAttribute('aria-pressed', String(world.id === selected));
        const title = document.createElement('b');
        title.textContent = world.name;
        const detail = document.createElement('small');
        detail.textContent = [
          facts.name,
          ...(world.code ? aboutCrew(world) : [`${facts.regions} regions`, `${facts.minutes} min lap`]),
          world.testing ? 'Testing' : world.creative && 'Creative',
          lastPlayed(world.updated),
        ]
          .filter(Boolean)
          .join(' · ');
        button.append(title, detail);
        button.onclick = () => {
          selected = world.id;
          touched = true;
          drawWorlds();
        };
        return button;
      }),
    );
  }

  function showScreen(name, note, bad) {
    titlePage = name;
    titleSettings.hide();
    hideProfile();
    // These two open beside the menu, which stays.
    const beside = name === 'profile' || name === 'settings';
    if (beside) get('title').dataset.pane = name;
    else delete get('title').dataset.pane;
    get('homeScreen').hidden = name !== 'home' && !beside;
    get('bProfile').classList.toggle('on', name === 'profile');
    get('bSettings').classList.toggle('on', name === 'settings');
    get('worldsScreen').hidden = name !== 'worlds';
    get('newScreen').hidden = name !== 'new';
    get('createScreen').hidden = name !== 'create';
    get('multiScreen').hidden = name !== 'multi';
    get('profileScreen').hidden = name !== 'profile';
    get('settingsScreen').hidden = name !== 'settings';
    get('planetReadout').hidden = name !== 'create';
    if (name === 'home') paintHome();
    if (name === 'new') paintNew();
    if (name === 'worlds') {
      // Newest first, and Continue should load the world that was just played.
      selected = newest();
      drawWorlds();
      findWorlds(note, bad).catch(console.error);
    }
    if (name === 'create') paintCreate();
    if (name === 'settings') titleSettings.show();
    if (name === 'multi') together()?.open();
    if (name === 'profile') {
      showProfile(get('profilePage'));
      get('profilePage').querySelector('[aria-selected="true"], button:not([hidden])')?.focus();
    }
  }
  function paintNew() {
    get('modeTesting').hidden = !mayTest(profile());
  }
  function goBack() {
    if (titlePage === 'home') return;
    if (titlePage === 'create') {
      showScreen('new');
      return;
    }
    if (titlePage === 'new') {
      showScreen(newFrom);
      return;
    }
    showScreen('home');
  }

  function showTitle(saved = []) {
    playing = busy = false;
    worlds = saved;
    milestones.clear();
    dropStories();
    dialogue.clear();
    close(false);
    menu.forceClose();
    setOrbit(false);
    get('title').hidden = false;
    get('load').hidden = true;
    rollSplash();
    showScreen('home');
    drawWorlds();
    enableChoices();
  }

  function showPlay() {
    get('title').hidden = false;
    get('load').hidden = true;
    showScreen('multi');
  }
  // Back from a world. `note` says why, if the player did not ask to leave.
  function showWorlds(note) {
    showScreen('worlds', note, !!note);
  }

  function loading(size) {
    busy = true;
    enableChoices();
    for (const screen of document.querySelectorAll('.titleScreen')) screen.hidden = true;
    get('planetReadout').hidden = true;
    write('load', `Preparing the ${PLANETS[size].name.toLowerCase()} planet…`);
    get('load').hidden = false;
  }

  options.forEach((button, i) => {
    const facts = planetFacts(i);
    button.querySelector('small').textContent =
      `${facts.regions} regions. A lap takes ${facts.minutes} minutes. ${SIZE_LINES[i]}`;
    button.onclick = () => {
      picked = i;
      enableChoices();
    };
  });
  async function startWorld(world) {
    if (world.away && !online().signedIn) return signIn(() => showScreen('worlds'));
    if (world.code) return work('Travelling to Mars…', () => enter(world.code));
    if (world.reclaim) await shelf().reclaim(world.id);
    loading(world.size);
    try {
      await choose({ world: world.id });
      onArrival();
    } catch {
      busy = false;
      enableChoices();
      showScreen('worlds');
      write('load', 'Couldn’t open this world. Please try again.');
      get('load').hidden = false;
    }
  }
  get('createWorld').onclick = async () => {
    loading(picked);
    try {
      await choose({
        size: picked,
        creative,
        testing: skippable,
        name: get('worldName').value,
      });
      onArrival();
    } catch {
      busy = false;
      enableChoices();
      showScreen('create');
      write('load', 'Couldn’t create this world. Please try again.');
      get('load').hidden = false;
    }
  };

  function play() {
    close(false);
    dropStories();
    dialogue.clear();
    beltKey = '';
    playing = true;
    busy = false;
    menu.forceClose();
    hideProfile();
    get('title').hidden = true;
    survey.reset();
    setScan(false);
    setNight(false);
    setOrbit(false);
  }

  function setOrbit(value) {
    inOrbit = value;
    if (inOrbit) view().setRegions(get('mapRegions').getAttribute('aria-pressed') === 'true');
    // The pause menu reports that it has closed a moment late, when a scene that was
    // started from it is already playing.
    const scene = overlay === 'story';
    get('map').hidden = !playing || !inOrbit || scene;
    get('hud').hidden = !playing || inOrbit || scene;
    document.body.classList.toggle('orbit', playing && inOrbit);
    controls.setMode(!playing || menu.isOpen || scene ? 'off' : inOrbit ? 'orbit' : 'ground');
    refresh = 0;
  }

  // Click the globe to set the waypoint, and click the waypoint to clear it.
  function placeWaypoint(x, y) {
    const at = view().globeAt(x, y);
    if (!at) return;
    const clear = at.waypoint || at.region === player().waypoint;
    feedback({ type: 'rotate' });
    attempt({ type: 'waypoint', region: clear ? null : at.region });
  }

  function setScan(value) {
    scanning = value;
    get('survey').hidden = !scanning;
    get('hud').classList.toggle('scanning', scanning);
    get('bScan').setAttribute('aria-pressed', String(scanning));
    view()?.scan(scanning);
    refresh = 0;
  }

  function toggleScan() {
    setScan(!scanning);
  }

  // Everyone's visor has it once the lab has sold it. It is never saved.
  let nightVision = false;
  function setNight(value) {
    nightVision = value;
    get('bNight').setAttribute('aria-pressed', String(value));
    view()?.nightVision(value);
  }
  function toggleNight() {
    if (!latest.colony.advancements.includes('nightvision'))
      return message(
        latest.colony.level
          ? 'Unlock night vision at the research lab first.'
          : 'Your visor has no night vision yet.',
      );
    feedback({ type: 'rotate' });
    setNight(!nightVision);
  }

  // A vehicle is always seen from behind, so there is nothing to change in one.
  function turnCamera() {
    if (player().vehicle != null || player().ride) return;
    watching = (watching + 1) % VIEWS.length;
    view().watch(VIEWS[watching]);
  }

  get('bMenu').onclick = () => menu.open(true, shared());
  get('bSettings').onclick = () => showScreen('settings');
  get('bPlay').onclick = () => showScreen('worlds');
  get('bNew').onclick = () => {
    newFrom = 'home';
    showScreen('new');
  };
  get('bNewFromWorlds').onclick = () => {
    newFrom = 'worlds';
    showScreen('new');
  };
  get('bFriends').onclick = () => showScreen('multi');
  get('bProfile').onclick = () => showScreen('profile');
  get('bBackWorlds').onclick =
    get('bBackNew').onclick =
    get('bBackCreate').onclick =
    get('bBackMulti').onclick =
    get('bBackProfile').onclick =
    get('bBackSettings').onclick =
      goBack;
  function choseMode(mode) {
    creative = mode === 'creative';
    skippable = mode === 'testing';
    showScreen('create');
  }
  get('modeContract').onclick = () => choseMode('contract');
  get('modeCreative').onclick = () => choseMode('creative');
  get('modeTesting').onclick = () => choseMode('testing');
  get('createKind').onclick = () => showScreen('new');
  get('bContinue').onclick = () => {
    const world = chosen();
    if (world) startWorld(world);
  };
  get('bShare').onclick = () => {
    const world = chosen();
    if (!world) return;
    if (world.code) {
      if (!askTwice(get('bShare'), 'Close it?'))
        return tellWorlds('The invite code stops working, and the world comes back to this computer.');
      return work('Bringing it home…', async () => {
        await shelf().close(world);
        return 'It’s yours alone again. You can open it whenever you like.';
      });
    }
    const { ready, signedIn } = online();
    if (!ready) return tellWorlds('Co-op can’t be reached. You can still play alone.', true);
    if (!signedIn) return signIn(() => showScreen('worlds'));
    return work('Opening it for others…', async () => enter(await shelf().open(world.id)));
  };
  get('bRename').onclick = async () => {
    const world = chosen();
    if (!world) return;
    const row = get('worlds').querySelector('button.on');
    if (!row) return;
    const input = document.createElement('input');
    input.value = world.name;
    input.maxLength = 40;
    input.setAttribute('aria-label', 'World name');
    row.replaceChildren(input);
    input.focus();
    input.select();
    const finish = async () => {
      const renamed = await renameWorld(world.id, input.value);
      if (renamed) world.name = renamed.name;
      drawWorlds();
    };
    input.onkeydown = event => {
      if (event.key === 'Enter') input.blur();
      if (event.key === 'Escape') {
        event.stopPropagation();
        drawWorlds();
      }
    };
    input.onblur = finish;
  };
  get('bDelete').onclick = async () => {
    const world = chosen();
    if (!world || !askTwice(get('bDelete'), world.code ? 'Delete it for everyone?' : 'Delete it?')) return;
    return work('Deleting…', async () => {
      await shelf().remove(world);
      return 'Deleted.';
    });
  };
  get('bQuit').onclick = () => {
    window.close();
    write('load', 'This browser keeps the tab open. You can close it.');
    get('load').hidden = false;
  };
  homeButtons().forEach((button, i) => {
    button.onfocus = () => {
      homeIndex = i;
      paintHome();
    };
  });
  document.addEventListener('keydown', event => {
    if (playing || get('title').hidden) return;
    if (event.target.matches?.('input, select, textarea')) return;
    if (event.code === 'Escape') {
      event.preventDefault();
      goBack();
      return;
    }
    if (titlePage !== 'home') return;
    const move = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (move) {
      event.preventDefault();
      homeIndex = (homeIndex + move + homeButtons().length) % homeButtons().length;
      paintHome();
      homeButtons()[homeIndex].focus();
    }
  });
  get('bMap').onclick = get('back').onclick = () => orbit();
  get('mapRegions').onclick = ({ currentTarget }) => {
    const enabled = currentTarget.getAttribute('aria-pressed') !== 'true';
    currentTarget.setAttribute('aria-pressed', String(enabled));
    get('regionLegend').hidden = !enabled;
    view().setRegions(enabled);
  };
  // Let Tab reach the map buttons instead of the backpack binding on window.
  document.addEventListener('keydown', event => {
    if (inOrbit && event.code === 'Tab') event.stopPropagation();
  });
  get('bScan').onclick = toggleScan;
  get('bNight').onclick = toggleNight;
  // With a free pointer or a touch screen, one tap also takes the hammer in hand.
  get('bBuild').onclick = async () => {
    if (player().tool !== HAMMER) await attempt({ type: 'equip', tool: HAMMER });
    panel('build');
  };
  get('bBelt').onclick = () => panel('build', 'belt');
  get('bMove').onclick = () => panel('build', 'move');
  get('bDemolish').onclick = () => panel('build', 'remove');
  get('bMonitor').onclick = () => panel('monitor');
  get('bController').onclick = () => panel('controller');
  get('bInventory').onclick = () => panel('inventory');
  get('bRecords').onclick = () => panel('records');
  get('bPack').onclick = get('tPack').onclick = pack;
  get('bPickUp').onclick = get('tPickUp').onclick = pickUp;
  get('hud').addEventListener('click', () => {
    if (!overlay && !menu.isOpen && !inOrbit) get('view').focus({ preventScroll: true });
  });

  const siteById = id =>
    latest.colony.buildings.find(b => b.id === id) ?? latest.colony.belts.find(b => b.id === id) ?? null;
  const sum = stock => Object.values(stock ?? {}).reduce((n, v) => n + v, 0);

  // One or two short sentences about what is in front of the player.
  function lookLines(b) {
    const name = b.path ? 'belt' : (b.label ?? siteName(b).toLowerCase());
    if (b.kind === 'earth') {
      const { colony, world } = latest;
      if (colony.promoted) return ['{interact} Fly home again.', 'The boss will be thrilled.'];
      return colony.finished >= world.count
        ? ['{interact} Fly home.', 'Every region on Mars is clean.']
        : [
            'The Earth rocket flies when every region is clean.',
            `${whole(colony.finished)} of ${whole(world.count)} are.`,
          ];
    }
    if (b.planned) return [`This ${name} is waiting for supplies.`];
    const now = latest.sites?.find(s => s.id === b.id) ?? {};
    const problem = problemOf(now.reason);
    const lines = [];
    if (b.kind === 'hopper')
      return [
        `The hopper holds ${whole(sum(now.output))} of ${count.format(FACTORY.hopperCapacity)} kg.`,
        ...(catchRate(b) ? [`It catches ${catchRate(b)} capsules a minute.`] : []),
      ];
    if (b.kind === 'pad')
      return now.reason
        ? ['This transit pad has no power.', '!Connect it to a powered grid.']
        : ['{interact} Choose where to ride.'];
    lines.push(`{interact} Open the ${name}.`);
    if (b.kind === 'receiver') lines.push(`It catches ${catchRate(b)} capsules a minute from robots.`);
    if (b.kind === 'ramp')
      lines.push('This ramp tower lifts or lowers one belt by 1 m. Run the belt straight through it.');
    if (b.kind === 'bridge')
      lines.push('This belt bridge lets one belt hop over another at the same height.');
    if (b.path) {
      const held = sum(now.output);
      if (now.reason === 'Blocked output') lines.push(`!${beltBlockage(latest.colony, b)}`);
      else if (held) lines.push('This belt is carrying goods.');
      else lines.push('This belt is empty.');
    } else if (now.input) {
      const needs = Object.keys(RECIPES[now.item]?.inputs ?? {});
      const slots = now.input.map((slot, k) => {
        const [item, n] = Object.entries(slot)[0] ?? [];
        if (item) return `${ITEMS[item]}: ${whole(n)} of ${FACTORY.inputPerItem}.`;
        if (needs[k] && now.input.length > 1) return `${ITEMS[needs[k]]} at ${k + 1} m: none yet.`;
        return now.input.length > 1 || needs.length ? '' : 'The input is empty.';
      });
      if (!needs.length && now.input.length > 1)
        lines.push('Choose what it makes, and samples by the slots show what goes where.');
      else if (slots.some(Boolean)) lines.push(slots.filter(Boolean).join(' '));
      else lines.push(`It needs ${needs.map(goods).join(' and ')}.`);
      if (slots.length && player().tool === HAMMER)
        lines.push('Orange inputs are on the back. The blue output is on the front.');
      const mismatch = slotMismatch(now.input, Object.keys(RECIPES[now.item]?.inputs ?? {}));
      if (mismatch) lines.push(`!${mismatch}`);
      else if (problem) lines.push(`!${problem}`);
      else if (now.working) lines.push(`Making ${goods(now.item)}.`);
    } else if (b.kind === 'dock') {
      const dock = latest.fleet?.docks.find(d => d.id === b.id);
      if (dock)
        lines.push(
          `${dock.crew} of ${dock.slots} slots have a Crumb. It holds ${whole(dock.held)} of ${count.format(dock.buffer)} kg.`,
        );
      if (problem) lines.push(`!${problem}`);
    } else if (now.made !== undefined) {
      lines.push(
        now.made > 0
          ? `Making ${count.format(+now.made.toFixed(1))} kW from the sun.`
          : 'The sun is down here.',
      );
    } else if (now.charge !== undefined) {
      lines.push(`It holds ${count.format(+now.charge.toFixed(1))} kWh.`);
    } else if (b.kind === 'launcher' || b.kind === 'receiver') {
      lines.push(`It holds ${whole(sum(now.output))} kg.`);
      if (now.reason === 'Starved of input') lines.push('It is waiting for goods.');
      else if (problem) lines.push(`!${problem}`);
    } else if (b.kind === 'filter') {
      const pick = ITEMS[b.filter] ?? 'Your pick';
      lines.push(`${pick} leaves by the output with the yellow arrow. Everything else takes the other two.`);
    } else if (b.kind === 'priority') {
      lines.push('The output with the yellow arrow fills first. Any extra takes the other two.');
    } else if (b.kind === 'fence' && problem) {
      lines.push(`!${problem}`);
    } else if (b.kind === 'crate' || b.kind === 'silo') {
      const limit = b.kind === 'crate' ? FACTORY.crateSlots * FACTORY.crateSlot : FACTORY.siloCapacity;
      lines.push(`It holds ${whole(sum(now.output))} of ${count.format(limit)} kg.`);
    }
    return lines;
  }

  // Somebody in front of the player who holds a hand up, or leads a conga line.
  function partner() {
    const { world, colony, players } = latest;
    const others = players.slice(1).filter(p => p.emote && !p.away);
    if (!others.length || overlay || inOrbit) return null;
    // They are where they are drawn, which in co-op is a moment behind.
    const near = others.map(p => ({ ...p, p: p.shown?.p ?? p.p }));
    return joinable(world, colony.ticks, player(), near) ?? null;
  }

  // What E does right now, or null. The words finish "Tap to ..." on a touch screen.
  function use() {
    const p = player();
    if (p.ride) return null;
    if (p.vehicle != null) return { words: 'get out', run: () => attempt({ type: 'drive', vehicle: null }) };
    const mate = partner();
    if (mate)
      return {
        words: mate.emote.key === 'highFive' ? `high five ${mate.name || 'them'}` : 'join the conga line',
        run: () => attempt({ type: 'join', with: mate.id }),
      };
    if (!look) return null;
    if (look.station) {
      if (look.station === 'ledger') return { words: 'talk to Ledger', run: talkToLedger };
      if (look.station === 'map') return { words: 'open the planet map', run: orbit };
      if (look.station === 'brew') return { words: 'drink a coffee', run: () => attempt({ type: 'brew' }) };
      if (look.station === 'bed')
        return { words: 'sleep until morning', run: () => attempt({ type: 'bed' }) };
      if (look.station === 'controls')
        return { words: 'look at the base’s controls', run: () => panel('controls') };
      if (look.station === 'transit') return { words: 'choose where to ride', run: () => panel('transit') };
      const { name } = [...STATIONS, ...BASE_STATIONS, LANDFALL_POD].find(s => s.id === look.station);
      return { words: `open the ${name}`, run: () => panel(look.station) };
    }
    if (look.vehicle != null) {
      const v = latest.colony.vehicles.find(v => v.id === look.vehicle);
      return (
        v && {
          words: `drive the ${VEHICLES[v.kind].name}`,
          run: () => attempt({ type: 'drive', vehicle: v.id }),
        }
      );
    }
    const obj = siteById(look.id);
    if (!obj || obj.kind === 'hub' || obj.kind === 'hopper') return null;
    if (obj.kind === 'earth') {
      const ready = latest.colony.promoted || latest.colony.finished >= latest.world.count;
      return { words: ready ? 'fly home' : 'ask about the rocket', run: boardRocket };
    }
    if (obj.kind === 'pad' && !obj.planned)
      return { words: 'choose where to ride', run: () => panel('transit') };
    return {
      words: obj.label ? `open ${obj.label}` : `open the ${obj.path ? 'belt' : siteName(obj).toLowerCase()}`,
      run: () => panel('site'),
    };
  }
  const capital = text => text.charAt(0).toUpperCase() + text.slice(1);

  // The camera hangs back behind a vehicle, so the look has further to go.
  const chase = vehicle => 9 * VEHICLES[vehicle.kind].camera + 2 * LOOK_METRES;

  function updateLook(vehicle) {
    const node = get('look');
    const found =
      overlay || inOrbit || vehicle || player().ride ? null : view().pick(latest.colony, LOOK_METRES);
    look = found && (found.id != null || found.station || found.vehicle != null) ? found : null;
    const obj = look?.id == null ? null : siteById(look.id);
    view().highlightPorts(obj?.id);
    // The hammer and a vehicle have no look-at line, but their grid still lights up.
    const driving = vehicle && !overlay && !inOrbit ? view().pick(latest.colony, chase(vehicle))?.id : null;
    view().showGrid(obj?.id ?? builder.looking ?? driving);
    const mate = vehicle || player().ride ? null : partner();
    const lines = mate
      ? [`{interact} ${capital(use().words)}.`]
      : obj && obj.kind !== 'hub'
        ? lookLines(obj)
        : [];
    if (!mate && obj?.kind === 'hub' && look.cell !== obj.cell)
      lines.push('The orange port takes goods in. The blue port sends them out.');
    if (!mate && look && !obj) lines.push(`{interact} ${capital(use().words)}.`);
    node.hidden = !lines.length;
    const html = lines
      .map((text, i) => {
        const bad = text.startsWith('!');
        const tag = i ? 'small' : 'b';
        return `<${tag}${bad ? ' class="bad"' : ''}>${withKeys(bad ? text.slice(1) : text)}</${tag}>`;
      })
      .join('');
    if (node.dataset.html !== html) node.innerHTML = node.dataset.html = html;
    return lines.length > 0;
  }

  // On a touch screen this is also the button that uses what is in front of you.
  function updateInteract({ action, hold }) {
    const prompt = get('tInteract');
    const tap = isTouch() ? use() : null;
    prompt.hidden = (!action && !tap) || overlay === 'build';
    if (prompt.hidden) return;
    const place = action && `${action.label}.`;
    const text = isTouch()
      ? [tap && `Tap to ${tap.words}.`, action && `Hold to ${place.charAt(0).toLowerCase()}${place.slice(1)}`]
          .filter(Boolean)
          .join(' ')
      : `{hold interact}${place}`;
    const html = withKeys(text);
    const label = prompt.firstElementChild;
    if (label.dataset.html !== html) label.innerHTML = label.dataset.html = html;
    prompt.lastElementChild.hidden = !action;
    prompt.lastElementChild.value = hold;
  }

  // The row beneath the hotbar only offers what works right now.
  function updatePrompts({ colony, inventory: inv, kit }, vehicle) {
    const rows = [];
    const stack = holdsStack();
    if (!vehicle && !colony.advancements.length) rows.push([['forward', 'left', 'back', 'right'], 'Walk']);
    if (vehicle) rows.push([['run'], 'Lift the brushes'], [['interact'], 'Get out']);
    else if (player().tool === HAMMER)
      rows.push(
        [['build'], 'Build'],
        [['belt'], 'Belt'],
        [['move'], 'Move/Rotate'],
        [['demolish'], 'Demolish'],
        [['upgrade'], 'Upgrade'],
        [['rightClick'], 'Blueprints'],
      );
    else if (player().tool === MONITOR) rows.push([['rightClick'], 'Open the monitor']);
    else if (player().tool === CONTROLLER) rows.push([['rightClick'], 'Manage robots']);
    else if (kit.mk && !(player().altitude > 1)) rows.push([['leftClick'], 'Sweep']);
    if (!vehicle && player().modules.includes('jets'))
      rows.push(
        player().altitude
          ? [['hover'], player().hovering ? 'Stop hovering' : 'Hover']
          : [['jump'], 'Hold to fly'],
      );
    if (!vehicle && player().tool !== HAMMER && player().modules.includes('grapple')) {
      const waiting = (player().readyAt?.grapple ?? 0) > latest.colony.ticks;
      if (player().reel) rows.push([['grapple'], 'Let go']);
      else if (!waiting) rows.push([['grapple'], 'Grapple']);
    }
    if (!vehicle && stack) rows.push([['pack'], 'Drop']);
    else if (!vehicle && inv.packing) rows.push([['pack'], 'Packing']);
    else if (!vehicle && inv.packable)
      rows.push([['pack'], `Pack ${inv.packable} ${inv.packable === 1 ? 'capsule' : 'capsules'}`]);
    // Nobody should be left outside their own helmet, wondering how to get back in.
    if (!vehicle && watching) rows.push([['camera'], 'Change view']);
    // Until they have found it once.
    if (!vehicle && !wheel.known && player().tool !== HAMMER) rows.push([['emote'], 'Emotes']);
    if (inv.parcel) rows.push([['pickup'], inv.blocked ? 'No room to pick up' : 'Pick up']);
    get('tPickUp').hidden = !inv.parcel;
    get('tPack').hidden = !stack && !kit.tank;
    get('tPack').textContent = stack ? 'Drop' : 'Pack';
    write('packLabel', stack ? 'Drop' : 'Pack capsules');
    get('bPack').classList.toggle('dim', !stack && !inv.packable);
    get('bPickUp').classList.toggle('dim', !inv.parcel);
    get('bBuild').classList.toggle('dim', player().tool !== HAMMER);
    paint('prompts', rows.map(([keys, text]) => `<span>${keys.map(cap).join('')}${text}</span>`).join(''));
  }

  function updateTank({ kit, full, inventory }, load) {
    const tank = get('tank');
    tank.classList.toggle('full', full);
    tank.classList.toggle('tankless', !kit.tank);
    const stack = holdsStack() && !kit.kind;
    write('tool', stack ? describeSlot(held()).name : kit.name);
    write('kg', kit.tank ? whole(load) : '');
    write('capacity', kit.tank ? `/ ${Math.round(kit.tank)} kg` : '');
    // The bar runs down while the dust goes into capsules.
    const left = kit.kind ? 1 : 1 - inventory.packing;
    get('tbar').style.height = `${left * Math.min(100, (load * 100) / (kit.tank || 1))}%`;
  }

  function updateToolState(state) {
    const lines = rechargeLines(state.players[0], state.colony.ticks);
    const recharge = get('recharge');
    recharge.hidden = !lines.length;
    write('recharge', lines.join(' '));
    const reason = blockReason(state, false);
    const block = get('toolBlock');
    // The countdown already sits above this line, so it is not repeated here.
    const shown = reason && !lines.includes(reason) ? reason : null;
    block.hidden = !shown;
    write('toolBlock', shown ?? '');
  }

  // What to do with your hands right now. The goal line below says what it is for.
  function hint({ colony, world, inventory: inv, kit, full }, vehicle, load) {
    const p = player();
    if (p.ride) return `Riding to ${p.ride.to}. ${Math.ceil(p.ride.left / LANDING.hz)} seconds to go.`;
    if (vehicle)
      return full
        ? 'The tank is full. Unload at a hopper or a base.'
        : 'Hold {run} to lift the brushes and drive faster.';
    if (p.tool === MONITOR) return '{rightClick} Check hub stock and production.';
    if (p.tool === CONTROLLER) return '{rightClick} See your robots from above and give them orders.';
    if (p.tool === HAMMER) return '{rightClick} Open the blueprints. {move} Move or rotate a building.';
    if (kit.special === 'blower')
      return 'Hold {leftClick} and face a hopper or a base within 60 m. Dust goes there.';
    if (kit.special === 'strike')
      return 'Aim the orange beam at dusty ground, then {leftClick}. The dust goes to a receiver, a hopper or a base in range.';
    if (!kit.mk && !holdsStack())
      return 'Pick a tool from your hotbar, or open your backpack with {inventory}.';
    if (full) return 'Your tank is full. {pack} Pack the dust into capsules.';
    if (holdsStack() || inv.packable)
      return 'Take the dust to a base and {hold interact} at the deposit station.';
    if (load > 0) return 'Keep sweeping until your tank is full.';
    if (latest.progress.goal?.ready) return 'Head to Landfall. There is something waiting for you.';
    return colony.finished > (colony.yard ?? 1)
      ? 'Sweep more dust. Every finished region pays salvage.'
      : 'Hold {leftClick} to sweep. Keep the ring on orange dust.';
  }

  // The three nearest achievements. The rows stay put, so only their words change.
  function updateClosest(rows, size) {
    const node = get('closest');
    node.hidden = !rows.length;
    while (node.children.length > rows.length) node.lastChild.remove();
    rows.forEach(({ key, now }, i) => {
      const line =
        node.children[i] ??
        node.appendChild(
          Object.assign(document.createElement('li'), {
            innerHTML: '<b></b> <span></span><progress max="1"></progress>',
          }),
        );
      const { title, text, progress, share } = achievementText(rowOf(key), now, size);
      const [name, words, bar] = line.children;
      name.textContent = title;
      words.textContent = progress ? `${text} ${progress}.` : text;
      bar.value = share;
      bar.hidden = !progress;
    });
  }

  function updateGoals({ progress, colony, world, players: [p] }) {
    const { goal } = progress;
    // The very first job is said the way a person would say it.
    const newcomer =
      !colony.advancements.length && colony.finished <= (colony.yard ?? 1) && (goal?.share ?? 0) < 0.25;
    const next = newcomer ? FIRST_GOAL : goalLine(goal, { used: p.modules.length, slots: colony.level });
    write('nextUnlock', next);
    get('goalBar').hidden = !goal || goal.action !== 'buy';
    get('goalBar').value = goal?.share ?? 0;
    get('goal').classList.toggle('ready', !!goal?.ready);
    updateClosest(progress.closest ?? [], world.size);
    const line = projectLine(progress, colony, world.count);
    write('projectTitle', line.title);
    write('projectDetail', line.detail);
    get('projectBar').value = line.share;
    // The change happened while a panel covered the HUD. Point it out now.
    if (overlay) return;
    for (const id of fresh.splice(0)) {
      const node = get(id);
      node.classList.remove('fresh');
      void node.offsetWidth;
      node.classList.add('fresh');
    }
  }

  function update(state, orbitMode) {
    if (!playing) return;
    if (inOrbit !== orbitMode) setOrbit(orbitMode);
    latest = state;
    if (cinema.playing) return;
    view().talk(dialogue.place === 'face', dialogue.speaker === 'ledger');
    get('hud').classList.toggle('talking', dialogue.place === 'face');
    if (menu.isOpen) return guide.update();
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
    else if (overlay === 'site') site.update(state);
    else if (overlay && overlay !== 'focus') stations[overlay].update(state);
    const progress = colony.finished / world.count;
    const regions = `${count.format(colony.finished)} of ${count.format(world.count)} regions are clean.`;
    if (inOrbit) {
      const finds = `${colony.finds.found.length} of ${world.findSites.length} objects found.`;
      write('mapProgress', `${PLANETS[world.size].name} planet. ${regions} ${finds}`);
      return;
    }
    const vehicle = colony.vehicles.find(v => v.id === p.vehicle);
    const looking = updateLook(vehicle);
    const load = (vehicle ?? p).tank;
    if (key !== beltKey) {
      beltKey = key;
      drawBelt(p, select, () => panel('inventory'));
      controls.setSlots(p.hotbar.length, p.slot);
    }
    fillBelt(p, colony);
    get('dock').classList.toggle('driving', !!vehicle);
    const speed = get('speed');
    speed.hidden = !vehicle;
    if (vehicle) {
      const pace = p.speed || 0;
      const top = state.kit.speed ?? 0;
      speed.textContent =
        pace < -0.2
          ? `Reverse ${Math.abs(pace).toFixed(1)} m/s`
          : `${Math.max(0, pace).toFixed(1)} of ${top.toFixed(0)} m/s`;
    }
    get('bBuild').hidden = !p.owned.includes(HAMMER);
    const hammerOut = p.tool === HAMMER && p.vehicle == null;
    get('bBelt').hidden = get('bMove').hidden = get('bDemolish').hidden = !hammerOut;
    get('bMonitor').hidden = p.tool !== MONITOR || !!vehicle;
    get('bController').hidden = p.tool !== CONTROLLER || !!vehicle;
    get('bNight').hidden = !latest.colony.advancements.includes('nightvision');
    get('tPound').hidden = !p.modules.includes('pound');
    const jets = p.modules.includes('jets') && !vehicle;
    get('tHover').hidden = get('jets').hidden = !jets;
    get('tHover').setAttribute('aria-pressed', String(!!p.hovering));
    get('fuel').value = p.fuel ?? 1;
    get('jets').classList.toggle('low', (p.fuel ?? 1) < 0.2);
    get('tGrapple').hidden = !p.modules.includes('grapple');
    updateTank(state, load);
    updateToolState(state);
    updatePrompts(state, vehicle);
    write('pct', `${(100 * progress).toFixed(1)}%`);
    write('regions', regions);
    get('ring').style.setProperty('--fill', `${100 * progress}%`);
    get('storm').hidden = !storm;
    const red = whole(colony.hub.red);
    write('hub', `The hub holds ${red} kg red dust and ${whole(colony.hub.salvage)} salvage.`);
    const blocked = blockReason(state, false);
    let text = '';
    if (blocked) text = blocked;
    else if (state.full && !inv.action)
      text =
        vehicle || isTouch()
          ? 'Your tank is full.'
          : 'Your tank is full. {pack} Pack the dust into capsules.';
    else if (!inv.action && state.kit.mk) text = targetText(world, target, state.kit.mk);
    // An emote is on show in the middle of the screen, so the ground can wait.
    get('say').hidden = !text || (looking && !blocked) || !!p.emote;
    const filming = !!view()?.filming;
    get('hud').classList.toggle('filming', filming);
    dialogue.film(filming);
    if (p.emote) view().call(playerName());
    get('say').classList.toggle('alert', !!(blocked || state.full));
    paint('say', withKeys(text));
    paint('hint', withKeys(hint(state, vehicle, load)));
    updateGoals(state);
    survey.draw(world, p, scanning, colony, state.players.slice(1));
  }

  return {
    showTitle,
    showPlay,
    showWorlds,
    accountChanged() {
      paintNew();
      menu.accountChanged();
    },
    panel,
    loading,
    play,
    message,
    // A world is on its way. Nobody speaks until the player is standing in it.
    quiet() {
      dialogue.hold(true);
      dialogue.forget();
    },
    speakUp: () => dialogue.hold(false),
    // The co-op server came back with a fresh copy of the same planet.
    // Another world, or this one from a server, has its own view.
    moved(state) {
      view().watch(VIEWS[watching]);
      view().showEmotes(settings.emoteView);
      if (cinema.playing) cinema.story.move({ state, view: view() });
    },
    milestones: milestones.add,
    memo: dialogue.radio,
    ledger: (title, text) => dialogue.say({ who: 'ledger', title, text }),
    arrive,
    flight,
    // Draws one frame of a story scene, if one is playing.
    story: cinema.update,
    get cinema() {
      return cinema;
    },
    read: controls.read,
    afterDraw: builder.frame,
    update,
    setOrbit,
    get watching() {
      if (overlay === 'controller') return stations.controller.watching;
      return overlay === 'records' || guide.counting ? 'achievements' : (site.target ?? look?.id);
    },
    get paused() {
      return playing && menu.isOpen;
    },
  };
}
