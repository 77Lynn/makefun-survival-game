// audio.js — tiny WebAudio blips synthesised in code (no audio assets).
// The context is created lazily on the first user gesture; every call
// fails silently when audio is unavailable.

let ctx = null;
let master = null;

function ensureContext() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return true;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.12;
    master.connect(ctx.destination);
    return true;
  } catch {
    return false;
  }
}

// Call from any user-gesture handler (keydown / mousedown).
export function unlockAudio() {
  ensureContext();
}

function blip(freqFrom, freqTo, dur, type = 'sine', delay = 0) {
  if (!ensureContext()) return;
  try {
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), t0 + dur);
    gain.gain.setValueAtTime(0.9, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch {
    // audio is decoration only — never break the game for it
  }
}

export const sfx = {
  pickup() {
    blip(620, 920, 0.09, 'sine');
  },
  craft() {
    blip(440, 440, 0.07, 'triangle');
    blip(554, 554, 0.09, 'triangle', 0.07);
  },
  place() {
    blip(300, 210, 0.1, 'triangle');
  },
  eat() {
    blip(500, 380, 0.08, 'sine');
    blip(560, 430, 0.08, 'sine', 0.09);
  },
  bite() {
    blip(170, 70, 0.16, 'sawtooth');
  },
  error() {
    blip(200, 160, 0.08, 'square');
  },
};
