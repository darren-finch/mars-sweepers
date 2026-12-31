// One co-op world and the contractors in it. The room owns the clock: browsers say
// what their hands are doing, and everything that happens is decided here.
import { COOP } from '../src/data/coop.js';
import { LANDING } from '../src/data/landing.js';
import { TOOLS } from '../src/data/kit.js';
import { encodeChanges, fingerprint, frame } from '../src/net/protocol.js';
import { gzip, snapshotState, snapshotWorld } from '../src/save/pack.js';
import { act, enlist, look, tick } from '../src/sim/commands.js';
import { drive } from '../src/sim/fleet.js';
import { createObserver } from '../src/sim/snapshot.js';

// Everything a browser may ask for. "step" and "visit" are not here: time belongs
// to the room, and jumping to a survey point is a testing tool.
const COMMANDS = new Set(
  (
    'brew bed ride recall slot drive store take select equip unequip moveItem pack drop pickUp upgradeBag ' +
    'advance research upgradeKit project pauseItem recallVehicle ' +
    'build route remove move copy paste configure upgrade link ' +
    'buyRobot upgradeFleet fleetAuto moveCrew wear paint flyHome seen'
  ).split(' '),
);

const number = (value, limit) => (Number.isFinite(value) ? Math.max(-limit, Math.min(limit, value)) : 0);
const HELD = ['jump', 'holdJump', 'hover', 'pound', 'recall', 'interact', 'sweep', 'run'];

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
    jets: !!player.modules?.includes('jets'),
    tool: player.tool,
    suit: player.suit,
    vehicle: player.vehicle,
    vehicleKind: player.vehicleKind,
    sweeping: !!turn?.sweep && player.tool != null && !!TOOLS[player.tool].tank,
    lifted: !!turn?.run,
  };
}

export class Room {
  constructor(code, state, { absent = [], name, owner, bans = [] } = {}) {
    this.code = code;
    this.state = state;
    this.name = name;
    this.owner = owner;
    this.bans = bans;
    this.absent = absent;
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
      const id = event.all ? null : (event.player ?? player?.id);
      for (const client of id == null ? this.clients.values() : [this.clients.get(id)])
        client?.events.push(event);
    }
  }

  announce(text, except) {
    for (const client of this.clients.values()) if (client !== except) client.notice = text;
  }

  // send(frame) delivers bytes to one browser. close(reason) hangs up on it.
  async join({ account, name }, { send, close }) {
    const old = [...this.clients.values()].find(client => client.player.account === account);
    if (old) {
      this.leave(old);
      old.close('You joined from somewhere else.');
    }
    if (this.size >= COOP.players) throw new Error('This world is full. Four contractors is the limit.');
    if (this.banned(account, name)) throw new Error('The host banned you from this world.');
    // Everyone's marks must match this.sent before a copy of the world is taken.
    this.broadcast();

    const { state } = this;
    const index = this.absent.findIndex(p => p.account === account);
    const player =
      index >= 0
        ? this.absent.splice(index, 1)[0]
        : { id: 1 + Math.max(0, ...this.everyone.map(p => p.id)), account };
    player.name = name;
    enlist(state, player);
    const client = {
      player,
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
    if (player.vehicle != null) drive(state, player, null);
    this.clients.delete(player.id);
    state.players.splice(state.players.indexOf(player), 1);
    this.absent.push(player);
    this.say({ kind: 'leave', name: player.name });
  }

  banned(account, name) {
    return this.bans.some(ban => ban.account === account || (!account && ban.name === name));
  }

  say(line) {
    const text = JSON.stringify({ t: 'chat', ...line });
    for (const client of this.clients.values()) client.send(text);
  }

  tell(client, message) {
    client.send(JSON.stringify(message));
  }

  receive(client, message) {
    if (this.clients.get(client.player.id) !== client) return;
    if (message.t === 'input') this.queueInput(client, message);
    else if (message.t === 'command') this.command(client, message);
    else if (message.t === 'chat') this.chat(client, message);
    else if (message.t === 'signal') this.signal(client, message);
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

  signal(client, { to, data }) {
    const other = this.clients.get(to);
    if (!other || other === client || data == null) return;
    this.tell(other, { t: 'signal', from: client.player.id, data });
  }

  moderate(client, type, { id, account, name } = {}) {
    if (client.player.account !== this.owner) throw new Error('Only the host can do that.');
    if (type === 'unban') {
      this.bans = this.bans.filter(ban => ban.account !== account && ban.name !== name);
      return;
    }
    const other = [...this.clients.values()].find(entry => entry.player.id === id);
    if (!other || other === client) throw new Error('Choose another contractor.');
    if (type === 'ban')
      this.bans.push({ account: other.player.account, name: other.player.name });
    this.say({ kind: type, name: other.player.name });
    other.close(type === 'ban' ? 'The host banned you from this world.' : 'The host asked you to leave.');
    this.leave(other);
  }

  queueInput(client, { steps, watch }) {
    if (!Array.isArray(steps)) return;
    client.watch = Number.isInteger(watch) || watch === 'achievements' ? watch : undefined;
    for (const { seq, ticks, input } of steps.slice(0, COOP.maxQueue)) {
      if (!Number.isInteger(seq) || seq <= (client.queue.at(-1)?.seq ?? client.ack.seq)) continue;
      if (!Number.isInteger(ticks) || ticks < 0 || ticks > COOP.maxQueue) continue;
      client.queue.push({ seq, left: ticks, fresh: true, input: cleanInput(input) });
    }
    while (client.queue.reduce((n, step) => n + step.left, 0) > COOP.maxQueue) client.queue.shift();
  }

  command(client, { n, type, args }) {
    let error;
    try {
      if (type === 'kick' || type === 'ban' || type === 'unban') this.moderate(client, type, args);
      else {
        if (!COMMANDS.has(type)) throw new Error('That is not something a contractor can do.');
        act(this.state, { ...args, type, id: client.player.id });
      }
    } catch (failure) {
      // A mistake by the player reads as a sentence. A bug belongs in the log.
      const bug = failure.constructor !== Error;
      if (bug) console.error(`${this.code}: ${type} failed`, failure);
      error = bug ? 'That did not work.' : failure.message;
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
    return snapshotState({ ...this.state, players: this.everyone });
  }
}
export const beatMs = (1000 * COOP.beatTicks) / LANDING.hz;
