import { onSettings } from './settings.js';

// Short cues are layers of [kind, start Hz, end Hz, seconds, volume, delay].
const CUES = {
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
  drop: [['triangle', 170, 85, 0.15, 0.3]],
  pickup: [['triangle', 260, 420, 0.11, 0.24]],
  deny: [['square', 150, 130, 0.11, 0.07]],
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

// Bristles, wind and chimes, all synthesised. Browsers only allow sound after the
// first click or key press, so nothing is created until then.
export function createSound() {
  let audio, master, effects, wind, brush, gusts, pour, noise;
  let volumes;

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
    return { gain: gain.gain, frequency: filter.frequency };
  }
  const ease = (param, value) => param.setTargetAtTime(value, audio.currentTime, 0.06);

  function applyVolumes() {
    if (!audio || !volumes) return;
    // Loudness is not linear, so square the slider.
    ease(master.gain, (volumes.volume / 100) ** 2);
    ease(effects.gain, (volumes.effects / 100) ** 2);
    ease(wind.gain, (volumes.wind / 100) ** 2);
  }
  function enable() {
    if (!window.AudioContext) return;
    if (!audio) {
      audio = new AudioContext();
      master = audio.createGain();
      master.connect(audio.destination);
      effects = audio.createGain();
      effects.connect(master);
      wind = audio.createGain();
      wind.connect(master);
      brush = noiseLoop('bandpass', 2600, 0.8, effects);
      gusts = noiseLoop('lowpass', 260, 1, wind);
      pour = noiseLoop('bandpass', 900, 0.7, effects);
      applyVolumes();
    }
    audio.resume();
  }
  addEventListener('pointerdown', enable);
  addEventListener('keydown', enable);
  onSettings(values => {
    volumes = values;
    applyVolumes();
  });

  return {
    // Called every frame. Silence is also a state: the loops fade out when paused.
    update({ playing, sweeping = false, storm = false, time = 0, pouring = 0 }) {
      if (!audio) return;
      // Dust rushes into the intake, rising in pitch as the hold completes.
      ease(pour.gain, playing && pouring ? 0.2 + 0.25 * pouring : 0);
      ease(pour.frequency, 600 + 900 * pouring);
      const stroke = 0.75 + 0.25 * Math.sin(time * 15);
      ease(brush.gain, playing && sweeping ? 0.22 * stroke : 0);
      ease(brush.frequency, 2300 + 500 * stroke);
      const gust = 0.7 + 0.3 * Math.sin(time * 0.37) * Math.sin(time * 0.83);
      ease(gusts.gain, playing ? gust * (storm ? 0.9 : 0.24) : 0);
      ease(gusts.frequency, storm ? 520 : 260);
    },
    cue(name) {
      if (audio) for (const layer of CUES[name] ?? []) play(layer);
    },
    chime() {
      if (!audio) return;
      const note = audio.createOscillator(),
        gain = audio.createGain(),
        now = audio.currentTime;
      note.frequency.setValueAtTime(660, now);
      note.frequency.setValueAtTime(990, now + 0.095);
      gain.gain.setValueAtTime(0.13, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.75);
      note.connect(gain).connect(effects);
      note.start();
      note.stop(now + 0.76);
    },
  };
}
