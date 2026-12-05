// Procedural WebAudio sounds for VOIDLIGHT PROSPECTOR.
// No audio files, no network: every sound is a short oscillator phrase.
// The context is created on the first user gesture; shot mode never calls it.
let ctx = null;
let muted = false;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
  } catch {
    ctx = null;
  }
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type, gain, when = 0, slideTo = null) {
  if (!ctx || muted) return;
  try {
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  } catch {
    // Audio is decoration; a failure must never break the game.
  }
}

export function playScan() {
  tone(880, 0.35, 'sine', 0.12, 0, 440);
  tone(1320, 0.25, 'sine', 0.06, 0.08, 660);
}

export function playSurvey() {
  tone(523, 0.15, 'triangle', 0.12);
  tone(659, 0.15, 'triangle', 0.12, 0.12);
  tone(784, 0.3, 'triangle', 0.12, 0.24);
}

export function playMine() {
  tone(220, 0.12, 'square', 0.07, 0, 110);
  tone(330, 0.1, 'square', 0.05, 0.1, 165);
}

export function playDock() {
  tone(392, 0.2, 'triangle', 0.1);
  tone(523, 0.35, 'triangle', 0.1, 0.18);
}

export function playAlarm() {
  tone(220, 0.4, 'sawtooth', 0.08, 0, 440);
  tone(220, 0.4, 'sawtooth', 0.08, 0.45, 440);
}

export function playWin() {
  [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.4, 'triangle', 0.1, i * 0.15));
}

export function playLose() {
  tone(330, 0.6, 'sawtooth', 0.08, 0, 110);
}
