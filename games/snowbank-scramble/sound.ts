export class Sound {
  private ctx?: AudioContext;
  muted = false;
  unlock() {
    if (this.muted || !window.AudioContext) return;
    this.ctx ??= new AudioContext();
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }
  private note(hz: number, end: number, length: number, delay = 0, shape: OscillatorType = 'square') {
    const ctx = this.ctx;
    if (!ctx || this.muted || ctx.state !== 'running') return;
    const tone = ctx.createOscillator(), volume = ctx.createGain(), t = ctx.currentTime + delay;
    tone.type = shape;
    tone.frequency.setValueAtTime(hz, t);
    tone.frequency.exponentialRampToValueAtTime(end, t + length);
    volume.gain.setValueAtTime(0.035, t);
    volume.gain.exponentialRampToValueAtTime(0.0001, t + length);
    tone.connect(volume).connect(ctx.destination);
    tone.start(t);
    tone.stop(t + length);
  }
  click() { this.note(440, 660, 0.09); }
  dig() { this.note(660, 640, 0.14); this.note(990, 1080, 0.22, 0.06); }
  raise() {
    for (let i = 0; i < 3; i++) this.note(100 + i*80, 320 + i*120, 0.2, i*0.05, 'triangle');
  }
  smash() {
    for (let i = 0; i < 5; i++) this.note(320 + i*93, 60, 0.09, i*0.025, 'sawtooth');
  }
  hurt() { this.note(230, 55, 0.48, 0, 'sawtooth'); }
  finish(won: boolean) {
    (won ? [392, 494, 587, 784] : [294, 277, 220, 147]).forEach((n, i) => this.note(n, n, 0.5, i*0.12));
  }
}
