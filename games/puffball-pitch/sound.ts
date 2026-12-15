export class Sound {
  private context?: AudioContext;
  private gain?: GainNode;
  private beat = 0;
  private timer?: number;
  muted = false;
  music = true;

  unlock() {
    if (!window.AudioContext) return;
    if (!this.context) {
      this.context = new AudioContext();
      this.gain = this.context.createGain();
      this.gain.connect(this.context.destination);
    }
    if (this.context.state === 'suspended') void this.context.resume();
  }

  toggle() {
    this.muted = !this.muted;
    if (this.gain) this.gain.gain.value = this.muted ? 0 : 1;
    if (this.muted) this.stopMusic();
    else this.startMusic();
  }

  // A four bar potting-shed stomp: oompah bass on the beat, a two note melody
  // over it. Everything is synthesised, so there is nothing to download.
  private static tune = [
    [0, -1],
    [7, -1],
    [12, 14],
    [7, 9],
    [5, 7],
    [0, -1],
    [12, 14],
    [17, 19],
    [5, -1],
    [12, 14],
    [17, 19],
    [12, -1],
    [7, 9],
    [14, 16],
    [19, 21],
    [7, -1],
  ];
  private chords = [0, 0, 5, 7];

  startMusic() {
    if (!this.music || this.timer) return;
    this.unlock();
    if (!this.context) return;
    this.timer = window.setInterval(() => this.pulse(), 208);
  }

  stopMusic() {
    clearInterval(this.timer);
    this.timer = undefined;
  }

  musicOn(on: boolean) {
    this.music = on;
    if (on) this.startMusic();
    else this.stopMusic();
  }

  private pulse() {
    if (!this.context || this.muted || !this.music || this.context.state !== 'running') return;
    const step = this.beat++ % 16;
    const root = this.chords[step >> 2];
    const [lead, harmony] = Sound.tune[step];
    if (step % 2 === 0) this.note(98 + root * 2, 98 + root * 2, 0.2, 0.05, 0, 'triangle');
    if (step % 4 === 0) this.note(196 + root * 4, 196 + root * 4, 0.16, 0.035, 0, 'square');
    if (lead >= 0) this.note(392 + lead * 4, 392 + lead * 4, 0.17, 0.028, 0.01, 'square');
    if (harmony >= 0 && step % 2 === 0) this.note(392 + harmony * 4, 392 + harmony * 4, 0.14, 0.02, 0.02, 'square');
  }

  private note(
    from: number,
    to: number,
    time: number,
    volume: number,
    delay = 0,
    type: OscillatorType = 'triangle',
  ) {
    const ctx = this.context;
    if (!ctx || !this.gain || this.muted) return;
    const start = ctx.currentTime + delay;
    const voice = ctx.createOscillator(),
      envelope = ctx.createGain();
    voice.type = type;
    voice.frequency.setValueAtTime(from, start);
    voice.frequency.exponentialRampToValueAtTime(to, start + time);
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(volume, start + 0.004);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + time);
    voice.connect(envelope).connect(this.gain);
    voice.start(start);
    voice.stop(start + time);
  }
  click() {
    this.note(840, 400, 0.08, 0.12);
  }
  jump() {
    this.note(190, 610, 0.18, 0.085);
  }
  hit() {
    this.note(190, 48, 0.19, 0.33);
    this.note(1450, 290, 0.065, 0.07, 0, 'square');
  }
  boost() {
    for (const [i, f] of [523, 784, 1046].entries()) this.note(f, f * 1.1, 0.16, 0.11, i * 0.052);
  }
  cup() {
    for (const [i, f] of [523, 659, 784, 659, 784, 1046, 988, 1046].entries()) {
      this.note(f - 10, f, 0.36, 0.135, 0.54 + i * 0.144);
      this.note(f / 2, f / 2, 0.27, 0.064, 0.56 + i * 0.144, 'square');
    }
  }
  whistle() {
    this.note(1320, 1590, 0.21, 0.064, 0, 'sine');
    this.note(1440, 1510, 0.31, 0.075, 0.12, 'sine');
  }
  goal() {
    this.hit();
    for (const [i, f] of [392, 523, 659, 784, 1046].entries()) {
      this.note(f - 20, f, 0.34, 0.13, 0.08 * i);
      this.note(f / 2, f / 2, 0.32, 0.045, 0.08 * i, 'square');
    }
  }
}
