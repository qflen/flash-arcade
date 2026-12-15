const MUTED_KEY = 'tin-tussle:muted';
const MUSIC_KEY = 'tin-tussle:music';
const VOLUME = 0.3;
const TUNE = 0.16;

let audio: AudioContext | null = null;
let master: GainNode | null = null;

function recalled() {
  try {
    return localStorage.getItem(MUTED_KEY) === '1';
  } catch {
    return false;
  }
}

function remember(muted: boolean) {
  try {
    localStorage.setItem(MUTED_KEY, muted ? '1' : '0');
  } catch {
    return;
  }
}

function recalledMusic() {
  try {
    const stored = localStorage.getItem(MUSIC_KEY);
    return stored === null ? true : stored === '1';
  } catch {
    return true;
  }
}

function rememberMusic(on: boolean) {
  try {
    localStorage.setItem(MUSIC_KEY, on ? '1' : '0');
  } catch {
    return;
  }
}

function level(muted: boolean) {
  if (!audio || !master) return;
  master.gain.cancelScheduledValues(audio.currentTime);
  master.gain.setValueAtTime(muted ? 0 : VOLUME, audio.currentTime);
}

function context(): AudioContext | null {
  if (audio) return audio;
  if (typeof AudioContext === 'undefined') return null;
  try {
    const ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = VOLUME;
    master.connect(ctx.destination);
    audio = ctx;
  } catch {
    audio = null;
    master = null;
  }
  return audio;
}

function retire(source: OscillatorNode | AudioBufferSourceNode, ...chain: AudioNode[]) {
  source.onended = () => {
    source.disconnect();
    for (const node of chain) node.disconnect();
  };
}

/** A wind-up toy waltz: eight bars of triangle melody over a square bass, synthesised. */
const MELODY: [number, number][] = [
  [659, 1], [784, 1], [988, 2], [880, 1], [784, 1], [659, 2],
  [587, 1], [698, 1], [880, 2], [784, 1], [698, 1], [587, 2],
  [523, 1], [659, 1], [784, 2], [880, 1], [784, 1], [659, 2],
  [587, 1], [659, 1], [523, 2], [494, 1], [587, 1], [659, 2],
];
const BASS = [131, 165, 196, 175, 147, 175, 196, 131, 165, 131, 175, 196];

export class Sound {
  muted = false;
  music = recalledMusic();
  private lastPlink = 0;
  private lastTread = 0;
  private lastBounce = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private beat = 0;

  constructor() {
    this.muted = recalled();
  }

  /** True once the audio graph exists, so the preloader has real work to report. */
  ready() {
    return audio !== null;
  }

  unlock() {
    const ctx = context();
    if (ctx && ctx.state === 'suspended') void ctx.resume().catch(() => {});
    if (this.music && !this.muted) this.run();
  }

  toggle() {
    this.muted = !this.muted;
    level(this.muted);
    remember(this.muted);
    if (this.muted) this.stop();
    else {
      this.click();
      if (this.music) this.run();
    }
  }

  toggleMusic() {
    this.music = !this.music;
    rememberMusic(this.music);
    if (this.music && !this.muted) this.run();
    else this.stop();
  }

  private run() {
    if (this.timer || !context() || this.muted || !this.music) return;
    const timer = setInterval(() => this.bar(), 1560);
    // Node's test runner keeps the process alive for a stray timer; the browser ignores this.
    (timer as unknown as { unref?: () => void }).unref?.();
    this.timer = timer;
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  /** One bar: three melody notes and two bass notes at a quiet, even level. */
  private bar() {
    const io = this.out;
    if (!io) return;
    const step = this.beat++;
    const { ctx } = io;
    const start = ctx.currentTime + 0.04;
    const len = 0.5;
    for (let i = 0; i < 6; i++) {
      const [note, beats] = MELODY[(step * 6 + i) % MELODY.length];
      this.tone(note * 2, note * 2, len * 0.42, 'triangle', TUNE * 0.5, (i * len) / 2);
      i += beats - 1;
    }
    for (let i = 0; i < 2; i++) {
      const note = BASS[(step * 2 + i) % BASS.length];
      this.tone(note, note, len * 0.5, 'square', TUNE * 0.32, i * len);
    }
    void start;
  }

  private get out(): { ctx: AudioContext; master: GainNode } | null {
    if (this.muted) return null;
    const ctx = context();
    return ctx && master ? { ctx, master } : null;
  }

  private tone(f: number, end: number, dur: number, type: OscillatorType, gain = 0.5, delay = 0, cents = 0) {
    const io = this.out;
    if (!io) return;
    const { ctx, master } = io;
    const at = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.detune.value = cents;
    osc.frequency.setValueAtTime(f, at);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), at + dur);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(gain, at + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(g).connect(master);
    osc.start(at);
    osc.stop(at + dur + 0.02);
    retire(osc, g);
  }

  private noise(dur: number, gain: number, freq: number, delay = 0, q = 1.2, kind: BiquadFilterType = 'bandpass') {
    const io = this.out;
    if (!io) return;
    const { ctx, master } = io;
    const at = ctx.currentTime + delay;
    const frames = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames) ** 2;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = kind;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(filter).connect(g).connect(master);
    src.start(at);
    src.stop(at + dur + 0.01);
    retire(src, filter, g);
  }

  click() {
    this.tone(320, 180, 0.05, 'square', 0.22);
    this.noise(0.04, 0.12, 2600);
  }

  fire() {
    this.tone(220, 78, 0.16, 'sawtooth', 0.3);
    this.noise(0.13, 0.3, 900);
    this.tone(660, 520, 0.14, 'triangle', 0.1, 0.02);
  }

  pop() {
    this.tone(170, 58, 0.1, 'triangle', 0.28);
    this.noise(0.08, 0.16, 520, 0, 0.8, 'lowpass');
    this.noise(0.05, 0.08, 1450, 0.01);
  }

  plink() {
    const now = performance.now();
    if (now - this.lastPlink < 36) return;
    this.lastPlink = now;
    this.tone(1500, 1180, 0.07, 'triangle', 0.16);
    this.noise(0.05, 0.12, 3400);
  }

  ricochet() {
    const now = performance.now();
    if (now - this.lastBounce < 40) return;
    this.lastBounce = now;
    const ping = 1980 + Math.random() * 900;
    this.tone(ping, ping * 0.9, 0.09, 'triangle', 0.12);
    this.tone(ping * 2.72, ping * 2.4, 0.05, 'sine', 0.04);
    this.noise(0.07, 0.07, ping * 1.9, 0, 7);
  }

  tread() {
    const now = performance.now();
    if (now - this.lastTread < 90) return;
    this.lastTread = now;
    const step = 780 + Math.random() * 620;
    this.noise(0.045, 0.09, step, 0, 3);
    this.tone(150 + Math.random() * 40, 82, 0.05, 'square', 0.05);
  }

  whirr() {
    const io = this.out;
    if (!io) return;
    const { ctx, master } = io;
    const at = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    let pitch = 210;
    for (let step = 0; step < 10; step++) {
      pitch = Math.min(330, Math.max(150, pitch + Math.random() * 42 - 14));
      osc.frequency.setValueAtTime(pitch, at + step * 0.05);
    }
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.09, at + 0.05);
    g.gain.setValueAtTime(0.09, at + 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.5);
    osc.connect(g).connect(master);
    osc.start(at);
    osc.stop(at + 0.52);
    retire(osc, g);
    for (let tick = 0.04; tick < 0.48; tick += 0.05 + Math.random() * 0.03) {
      this.noise(0.012, 0.04 + Math.random() * 0.025, 3200 + Math.random() * 1100, tick, 4.5);
    }
  }

  crunch() {
    for (let fold = 0; fold < 6; fold++) {
      this.noise(0.028 + Math.random() * 0.02, 0.15, 460 + Math.random() * 1500, fold * 0.029 + Math.random() * 0.01, 1.6);
    }
    this.tone(430, 130, 0.14, 'square', 0.1, 0.17, 12);
    this.tone(424, 128, 0.14, 'square', 0.07, 0.17, -14);
    this.tone(190, 62, 0.2, 'triangle', 0.12, 0.19);
  }

  clatter() {
    this.noise(0.5, 0.5, 700);
    this.tone(300, 90, 0.3, 'sawtooth', 0.24);
    this.tone(150, 60, 0.5, 'square', 0.16, 0.06);
  }

  win() {
    for (const [i, f] of [523, 659, 784, 1046].entries()) this.tone(f, f, 0.2, 'square', 0.15, i * 0.12);
  }

  lose() {
    for (const [i, f] of [392, 330, 262].entries()) this.tone(f, f * 0.98, 0.22, 'triangle', 0.22, i * 0.14);
  }

  fanfare() {
    for (const [i, f] of [392, 523, 659, 784, 1046].entries()) {
      this.tone(f, f, 0.19, 'square', 0.09, i * 0.12, 9);
      this.tone(f, f, 0.19, 'square', 0.09, i * 0.12, -11);
    }
    this.tone(1046, 1046, 0.22, 'triangle', 0.07, 0.62);
    for (let rattle = 0; rattle < 6; rattle++) {
      this.noise(0.02, 0.05, 2600 + Math.random() * 1600, 0.6 + rattle * 0.032, 3.2);
    }
  }

  wind() {
    this.tone(90, 240, 0.4, 'sawtooth', 0.08);
  }
}
