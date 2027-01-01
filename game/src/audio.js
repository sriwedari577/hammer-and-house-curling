// audio.js — synthesized rink sound with WebAudio: stone rumble, the
// click of a takeout, brush noise while sweeping, and a score chime.
// No audio files, and nothing starts until the first user gesture.

let ctx = null, master = null, rumbleGain = null, sweepGain = null, muted = false;

function noiseBuffer() {
  const len = ctx.sampleRate;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

export function initAudio() {
  if (ctx || typeof window === 'undefined' || !window.AudioContext) return;
  ctx = new window.AudioContext();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.8;
  master.connect(ctx.destination);
  const buf = noiseBuffer();
  const mkLoop = (freq, type) => {
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type; filter.frequency.value = freq;
    const gain = ctx.createGain(); gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(master);
    src.start();
    return gain;
  };
  rumbleGain = mkLoop(140, 'lowpass');    // granite on pebbled ice
  sweepGain = mkLoop(2600, 'bandpass');   // brush on ice
}

export function setMuted(m) {
  muted = m;
  if (master) master.gain.value = m ? 0 : 0.8;
}

// What the beds should sound like for a match state: help and pause
// freeze the slide, so the rumble (and brush) freeze with it.
export function slideAudioState(state, speed) {
  const frozen = state.help || state.paused;
  return { sliding: state.phase === 'slide' && !frozen, speed,
    sweeping: state.sweeping && !frozen };
}

// Continuous beds, driven each frame from the match state.
export function updateAudio({ sliding, speed, sweeping }) {
  if (!ctx) return;
  const t = ctx.currentTime;
  rumbleGain.gain.setTargetAtTime(sliding ? Math.min(0.30, speed / 1400) : 0, t, 0.08);
  sweepGain.gain.setTargetAtTime(sweeping ? 0.16 : 0, t, 0.05);
}

export function playClick(impact) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(1900 + Math.min(900, impact * 3), t);
  osc.frequency.exponentialRampToValueAtTime(700, t + 0.07);
  gain.gain.setValueAtTime(Math.min(0.5, 0.12 + impact / 500), t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
  osc.connect(gain).connect(master);
  osc.start(t); osc.stop(t + 0.1);
}

export function playChime(points) {
  if (!ctx) return;
  const notes = points > 0 ? [523, 659, 784] : [392, 392];
  notes.forEach((freq, i) => {
    const t = ctx.currentTime + i * 0.13;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine'; osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    osc.connect(gain).connect(master);
    osc.start(t); osc.stop(t + 0.45);
  });
}

export function playRelease() {
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(220, t);
  osc.frequency.exponentialRampToValueAtTime(330, t + 0.12);
  gain.gain.setValueAtTime(0.10, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
  osc.connect(gain).connect(master);
  osc.start(t); osc.stop(t + 0.2);
}
