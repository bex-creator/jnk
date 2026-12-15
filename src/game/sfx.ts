// Tiny WebAudio synth so the game has Balatro-style blips without any audio files.
let ctx: AudioContext | null = null;
let muted = false;
try {
  muted = localStorage.getItem("wh_muted") === "1";
} catch {
  /* ignore */
}

function ac(): AudioContext | null {
  if (muted) return null;
  try {
    if (!ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new AC();
    }
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, dur: number, type: OscillatorType = "square", vol = 0.06, slideTo?: number, delay = 0) {
  const c = ac();
  if (!c) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(dur: number, vol: number, hp: number, delay = 0) {
  const c = ac();
  if (!c) return;
  const t = c.currentTime + delay;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
  const s = c.createBufferSource();
  s.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = "highpass";
  f.frequency.value = hp;
  const g = c.createGain();
  g.gain.value = vol;
  s.connect(f).connect(g).connect(c.destination);
  s.start(t);
}

export const sfx = {
  isMuted: () => muted,
  setMuted(m: boolean) {
    muted = m;
    try {
      localStorage.setItem("wh_muted", m ? "1" : "0");
    } catch {
      /* ignore */
    }
  },
  click: () => tone(520, 0.05, "square", 0.04),
  select: () => tone(660, 0.07, "triangle", 0.07, 880),
  deselect: () => tone(520, 0.07, "triangle", 0.06, 380),
  deal: () => noise(0.05, 0.05, 2500),
  play: () => {
    noise(0.08, 0.08, 1200);
    tone(300, 0.1, "square", 0.04, 180);
  },
  discard: () => {
    noise(0.12, 0.08, 900);
    tone(240, 0.14, "sawtooth", 0.03, 120);
  },
  chip: (i = 0) => tone(420 * Math.pow(2, Math.min(i, 12) / 12), 0.14, "triangle", 0.08),
  mult: (i = 0) => tone(300 * Math.pow(2, Math.min(i, 12) / 12), 0.16, "square", 0.05),
  xmult: () => {
    tone(260, 0.12, "sawtooth", 0.06, 520);
    tone(520, 0.2, "square", 0.04, 1040, 0.08);
  },
  money: () => {
    tone(988, 0.07, "square", 0.05);
    tone(1319, 0.16, "square", 0.05, undefined, 0.07);
  },
  buy: () => {
    tone(660, 0.07, "square", 0.05);
    tone(880, 0.07, "square", 0.05, undefined, 0.07);
    tone(1175, 0.14, "square", 0.05, undefined, 0.14);
  },
  total: () => {
    tone(196, 0.3, "sawtooth", 0.06, 392);
    tone(392, 0.4, "triangle", 0.06, undefined, 0.12);
  },
  shatterCrack: () => {
    noise(0.06, 0.12, 3000);
    tone(1800, 0.05, "square", 0.04, 900);
  },
  shatter: () => {
    noise(0.5, 0.35, 2200);
    noise(0.3, 0.25, 4500, 0.03);
    for (let i = 0; i < 9; i++) tone(2200 + Math.random() * 3200, 0.09 + Math.random() * 0.1, "triangle", 0.035, undefined, 0.02 + i * 0.045 + Math.random() * 0.03);
  },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, "square", 0.05, undefined, i * 0.11)),
  lose: () => [330, 262, 208, 147].forEach((f, i) => tone(f, 0.3, "sawtooth", 0.05, undefined, i * 0.18)),
};
