import assert from 'node:assert/strict';
import test from 'node:test';
import { Sound } from '../games/tin-tussle/sound.ts';

const ALL = [
  'click',
  'fire',
  'pop',
  'plink',
  'ricochet',
  'tread',
  'whirr',
  'crunch',
  'clatter',
  'win',
  'lose',
  'fanfare',
  'wind',
] as const;

test('constructs and survives every call with no audio context at all', () => {
  const sound = new Sound();
  assert.equal(sound.muted, false);
  sound.unlock();
  for (const name of ALL) sound[name]();
  sound.toggle();
  assert.equal(sound.muted, true);
  for (const name of ALL) sound[name]();
});

test('remembers mute across construction under the tin-tussle:muted key', () => {
  const store = new Map<string, string>();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
  };
  const first = new Sound();
  first.toggle();
  assert.equal(first.muted, true);
  assert.equal(store.get('tin-tussle:muted'), '1');
  assert.equal(new Sound().muted, true, 'a reload stays quiet');
  const second = new Sound();
  second.toggle();
  assert.equal(second.muted, false);
  assert.equal(store.get('tin-tussle:muted'), '0');
  assert.equal(new Sound().muted, false);
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem() {
      throw new Error('private mode');
    },
    setItem() {
      throw new Error('private mode');
    },
  };
  const guarded = new Sound();
  assert.equal(guarded.muted, false);
  guarded.toggle();
  assert.equal(guarded.muted, true);
  guarded.toggle();
  assert.equal(guarded.muted, false);
  (globalThis as { localStorage?: unknown }).localStorage = undefined;
});

class FakeParam {
  value = 0;
  steps: number[] = [];
  setValueAtTime(value: number) {
    this.value = value;
    this.steps.push(value);
  }
  exponentialRampToValueAtTime(value: number) {
    this.value = value;
  }
  linearRampToValueAtTime(value: number) {
    this.value = value;
  }
  cancelScheduledValues(_at: number) {}
}

class FakeNode {
  targets: FakeNode[] = [];
  disconnected = false;
  connect<T extends FakeNode>(target: T) {
    this.targets.push(target);
    return target;
  }
  disconnect() {
    this.disconnected = true;
  }
}

class FakeSource extends FakeNode {
  started: number | null = null;
  stopped: number | null = null;
  onended: (() => void) | null = null;
  start(at = 0) {
    this.started = at;
  }
  stop(at = 0) {
    this.stopped = at;
  }
  finish() {
    this.onended?.();
  }
}

class FakeOscillator extends FakeSource {
  type = 'sine';
  frequency = new FakeParam();
  detune = new FakeParam();
}

class FakeBuffer {
  data: Float32Array;
  constructor(frames: number) {
    this.data = new Float32Array(frames);
  }
  getChannelData() {
    return this.data;
  }
}

class FakeBufferSource extends FakeSource {
  buffer: FakeBuffer | null = null;
}

class FakeGain extends FakeNode {
  gain = new FakeParam();
}

class FakeBiquad extends FakeNode {
  type = 'lowpass';
  frequency = new FakeParam();
  Q = new FakeParam();
}

class FakeContext {
  currentTime = 0;
  sampleRate = 48000;
  state: AudioContextState = 'running';
  destination = new FakeNode();
  nodes: FakeNode[] = [];
  sources: FakeSource[] = [];
  oscillators: FakeOscillator[] = [];
  resumed = 0;
  private track<T extends FakeNode>(node: T) {
    this.nodes.push(node);
    return node;
  }
  createGain() {
    return this.track(new FakeGain());
  }
  createOscillator() {
    const osc = this.track(new FakeOscillator());
    this.sources.push(osc);
    this.oscillators.push(osc);
    return osc;
  }
  createBufferSource() {
    const src = this.track(new FakeBufferSource());
    this.sources.push(src);
    return src;
  }
  createBuffer(_channels: number, frames: number) {
    return new FakeBuffer(frames);
  }
  createBiquadFilter() {
    return this.track(new FakeBiquad());
  }
  resume() {
    this.resumed++;
    this.state = 'running';
    return Promise.resolve();
  }
}

let shared: FakeContext | null = null;

function fakeAudio() {
  if (shared) return shared;
  shared = new FakeContext();
  const ctx = shared;
  (globalThis as { AudioContext?: unknown }).AudioContext = class {
    constructor() {
      return ctx as unknown as object;
    }
  };
  return ctx;
}

function clocked() {
  const real = performance.now;
  let now = 1000;
  performance.now = () => now;
  return {
    tick(ms: number) {
      now += ms;
    },
    restore() {
      performance.now = real;
    },
  };
}

test('repeated play sounds nothing while muted and releases every node after', () => {
  const ctx = fakeAudio();
  const sound = new Sound();
  sound.unlock();
  ctx.state = 'suspended';
  sound.unlock();
  assert.equal(ctx.resumed, 1);
  ctx.currentTime = 2;
  for (const name of ALL) sound[name]();
  assert.equal(sound.muted, false);
  assert.ok(ctx.sources.length > 8, 'every voice built a graph');
  const master = ctx.nodes[0] as FakeGain;
  assert.equal(master.gain.value, 0.3);
  for (const source of ctx.sources) assert.notEqual(source.stopped, null, 'each source is stopped');
  for (const source of ctx.sources) source.finish();
  for (const node of ctx.nodes) {
    if (node !== master && node !== ctx.destination) assert.ok(node.disconnected, 'each node is released');
  }

  sound.toggle();
  assert.equal(sound.muted, true);
  assert.equal(master.gain.value, 0);
  const before = ctx.nodes.length;
  for (const name of ALL) sound[name]();
  assert.equal(ctx.nodes.length, before, 'mute builds nothing');

  sound.toggle();
  assert.equal(sound.muted, false);
  assert.equal(master.gain.value, 0.3, 'unmute restores the master gain');
});

test('tread and ricochet throttle to one sound per window', () => {
  const ctx = fakeAudio();
  const sound = new Sound();
  const clock = clocked();
  const treadFrom = ctx.sources.length;
  for (let i = 0; i < 8; i++) sound.tread();
  assert.equal(ctx.sources.length - treadFrom, 2, 'one tread step of two voices in a burst');
  clock.tick(100);
  sound.tread();
  assert.equal(ctx.sources.length - treadFrom, 4, 'a later step sounds again');

  const pingFrom = ctx.sources.length;
  sound.ricochet();
  clock.tick(15);
  sound.ricochet();
  assert.equal(ctx.sources.length - pingFrom, 3, 'a bounce inside 40ms is dropped');
  clock.tick(45);
  sound.ricochet();
  assert.equal(ctx.sources.length - pingFrom, 6, 'a later bounce sounds again');
  clock.restore();
});

test('ricochet pitch varies between bounces', () => {
  const ctx = fakeAudio();
  const sound = new Sound();
  const clock = clocked();
  const pitches: number[] = [];
  for (let i = 0; i < 6; i++) {
    const from = ctx.oscillators.length;
    sound.ricochet();
    pitches.push(ctx.oscillators[from].frequency.steps[0]);
    clock.tick(45);
  }
  clock.restore();
  assert.ok(new Set(pitches).size > 1, 'repeated bounces do not reuse one pitch');
});

test('the music box is remembered on its own key and starts on', () => {
  const store = new Map<string, string>();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
  };
  const first = new Sound();
  assert.equal(first.music, true, 'a first visit has the tune on');
  first.toggleMusic();
  assert.equal(first.music, false);
  assert.equal(store.get('tin-tussle:music'), '0');
  assert.equal(new Sound().music, false, 'a reload stays quiet');
  const second = new Sound();
  second.toggleMusic();
  assert.equal(store.get('tin-tussle:music'), '1');
  assert.equal(new Sound().music, true);
  (globalThis as { localStorage?: unknown }).localStorage = undefined;
  assert.equal(new Sound().music, true);
});
