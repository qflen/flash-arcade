export function soundBox() {
  let audio: AudioContext | undefined;
  let enabled = true;
  function note(start: number, end: number, duration: number, delay = 0, wave: OscillatorType = 'triangle') {
    if (!audio || !enabled) return;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    const when = audio.currentTime + delay;
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(start, when);
    oscillator.frequency.exponentialRampToValueAtTime(end, when + duration);
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(0.11, when + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(when);
    oscillator.stop(when + duration);
  }
  return {
    unlock() {
      if (!window.AudioContext) return;
      audio ??= new AudioContext();
      if (audio.state === 'suspended') void audio.resume();
    },
    toggle() { enabled = !enabled; note(280, 540, 0.15); },
    get enabled() { return enabled; },
    click() { note(460, 90, 0.06); note(180, 32, 0.11, 0.04); },
    spring(i: number) { note(i ? 158 : 316, i ? 391 : 782, 0.18); },
    land() { note(112, 24, 0.09); },
    pickup(i: number) {
      const base = i ? 523.25 : 659.25;
      note(base, base, 0.21);
      note(base * 1.5, base * 1.5, 0.33, 0.08, 'sine');
    },
    won() {
      [261.6, 392, 523.2, 659.2, 784, 1046.4].forEach((f, i) => note(f, f, 0.52, i * 0.09));
    },
    lost() { note(420, 41, 0.48, 0, 'sawtooth'); },
    close() { void audio?.close(); },
  };
}
