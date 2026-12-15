const saveKey = 'snowbank-mute';

const lead = [72, 76, 79, 76, 74, 72, 67, 72, 74, 79, 81, 79, 76, 74, 72, 67];
const bass = [48, 48, 43, 43, 45, 45, 41, 48];

export class Sound {
  private ctx?: AudioContext;
  private master?: GainNode;
  private music?: GainNode;
  private beat = 0;
  private timer?: ReturnType<typeof setInterval>;
  muted = localStorage.getItem(saveKey) === '1';

  unlock() {
    if (!window.AudioContext) return;
    this.ctx ??= new AudioContext();
    if (!this.master) {
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 1;
      this.master.connect(this.ctx.destination);
      this.music = this.ctx.createGain();
      this.music.gain.value = 0.14;
      this.music.connect(this.master);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    this.loop();
  }
  toggle() {
    this.muted = !this.muted;
    try { localStorage.setItem(saveKey, this.muted ? '1' : '0'); } catch {}
    if (this.master) this.master.gain.value = this.muted ? 0 : 1;
    if (!this.muted) this.unlock();
  }
  private note(hz: number, end: number, length: number, delay = 0, shape: OscillatorType = 'square', out?: GainNode, level = 0.035) {
    const ctx = this.ctx;
    if (!ctx || this.muted || ctx.state !== 'running') return;
    const tone = ctx.createOscillator(), volume = ctx.createGain(), t = ctx.currentTime + delay;
    tone.type = shape;
    tone.frequency.setValueAtTime(hz, t);
    tone.frequency.exponentialRampToValueAtTime(Math.max(20, end), t + length);
    volume.gain.setValueAtTime(level, t);
    volume.gain.exponentialRampToValueAtTime(0.0001, t + length);
    tone.connect(volume).connect(out ?? this.master!);
    tone.start(t);
    tone.stop(t + length + 0.02);
  }
  private loop() {
    if (this.timer || !this.ctx) return;
    this.timer = setInterval(() => {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const n = this.beat++;
      const note = lead[n % lead.length];
      const hz = 440 * 2 ** ((note - 69) / 12);
      this.note(hz, hz, 0.16, 0, 'square', this.music, 0.05);
      if (n % 4 === 0) {
        const low = 440 * 2 ** ((bass[(n / 4) % bass.length] - 69) / 12);
        this.note(low, low, 0.36, 0, 'triangle', this.music, 0.09);
      }
      if (n % 8 === 6) this.note(hz * 2, hz * 2, 0.1, 0.08, 'square', this.music, 0.03);
    }, 190);
  }
  click() { this.note(440, 660, 0.09); }
  deny() { this.note(180, 120, 0.16, 0, 'square'); }
  dig() { this.note(660, 640, 0.14); this.note(990, 1080, 0.22, 0.06); }
  raise() {
    for (let i = 0; i < 3; i++) this.note(100 + i * 80, 320 + i * 120, 0.2, i * 0.05, 'triangle');
  }
  smash() {
    for (let i = 0; i < 5; i++) this.note(320 + i * 93, 60, 0.09, i * 0.025, 'sawtooth');
  }
  squash() { this.note(150, 40, 0.22, 0, 'sawtooth'); this.note(90, 30, 0.3, 0.05, 'square'); }
  wave() { [523, 659, 784].forEach((n, i) => this.note(n, n, 0.34, i * 0.09, 'square')); }
  hurt() {
    this.note(230, 55, 0.48, 0, 'sawtooth');
    this.note(120, 40, 0.3, 0.08, 'square');
  }
  finish(won: boolean) {
    (won ? [392, 494, 587, 784] : [294, 277, 220, 147]).forEach((n, i) => this.note(n, n, 0.5, i * 0.12));
  }
}
