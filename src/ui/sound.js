// Brush, wind and UI sounds.
import { $, random } from '../core/util.js';
import { shared } from '../core/shared.js';

let ac, brushG, windG, master;
const vol = () => +$('vol').value;
function audio() {
  if (ac) {
    ac.resume?.();
    return;
  }
  try {
    ac = new (window.AudioContext || webkitAudioContext)();
    master = ac.createGain();
    master.gain.value = vol();
    master.connect(ac.destination);
    const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate),
      d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = random() * 2 - 1;
    const lay = (type, f, q) => {
      const s = ac.createBufferSource();
      s.buffer = b;
      s.loop = true;
      const l = ac.createBiquadFilter();
      l.type = type;
      l.frequency.value = f;
      l.Q.value = q;
      const g = ac.createGain();
      g.gain.value = 0;
      s.connect(l).connect(g).connect(master);
      s.start();
      g.f = l;
      return g;
    };
    brushG = lay('bandpass', 2600, 0.8);
    windG = lay('lowpass', 260, 1);
  } catch (e) {
    ac = null;
  }
}
shared.beep = (f, t = 0.12, v = 0.15, type = 'triangle', to) => {
  if (!ac) return;
  const o = ac.createOscillator(),
    g = ac.createGain(),
    n = ac.currentTime;
  o.type = type;
  o.frequency.setValueAtTime(f, n);
  if (to) o.frequency.exponentialRampToValueAtTime(to, n + t);
  g.gain.setValueAtTime(v, n);
  g.gain.exponentialRampToValueAtTime(0.001, n + t);
  o.connect(g).connect(master);
  o.start();
  o.stop(n + t);
};
const tune = a => a.forEach((f, i) => setTimeout(() => shared.beep(f, 0.28, 0.14), i * 95));

export { ac, audio, brushG, master, tune, vol, windG };
