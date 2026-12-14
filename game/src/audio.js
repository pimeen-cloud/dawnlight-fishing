// audio.js — tiny synthesized lake sounds, no audio files. Starts on first input.
let ctx = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
}

function tone(freq, dur, type = "sine", gain = 0.08, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  cast: () => tone(620, 0.22, "sine", 0.04, 180),
  plop: () => { tone(240, 0.16, "sine", 0.1, 70); tone(480, 0.1, "triangle", 0.04, 160, 0.03); },
  nibble: () => tone(880, 0.07, "triangle", 0.05),
  bite: () => { tone(1180, 0.12, "square", 0.045); tone(1560, 0.16, "square", 0.04, null, 0.09); },
  hook: () => tone(340, 0.18, "triangle", 0.09, 720),
  snap: () => tone(1400, 0.2, "sawtooth", 0.06, 120),
  splash: () => tone(300, 0.25, "sine", 0.07, 90),
  caught: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, "triangle", 0.08, null, i * 0.11)),
  coin: () => { tone(1320, 0.09, "square", 0.04); tone(1760, 0.14, "square", 0.04, null, 0.07); },
  denied: () => tone(190, 0.16, "square", 0.05, 140),
};
