// Synthesized sound: every effect is a few oscillators or a breath of filtered noise, so the
// game ships no audio files. The context opens on the first user gesture; before that (and in
// screenshot staging) every call is a silent no-op.

let ctx = null;
let master = null;

export function unlockAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.35;
    master.connect(ctx.destination);
  } catch {
    ctx = null;
  }
}

function tone(freq, { type = 'sine', dur = 0.15, gain = 0.5, slideTo = null, delay = 0 } = {}) {
  if (!ctx || !master) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(env).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise({ dur = 0.25, gain = 0.4, freq = 1200, delay = 0 } = {}) {
  if (!ctx || !master) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  filter.Q.value = 0.8;
  const env = ctx.createGain();
  env.gain.setValueAtTime(gain, t0);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  source.connect(filter).connect(env).connect(master);
  source.start(t0);
}

export const sfx = {
  plant() {
    tone(320, { type: 'triangle', dur: 0.12, gain: 0.5, slideTo: 180 });
    noise({ dur: 0.08, gain: 0.15, freq: 500 });
  },
  water() {
    noise({ dur: 0.35, gain: 0.5, freq: 1600 });
    tone(520, { type: 'sine', dur: 0.2, gain: 0.12, slideTo: 300 });
  },
  harvest() {
    tone(660, { type: 'triangle', dur: 0.14, gain: 0.45 });
    tone(880, { type: 'triangle', dur: 0.2, gain: 0.45, delay: 0.07 });
  },
  coin() {
    tone(1320, { type: 'square', dur: 0.07, gain: 0.18 });
    tone(1760, { type: 'square', dur: 0.16, gain: 0.18, delay: 0.06 });
  },
  shovel() {
    noise({ dur: 0.18, gain: 0.4, freq: 350 });
    tone(140, { type: 'triangle', dur: 0.12, gain: 0.3, slideTo: 90 });
  },
  shoo() {
    tone(500, { type: 'sine', dur: 0.1, gain: 0.4, slideTo: 900 });
  },
  buy() {
    tone(880, { type: 'triangle', dur: 0.09, gain: 0.35 });
    tone(1175, { type: 'triangle', dur: 0.14, gain: 0.35, delay: 0.06 });
  },
  error() {
    tone(180, { type: 'sawtooth', dur: 0.16, gain: 0.15, slideTo: 140 });
  },
  stageup() {
    tone(784, { type: 'sine', dur: 0.12, gain: 0.3 });
    tone(1047, { type: 'sine', dur: 0.18, gain: 0.3, delay: 0.06 });
  },
  dayend() {
    tone(392, { type: 'triangle', dur: 0.4, gain: 0.3 });
    tone(523, { type: 'triangle', dur: 0.45, gain: 0.25, delay: 0.1 });
    tone(659, { type: 'triangle', dur: 0.55, gain: 0.2, delay: 0.2 });
  },
  season() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.22, gain: 0.3, delay: i * 0.09 }));
  },
  click() {
    tone(700, { type: 'sine', dur: 0.05, gain: 0.2 });
  },
  wilt() {
    tone(330, { type: 'triangle', dur: 0.3, gain: 0.25, slideTo: 165 });
  },
  rain() {
    noise({ dur: 0.9, gain: 0.22, freq: 900 });
  },
};
