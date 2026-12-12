/**
 * Tiny WebAudio synth. No audio files: every sound is generated.
 *
 *   const sfx = new Synth();            // safe to create before any user gesture
 *   sfx.tone({ freq: 660, duration: 0.08, type: 'square' });
 *   sfx.tone({ freq: 220, slideTo: 880, duration: 0.25 });          // pitch sweep
 *   sfx.noise({ duration: 0.3, filterFreq: 800 });                   // explosion / hit
 *   sfx.sequence([523, 659, 784], 0.09, { type: 'triangle' });       // jingle
 *   sfx.dispose();                      // in unmount()
 *
 * The AudioContext is created lazily and resumed on the first pointer or key
 * gesture, so browsers never log autoplay warnings. Calls made before audio is
 * unlocked are silently dropped. Mute state is shared by all games.
 */

export interface Envelope {
  /** Seconds to reach peak volume. Default 0.005. */
  attack?: number;
  /** Seconds from peak to silence (after any sustain). Default: rest of duration. */
  release?: number;
  /** Peak gain 0..1. Default 0.25. */
  volume?: number;
}

export interface ToneOptions extends Envelope {
  freq: number;
  /** Seconds. Default 0.15. */
  duration?: number;
  type?: OscillatorType;
  /** Exponential pitch slide to this frequency over the duration. */
  slideTo?: number;
  /** Seconds from now. Default 0. */
  delay?: number;
}

export interface NoiseOptions extends Envelope {
  duration?: number;
  /** Low-pass cutoff in Hz. Default 2000. */
  filterFreq?: number;
  /** Optional cutoff sweep target. */
  filterTo?: number;
  delay?: number;
}

const MUTE_KEY = 'flash-arcade:audio-muted';
const GESTURES = ['pointerdown', 'keydown', 'touchstart'] as const;

export class Synth {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = readMuted();

  constructor(private readonly volume = 0.6) {
    for (const g of GESTURES) window.addEventListener(g, this.unlock, { capture: true });
  }

  get ready(): boolean {
    return this.ctx?.state === 'running';
  }

  get isMuted(): boolean {
    return this.muted;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    try {
      localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
    } catch {
      /* storage unavailable */
    }
    if (this.master && this.ctx) this.master.gain.setValueAtTime(muted ? 0 : this.volume, this.ctx.currentTime);
  }

  toggleMuted(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  tone(o: ToneOptions): void {
    const ctx = this.live();
    if (!ctx || !this.master) return;
    const start = ctx.currentTime + (o.delay ?? 0);
    const duration = o.duration ?? 0.15;
    const osc = ctx.createOscillator();
    osc.type = o.type ?? 'square';
    osc.frequency.setValueAtTime(o.freq, start);
    if (o.slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.slideTo), start + duration);
    const gain = this.envelope(ctx, start, duration, o);
    osc.connect(gain).connect(this.master);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  noise(o: NoiseOptions = {}): void {
    const ctx = this.live();
    if (!ctx || !this.master) return;
    const start = ctx.currentTime + (o.delay ?? 0);
    const duration = o.duration ?? 0.2;
    const src = ctx.createBufferSource();
    src.buffer = this.whiteNoise(ctx);
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(o.filterFreq ?? 2000, start);
    if (o.filterTo) filter.frequency.exponentialRampToValueAtTime(Math.max(1, o.filterTo), start + duration);
    const gain = this.envelope(ctx, start, duration, o);
    src.connect(filter).connect(gain).connect(this.master);
    src.start(start);
    src.stop(start + duration + 0.02);
  }

  /** Plays frequencies one after another, `step` seconds apart. */
  sequence(freqs: readonly number[], step: number, base: Omit<ToneOptions, 'freq' | 'delay'> = {}): void {
    freqs.forEach((freq, i) => {
      if (freq > 0) this.tone({ duration: step * 0.9, ...base, freq, delay: i * step });
    });
  }

  dispose(): void {
    for (const g of GESTURES) window.removeEventListener(g, this.unlock, { capture: true });
    void this.ctx?.close().catch(() => undefined);
    this.ctx = null;
    this.master = null;
  }

  private readonly unlock = (): void => {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => undefined);
  };

  private live(): AudioContext | null {
    return this.ctx && this.ctx.state === 'running' && !this.muted ? this.ctx : null;
  }

  private envelope(ctx: AudioContext, start: number, duration: number, e: Envelope): GainNode {
    const gain = ctx.createGain();
    const attack = Math.min(e.attack ?? 0.005, duration);
    const peak = e.volume ?? 0.25;
    const release = Math.min(e.release ?? duration - attack, duration - attack);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak), start + attack);
    gain.gain.setValueAtTime(Math.max(0.0001, peak), start + duration - release);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    return gain;
  }

  private whiteNoise(ctx: AudioContext): AudioBuffer {
    if (!this.noiseBuffer) {
      this.noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    return this.noiseBuffer;
  }
}

function readMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}
