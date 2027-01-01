// Decides what should be heard from what the player is doing and where they are.
// It only looks at the state the page already has, and names sounds and levels.
// Nothing here touches the audio system, so it can be tested without one.
import { ENGINES, LOCAL_SOUND, SOUNDSCAPE as MIX, SWEEP_SOUND } from '../data/audio.js';
import { WORKS } from '../data/motion.js';
import { FLOW } from '../data/skill.js';
import { HALL } from '../data/scenery.js';
import { regionAt } from '../world/grid.js';
import { bareHeight, heightAt } from '../world/surface.js';
import { LANDING } from '../data/landing.js';
import { robotSpot } from '../sim/robot-motion.js';

// A bomb goes off a moment after it is thrown, so the blast is an event of its own.
const ACTIONS = ['pulse', 'grapple'];

// What is underfoot: deep dust, frost, or the bare ground.
export function surfaceAt(world, p) {
  const id = regionAt(world, ...p);
  if (heightAt(world, id, p) - bareHeight(world, id, p) < MIX.shallow) return 'groundStep';
  return world.biome[id] === 5 ? 'iceStep' : 'dustStep';
}

// The closest robot at work, looked up a few times a second.
function nearestRobot({ world, nearRobots, colony }, p) {
  let found = null,
    metres = Infinity;
  for (const robot of nearRobots?.values() ?? []) {
    if (robot.job.type !== 'sweep' && robot.job.type !== 'drive') continue;
    const q = robotSpot(world, robot, colony.playTicks ?? colony.time * LANDING.hz);
    const away = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) * world.radius;
    if (away < metres) [found, metres] = [robot, away];
  }
  return found && { robot: found, metres };
}

export function createSoundscape() {
  let cord = null; // The leaf blower: when it was taken in hand, and how often it was pulled.
  let last, travelled, peak, speed, readyAt, falling, nextHit;
  let robot = null,
    nextLook = 0,
    nextChirp = 0;

  return function listen({ state, playing, sweeping, lifted = false, storm, time }) {
    const hits = [];
    const loops = {};
    const { world } = state;
    const [player] = state.players;
    const { p, altitude, vehicle } = player;
    const radius = world.radius;
    const loop = (name, volume, rate = 1) => {
      // Two reasons for one loop: keep the louder.
      if (!loops[name] || loops[name].volume < volume) loops[name] = { volume, rate };
    };

    // A new planet, a visit or a pod moves the player without any footsteps.
    const moved =
      last?.world === world ? Math.hypot(p[0] - last.p[0], p[1] - last.p[1], p[2] - last.p[2]) * radius : 0;
    const elapsed = last?.world === world ? time - last.time : 0;
    const jumped = moved > MIX.jump;
    if (last?.world !== world) {
      [travelled, peak, speed, falling, nextHit] = [0, 0, 0, false, 0];
      readyAt = { ...player.readyAt };
    }
    if (elapsed > 0) speed += ((jumped ? 0 : moved / elapsed) - speed) * Math.min(1, elapsed * MIX.settle);

    if (playing) {
      for (const action of ACTIONS)
        if ((player.readyAt?.[action] ?? 0) > (readyAt[action] ?? 0)) hits.push({ name: action });
      // The boom belongs to the landing, not to the start of the dive.
      if ((player.readyAt?.pound ?? 0) > (readyAt.pound ?? 0)) falling = true;
      readyAt = { ...player.readyAt };

      if (vehicle == null) {
        if (altitude > 0) peak = Math.max(peak, altitude);
        else if (peak > 0) {
          if (falling) hits.push({ name: 'pound' });
          else if (peak > MIX.drop) hits.push({ name: 'landing', volume: Math.min(1, peak / 3) });
          peak = travelled = 0;
          falling = false;
        }
        if (!altitude && !jumped) travelled += moved;
        const gliding = !altitude && player.glide > 0.4;
        if (gliding) {
          travelled = 0;
          loop('gravel', MIX.skates * player.glide, 1.7);
        }
        if (travelled > MIX.stride + MIX.reach * speed) {
          travelled = 0;
          hits.push({ name: surfaceAt(world, p), volume: Math.min(1, 0.55 + speed * 0.06) });
        }
      } else {
        travelled = peak = 0;
        const kind = state.kit.kind;
        const { rate, volume, top, gravel = 1 } = ENGINES[kind] ?? ENGINES.scuttle;
        const pace = Math.min(1, speed / top);
        loop('engine', volume * (0.55 + 0.45 * pace), rate * (0.82 + 0.5 * pace));
        if (gravel) loop('gravel', MIX.gravel * gravel * pace, 0.8 + 0.35 * pace);
        if (!lifted && pace > 0.05) loop('broom', MIX.vehicleBrush, 0.8);
      }

      if (vehicle != null || player.tool !== 20) cord = null;
      else {
        cord ??= { from: time, pulled: 0 };
        const { first, every, pulls } = WORKS.cord;
        if (cord.pulled < pulls && time >= cord.from + first + cord.pulled * every) {
          cord.pulled++;
          hits.push({ name: 'cord', volume: 0.5 + cord.pulled / (2 * pulls) });
        }
      }

      const brush = sweeping && vehicle == null && SWEEP_SOUND[player.tool];
      if (brush) {
        // The brush sings a little higher and louder as flow builds.
        const flow = Math.max(0, (player.flow ?? 0) - FLOW.shown) / (1 - FLOW.shown);
        if (brush.loop)
          loop(brush.loop, brush.volume * (1 + FLOW.louder * flow), brush.rate * (1 + FLOW.higher * flow));
        if (brush.hit && time >= nextHit) {
          hits.push({ name: brush.hit, volume: brush.hitVolume });
          nextHit = time + brush.every * (0.8 + 0.4 * ((Math.sin(time * 91.7) + 1) / 2));
        }
      }
      if (player.burning)
        loop('flame', player.hovering ? MIX.hover : MIX.jets, player.hovering ? 1.15 : 0.82);
      if (player.modules?.includes('drone')) loop('drone', MIX.drone);

      if (time >= nextLook || time < nextLook - 1) {
        nextLook = time + 0.25;
        robot = nearestRobot(state, p);
      }
      if (robot) {
        const { kind, job } = robot.robot;
        const near = Math.max(0, 1 - robot.metres / MIX.robotRange) ** 2;
        const big = kind === 'crumb' ? 0 : 1;
        if (job.type === 'sweep') loop('broom', MIX.robotBrush * (1 + big) * near, big ? 0.62 : 1.15);
        if (big) loop('drone', MIX.robotBrush * near, 0.6);
        if (robot.metres < MIX.chirpRange && (time >= nextChirp || time < nextChirp - 60)) {
          nextChirp = time + MIX.chirpEvery * (0.6 + 0.8 * Math.abs(Math.sin(time * 37.1)));
          hits.push({ name: big ? 'chug' : 'chirp', volume: 1 - robot.metres / MIX.chirpRange });
        }
      }

      // Landfall stands on +Z. Inside, the wind drops and the hall hums.
      const indoors = p[2] > 0 && Math.hypot(p[0], p[1]) * radius < HALL && altitude < 4;
      if (indoors) loop('room', MIX.room);
      loop('breeze', MIX.breeze * (indoors ? MIX.muffled : 1));
      if (storm) loop('storm', MIX.storm * (indoors ? MIX.muffled : 1));
      const event = state.colony.localWeather;
      if (event) {
        const away = Math.hypot(p[0] - event.p[0], p[1] - event.p[1], p[2] - event.p[2]) * radius;
        const near = Math.max(0, 1 - away / MIX.weatherRange) ** 2;
        for (const [name, volume, rate] of LOCAL_SOUND[event.biome] ?? []) loop(name, volume * near, rate);
      }
    }
    last = { world, p: [...p], time };
    return { hits, loops };
  };
}
