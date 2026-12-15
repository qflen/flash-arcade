const store = 'volt-and-moss:sound';
const musicStore = 'volt-and-moss:music';
const RATE = 44100;

export function soundBox() {
  let audio: AudioContext | undefined;
  let enabled = true;
  let music = true;
  let bed: { source: AudioBufferSourceNode; gain: GainNode } | undefined;
  let bedChapter = -1;
  const beds: Float32Array[] = [];
  try {
    enabled = localStorage.getItem(store) !== 'off';
    music = localStorage.getItem(musicStore) !== 'off';
  } catch {}

  function note(start: number, end: number, duration: number, delay = 0, wave: OscillatorType = 'triangle', gain = 0.11) {
    if (!audio || !enabled) return;
    const oscillator = audio.createOscillator();
    const level = audio.createGain();
    const when = audio.currentTime + delay;
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(start, when);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, end), when + duration);
    level.gain.setValueAtTime(0, when);
    level.gain.linearRampToValueAtTime(gain, when + 0.006);
    level.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    oscillator.connect(level).connect(audio.destination);
    oscillator.start(when);
    oscillator.stop(when + duration);
  }

  function noise(duration: number, cutoff: number, delay = 0, gain = 0.12, highpass = false) {
    if (!audio || !enabled) return;
    const length = Math.ceil(duration * audio.sampleRate);
    const buffer = audio.createBuffer(1, length, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 2;
    const source = audio.createBufferSource();
    const filter = audio.createBiquadFilter();
    const level = audio.createGain();
    filter.type = highpass ? 'highpass' : 'lowpass';
    filter.frequency.value = cutoff;
    level.gain.value = gain;
    source.buffer = buffer;
    source.connect(filter).connect(level).connect(audio.destination);
    source.start(audio.currentTime + delay);
  }

  /** Six seconds of looping room tone per chapter, synthesised once at startup. */
  function bedsample(chapter: number) {
    if (beds[chapter]) return beds[chapter];
    const length = 6 * RATE;
    const data = new Float32Array(length);
    const hum = 47 + chapter * 6;
    for (let i = 0; i < length; i++) {
      const t = i / RATE;
      let v = Math.sin(2 * Math.PI * hum * t) * 0.35 + Math.sin(2 * Math.PI * hum * 2 * t) * 0.14;
      if (chapter === 1) v += Math.sin(2 * Math.PI * 71 * t) * 0.22 + (i % 9000 < 8 ? 0.6 : 0);
      if (chapter === 2) v = Math.sin(2 * Math.PI * 33 * t) * 0.16 + (i % 26000 < 40 ? (Math.random() - 0.5) * 0.9 : 0);
      if (chapter === 3) v = Math.sin(2 * Math.PI * 53 * t) * 0.4 + Math.sin(2 * Math.PI * 159 * t) * 0.1;
      data[i] = v;
    }
    const fade = 0.9 * RATE;
    for (let i = 0; i < fade; i++) {
      data[i] *= i / fade;
      data[length - 1 - i] *= i / fade;
    }
    return (beds[chapter] = data);
  }

  return {
    prepare() {
      for (let chapter = 0; chapter < 4; chapter++) bedsample(chapter);
    },
    unlock() {
      if (!window.AudioContext) return;
      audio ??= new AudioContext();
      if (audio.state === 'suspended') void audio.resume();
    },
    toggle() {
      enabled = !enabled;
      if (enabled) note(280, 540, 0.15);
      try {
        localStorage.setItem(store, enabled ? 'on' : 'off');
      } catch {}
    },
    music() {
      music = !music;
      bedChapter = -1;
      bed?.gain.gain.setTargetAtTime(music ? 0.024 : 0, audio?.currentTime ?? 0, 0.04);
      try {
        localStorage.setItem(musicStore, music ? 'on' : 'off');
      } catch {}
    },
    get enabled() {
      return enabled;
    },
    get musicOn() {
      return music;
    },
    /** A quiet looping bed: mains hum for the yard and hall, air and drips in the house, a hot 50 Hz for the core. */
    bed(chapter: number) {
      if (!audio || !music || chapter === bedChapter) return;
      bedChapter = chapter;
      const data = bedsample(chapter);
      bed?.source.stop();
      const buffer = audio.createBuffer(1, Math.floor((data.length * audio.sampleRate) / RATE), audio.sampleRate);
      const out = buffer.getChannelData(0);
      const stride = data.length / out.length;
      for (let i = 0; i < out.length; i++) out[i] = data[Math.floor(i * stride)];
      const source = audio.createBufferSource();
      const gain = audio.createGain();
      source.buffer = buffer;
      source.loop = true;
      gain.gain.value = chapter === 2 ? 0.03 : 0.024;
      source.connect(gain).connect(audio.destination);
      source.start();
      bed = { source, gain };
    },
    click() {
      note(460, 90, 0.06);
      note(180, 32, 0.11, 0.04);
    },
    spring(i: number, powered = false) {
      note(i ? 158 : 316, i ? 391 : 782, 0.18, 0, 'triangle', powered ? 0.16 : 0.11);
      if (powered) noise(0.22, 2200, 0, 0.07, true);
    },
    land() {
      note(112, 24, 0.09);
      noise(0.07, 900, 0, 0.05);
    },
    pickup(i: number) {
      const base = i ? 523.25 : 659.25;
      note(base, base, 0.21);
      note(base * 1.5, base * 1.5, 0.33, 0.08, 'sine');
    },
    lever(on: boolean) {
      noise(0.05, 2600, 0, 0.1, true);
      note(on ? 210 : 150, on ? 88 : 70, 0.1, 0.015, 'square', 0.07);
    },
    plate(down: boolean) {
      note(down ? 92 : 118, down ? 40 : 60, 0.16, 0, 'sine', 0.16);
      noise(0.09, 420, 0, 0.07);
    },
    chain(rate: number) {
      const tick = 0.016 + 0.008 * Math.min(1, rate);
      noise(0.03, 3400, 0, 0.045, true);
      noise(tick, 2100, 0.05, 0.035, true);
    },
    spark() {
      noise(0.04, 5200, 0, 0.06, true);
      note(2800, 900, 0.05, 0.01, 'sawtooth', 0.03);
    },
    door() {
      note(392, 392, 0.35, 0, 'sine', 0.08);
      note(523.25, 523.25, 0.5, 0.07, 'sine', 0.08);
      note(784, 784, 0.62, 0.15, 'sine', 0.05);
    },
    bud() {
      note(160, 620, 0.22, 0, 'sine', 0.12);
      noise(0.14, 1600, 0.02, 0.05);
    },
    copy() {
      note(880, 880, 0.08, 0, 'square', 0.06);
      note(1320, 1320, 0.1, 0.07, 'square', 0.05);
    },
    won() {
      [261.6, 392, 523.2, 659.2, 784, 1046.4].forEach((f, i) => note(f, f, 0.52, i * 0.09));
    },
    lost() {
      note(420, 41, 0.48, 0, 'sawtooth');
    },
    close() {
      bed?.source.stop();
      void audio?.close();
    },
  };
}
