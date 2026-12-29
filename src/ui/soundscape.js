// Decides what should be heard from what the player is doing and where they are.
// It only looks at the state the page already has, and names sounds and levels.
// Nothing here touches the audio system, so it can be tested without one.
import { ENGINES, LOCAL_SOUND, SOUNDSCAPE as MIX, SWEEP_SOUND } from '../data/audio.js';
import { HALL } from '../data/scenery.js';
import { regionAt } from '../world/grid.js';
import { bareHeight, heightAt } from '../world/surface.js';

const ACTIONS = ['bomb', 'pulse', 'recall'];

// What is underfoot: deep dust, frost, or the bare ground.
export function surfaceAt(world, p) {
  const id = regionAt(world, ...p);
  if (heightAt(world, id, p) - bareHeight(world, id, p) < MIX.shallow) return 'groundStep';
  return world.biome[id] === 5 ? 'iceStep' : 'dustStep';
}

export function createSoundscape() {
  let last, travelled, peak, speed, readyAt, falling, nextHit;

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

    // A new planet, a visit or a recall moves the player without any footsteps.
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
        if (travelled > MIX.stride + MIX.reach * speed) {
          travelled = 0;
          hits.push({ name: surfaceAt(world, p), volume: Math.min(1, 0.55 + speed * 0.06) });
        }
      } else {
        travelled = peak = 0;
        const kind = state.kit.kind;
        const { rate, volume, top } = ENGINES[kind] ?? ENGINES.scuttle;
        const pace = Math.min(1, speed / top);
        loop('engine', volume * (0.55 + 0.45 * pace), rate * (0.82 + 0.5 * pace));
        loop('gravel', MIX.gravel * pace, 0.8 + 0.35 * pace);
        if (!lifted && pace > 0.05) loop('broom', MIX.vehicleBrush, 0.8);
      }

      const brush = sweeping && vehicle == null && SWEEP_SOUND[player.tool];
      if (brush) {
        if (brush.loop) loop(brush.loop, brush.volume, brush.rate);
        if (brush.hit && time >= nextHit) {
          hits.push({ name: brush.hit, volume: brush.hitVolume });
          nextHit = time + brush.every * (0.8 + 0.4 * ((Math.sin(time * 91.7) + 1) / 2));
        }
      }
      if (player.modules?.includes('drone')) loop('drone', MIX.drone);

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
