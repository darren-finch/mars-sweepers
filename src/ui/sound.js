import {
  BELT_START,
  BLOWER,
  FACTORY_AUDIO,
  LEDGER_CHIRP,
  MACHINE_LAYERS,
  MUSIC,
  RECORDED,
  SOUNDSCAPE,
  SPEECH,
  VOICES,
} from '../data/audio.js';
import { STREAK } from '../data/skill.js';
import { EMOTE_RULES } from '../data/emote-rules.js';
import { createEmoteSound } from './emote-sound.js';
import { createFactoryMix } from './factory-sound.js';
import { createPlaylist, loadPlaylist } from './music.js';
import { createSamples, loadSoundList } from './samples.js';
import { onSettings } from './settings.js';
import { createSoundscape } from './soundscape.js';
import { babble } from './speech.js';
import { createVoices } from './voices.js';

// Short cues are layers of [kind, start Hz, end Hz, seconds, volume, delay].
const CUES = {
  beltStart: BELT_START,
  place: [
    ['noise', 2400, 500, 0.06, 0.5],
    ['triangle', 190, 58, 0.24, 0.6, 0.02],
    ['square', 1250, 900, 0.05, 0.05],
  ],
  rotate: [
    ['noise', 3400, 2600, 0.025, 0.3],
    ['square', 620, 560, 0.035, 0.05],
  ],
  demolish: [
    ['noise', 1700, 180, 0.42, 0.55],
    ['sawtooth', 120, 42, 0.3, 0.24],
    ['noise', 3000, 1200, 0.07, 0.4, 0.09],
  ],
  upgrade: [
    ['triangle', 440, 445, 0.12, 0.25],
    ['triangle', 660, 665, 0.2, 0.25, 0.09],
  ],
  deposit: [
    ['noise', 700, 240, 0.35, 0.3],
    ['sine', 392, 396, 0.3, 0.22, 0.04],
    ['sine', 588, 590, 0.42, 0.18, 0.14],
  ],
  load: [
    ['noise', 800, 300, 0.28, 0.24],
    ['sine', 330, 332, 0.26, 0.16, 0.05],
  ],
  pack: [
    ['noise', 1500, 500, 0.12, 0.22],
    ['triangle', 300, 210, 0.09, 0.22, 0.08],
  ],
  packing: [['noise', 700, 1500, 0.09, 0.4]],
  drop: [['triangle', 170, 85, 0.15, 0.3]],
  pickup: [['triangle', 260, 420, 0.11, 0.24]],
  deny: [['square', 150, 130, 0.11, 0.07]],
  // A capsule leaving a barrel.
  fire: [
    ['noise', 420, 130, 0.22, 0.6],
    ['sine', 150, 52, 0.26, 0.5],
    ['noise', 1300, 3200, 0.5, 0.07, 0.05],
  ],
  // A launcher: a coil dumping its charge, much bigger than a robot's barrel.
  launch: [
    ['sawtooth', 880, 90, 0.2, 0.16],
    ['sine', 170, 40, 0.42, 0.6],
    ['noise', 900, 4200, 0.7, 0.16, 0.04],
  ],
  link: [
    ['triangle', 220, 330, 0.3, 0.2],
    ['sine', 660, 662, 0.16, 0.16, 0.3],
  ],
  // Something huge answering a knock.
  found: [
    ['sine', 98, 98, 1.6, 0.34],
    ['triangle', 294, 295, 0.9, 0.2, 0.25],
    ['triangle', 440, 441, 1.3, 0.2, 0.55],
    ['noise', 500, 160, 0.9, 0.16],
  ],
  online: [
    ['sawtooth', 55, 110, 1.1, 0.12],
    ['triangle', 262, 262, 0.5, 0.2, 0.5],
    ['triangle', 392, 392, 0.5, 0.2, 0.75],
    ['triangle', 523, 524, 1.4, 0.24, 1],
    ['sine', 1047, 1048, 1.2, 0.1, 1.05],
  ],
  ride: [
    ['noise', 300, 2200, 1.4, 0.16, 0.3],
    ['sine', 130, 330, 1.5, 0.2, 0.3],
  ],
  memo: [
    ['noise', 2600, 2200, 0.05, 0.14],
    ['sine', 880, 880, 0.12, 0.12, 0.36],
  ],
  // A tape starting, and the hiss under it.
  log: [
    ['square', 190, 150, 0.05, 0.08],
    ['noise', 3800, 3300, 1.3, 0.06, 0.06],
    ['triangle', 330, 332, 0.5, 0.12, 0.2],
  ],
  liftoff: [
    ['noise', 180, 520, 5.5, 0.55],
    ['sawtooth', 38, 62, 5, 0.18],
    ['noise', 900, 2600, 3.5, 0.12, 1.5],
  ],
  cave: [
    ['noise', 260, 70, 0.7, 0.6],
    ['sine', 84, 38, 0.6, 0.45],
    ['noise', 1500, 380, 0.9, 0.2, 0.1],
  ],
  posted: [
    ['noise', 520, 2600, 0.35, 0.2],
    ['sine', 240, 620, 0.3, 0.16],
  ],
  throw: [
    ['square', 2100, 2500, 0.04, 0.06],
    ['noise', 900, 2200, 0.22, 0.14, 0.1],
  ],
  // The pull cord of the leaf blower: a ratchet, and a motor that thinks about it.
  cord: [
    ['noise', 1900, 3300, 0.12, 0.3],
    ['sawtooth', 62, 118, 0.3, 0.14, 0.12],
  ],
  strike: [
    ['sine', 1900, 240, 0.55, 0.16],
    ['noise', 5200, 700, 0.6, 0.22],
    ['sine', 120, 36, 0.9, 0.5, 0.55],
  ],
  // The story: Ledger starting a line, an old log being typed, and what happens around it.
  ledgerChirp: LEDGER_CHIRP,
  typeLog: [['triangle', 300, 270, 0.03, 0.05]],
  ledgerHello: [
    ['square', 660, 880, 0.09, 0.05],
    ['square', 880, 1320, 0.12, 0.05, 0.1],
  ],
  sweepStroke: [
    ['noise', 2100, 3300, 0.55, 0.22],
    ['noise', 3100, 1700, 0.5, 0.18, 0.75],
  ],
  officeStep: [
    ['sine', 150, 70, 0.07, 0.3],
    ['noise', 1900, 900, 0.04, 0.12],
  ],
  doorOpen: [
    ['noise', 900, 300, 0.12, 0.3],
    ['sawtooth', 82, 118, 1.3, 0.035, 0.1],
    ['noise', 300, 180, 1.6, 0.18, 0.2],
  ],
  clatter: [
    ['noise', 1700, 700, 0.05, 0.4],
    ['triangle', 420, 300, 0.07, 0.3, 0.02],
    ['noise', 1500, 600, 0.04, 0.24, 0.17],
    ['triangle', 380, 290, 0.06, 0.18, 0.18],
    ['noise', 1300, 600, 0.03, 0.14, 0.29],
  ],
  rumble: [
    ['noise', 90, 60, 6.5, 0.8],
    ['sawtooth', 34, 48, 6, 0.1],
  ],
  suitSeal: [
    ['noise', 4200, 1200, 0.5, 0.2],
    ['square', 190, 150, 0.05, 0.12, 0.9],
    ['noise', 700, 500, 0.9, 0.12, 1],
  ],
  hatchOpen: [
    ['noise', 5200, 900, 1.1, 0.24],
    ['sawtooth', 60, 44, 1.2, 0.08, 0.2],
    ['noise', 240, 120, 0.2, 0.5, 1.3],
  ],
  paper: [
    ['noise', 3600, 5200, 0.12, 0.16],
    ['noise', 4600, 3000, 0.2, 0.14, 0.14],
  ],
  menuHover: [['sine', 1480, 1760, 0.05, 0.05]],
  menuPress: [
    ['triangle', 520, 780, 0.08, 0.12],
    ['sine', 1040, 1044, 0.12, 0.08, 0.04],
  ],
  menuBack: [
    ['noise', 1800, 600, 0.12, 0.12],
    ['triangle', 420, 260, 0.1, 0.08],
  ],
  tick: [['noise', 2900, 2500, 0.02, 0.16]],
  tock: [['noise', 2100, 1800, 0.022, 0.14]],
  founding: [
    ['triangle', 262, 262, 2.6, 0.26],
    ['triangle', 330, 330, 2.4, 0.22, 0.35],
    ['triangle', 392, 392, 2.2, 0.22, 0.7],
    ['triangle', 523, 524, 3, 0.26, 1.1],
    ['sine', 1047, 1048, 2.4, 0.1, 1.5],
  ],
  // Goal reached: a rising chord that lands.
  achieved: [
    ['triangle', 523, 525, 0.2, 0.26],
    ['triangle', 659, 661, 0.22, 0.26, 0.09],
    ['triangle', 784, 786, 0.26, 0.27, 0.18],
    ['triangle', 1047, 1049, 0.75, 0.28, 0.28],
    ['sine', 523, 524, 0.8, 0.2, 0.28],
    ['sine', 2093, 2095, 0.5, 0.07, 0.3],
    ['noise', 5200, 7800, 0.3, 0.09, 0.28],
  ],
  // An achievement: four quick steps up and a stamp.
  award: [
    ['triangle', 587, 588, 0.14, 0.24],
    ['triangle', 740, 741, 0.14, 0.24, 0.1],
    ['triangle', 880, 881, 0.14, 0.25, 0.2],
    ['triangle', 1175, 1177, 0.8, 0.27, 0.3],
    ['sine', 294, 294, 0.8, 0.2, 0.3],
    ['noise', 420, 160, 0.12, 0.4, 0.62],
  ],
  // New goal: two radio pips and a rising question, clearly not the same sound.
  assigned: [
    ['noise', 2300, 2500, 0.05, 0.1],
    ['square', 880, 880, 0.07, 0.05, 0.03],
    ['square', 880, 880, 0.07, 0.05, 0.16],
    ['sine', 440, 660, 0.26, 0.26, 0.3],
    ['sine', 660, 988, 0.42, 0.2, 0.42],
  ],
  // A colony level: brass, bells and confetti poppers.
  celebrate: [
    ['noise', 3200, 500, 0.16, 0.55],
    ['noise', 2600, 420, 0.18, 0.45, 0.14],
    ['sawtooth', 392, 393, 0.17, 0.12, 0.08],
    ['sawtooth', 392, 393, 0.17, 0.12, 0.28],
    ['sawtooth', 523, 524, 0.3, 0.13, 0.48],
    ['sawtooth', 659, 660, 0.3, 0.13, 0.78],
    ['sawtooth', 784, 785, 1.5, 0.14, 1.08],
    ['sawtooth', 523, 524, 1.5, 0.1, 1.08],
    ['triangle', 262, 262, 1.6, 0.3, 1.08],
    ['triangle', 1047, 1048, 0.5, 0.2, 1.1],
    ['triangle', 1319, 1320, 0.5, 0.18, 1.28],
    ['triangle', 1568, 1570, 0.6, 0.18, 1.46],
    ['triangle', 2093, 2096, 1.4, 0.18, 1.64],
    ['noise', 6000, 9000, 1.1, 0.12, 1.1],
    ['noise', 3000, 520, 0.16, 0.4, 1.12],
    ['noise', 2700, 480, 0.16, 0.34, 1.62],
    ['noise', 3300, 560, 0.18, 0.3, 2.2],
  ],
};

// Browsers only allow sound after the first click or key press.
export function createSound() {
  let audio, master, effects, wind, score, brush, gusts, pour, blower, noise;
  let volumes, lastMix;
  let musicOn = true,
    phrase = 0,
    nextPhrase = 0;
  const factoryMix = createFactoryMix();
  const listen = createSoundscape();
  const recordings = loadSoundList();
  const songs = loadPlaylist();
  const voices = createVoices();
  let emotes, stage; // What contractors play for each other, and the channel for their songs.
  let dip = 1;
  const running = new Set();
  let samples;
  let playlist;
  let songList = null;
  let songsSettled = false;
  const fallback = new Set();
  songs.then(list => {
    songList = list;
    songsSettled = true;
    attachPlaylist();
  });
  const loops = new Map();

  function channel(output, level) {
    const node = audio.createGain();
    node.gain.value = level;
    node.connect(output);
    return node;
  }

  function noiseSource() {
    if (!noise) {
      const seconds = 2;
      noise = audio.createBuffer(1, audio.sampleRate * seconds, audio.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const source = audio.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    return source;
  }

  // Weather has its own slider. Everything else belongs to the effects one.
  const outdoors = new Set(['breeze', 'storm', 'static', 'iceDrift']);

  // Play a cue's recordings. Returns how much of its code-made version to keep.
  function playRecorded(name, volume = 1, pitch = 1) {
    const cue = samples && RECORDED[name];
    if (!cue) return 1;
    let heard = false;
    for (const [sound, level, delay, rate] of cue.play)
      heard = samples.play(sound, effects, level * volume, { delay, rate: (rate ?? 1) * pitch }) || heard;
    return heard ? cue.keep : 1;
  }

  function play([kind, from, to, seconds, volume, delay = 0]) {
    const start = audio.currentTime + delay,
      end = start + seconds;
    const gain = audio.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    gain.connect(effects);
    let source, pitch;
    if (kind === 'noise') {
      source = noiseSource();
      const filter = audio.createBiquadFilter();
      filter.type = 'bandpass';
      pitch = filter.frequency;
      source.connect(filter).connect(gain);
    } else {
      source = audio.createOscillator();
      source.type = kind;
      pitch = source.frequency;
      source.connect(gain);
    }
    pitch.setValueAtTime(from, start);
    pitch.exponentialRampToValueAtTime(to, end);
    source.start(start);
    source.stop(end + 0.02);
  }

  function cue(name, loudness = 1) {
    if (!audio || loudness < 0.01) return;
    const keep = loudness * playRecorded(name, loudness);
    if (keep)
      for (const [kind, from, to, seconds, volume, delay] of CUES[name] ?? [])
        play([kind, from, to, seconds, volume * keep, delay]);
  }

  function blowerLoop() {
    const output = channel(effects, 0);
    const motor = audio.createOscillator();
    motor.type = 'sawtooth';
    motor.frequency.value = BLOWER.motorHz;
    motor.connect(channel(output, BLOWER.motor));
    const whine = audio.createOscillator();
    whine.type = 'triangle';
    whine.frequency.value = BLOWER.whineHz;
    whine.connect(channel(output, BLOWER.whine));
    const hiss = noiseLoop('bandpass', BLOWER.hissHz, BLOWER.hissQ, output);
    hiss.gain.value = BLOWER.hiss;
    motor.start();
    whine.start();
    return { output, motor, whine, hiss };
  }

  function noiseLoop(type, frequency, q, output) {
    const source = noiseSource();
    const filter = audio.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const gain = audio.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(output);
    source.start();
    return { source, gain: gain.gain, frequency: filter.frequency };
  }
  const ease = (param, value) => param.setTargetAtTime(value, audio.currentTime, 0.06);

  // A common stroke modulates the motor's pitch and the volume of both
  // layers. Distance has a separate gain so it never interrupts the cycle.
  function machineLoop(kind) {
    const v = VOICES[kind];
    const output = channel(effects, 0);
    const stroke = channel(output, 1 - v.depth / 2);
    const motor = audio.createOscillator();
    motor.type = v.wave;
    motor.frequency.value = v.hz;
    motor.connect(channel(stroke, v.motor));
    const hiss = noiseLoop('bandpass', v.hissHz, FACTORY_AUDIO.hissQ, stroke);
    hiss.gain.value = v.hiss;
    const cycle = audio.createOscillator();
    cycle.frequency.value = v.cycles;
    cycle.connect(channel(stroke.gain, v.depth / 2));
    cycle.connect(channel(motor.frequency, v.bend));
    cycle.start();
    motor.start();
    const [sound, volume, rate] = MACHINE_LAYERS[kind] ?? [];
    const layer = sound && samples?.loop(sound, output);
    const level = value => {
      output.gain.setTargetAtTime(value, audio.currentTime, FACTORY_AUDIO.fade);
      layer?.set(value > 0 ? volume : 0, rate);
    };
    return {
      kind,
      level,
      stop() {
        level(0);
        layer?.stop();
        const end = audio.currentTime + 6 * FACTORY_AUDIO.fade;
        for (const source of [motor, cycle, hiss.source]) source.stop(end);
      },
    };
  }

  function updateFactory(mix) {
    if (mix === lastMix) return;
    lastMix = mix;
    for (const [id, loop] of loops) {
      if (mix?.some(s => s.id === id && s.kind === loop.kind)) continue;
      loop.stop();
      loops.delete(id);
    }
    if (!mix) return;
    for (const { id, kind, level } of mix) {
      if (!loops.has(id)) loops.set(id, machineLoop(kind));
      loops.get(id).level(level);
    }
  }

  function note(hz, start, level, attack, sustain, release) {
    const source = audio.createOscillator();
    source.frequency.value = hz;
    const gain = channel(score, 0);
    source.connect(gain);
    const fade = start + attack + sustain;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(level, start + attack);
    gain.gain.setValueAtTime(level, fade);
    gain.gain.linearRampToValueAtTime(0, fade + release);
    source.start(start);
    source.stop(fade + release);
    fallback.add(source);
    source.addEventListener('ended', () => fallback.delete(source));
  }

  function hushFallback() {
    if (!audio) return;
    const now = audio.currentTime;
    for (const source of fallback) {
      try {
        source.stop(now);
      } catch {
        // Already stopped.
      }
    }
    fallback.clear();
    nextPhrase = 0;
    phrase = 0;
  }

  function attachPlaylist() {
    if (!audio || playlist || !songList) return;
    playlist = createPlaylist(audio, score);
    playlist.setList(songList);
    hushFallback();
  }

  // Schedule on the audio clock, not the simulation clock. Recorded tracks
  // play when they are ready; the old drone stays as the fallback.
  function updateMusic(scene) {
    const heard = musicOn && volumes.music && volumes.volume;
    attachPlaylist();
    if (songList) {
      hushFallback();
      if (playlist?.ready) playlist.update(scene, heard);
      return;
    }
    if (!songsSettled) return;
    const now = audio.currentTime;
    if (!heard || now < nextPhrase) return;
    const [chord, tone, delay] = MUSIC.score[phrase];
    const attack = nextPhrase && now < nextPhrase + MUSIC.overlap ? MUSIC.overlap : MUSIC.toneAttack;
    const pad = (hz, level) => note(hz, now, level, attack, MUSIC.phrase - attack, MUSIC.overlap);
    pad(MUSIC.drone, MUSIC.droneLevel);
    for (const hz of chord) pad(hz, MUSIC.padLevel);
    // Slow beating on the upper voice gives the sustained chord some movement.
    pad(chord.at(-1) + MUSIC.detune, MUSIC.padLevel);
    note(tone, now + delay, MUSIC.toneLevel, MUSIC.toneAttack, 0, MUSIC.toneLength);
    note(
      tone,
      now + delay + MUSIC.echoDelay,
      MUSIC.toneLevel * MUSIC.echoLevel,
      MUSIC.toneAttack,
      0,
      MUSIC.toneLength,
    );
    phrase = (phrase + 1) % MUSIC.score.length;
    nextPhrase = now + MUSIC.phrase;
  }

  function applyVolumes() {
    if (!audio || !volumes) return;
    // Loudness is not linear, so square the slider.
    ease(master.gain, (volumes.volume / 100) ** 2);
    ease(effects.gain, (volumes.effects / 100) ** 2);
    ease(wind.gain, (volumes.wind / 100) ** 2);
    const music = (volumes.music / 100) ** 2;
    score.gain.setTargetAtTime(musicOn ? music * dip : 0, audio.currentTime, MUSIC.fade);
    ease(stage.gain, music * EMOTE_RULES.musicLevel);
  }
  function enable() {
    if (!window.AudioContext) return;
    if (!audio) {
      audio = new AudioContext();
      master = channel(audio.destination, 0);
      effects = channel(master, 0);
      wind = channel(master, 0);
      score = channel(master, 0);
      stage = channel(master, 0);
      emotes = createEmoteSound({
        audio,
        music: stage,
        effects,
        play: (name, volume, rate) => samples?.play(name, effects, volume, { rate }),
        say: (name, volume) => voices.sound(audio, effects, name, volume),
      });
      brush = noiseLoop('bandpass', 2600, 0.8, effects);
      gusts = noiseLoop('lowpass', 260, 1, wind);
      pour = noiseLoop('bandpass', 900, 0.7, effects);
      blower = blowerLoop();
      applyVolumes();
      recordings.then(list => (samples = createSamples(audio, list)));
      attachPlaylist();
      updateMusic('title');
    }
    if (audio.state !== 'running') audio.resume();
  }
  addEventListener('pointerdown', enable);
  // A touch may only grant audio playback once the tap completes.
  addEventListener('click', enable);
  addEventListener('keydown', enable);
  onSettings(values => {
    volumes = values;
    applyVolumes();
  });

  function updateSoundscape(scene) {
    // The title screen has no scene, so anything still running fades out.
    const { hits, loops: wanted } = scene ? listen(scene) : { hits: [], loops: {} };
    if (!samples) return {};
    for (const { name, volume } of hits) playRecorded(name, volume);
    if (scene?.playing && lastMix?.length)
      wanted.works = { volume: (SOUNDSCAPE.works * lastMix.length) / FACTORY_AUDIO.limit, rate: 1 };
    for (const name in wanted) running.add(name);
    const heard = {};
    for (const name of running) {
      const { volume = 0, rate } = wanted[name] ?? {};
      heard[name] = samples.shared(name, outdoors.has(name) ? wind : effects).set(volume, rate) && volume > 0;
    }
    return heard;
  }

  return {
    // Called every frame. Silence is also a state: the loops fade out when paused.
    update({
      playing,
      music = playing,
      musicScene = playing ? 'play' : 'off',
      state,
      sweeping = false,
      lifted = false,
      blowing = false,
      storm = false,
      time = 0,
      pouring = 0,
    }) {
      if (musicOn !== music) {
        musicOn = music;
        applyVolumes();
      }
      if (!audio) return;
      updateMusic(music ? musicScene : 'off');
      const loudest = emotes.update(playing ? state : null, volumes.emoteMusic);
      const room = 1 - (1 - EMOTE_RULES.musicDip) * loudest;
      if (Math.abs(room - dip) > 0.02) {
        dip = room;
        applyVolumes();
      }
      updateFactory(playing && state && volumes.volume && volumes.effects ? factoryMix(state) : null);
      const scene = state && { state, playing, sweeping: sweeping || blowing, lifted, storm, time };
      const heard = updateSoundscape(scene);
      // Dust rushes into the intake, rising in pitch as the hold completes.
      ease(pour.gain, playing && pouring ? 0.2 + 0.25 * pouring : 0);
      ease(pour.frequency, 600 + 900 * pouring);
      const stroke = 0.75 + 0.25 * Math.sin(time * 15);
      const brushing = ['bristles', 'broom', 'vacuum', 'flame'].some(name => heard[name]);
      const under = brushing ? SOUNDSCAPE.brushKept : 1;
      ease(brush.gain, playing && sweeping && !blowing ? 0.22 * stroke * under : 0);
      ease(brush.frequency, 2300 + 500 * stroke);
      if (blower) {
        const spin = 0.92 + 0.08 * Math.sin(time * 28);
        ease(blower.output.gain, playing && blowing ? 1 : 0);
        blower.motor.frequency.setTargetAtTime(BLOWER.motorHz * spin, audio.currentTime, 0.05);
        blower.whine.frequency.setTargetAtTime(BLOWER.whineHz * spin, audio.currentTime, 0.05);
        blower.hiss.frequency.setTargetAtTime(BLOWER.hissHz * spin, audio.currentTime, 0.05);
      }
      const gust = 0.7 + 0.3 * Math.sin(time * 0.37) * Math.sin(time * 0.83);
      const calmer = heard.breeze ? SOUNDSCAPE.gustsKept : 1;
      ease(gusts.gain, playing ? gust * (storm ? 0.9 : 0.24) * calmer : 0);
      ease(gusts.frequency, storm ? 520 : 260);
    },
    cue,
    // The songs being danced to, for tests.
    get dances() {
      return emotes?.songs ?? [];
    },
    // Somebody says a line. Returns how long the recording lasts, and a way to cut it
    // short. Without a recording the line is made up in code, and lasts 0.
    speak(line, { nonsense = true } = {}) {
      const silent = { seconds: 0, stop() {} };
      if (!audio) return silent;
      const recorded = voices.say(audio, effects, line);
      if (recorded) return recorded;
      if (line.who === 'ledger') cue(line.greeted ? 'ledgerHello' : 'ledgerChirp');
      else if (SPEECH.voices[line.who] && nonsense)
        return { seconds: 0, stop: babble(audio, effects, line.text, line.who) };
      return silent;
    },
    // Capsules fired nearby. A busy fleet plays the two closest, not all of them.
    shots(shots, { world, players: [{ p }] }) {
      shots
        .map(({ from, by }) => ({
          name: by == null ? 'fire' : 'launch',
          metres: Math.hypot(p[0] - from[0], p[1] - from[1], p[2] - from[2]) * world.radius,
        }))
        .sort((a, b) => a.metres - b.metres)
        .slice(0, 2)
        .forEach(({ name, metres }) => cue(name, 0.8 * Math.max(0, 1 - metres / SOUNDSCAPE.fireRange) ** 2));
    },
    // `step` is how many regions have been finished in a row. Each one chimes higher.
    chime(step = 0) {
      if (!audio) return;
      const higher = 2 ** (STREAK.steps[Math.min(step, STREAK.steps.length - 1)] / 12);
      const keep = playRecorded('region', 1, higher);
      const note = audio.createOscillator(),
        gain = audio.createGain(),
        now = audio.currentTime;
      note.frequency.setValueAtTime(660 * higher, now);
      note.frequency.setValueAtTime(990 * higher, now + 0.095);
      gain.gain.setValueAtTime(0.13 * keep, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.75);
      note.connect(gain).connect(effects);
      note.start();
      note.stop(now + 0.76);
    },
  };
}
