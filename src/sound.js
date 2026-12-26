let audioCtx = null;
let muted = localStorage.getItem("gv_muted") === "1";

function getCtx() {
  if (muted || typeof window === "undefined") return null;
  if (!audioCtx) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (AudioContext) audioCtx = new AudioContext();
  }
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function tone(freq, duration = 0.08, type = "sine", volume = 0.08, delay = 0) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration);
}

export function isSoundMuted() {
  return muted;
}

export function toggleSoundMute() {
  muted = !muted;
  localStorage.setItem("gv_muted", muted ? "1" : "0");
  if (!muted) playClick();
  return muted;
}

export function playClick() {
  tone(540, 0.05, "triangle", 0.06);
}

export function playStep() {
  tone(640, 0.045, "sine", 0.075);
}

export function playTick() {
  tone(920, 0.04, "square", 0.045);
}

export function playMove() {
  tone(360, 0.07, "sine", 0.08);
  tone(540, 0.06, "triangle", 0.05, 0.03);
}

export function playBonus() {
  tone(587.33, 0.08, "triangle", 0.08, 0);
  tone(880, 0.14, "triangle", 0.09, 0.08);
}

export function playHome() {
  tone(523.25, 0.09, "triangle", 0.09, 0);
  tone(659.25, 0.09, "triangle", 0.09, 0.08);
  tone(1046.5, 0.2, "triangle", 0.1, 0.16);
}

export function playCapture() {
  tone(240, 0.09, "sawtooth", 0.08, 0);
  tone(160, 0.14, "sawtooth", 0.08, 0.06);
  tone(420, 0.08, "triangle", 0.07, 0.15);
}

export function playDice() {
  tone(290, 0.04, "square", 0.04, 0);
  tone(430, 0.04, "square", 0.04, 0.05);
  tone(590, 0.05, "square", 0.04, 0.1);
}

export function playWin() {
  tone(523.25, 0.12, "triangle", 0.09, 0);
  tone(659.25, 0.12, "triangle", 0.09, 0.11);
  tone(783.99, 0.14, "triangle", 0.09, 0.22);
  tone(1046.5, 0.28, "triangle", 0.1, 0.34);
}

export function playLose() {
  tone(330, 0.14, "sawtooth", 0.06, 0);
  tone(260, 0.16, "sawtooth", 0.06, 0.14);
  tone(195, 0.24, "sawtooth", 0.06, 0.28);
}