// Tiny synthesized sound effects: short oscillator blips, no audio files,
// no network. Created lazily on the first user gesture; silent in headless
// screenshot runs where no AudioContext exists.
let ctx = null;

function audio() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    return ctx;
  } catch {
    return null;
  }
}

function blip(freq, duration, type, gainValue) {
  const ac = audio();
  if (!ac) return;
  try {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(gainValue, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + duration);
  } catch {
    // Sound is garnish; a game that cannot beep still plays.
  }
}

export const sfx = {
  survey() { blip(660, 0.25, 'sine', 0.08); setTimeout(() => blip(880, 0.3, 'sine', 0.08), 90); },
  mine() { blip(180, 0.15, 'square', 0.05); },
  trade() { blip(520, 0.12, 'triangle', 0.08); setTimeout(() => blip(780, 0.18, 'triangle', 0.08), 100); },
  anomaly() { blip(440, 0.4, 'sine', 0.06); setTimeout(() => blip(330, 0.5, 'sine', 0.06), 140); },
  complete() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, 0.35, 'triangle', 0.09), i * 130)); },
  stranded() { blip(220, 0.6, 'sawtooth', 0.05); },
};
