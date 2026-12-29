import { onSettings } from './settings.js';

// Bristles, wind and chimes, all synthesised. Browsers only allow sound after the
// first click or key press, so nothing is created until then.
export function createSound() {
  let audio, master, effects, wind, brush, gusts;
  let volumes;

  function noiseLoop(type, frequency, q, output) {
    const seconds = 2;
    const buffer = audio.createBuffer(1, audio.sampleRate * seconds, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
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
    update({ playing, sweeping = false, storm = false, time = 0 }) {
      if (!audio) return;
      const stroke = 0.75 + 0.25 * Math.sin(time * 15);
      ease(brush.gain, playing && sweeping ? 0.22 * stroke : 0);
      ease(brush.frequency, 2300 + 500 * stroke);
      const gust = 0.7 + 0.3 * Math.sin(time * 0.37) * Math.sin(time * 0.83);
      ease(gusts.gain, playing ? gust * (storm ? 0.9 : 0.24) : 0);
      ease(gusts.frequency, storm ? 520 : 260);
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
