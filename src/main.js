import { calm } from './core/util.js';
import { PLANETS, BIOMES } from './data/planet.js';
import { ACHIEVEMENTS } from './data/achievements.js';
import { ACCOUNT, ACCOUNT_ACHIEVEMENTS } from './data/account.js';
import { BLAST } from './data/effects.js';
import { LANDING } from './data/landing.js';
import { STREAK } from './data/skill.js';
import { CONTROLLER, HAMMER, MONITOR } from './data/kit.js';
import { createWorld, deleteOldSaves, deleteRetiredSaves, renameWorld } from './save/save.js';
import { createView } from './render/view.js';
import { configure } from './render/renderer.js';
import { createUI } from './ui/contract.js';
import { keyName, onSettings, settings } from './ui/settings.js';
import { blockReason } from './ui/tool-status.js';
import { createSound } from './ui/sound.js';
import { regionAt } from './world/grid.js';
import { createAccount } from './net/account.js';
import { createProfileStore } from './net/profile.js';
import { createServers, loadConfig } from './net/servers.js';
import { joinWorld } from './net/session.js';
import { createShelf } from './net/shelf.js';
import { chatLine, createChat } from './ui/chat.js';
import { mayTest } from './ui/testing-panel.js';
import { createTogether } from './ui/together.js';
import { bindDesktop, isDesktop } from './desktop.js';
import { bindFullscreen } from './ui/fullscreen.js';

// Nothing on screen is text to copy, except in a box you type in. Ground pound and a step
// to the left are also Ctrl+A, which would light up every word.
const typing = node => !!node?.closest?.('input, textarea, [contenteditable]');
document.addEventListener('selectstart', event => {
  const { target } = event;
  if (!typing(target.nodeType === 1 ? target : target.parentElement)) event.preventDefault();
});
addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && event.code === 'KeyA' && !typing(event.target))
    event.preventDefault();
});

const worker = new Worker(new URL('./sim/worker.js', import.meta.url), { type: 'module' });
const requests = new Map();
const metrics = { simMs: 0, workerBytes: 0 };
let seq = 0,
  state,
  view;
let coop = null, // The co-op world being played, if there is one.
  together = null,
  shelf = createShelf(), // Every world this player has.
  account = null,
  servers = null,
  profile = null; // The signed-in player's account, once there is a config.
let mode = 'title',
  space = false,
  elapsed = 0,
  previous = 0,
  lastSave = 0,
  lastReport = 0,
  frozen = false;
const ui = createUI({
  choose,
  save,
  orbit,
  quit,
  erase,
  command,
  // No time passes: this only brings the achievements up to date. A server sends them by itself.
  async study() {
    if (!coop) await send('step', { ticks: 0, watch: 'achievements', now: true });
  },
  feedback,
  cue: name => sound.cue(name),
  speak: (line, options) => sound.speak(line, options),
  onArrival: () => ui.arrive(state),
  view: () => view,
  shelf: () => shelf,
  enter: code => joinCoop(code),
  online: () => ({ ready: !!together, signedIn: !!account?.signedIn }),
  renameWorld,
  together: () => together,
  shared: () => coop && `This world saves itself.`,
  coop: () => coopPage(),
  profile: () => profile,
  signIn: openSignIn,
  // What was done here is written down first, so it still counts for whoever did it.
  signOut: async () => {
    await reportCareer();
    account.signOut();
  },
  // In a co-op world the server has the last word on what everyone is called.
  playerName: () => (coop && state.players[0].name) || profile?.name || null,
  testing: more =>
    coop || !state?.colony.testing || !mayTest(profile) ? null : { ...testingTools, ...more },
});
const sound = createSound();
const chat = createChat({ send: text => coop?.talk(text) });
onSettings(configure);
onSettings(({ fps }) => {
  document.getElementById('fps').hidden = !fps;
});

// Everything the player does with their hands gets a sound, and the hammer gets a burst.
// What somebody else does a long way off is neither seen nor heard.
function feedback(event) {
  const near = event.by == null ? 1 : nearness(event);
  if (near <= 0) return;
  sound.cue(HEARD_AS[event.type] ?? event.type, near);
  view?.react(event);
}
const HEARD_AS = { blast: 'bomb', pulsed: 'none' };
function nearness({ by, p }) {
  const [me] = state.players;
  if (by === me.id || !p) return 1;
  const metres = Math.hypot(...p.map((v, i) => v - me.p[i])) * state.world.radius;
  return 1 - metres / BLAST.heard;
}

// Regions finished one after another.
let streak = 0,
  streakAt = -Infinity;
function countStreak(time) {
  streak = time - streakAt < STREAK.seconds && time >= streakAt ? streak + 1 : 0;
  streakAt = time;
  return streak;
}

function apply(snapshot) {
  const { changes, completed, notice, activeBelts, robots, events = [], ...next } = snapshot;
  if (next.world) {
    view?.dispose();
    state = next;
    state.nearRobots = new Map();
    view = createView(state.world);
    ui.moved(state);
  } else {
    Object.assign(state.colony, next.colony);
    next.colony = state.colony;
    Object.assign(state, next);
  }
  if (activeBelts) state.colony.activeBelts = activeBelts;
  if (robots) {
    for (const id of robots.gone) state.nearRobots.delete(id);
    for (const robot of robots.near) state.nearRobots.set(robot.id, robot);
    const { playTicks, time } = state.colony;
    for (const shot of robots.shots) view.launch(shot, playTicks ? playTicks / LANDING.hz : time);
    if (robots.shots.length && !ui.cinema.playing) sound.shots(robots.shots, state);
  }
  for (const [id, remaining, mask] of changes) {
    state.world.remaining[id] = remaining;
    if (mask) state.world.masks.set(id, mask);
    else state.world.masks.delete(id);
    view.changed(id);
  }
  if (completed.length) {
    const step = countStreak(state.colony.time);
    completed.slice(0, 12).forEach(id => view.flash(id, step));
    if (!ui.cinema.playing) sound.chime(step);
    const salvage = completed.reduce((n, id) => n + state.world.biome[id], 0);
    ui.message(`Survey complete. ${salvage} salvage delivered to the hub.`);
  }
  // A base found or restored gets the same banner as an achievement.
  events.forEach(event => {
    if (event.type === 'found' || event.type === 'online')
      Object.assign(event, { kind: event.type, type: 'achieved' });
  });
  for (const event of events) if (event.type === 'memo' || event.type === 'log') ui.memo(event);
  for (const event of events) {
    if (event.type === 'flight') ui.flight(state, { ...event, host: event.lead === state.players[0].id });
    // Ledger has a word for every achievement, and everyone who shares it hears him.
    if (event.type === 'achieved' && event.kind === 'achievement') {
      ui.ledger(event.name, ACHIEVEMENTS.find(row => row.key === event.key).line);
      const { colony, players } = state;
      const counts = !colony.creative && !colony.testing;
      if (counts && (!event.player || event.player === players[0].id)) {
        event.skin = profile?.opens(event.key);
        event.emote = profile?.unlocksEmote(event.key);
      }
    }
    // The co-op server has added to this player's account.
    if (isDeed(event)) profile?.heard(event.key);
  }
  if (events.some(event => event.type === 'achieved')) reportCareer();
  const milestone = event => event.type === 'achieved' || event.type === 'assigned';
  // Nothing that happens on Mars is heard over a story scene.
  if (!ui.cinema.playing)
    events.filter(event => !milestone(event) && event.type !== 'flight').forEach(feedback);
  ui.milestones(events.filter(event => milestone(event) && !isDeed(event)));
  if (notice) ui.message(notice);
}

/* The account */

// Account achievements wait here until the player is on the ground to hear about them.
const deeds = [];
const isDeed = event => event.type === 'achieved' && event.kind === 'account';
function announceDeeds() {
  if (!deeds.length) return;
  const events = deeds.splice(0);
  ui.milestones(events);
  for (const { key, name } of events) {
    // Some have a twin in the world's own list, and Ledger has just read that one out.
    if (ACHIEVEMENTS.some(row => row.key === key)) continue;
    ui.ledger(name, ACCOUNT_ACHIEVEMENTS.find(row => row.key === key)?.line ?? '');
  }
}

// Tells a single-player world who is playing and what they wear. A co-op server knows.
let signedOnAs = '';
let career = null; // The account this world is counting for.
async function signOn(afresh = false) {
  if (coop) return;
  const who = {
    account: profile?.id ?? null,
    skin: profile?.skin ?? null,
    developer: !!profile?.developer,
    tester: !!profile?.tester,
  };
  if (!afresh && JSON.stringify(who) === signedOnAs) return;
  signedOnAs = JSON.stringify(who);
  career = who.account;
  await send('account', who).catch(console.error);
}
function accountChanged() {
  if (!profile.signedIn) deeds.length = 0;
  ui.accountChanged();
  if (mode === 'play') signOn();
}

// Hands in what this contractor has done here. Nothing waits for it: the report is
// written down before it is sent, and goes later if the server can't be reached.
async function reportCareer() {
  if (mode !== 'play' || coop || !career) return;
  const id = career;
  lastReport = state.colony.time;
  try {
    profile.report(await send('career'), id);
  } catch (error) {
    console.error(error);
  }
}

// Opens the sign-in form, then goes back to whichever page asked. In a world only pages
// of the pause menu ask. They say so with inGame if they have something to do afterwards.
function openSignIn(then = () => document.getElementById('bProfile').click(), { inGame = false } = {}) {
  if (!together) return;
  const over = mode === 'play';
  if (!over) ui.showPlay();
  // The Profile page of the pause menu is still open underneath, and draws itself again.
  together.open({ then: over && !inGame ? () => {} : then, over });
}

// Why nothing happens when the player sweeps.
function sweepHint() {
  const { keys } = settings;
  const [player] = state.players;
  const biome = state.world.biome[state.target];
  if (player.tool === HAMMER)
    return `Right click or ${keyName(keys.build)} opens the blueprints. Pick a brush to sweep.`;
  if (player.tool === MONITOR) return 'Right click opens the monitor. Pick a brush to sweep.';
  if (player.tool === CONTROLLER) return 'Right click shows your robots. Pick a brush to sweep.';
  if (!state.kit.mk) return 'Pick a tool from your hotbar to sweep.';
  const blocked = blockReason(state);
  if (blocked) return blocked;
  if (state.full)
    return player.vehicle
      ? 'The tank is full. Unload it at a hopper or a base.'
      : `Your tank is full. Press ${keyName(keys.pack)} to pack it into capsules.`;
  if (!state.world.remaining[state.target]) return 'This region is clean. Scan to find the next one.';
  if (biome > state.kit.mk) return `${BIOMES[biome].dust} needs a Mk.${biome} tool.`;
}

worker.onmessage = ({ data }) => {
  const request = requests.get(data.seq);
  requests.delete(data.seq);
  if (data.error) return request.reject(new Error(data.error));
  try {
    if (data.snapshot) apply(data.snapshot);
    if (data.workerBytes) metrics.workerBytes = data.workerBytes;
    if (data.simMs !== undefined) metrics.simMs = data.simMs;
    request.resolve(data.result);
  } catch (error) {
    request.reject(error);
  }
};
worker.onerror = event => {
  for (const request of requests.values()) request.reject(new Error(event.message));
  requests.clear();
  ui.message('The survey crew is offline. Please reload.');
};
function send(type, payload = {}) {
  if (coop) return coop.send(type, payload);
  return new Promise((resolve, reject) => {
    requests.set(++seq, { resolve, reject });
    worker.postMessage({ seq, command: { type, id: state?.players[0].id, ...payload } });
  });
}

async function title() {
  mode = 'title';
  ui.showTitle(await shelf.here());
}
async function choose(selection, fresh = false) {
  if (mode === 'loading') throw new Error('Invalid planet selection');
  let open;
  if (typeof selection === 'string') selection = ['small', 'medium', 'large'].indexOf(selection);
  if (typeof selection === 'number') {
    if (!PLANETS[selection]) throw new Error('Invalid planet selection');
    open = { size: selection, fresh };
  } else if (selection?.world) {
    open = { world: selection.world, fresh };
  } else if (PLANETS[selection?.size]) {
    const world = await createWorld(selection);
    open = { world: world.id, fresh: true };
  } else throw new Error('Invalid planet selection');
  mode = 'loading';
  space = false;
  ui.quiet();
  ui.loading(open.size ?? state?.world.size ?? 0);
  try {
    await send('open', open);
    await signOn(true);
    lastSave = lastReport = state.colony.time;
    elapsed = 0;
    mode = 'play';
    signOn(); // In case the sign-in changed while the world was opening.
    ui.play();
    ui.setOrbit(false);
    view.draw(state, false);
    ui.update(state, false);
  } catch (error) {
    await title();
    ui.message('Could not open this world. Your save has not been replaced.');
    throw error;
  }
}
async function save(silent = false) {
  if (mode !== 'play' || coop) return;
  reportCareer();
  try {
    await send('save');
    lastSave = state.colony.time;
    if (!silent) ui.message('Contract filed.');
  } catch (error) {
    ui.message('Save failed. Keep this tab open and try again.');
    throw error;
  }
}
async function erase() {
  await reportCareer();
  await choose({ world: state.worldId }, true);
}
async function quit() {
  await save(true);
  if (space) orbit();
  if (coop) return leaveCoop();
  await title();
}

// Co-op worlds run on a server. The browser worker sits these out.
async function joinCoop(code) {
  if (coop || mode === 'loading') throw new Error('Leave this world first.');
  const url = servers.socketFor(code);
  mode = 'loading';
  ui.quiet();
  space = false;
  let playing = false;
  const session = joinWorld({
    code,
    url,
    token: () => account.token(),
    state: () => state,
    apply,
    status: text => ui.message(text),
    ended: reason => playing && leaveCoop(reason).catch(console.error),
    dust: ids => {
      for (const id of ids) view?.changed(id);
    },
    hear: message => {
      const line = chatLine(message);
      if (!line) return;
      chat.add(line);
      if (message.kind !== 'talk' && !ui.cinema.playing) ui.message(line);
    },
  });
  try {
    await session.ready;
  } catch (error) {
    mode = 'title';
    throw error;
  }
  playing = true;
  coop = session;
  elapsed = 0;
  mode = 'play';
  ui.play();
  ui.setOrbit(false);
  view.draw(state, false);
  ui.update(state, false);
  ui.message('Invite code is on the Co-op page of the pause menu.');
  chat.show(true);
  ui.arrive(state, { host: session.host });
}
// Opens the world being played for others, and carries on in it.
async function openForCrew() {
  await save(true);
  const { worldId } = state;
  // Time stands still from here on, or the last moments would be left behind.
  mode = 'loading';
  let code;
  try {
    code = await shelf.open(worldId);
  } catch (error) {
    mode = 'play';
    throw error;
  }
  mode = 'title';
  try {
    await joinCoop(code);
  } catch (error) {
    await title();
    ui.showWorlds(`Your world is open for co-op, but you couldn’t get in. ${error.message}`);
  }
}
// What the Testing page of the pause menu works with.
const testingTools = {
  state: () => state,
  order: (what, more) => command({ type: 'test', what, ...more }),
  restart: () => erase(),
};
function coopPage() {
  if (!state) return null;
  if (!coop)
    return {
      closed: true,
      ready: !!together,
      signedIn: !!account?.signedIn,
      signIn: openSignIn,
      open: openForCrew,
    };
  const self = state.players[0];
  return {
    code: coop.code,
    name: state.worldName || 'Co-op world',
    host: coop.host,
    self: self.id,
    bans: coop.bans,
    crew: state.players.map(player => ({
      id: player.id,
      name: player.name,
      away: !!player.away,
      host: !!player.host || (coop.host && player.id === self.id),
    })),
    kick: id => command({ type: 'kick', id }),
    async ban(id) {
      const person = state.players.find(player => player.id === id);
      await command({ type: 'ban', id });
      if (person) coop.setBans([...coop.bans, { name: person.name }]);
    },
    async unban(ban) {
      await command({ type: 'unban', ...ban });
      coop.setBans(coop.bans.filter(item => item.name !== ban.name && item.account !== ban.account));
    },
  };
}
async function leaveCoop(reason) {
  if (!coop) return;
  ui.cinema.cancel();
  chat.hide(false);
  chat.clear();
  coop.leave();
  coop = null;
  profile?.refresh(); // The server has been adding to it.
  if (space) orbit();
  await title();
  ui.showWorlds(reason);
}
function orbit() {
  if (mode !== 'play') return;
  space = !space;
  if (space) view.orbitAt(state.players[0]);
  ui.setOrbit(space);
  view.draw(state, space);
}
function equip(tool) {
  return send('equip', { tool });
}
async function command({ type, ...args }) {
  const result = await send(type, args);
  // The promotion counts once the scene in the Earth office is over.
  if (type === 'seen' && args.scene === 'home') reportCareer();
  return result;
}
const step = (seconds, input = {}) => send('step', { ticks: Math.round(seconds * LANDING.hz), input });
let lastHint = 0;
let counted = 0,
  countedFrom = 0;
function countFrame(now) {
  counted++;
  if (now - countedFrom < 500) return;
  document.getElementById('fps').textContent = `${Math.round((counted * 1000) / (now - countedFrom))} fps`;
  counted = 0;
  countedFrom = now;
}
function frame(now) {
  requestAnimationFrame(frame);
  // Allow a little early arrival, or a 60 limit on a 60 Hz screen drops every other frame.
  if (settings.frameLimit !== 'none' && now - previous < 1000 / settings.frameLimit - 2) return;
  if (settings.fps) countFrame(now);
  const delta = Math.min(0.1, (now - previous) / 1000);
  previous = now;
  if (!view || frozen || mode === 'loading' || document.hidden) return;
  if (mode === 'title') {
    sound.update({ playing: false, music: true, musicScene: 'title' });
    view.draw(state, true, { yaw: calm ? 0 : delta * 0.045 }, true);
    return;
  }
  // A story scene draws itself. A shared world carries on behind it.
  chat.hide(ui.cinema.playing);
  if (ui.cinema.playing) {
    if (coop) {
      elapsed += delta * LANDING.hz;
      const ticks = Math.floor(elapsed);
      elapsed -= ticks;
      coop.step(ticks, {}, ui.watching, true);
      coop.replay();
    }
    ui.story();
    sound.update({ playing: false, music: false, musicScene: 'off', state });
    return;
  }
  // Nobody can stop the clock for everyone else.
  if (ui.paused && !coop) {
    // Keep drawing so display and graphics changes show, but let no time pass.
    sound.update({ playing: false, musicScene: 'off', state });
    view.draw(state, space);
    return;
  }
  elapsed += delta * LANDING.hz;
  const ticks = Math.floor(elapsed);
  const input = ui.read(ticks);
  elapsed -= ticks;
  if (coop) {
    coop.step(ticks, space ? {} : input, ui.watching);
    coop.replay();
  } else {
    state.colony.drawTicks = state.colony.ticks + elapsed;
    if (ticks || input.yaw || input.pitch)
      send('step', { ticks, input: space ? {} : input, watch: ui.watching }).catch(console.error);
  }
  if (!space && input.sweep && now - lastHint > 2500) {
    const hint = sweepHint();
    if (hint) ui.message(hint);
    lastHint = now;
  }
  view.draw(state, space, input);
  ui.afterDraw();
  sound.update({
    playing: !space,
    music: true,
    musicScene: 'play',
    state,
    sweeping: input.sweep && !!state.kit.mk && !state.full,
    lifted: !!input.run,
    blowing: input.sweep && state.kit.special === 'blower',
    storm: state.storm,
    pouring: state.inventory.action ? state.inventory.hold : 0,
    time: state.colony.time,
  });
  ui.update(state, space);
  ui.speakUp();
  announceDeeds();
  if (!coop && state.colony.time - lastReport >= ACCOUNT.reportEvery) reportCareer();
  if (coop) chat.tick();
  if (!coop && state.colony.time - lastSave >= LANDING.autosave) {
    lastSave = state.colony.time;
    save(true).catch(console.error);
  }
}
const titleOpen = () => !document.getElementById('title').hidden;
let hoverButton = null;
// Every button in the game clicks, without each screen having to say so.
document.addEventListener('click', ({ target }) => {
  const button = target.closest?.('button');
  if (!button) return;
  if (!titleOpen()) return sound.cue('press');
  sound.cue(button.textContent.trim() === 'Back' || /^bBack/.test(button.id) ? 'menuBack' : 'menuPress');
});
document.addEventListener('pointerover', ({ target }) => {
  if (!titleOpen()) return;
  const button = target.closest?.('#title button');
  if (!button || button === hoverButton) return;
  hoverButton = button;
  sound.cue('menuHover');
});
document.addEventListener('pointerout', ({ target }) => {
  if (target.closest?.('#title button') === hoverButton) hoverButton = null;
});
document.addEventListener('keydown', event => {
  if (!titleOpen() || !['ArrowUp', 'ArrowDown'].includes(event.key)) return;
  sound.cue('menuHover');
});
document.addEventListener(
  'keydown',
  event => {
    // Enter belongs to the buttons while the pause menu is open.
    if (!coop || mode !== 'play' || ui.paused) return;
    if (event.code === 'Enter' && !chat.typing && !event.target.matches?.('input, textarea')) {
      event.preventDefault();
      chat.open();
    }
  },
  true,
);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  sound.update({ playing: false, musicScene: 'off' });
  save(true).catch(console.error);
});

deleteOldSaves();
await deleteRetiredSaves(PLANETS.keys()).catch(console.error);
// The preview must work even if the small save is damaged.
await send('open', { size: 0, preview: true });
await title();
bindDesktop();
bindFullscreen();
// The planet turns while the config is on its way, which can take a few seconds offline.
requestAnimationFrame(frame);
const config = await loadConfig();
if (config) {
  account = createAccount(config);
  servers = createServers(config.servers, account);
  shelf = createShelf({ account, servers });
  profile = createProfileStore({
    account,
    servers,
    session: () => coop,
    onFresh: events => deeds.push(...events),
  });
  profile.onChange(accountChanged);
  accountChanged();
  together = createTogether({
    account,
    join: joinCoop,
    showPlay: () => ui.showPlay(),
  });
  // Somebody was quicker than the config.
  if (mode === 'title' && !document.getElementById('multiScreen').hidden) together.open();
  if (mode === 'title' && !document.getElementById('worldsScreen').hidden) ui.showWorlds();
  if (mode === 'title' && !document.getElementById('profileScreen').hidden)
    document.getElementById('bProfile').click();
} else {
  document.getElementById('coopNote').textContent = isDesktop()
    ? 'Co-op can’t be reached. You can play your own worlds as usual. Check your connection, then start the game again.'
    : 'Co-op needs this page to be served by npm start, and the co-op server running.';
}
window.marsSweepers = {
  choose,
  setup: choose,
  save,
  step,
  orbit,
  equip,
  command,
  metrics,
  cue: sound.cue,
  speak: sound.speak,
  get dances() {
    return sound.dances;
  },
  announce: events => ui.milestones(events),
  toTitle: quit,
  panel: (name, job) => ui.panel(name, job),
  // The story, for tests and for photographing the storyboard.
  arrive: options => ui.arrive(state, options),
  flight: options => ui.flight(state, options),
  get cinema() {
    return ui.cinema;
  },
  get view() {
    return view;
  },
  // Stops the game's own drawing while a tool draws by hand.
  freeze(on) {
    frozen = on;
  },
  // Where the Earth rocket would stand, for photographs of a world without one.
  async rocketStandIn() {
    const { placement } = await import('./sim/layout.js');
    const { HOMEBOUND } = await import('./data/colonies.js');
    const [x, z] = HOMEBOUND.spots[0];
    const { radius } = state.world;
    const at = [-x / radius, z / radius, 1];
    const long = Math.hypot(...at);
    const { cellAt } = await import('./world/lattice.js');
    const place = placement(
      state,
      'earth',
      cellAt(
        state.world,
        at.map(v => v / long),
      ),
    );
    return { ...state.colony, buildings: [...state.colony.buildings, { ...place, kind: 'earth' }] };
  },
  get coop() {
    return coop;
  },
  get profile() {
    return profile;
  },
  get paused() {
    return ui.paused;
  },
  get state() {
    return state;
  },
  get P() {
    return state.players[0];
  },
  get orbitAngles() {
    return view.orbitAngles;
  },
  regionAt: (...point) => regionAt(state.world, ...point),
  visit: label => send('visit', { label }),
  sweep: seconds => step(seconds, { sweep: true }),
  lap: () => send('lap'),
};
