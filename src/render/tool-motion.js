// The parts of a tool that move by themselves: fans, rings, needles, flames and lids. Every
// moving part is made in hand-tools.js with `part`, and comes off the rest before that is
// joined into one mesh. The same movement is seen in first person and on the crew.
import * as T from 'three';
import { calm } from '../core/util.js';
import { KIT } from '../data/kit.js';
import { LANDING } from '../data/landing.js';
import { WORKS } from '../data/motion.js';
import { batchModel, WHITE } from './models.js';
import { M_ } from './renderer.js';
import { clamp, mix, smooth } from './springs.js';

const { abs, exp, max, min, PI, sin } = Math;
const TAU = 2 * PI;
const isHaze = part => part.material?.blending === T.AdditiveBlending;

// How brightly a lamp burns, in steps, so that every tool shares the same few materials.
const STEPS = 8;
const DULL = 0x59626d;
const shift = new T.Vector3();
const shades = new T.Color(),
  dull = new T.Color();
function lampsOf(material) {
  const glow = material.emissive.getHex();
  return Array.from({ length: STEPS + 1 }, (_, n) => {
    const share = n / STEPS;
    const color = shades
      .setHex(WHITE)
      .lerp(dull.setHex(DULL), 1 - min(1, share * 2))
      .getHex();
    const emissiveIntensity = material.emissiveIntensity * 1.7 * share;
    return M_(color, { emissive: glow, emissiveIntensity });
  });
}

// Takes the moving parts off a tool. Call it before the rest is batched, and `put` after.
// Returns null for a tool where nothing moves.
export function takeApart(tool) {
  if (!tool.moving) return null;
  const box = new T.Box3();
  const parts = [];
  tool.updateMatrixWorld(true);
  for (const [name, group] of tool.moving) {
    const { pivot, lit } = group.userData;
    const base = group.matrixWorld.clone().multiply(new T.Matrix4().makeTranslation(...pivot));
    parts.push({ name, group, base, lit });
  }
  for (const { group } of parts) {
    const { pivot } = group.userData;
    if (!group.children.some(isHaze)) {
      box.setFromObject(group);
      tool.lowest = min(tool.lowest ?? 0, box.min.y);
    }
    group.removeFromParent();
    for (const child of group.children) child.position.sub(shift.fromArray(pivot));
    batchModel(group);
  }
  return parts;
}

// `head` is where a bent neck has taken the head of a floor tool.
export function putBack(tool, id, parts, head) {
  const moving = {};
  for (const { name, group, base, lit } of parts) {
    const holder = new T.Group();
    holder.matrixAutoUpdate = false;
    if (head) holder.matrix.copy(head);
    holder.matrix.multiply(base);
    holder.add(group);
    tool.add(holder);
    const lamps = lit ? group.children.filter(part => part.isMesh) : [];
    for (const lamp of lamps) lamp.userData.levels = lampsOf(lamp.material);
    // Flames wait for somebody to light them.
    if (group.children.some(isHaze)) group.visible = false;
    moving[name] = { group, lamps };
  }
  tool.works = createWorks(id, moving);
}
export const castsShadow = part => part.isMesh && !isHaze(part);

/* ---------- What each one does ---------- */

const COOLS = { 21: 'bomb', 22: 'pulse', 25: 'strike' };
const bump = (t, from, top, end) => smooth(from, top, t) * (1 - smooth(top, end, t));

// `s` is what the tool is up to: seconds it has been out (`drawn`), at work (`worked`) and
// since it last went off (`fired`), `busy` from 0 to 1, and whether it is recharging.
const MOVES = {
  coils({ glow }, s, count = 4) {
    for (let k = 0; k < count; k++) {
      const wave = 0.5 + 0.5 * sin(TAU * (s.time * WORKS.coils - k / count));
      glow(`coil${k}`, mix(0.5, 0.12 + 1.1 * wave ** 2, s.busy));
    }
  },
  flames({ part, show }, s, names) {
    names.forEach((name, k) => {
      const flicker = 0.82 + 0.13 * sin(s.time * 47 + k * 2.1) + 0.1 * sin(s.time * 71 + k);
      show(name, s.busy > 0.03);
      part(name).scale.set(s.busy, s.busy, s.busy * flicker);
    });
  },
  // The heads on a pole.
  5: ({ part }, s) =>
    [0, 1].forEach(k => (part(`set${k}`).rotation.x = s.busy * 0.13 * sin(s.time * 19 + k * PI))),
  6: ({ part }, s) => (part('roller').rotation.x = -s.turned * 0.8),
  10: ({ part }, s) =>
    [0, 1].forEach(k => (part(`set${k}`).position.y = s.busy * 0.04 * abs(sin(s.time * 17 + (k * PI) / 2)))),
  13({ glow }, s) {
    for (let k = 0; k < 3; k++)
      glow(`lamps${k}`, mix(0.5, 0.15 + max(0, sin(TAU * (s.time * WORKS.coils - k / 3))), s.busy));
  },
  18(tools, s) {
    MOVES[13](tools, s);
    for (let k = 0; tools.has(`flame${k}`); k++) {
      const flicker = 0.8 + 0.25 * sin(s.time * 39 + k * 2.4) + 0.12 * sin(s.time * 67 + k);
      tools.show(`flame${k}`, s.busy > 0.03);
      tools.part(`flame${k}`).scale.set(s.busy, s.busy * flicker, s.busy);
    }
  },
  // Vacs and wands.
  11: ({ part }, s) => (part('jaw').rotation.z = s.turned * 0.4),
  12: (tools, s) => MOVES.coils(tools, s),
  14: (tools, s) => MOVES.coils(tools, s),
  15: (tools, s) => MOVES.coils(tools, s),
  19: (tools, s) => MOVES.coils(tools, s),
  16(tools, s) {
    MOVES.coils(tools, s);
    MOVES.flames(tools, s, ['flame']);
  },
  17(tools, s) {
    const { part } = tools;
    // At rest the needle drops back. At work it shakes against the end of the scale.
    const shake = 0.07 * sin(s.time * 53) + 0.05 * sin(s.time * 31);
    part('needle').rotation.z = mix(2.1, shake, s.busy);
    part('valve').rotation.z = -s.busy * 5;
  },
  20({ part, has }, s) {
    // It never starts on the first pull.
    const { first, every, pulls } = WORKS.cord;
    let out = 0;
    for (let k = 0; k < pulls; k++) {
      const at = first + k * every;
      out = max(out, bump(s.drawn, at, at + every * 0.35, at + every * 0.85));
    }
    part('cord').scale.setScalar(1 + 2.2 * out);
    part('pull')
      .position.fromArray(PULLED)
      .multiplyScalar(2.2 * out);
    const last = first + pulls * every;
    const holds = s.drawn > first - 0.25 && s.drawn < last ? 1 : 0;
    if (has('cordArm')) reach(part('cordArm'), part('pull'), [-0.035, 0, 0], holds, s);
    const caught = smooth(first + (pulls - 1) * every, first + pulls * every, s.drawn);
    const cough = 0.35 * out * (1 - caught);
    s.engine = mix(cough, mix(WORKS.idle, 1, s.busy), caught);
    part('fan').rotation.x = s.ran;
  },
  21({ part, glow, has }, s) {
    // The pin comes out to the side, and the bomb goes. Another is brought up from the belt.
    const { pin, gone, back } = WORKS.bomb;
    const out = smooth(pin * 0.5, pin, s.fired) * (1 - smooth(gone, gone + 0.05, s.fired));
    part('pin').position.x = -0.2 * out;
    const holds = s.fired < gone ? 1 : 0;
    if (has('pinArm')) reach(part('pinArm'), part('pin'), [-0.125, -0.012, 0], holds, s);
    glow('ports', s.fired < gone ? 1 : s.ready ? 0.45 + 0.25 * sin(s.time * 2.6) : 0.05);
    s.away = s.fired > gone && s.fired < back ? 1 : 0;
    const wind = bump(s.fired, 0, pin, gone);
    const thrown = smooth(pin, gone + 0.12, s.fired) * (1 - smooth(back, back + 0.4, s.fired));
    s.hand.z = 0.12 * wind - 0.3 * thrown;
    s.hand.y = 0.1 * wind - 0.8 * thrown;
    s.hand.tip = 0.5 * wind - 0.2 * thrown;
  },
  22({ glow }, s) {
    // The rings fill from the back. Then all of it leaves at once.
    for (let k = 0; k < 4; k++) {
      const full = clamp(s.charge * 4 - (3 - k), 0, 1);
      const rest = s.ready ? 0.3 : 0.06;
      const shake = s.charge > 0.8 ? 0.15 * sin(s.time * 60) : 0;
      glow(`coil${k}`, s.fired < 0.18 ? 1 : max(rest, full + full * shake));
    }
    const kick = s.fired < 1 ? exp(-s.fired * 7) : 0;
    s.hand.z = 0.16 * kick + 0.012 * s.charge * sin(s.time * 61);
    s.hand.y = 0.05 * kick;
    s.hand.tip = 0.34 * kick;
  },
  24({ part }, s) {
    // It is lifted up to be read, and lowered again to walk.
    const read = smooth(0.15, 0.7, s.drawn) * (1 - 0.75 * s.walking);
    s.hand.y = 0.1 * read;
    s.hand.x = -0.07 * read;
    s.hand.tip = 0.06 * read;
    part('aerial').position.y = -0.066 * (1 - smooth(0.5, 0.95, s.drawn));
    for (let k = 0; k < 6; k++)
      part(`bar${k}`).scale.y =
        0.72 + 0.2 * sin(s.time * (0.7 + 0.13 * k) + k * 2.3) + 0.08 * sin(s.time * 2.9 + k);
    // The line is drawn again and again, and always goes up.
    const since = s.time % WORKS.trend;
    part('trend').scale.x = calm ? 1 : max(0.02, smooth(0, WORKS.trend * 0.6, since));
  },
  26({ part }, s) {
    // Lifted to be looked at, like the monitor, with a thumb on each stick.
    const read = smooth(0.15, 0.7, s.drawn) * (1 - 0.75 * s.walking);
    s.hand.y = 0.1 * read;
    s.hand.x = -0.07 * read;
    s.hand.tip = 0.06 * read;
    part('aerial').position.y = -0.07 * (1 - smooth(0.5, 0.95, s.drawn));
    part('stickL').rotation.set(0.3 * sin(s.time * 1.3) * read, 0.3 * sin(s.time * 0.9) * read, 0);
    part('stickR').rotation.set(0.25 * sin(s.time * 0.8 + 2) * read, 0.3 * sin(s.time * 1.1 + 1) * read, 0);
    for (let k = 0; k < 4; k++)
      part(`robot${k}`).position.set(
        0.008 * sin(s.time * (0.6 + 0.1 * k) + k * 2),
        0.007 * sin(s.time * (0.5 + 0.13 * k) + k),
        0,
      );
  },
  25({ part }, s) {
    const open = smooth(0.35, 1, s.drawn);
    part('wingL').rotation.z = -2.2 * (1 - open);
    part('wingR').rotation.z = 2.2 * (1 - open);
    // The dish looks about for the satellite, and holds still once it is told where.
    const sure = bump(s.fired, 0, 0.3, 2.6);
    const look = open * (1 - sure);
    part('dish').rotation.set(0.16 * look * sin(s.time * 0.9), 0.3 * look * sin(s.time * 0.63), s.time * 0.5);
    // A thumb flips the lid, then the switch under it.
    const lid = bump(s.fired, 0, 0.12, 1.9);
    part('lid').rotation.x = -1.9 * lid;
    part('toggle').rotation.x = -0.7 * bump(s.fired, 0.12, 0.2, 2);
    const press = bump(s.fired, 0.1, 0.18, 0.5);
    s.hand.y = -0.02 * press;
    s.hand.tip = 0.05 * press;
  },
};
// From where the cord leaves the engine to the handle on its end.
const PULLED = [-0.015, 0.11, 0.092];

// The left arm comes in from below to hold on to something, and leaves the same way.
function reach(arm, held, at, wanted, s) {
  s.grasp = calm ? wanted : s.grasp + (wanted - s.grasp) * (1 - exp(-s.dt * 24));
  const gone = 1 - s.grasp;
  arm.visible = gone < 0.98;
  arm.position.fromArray(held.userData.pivot).add(held.position).add(shift.fromArray(at));
  arm.position.x -= 0.35 * gone;
  arm.position.y -= 0.6 * gone;
  arm.position.z += 0.25 * gone;
}

export function createWorks(id, moving) {
  const s = {
    time: 0,
    drawn: 0,
    worked: 0,
    fired: 1e3,
    busy: 0,
    turned: 0, // Radians, for anything that runs only at work.
    engine: 0, // For a motor that also turns over, and how far it has gone.
    ran: 0,
    charge: 0,
    walking: 0,
    ready: true,
    away: 0,
    grasp: 0, // How far the left arm has come in to help.
    dt: 0,
    hand: { x: 0, y: 0, z: 0, tip: 0 },
  };
  let before = -Infinity,
    wait = 0,
    was = false;
  const tools = {
    part: name => moving[name]?.group,
    has: name => !!moving[name],
    show: (name, on) => (moving[name].group.visible = on),
    glow(name, share) {
      const level = clamp(Math.round(share * STEPS), 0, STEPS);
      for (const lamp of moving[name].lamps) lamp.material = lamp.userData.levels[level];
    },
  };
  const move = MOVES[id];

  // Once for each picture that it is in. `time` is the world's clock. Somebody else's
  // cooldowns are not sent, so theirs are guessed from what they are seen to do.
  function tick(player, working, time, walking = 0) {
    const now = performance.now() / 1000;
    const fresh = now - before > WORKS.late;
    const dt = fresh ? 0 : min(0.1, now - before);
    before = now;
    s.dt = dt;
    if (fresh) s.drawn = s.grasp = s.busy = s.engine = s.worked = wait = 0;
    s.time = calm ? 0 : now % 3600;
    s.drawn = calm ? 1e3 : s.drawn + dt;
    s.fired += dt;
    s.busy += ((working ? 1 : 0) - s.busy) * (calm ? 1 : 1 - exp(-dt * WORKS.blend));
    s.walking += (walking - s.walking) * (1 - exp(-dt * 6));
    s.turned += s.busy * dt * WORKS.spin;
    s.ran += s.engine * dt * WORKS.fan;
    s.worked = working ? s.worked + dt : 0;
    const action = COOLS[id];
    if (action) {
      const length = KIT.cooldown[action];
      const told = player.readyAt;
      const left = told ? max(0, (told[action] ?? 0) / LANDING.hz - time) : max(0, wait - dt);
      const full = id === 22 ? s.worked >= KIT.pulseCharge : working && !was;
      const went = told ? left > wait + 0.5 && !fresh : left <= 0 && full;
      if (went) s.fired = 0;
      wait = went && !told ? length : left;
      s.ready = wait <= 0;
      const held = told ? (player.charge ?? 0) / LANDING.hz : s.ready ? s.worked : 0;
      s.charge = id === 22 ? clamp(held / KIT.pulseCharge, 0, 1) : 0;
      if (went) s.worked = 0;
    }
    was = working;
    move?.(tools, s);
    if (calm) Object.assign(s.hand, { x: 0, y: 0, z: 0, tip: 0 });
    return s;
  }
  // A bomb on the ground, from just thrown to just about to go off.
  function fuse(lit) {
    moving.pin.group.visible = false;
    tools.glow('ports', lit && sin(40 * lit ** 2) > -0.2 ? 1 : 0.1);
  }
  return { tick, fuse, hand: s.hand };
}
