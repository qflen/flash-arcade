let audio: AudioContext | null = null;
let master: GainNode | null = null;

export class Sound {
  muted = false;
  private last = 0;

  private get ctx() {
    if (!audio) {
      audio = new AudioContext();
      master = audio.createGain();
      master.gain.value = 0.32;
      master.connect(audio.destination);
    }
    return audio;
  }

  unlock() {
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }
  toggle() {
    this.muted = !this.muted;
    if (master) master.gain.value = this.muted ? 0 : 0.32;
    if (!this.muted) this.click();
  }

  private tone(f: number, to: number, dur: number, type: OscillatorType, gain = 0.5, delay = 0) {
    if (this.muted) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(master!);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private noise(dur: number, gain: number, freq: number, delay = 0) {
    if (this.muted) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const frames = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames) ** 2;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(filter).connect(g).connect(master!);
    src.start(t);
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
  plink() {
    const now = performance.now();
    if (now - this.last < 36) return;
    this.last = now;
    this.tone(1500, 1180, 0.07, 'triangle', 0.16);
    this.noise(0.05, 0.12, 3400);
  }
  clatter() {
    this.noise(0.5, 0.5, 700);
    this.tone(300, 90, 0.3, 'sawtooth', 0.24);
    this.tone(150, 60, 0.5, 'square', 0.16, 0.06);
  }
  win() {
    for (const [i, f] of [523, 659, 784, 1046].entries()) this.tone(f, f, 0.2, 'square', 0.2, i * 0.12);
  }
  lose() {
    for (const [i, f] of [392, 330, 262].entries()) this.tone(f, f * 0.98, 0.22, 'triangle', 0.22, i * 0.14);
  }
  wind() {
    this.tone(90, 240, 0.4, 'sawtooth', 0.08);
  }
}
