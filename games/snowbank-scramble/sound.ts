const saveKey = 'snowbank-mute';
const musicKey = 'snowbank-music';

// One two-voice loop per world: the beds, the glass, the wind.
const tracks = [
  {
    lead: [72, 76, 79, 76, 74, 72, 67, 72, 74, 79, 81, 79, 76, 74, 72, 67],
    bass: [48, 48, 43, 43, 45, 45, 41, 48], beat: 190, shape: 'square' as OscillatorType, level: 0.05,
  },
  {
    lead: [79, 83, 84, 83, 79, 76, 72, 76, 79, 84, 86, 84, 83, 79, 76, 72],
    bass: [52, 52, 55, 55, 48, 48, 50, 52], beat: 176, shape: 'triangle' as OscillatorType, level: 0.075,
  },
  {
    lead: [67, 70, 72, 70, 67, 65, 63, 65, 67, 72, 75, 72, 70, 67, 63, 60],
    bass: [43, 43, 41, 41, 39, 39, 40, 43], beat: 214, shape: 'square' as OscillatorType, level: 0.05,
  },
];
let track = 0;

export class Sound {
  private ctx?: AudioContext;
  private master?: GainNode;
  private musicGain?: GainNode;
  private beat = 0;
  /** Beats scheduled since load: the music clock keeps running through mute. */
  beats = 0;
  private timer?: ReturnType<typeof setTimeout>;
  muted = localStorage.getItem(saveKey) === '1';
  musicOn = localStorage.getItem(musicKey) !== '0';

  /** Build the audio graph: real work the preloader can honestly report. */
  /** Follow the plot into its world: same loop family, different tune and tempo. */
  setWorld(world: number) {
    if (world === track) return;
    track = world % tracks.length;
    this.beat = 0;
  }
  prepare() {
    if (this.ctx || !window.AudioContext) return;
    this.ctx = new AudioContext();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 1;
    this.master.connect(this.ctx.destination);
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = this.musicOn ? 0.14 : 0;
    this.musicGain.connect(this.master);
    for (const hz of [220, 440, 660]) {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.frequency.value = hz;
      g.gain.value = 0;
      o.connect(g).connect(this.master);
      o.start();
      o.stop(this.ctx.currentTime);
    }
  }
  unlock() {
    this.prepare();
    if (this.ctx?.state === 'suspended') void this.ctx.resume();
    this.loop();
  }
  toggle() {
    this.muted = !this.muted;
    try { localStorage.setItem(saveKey, this.muted ? '1' : '0'); } catch {}
    if (this.master) this.master.gain.value = this.muted ? 0 : 1;
    if (!this.muted) this.unlock();
  }
  toggleMusic() {
    this.musicOn = !this.musicOn;
    try { localStorage.setItem(musicKey, this.musicOn ? '1' : '0'); } catch {}
    if (this.musicGain) this.musicGain.gain.value = this.musicOn ? 0.14 : 0;
    if (this.musicOn) this.unlock();
  }
  get music() { return this.musicOn; }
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
    // The loop always reschedules, even while muted or suspended, so unmuting picks the tune
    // up on the next beat instead of needing a reload.
    const tick = () => {
      const song = tracks[track];
      const n = this.beat++;
      this.beats++;
      if (!this.muted && this.ctx && this.ctx.state === 'running') {
        const note = song.lead[n % song.lead.length];
        const hz = 440 * 2 ** ((note - 69) / 12);
        this.note(hz, hz, 0.16, 0, song.shape, this.musicGain, song.level);
        if (n % 4 === 0) {
          const low = 440 * 2 ** ((song.bass[(n / 4) % song.bass.length] - 69) / 12);
          this.note(low, low, 0.36, 0, 'triangle', this.musicGain, 0.09);
        }
        if (n % 8 === 6) this.note(hz * 2, hz * 2, 0.1, 0.08, song.shape, this.musicGain, 0.03);
      }
      this.timer = setTimeout(tick, song.beat);
    };
    tick();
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
