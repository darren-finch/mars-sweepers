// One co-op world and the contractors in it. The room owns the clock: browsers say
// what their hands are doing, and everything that happens is decided here.
import { COOP } from '../src/data/coop.js';
import { LANDING } from '../src/data/landing.js';
import { FREE_EMOTES } from '../src/data/emotes.js';
import { TOOLS } from '../src/data/kit.js';
import { OVERHEAD } from '../src/data/interface.js';
import { PLAIN } from '../src/data/skins.js';
import { encodeChanges, fingerprint, frame } from '../src/net/protocol.js';
import { gzip, snapshotState, snapshotWorld } from '../src/save/pack.js';
import { act, enlist, look, tick } from '../src/sim/commands.js';
import { drive } from '../src/sim/fleet.js';
import { createObserver } from '../src/sim/snapshot.js';

// Everything a browser may ask for. "step" and "visit" are not here: time belongs
// to the room, and jumping to a survey point is a testing tool.
const COMMANDS = new Set(
  (
    'brew bed ride slot drive store take select equip unequip moveItem pack drop pickUp upgradeBag ' +
    'advance research upgradeKit project pauseItem recallVehicle ' +
    'build route remove move copy paste configure upgrade link ' +
    'buyRobot upgradeFleet fleetAuto moveCrew dockDusts dockWants dockRank name paint flyHome home seen heard emote join waypoint'
  ).split(' '),
);

// These change the account, not the world.
const ERRANDS = new Set(['skin', 'rename', 'wheel', 'view']);
const number = (value, limit) => (Number.isFinite(value) ? Math.max(-limit, Math.min(limit, value)) : 0);
const HELD = ['jump', 'holdJump', 'hover', 'pound', 'grapple', 'interact', 'sweep', 'run', 'crouch'];

// Nothing from a browser reaches the simulation without passing through here.
function cleanInput(raw) {
  const input = {
    move: number(raw?.move, 1),
    strafe: number(raw?.strafe, 1),
    yaw: number(raw?.yaw, 7),
    pitch: number(raw?.pitch, 4),
  };
  for (const key of HELD) input[key] = raw?.[key] === true;
  return input;
}

// What a screen is reading: a building, the achievements, or the robots from above.
function cleanWatch(watch) {
  if (Number.isInteger(watch) || watch === 'achievements') return watch;
  const scene = watch?.robots;
  if (!Array.isArray(scene?.p) || scene.p.length !== 3 || !scene.p.every(Number.isFinite)) return undefined;
  const size = Math.hypot(...scene.p);
  if (!(size > 0)) return undefined;
  return {
    robots: {
      p: scene.p.map(n => n / size),
      reach: Math.max(0, number(scene.reach, OVERHEAD.reach)),
      dock: Number.isInteger(scene.dock) ? scene.dock : null,
    },
  };
}

// What the others can see of a contractor. Their backpack is their own business.
function seen(client, owner) {
  const { player, turn } = client;
  return {
    id: player.id,
    name: player.name,
    host: player.account === owner,
    p: player.p,
    forward: player.forward,
    pitch: player.pitch,
    altitude: player.altitude,
    burning: !!player.burning,
    crouching: !!player.crouching,
    jets: !!player.modules?.includes('jets'),
    reel: player.reel,
    shadow: !!player.modules?.includes('shadow'),
    tool: player.tool,
    suit: player.suit,
    skin: player.skin,
    dev: player.dev,
    tester: player.tester,
    emote: player.emote,
    waypoint: player.waypoint ?? null,
    away: !!client.away,
    vehicle: player.vehicle,
    vehicleKind: player.vehicleKind,
    sweeping: !!turn?.sweep && player.tool != null && !!TOOLS[player.tool].tank,
    lifted: !!turn?.run,
  };
}

export class Room {
  // desk(player, type, args) resolves when an account request is done. It answers later
  // than everything else here, because profiles live somewhere else.
  // left(player) is told just before somebody goes, for any reason.
  constructor(code, state, { absent = [], name, owner, bans = [], desk, left, place } = {}) {
    this.code = code;
    this.state = state;
    this.name = name;
    this.owner = owner;
    this.bans = bans;
    this.place = place; // For a world that was played alone first. See mergeRecord.
    this.absent = absent;
    this.desk = desk;
    this.left = left;
    // The most contractors each account has been here with, themselves included.
    this.crews = new Map();
    // Set when someone earns a world achievement, which is worth telling their account.
    this.news = false;
    this.chatAt = new Map();
    this.clients = new Map();
    this.sent = new Map();
    state.players.length = 0;
    // Words and sounds from the last thing that happened go to whoever did it.
    state.tell = player => this.deliver(player);
  }

  get size() {
    return this.clients.size;
  }

  // Everyone who has ever worked here, for the save.
  get everyone() {
    return [...this.state.players, ...this.absent];
  }

  deliver(player) {
    const { state } = this;
    if (state.notice) {
      for (const client of player ? [this.clients.get(player.id)] : this.clients.values())
        if (client) client.notice = state.notice;
      state.notice = null;
    }
    if (!state.events.length) return;
    for (const event of state.events.splice(0)) {
      if (event.type === 'achieved' && event.kind === 'achievement') this.news = true;
      const id = event.all ? null : (event.player ?? player?.id);
      for (const client of id == null ? this.clients.values() : [this.clients.get(id)])
        client?.events.push(event);
    }
  }

  announce(text, except) {
    for (const client of this.clients.values()) if (client !== except) client.notice = text;
  }

  // send(frame) delivers bytes to one browser. close(reason) hangs up on it.
  async join(
    { account, name, skin = PLAIN, developer = false, tester = false, emotes = FREE_EMOTES },
    { send, close },
  ) {
    const old = this.clientOf(account);
    if (old) {
      this.leave(old);
      old.close('You joined from somewhere else.');
    }
    if (this.size >= COOP.players) throw new Error('This world is full. Four contractors is the limit.');
    if (this.banned(account, name)) throw new Error('The host banned you from this world.');
    // Everyone's marks must match this.sent before a copy of the world is taken.
    this.broadcast();

    const { state } = this;
    let index = this.absent.findIndex(p => p.account === account);
    // A test server on someone's own computer knows people by name only. When such a world
    // moves to real accounts, the first crew member with that name gets their contractor back.
    if (index < 0) index = this.absent.findIndex(p => p.account === `guest:${name.toLowerCase()}`);
    const player =
      index >= 0
        ? this.absent.splice(index, 1)[0]
        : { id: 1 + Math.max(0, ...this.everyone.map(p => p.id)), account };
    Object.assign(player, { account, name, skin, dev: !!developer, tester: !!tester });
    enlist(state, player);
    const client = {
      player,
      emotes, // What their account lets them play.
      send,
      close,
      observe: createObserver(),
      known: new Map(),
      queue: [],
      events: [],
      replies: [],
      notice: null,
      turn: null,
      ack: { seq: 0, left: 0 },
      quiet: 0,
      swept: 0,
      hurry: false,
      bank: 0,
      held: [], // Messages waiting for the packed world to go first.
    };
    this.clients.set(player.id, client);
    for (const { player } of this.clients.values())
      this.crews.set(player.account, Math.max(this.size, this.crews.get(player.account) ?? 0));
    this.deliver(player);

    const terrain = snapshotWorld(state.world);
    const head = {
      t: 'welcome',
      code: this.code,
      print: fingerprint(state.world),
      depotOffsets: state.colony.depotOffsets,
      worldName: this.name,
      host: account === this.owner,
      bans: account === this.owner ? this.bans : [],
    };
    const json = `${JSON.stringify(head).slice(0, -1)},"snapshot":${this.snapshot(client, { full: true })}}`;
    const bytes = new Uint8Array(await gzip(terrain));
    if (this.clients.get(player.id) !== client) return client;
    send(frame(json, bytes));
    for (const waiting of client.held) send(waiting);
    client.held = null;
    // Welcome goes first. A chat line before it would look like a refused join.
    this.say({ kind: 'join', name });
    return client;
  }

  leave(client) {
    const { state } = this;
    const { player } = client;
    if (this.clients.get(player.id) !== client) return;
    this.left?.(player);
    if (player.vehicle != null) drive(state, player, null);
    this.clients.delete(player.id);
    state.players.splice(state.players.indexOf(player), 1);
    this.absent.push(player);
    this.say({ kind: 'leave', name: player.name });
  }

  clientOf(account) {
    return [...this.clients.values()].find(client => client.player.account === account);
  }

  // The host, if they are here. The story of the promotion is theirs.
  get lead() {
    return this.clientOf(this.owner)?.player.id;
  }

  // What only the server knows about somebody's time here.
  company(account) {
    const { place } = this;
    return { coop: true, host: account === this.owner, crew: this.crews.get(account) ?? 0, place };
  }

  // Shows a changed profile to everyone on the next beat.
  dress(account, { name, skin, developer, tester, emotes = FREE_EMOTES }) {
    const client = this.clientOf(account);
    if (!client) return;
    Object.assign(client.player, { name, skin, dev: !!developer, tester: !!tester });
    client.emotes = emotes;
    client.hurry = true;
  }

  // Account achievements this contractor has just earned.
  congratulate(account, deeds) {
    const client = this.clientOf(account);
    for (const { key, name } of client ? deeds : [])
      client.events.push({ type: 'achieved', kind: 'account', key, name, player: client.player.id });
  }

  banned(account, name) {
    return this.bans.some(ban => ban.account === account || (!account && ban.name === name));
  }

  say(line) {
    const text = JSON.stringify({ t: 'chat', ...line });
    for (const client of this.clients.values()) client.send(text);
  }

  receive(client, message) {
    if (this.clients.get(client.player.id) !== client) return;
    if (message.t === 'input') this.queueInput(client, message);
    else if (message.t === 'command') this.command(client, message);
    else if (message.t === 'chat') this.chat(client, message);
  }

  chat(client, { text }) {
    const line = String(text ?? '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, COOP.chatLength);
    if (!line) return;
    const now = Date.now();
    const recent = (this.chatAt.get(client.player.id) ?? []).filter(at => now - at < COOP.chatSeconds * 1000);
    if (recent.length >= COOP.chatBurst) return;
    recent.push(now);
    this.chatAt.set(client.player.id, recent);
    this.say({ kind: 'talk', name: client.player.name, text: line });
  }

  moderate(client, type, { id, account, name } = {}) {
    if (client.player.account !== this.owner) throw new Error('Only the host can do that.');
    if (type === 'unban') {
      this.bans = this.bans.filter(ban => ban.account !== account && ban.name !== name);
      return;
    }
    const other = [...this.clients.values()].find(entry => entry.player.id === id);
    if (!other || other === client) throw new Error('Choose another contractor.');
    if (type === 'ban') this.bans.push({ account: other.player.account, name: other.player.name });
    this.say({ kind: type, name: other.player.name });
    other.close(type === 'ban' ? 'The host banned you from this world.' : 'The host asked you to leave.');
    this.leave(other);
  }

  queueInput(client, { steps, watch, away }) {
    if (!Array.isArray(steps)) return;
    // Watching a story scene. The others don't see them standing about meanwhile.
    client.away = away === true;
    client.watch = cleanWatch(watch);
    for (const { seq, ticks, input } of steps.slice(0, COOP.maxQueue)) {
      if (!Number.isInteger(seq) || seq <= (client.queue.at(-1)?.seq ?? client.ack.seq)) continue;
      if (!Number.isInteger(ticks) || ticks < 0 || ticks > COOP.maxQueue) continue;
      client.queue.push({ seq, left: ticks, fresh: true, input: cleanInput(input) });
    }
    while (client.queue.reduce((n, step) => n + step.left, 0) > COOP.maxQueue) client.queue.shift();
  }

  // Changes to somebody's own profile. The world carries on while the answer is on its way,
  // and whoever asked may be gone when it comes.
  async errand(client, { n, type, args }) {
    let error;
    try {
      if (!this.desk) throw new Error('This server doesn’t keep profiles yet.');
      await this.desk(client.player, type, args ?? {});
    } catch (failure) {
      error = this.explain(type, failure);
    }
    client.hurry = true;
    client.replies.push({ n, error });
  }

  // A mistake by the player reads as a sentence. A bug belongs in the log.
  explain(type, failure) {
    if (failure.constructor === Error) return failure.message;
    console.error(`${this.code}: ${type} failed`, failure);
    return 'That did not work.';
  }

  command(client, message) {
    const { n, type, args } = message;
    if (ERRANDS.has(type)) return void this.errand(client, message);
    let error;
    try {
      if (type === 'kick' || type === 'ban' || type === 'unban') this.moderate(client, type, args);
      else {
        if (!COMMANDS.has(type)) throw new Error('That is not something a contractor can do.');
        if (type === 'emote' && args?.key != null && !client.emotes.includes(args.key))
          throw new Error('That emote is still locked.');
        const { lead } = this;
        act(this.state, { ...args, type, id: client.player.id, ...(type === 'flyHome' && { lead }) });
      }
    } catch (failure) {
      error = this.explain(type, failure);
    }
    this.deliver(client.player);
    client.hurry = true;
    client.replies.push({ n, error });
  }

  // The next tick of one contractor's movement, or null if none has arrived.
  nextTurn(client) {
    const { queue, player } = client;
    let turn = null;
    while (queue.length) {
      const [step] = queue;
      const pressed = step.fresh;
      if (step.fresh) look(player, step.input);
      step.fresh = false;
      if (step.left > 0) {
        step.left--;
        turn = { player, input: step.input, pressed };
      }
      client.ack = { seq: step.seq, left: step.left };
      if (step.left <= 0) queue.shift();
      if (turn) break;
    }
    if (turn) client.turn = turn.input;
    return turn;
  }

  // One tick of the world. A late browser costs its own contractor nothing: the
  // missing time is banked, and spent when the messages turn up.
  tick() {
    const turns = [];
    for (const client of this.clients.values()) {
      const turn = this.nextTurn(client);
      if (turn) {
        client.quiet = 0;
        turns.push(turn);
        const waiting = client.queue.reduce((n, step) => n + step.left, 0);
        if (client.bank > 0 && waiting > COOP.backlogTicks) {
          client.bank--;
          const extra = this.nextTurn(client);
          if (extra) turns.push(extra);
        }
      } else {
        client.bank = Math.min(COOP.maxBank, client.bank + 1);
        if (++client.quiet > COOP.quietTicks) {
          client.turn = null;
          turns.push({ player: client.player, input: {}, pressed: false });
        }
      }
    }
    tick(this.state, turns);
    for (const { player, kg } of turns) this.clients.get(player.id).swept += kg;
  }

  // JSON of what this browser should see, leaving out whatever it was already told.
  // Most of a snapshot is the same from one beat to the next.
  snapshot(client, options) {
    const { state } = this;
    const { player, known } = client;
    const { colony, ...rest } = client.observe(state, player, { watch: client.watch, ...options });
    colony.packages = state.colony.packages;
    const others = [...this.clients.values()]
      .filter(other => other !== client)
      .map(other => seen(other, this.owner));
    // The browser treats the first player as its own.
    rest.players = [player, ...others];
    const fields = (source, prefix) => {
      const out = [];
      for (const [key, value] of Object.entries(source)) {
        const text = JSON.stringify(value) ?? 'null';
        if (known.get(prefix + key) === text) continue;
        known.set(prefix + key, text);
        out.push(`${JSON.stringify(key)}:${text}`);
      }
      return out;
    };
    // Belt loads replace the last ones, so an unchanged report still has to go out.
    // Robots are only mentioned when they change, so they skip the comparison too.
    const { activeBelts, robots, ...steady } = rest;
    const parts = fields(steady, '');
    if (activeBelts) parts.push(`"activeBelts":[${activeBelts}]`);
    if (robots) parts.push(`"robots":${JSON.stringify(robots)}`);
    parts.push(`"colony":{${fields(colony, 'colony.')}}`);
    return `{${parts}}`;
  }
  broadcast() {
    const { state } = this;
    const changes = encodeChanges(state.world, state.changed, this.sent);
    state.changed.clear();
    const completed = state.completed.splice(0);
    state.credited = 0;
    state.packagesChanged = false;
    for (const client of this.clients.values()) {
      const { ack, events, notice, replies, swept } = client;
      const head = JSON.stringify({ t: 'beat', ack, events, notice, replies, swept, completed });
      const json = `${head.slice(0, -1)},"snapshot":${this.snapshot(client, { now: client.hurry })}}`;
      Object.assign(client, { events: [], notice: null, replies: [], swept: 0, hurry: false });
      const bytes = frame(json, changes);
      if (client.held) client.held.push(bytes);
      else client.send(bytes);
    }
  }

  // Runs several ticks, then tells everyone. Called about twenty times a second.
  beat(ticks) {
    for (let i = 0; i < ticks; i++) this.tick();
    this.broadcast();
  }

  save() {
    // Skins and tags belong to the account, not to this world.
    const players = this.everyone.map(({ skin, dev, tester, emote, ...player }) => player);
    return snapshotState({ ...this.state, players });
  }
}
export const beatMs = (1000 * COOP.beatTicks) / LANDING.hz;
