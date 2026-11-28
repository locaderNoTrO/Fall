import { settings } from './settings.js';

let ctx = null, master = null, wind = null;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.7;
    master.connect(ctx.destination);
  } catch (e) { ctx = null; }
}

function noiseBuffer(sec) {
  const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}

function noise(dur, freq, q, vol, type = 'bandpass') {
  if (!ctx || !settings.sound) return;
  const s = ctx.createBufferSource(); s.buffer = noiseBuffer(dur);
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); const t = ctx.currentTime;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start();
}

function tone(freq, dur, vol, type = 'sine', delay = 0, slide = 0) {
  if (!ctx || !settings.sound) return;
  const o = ctx.createOscillator(); o.type = type;
  const g = ctx.createGain(); const t = ctx.currentTime + delay;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
}

export const sfx = {
  jump() { tone(220, 0.18, 0.15, 'sine', 0, 1.8); noise(0.15, 900, 1, 0.08); },
  grab() { noise(0.06, 2500, 2, 0.25); tone(500, 0.05, 0.05, 'square'); },
  land(v = 1) { noise(0.2, 180, 0.8, Math.min(0.5, 0.15 * v), 'lowpass'); },
  step() { noise(0.06, 400, 1.2, 0.05); },
  click() { tone(700, 0.06, 0.08, 'triangle'); },
  checkpoint() { tone(660, 0.15, 0.12, 'triangle'); tone(990, 0.25, 0.12, 'triangle', 0.12); },
  gate() { noise(1.2, 120, 0.5, 0.25, 'lowpass'); tone(80, 1.0, 0.12, 'sawtooth', 0, 0.7); },
  splash() { noise(0.6, 1200, 0.6, 0.3); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.4, 0.13, 'triangle', i * 0.13)); },
};

export function startWind() {
  if (!ctx || wind || !settings.sound) return;
  const s = ctx.createBufferSource(); s.buffer = noiseBuffer(4); s.loop = true;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 350;
  const g = ctx.createGain(); g.gain.value = 0.05;
  s.connect(f); f.connect(g); g.connect(master); s.start();
  wind = { s, g };
}

export function stopWind() {
  if (wind) { try { wind.s.stop(); } catch (e) {} wind = null; }
}
