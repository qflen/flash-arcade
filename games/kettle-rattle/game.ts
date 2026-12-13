import { Keyboard, SINGLE_PLAYER } from '@shared/input';
import { Synth } from '@shared/audio';
import { createStore } from '@shared/storage';
import { createLoop, type Loop } from '@shared/loop';
import { exposeTestHooks } from '@shared/harness';
import { World } from './physics';
import { Kart, type CrashCause } from './rig';
import { PX_PER_M, TIERS, Track } from './track';
import { Renderer, type Burst, type Menu, type Puff, type Toast } from './render';

const SLUG = 'kettle-rattle';
export const W = 800;
export const H = 450;

type Scene = 'title' | 'playing' | 'paused' | 'lost';

export interface Save {
  best: number[];
  unlocked: number;
  cleared: boolean[];
  runs: number;
  flips: number;
}

export interface Run {
  world: World;
  track: Track;
  kart: Kart;
  tier: number;
  steam: number;
  distance: number;
  flips: number;
  water: number;
  cause: CrashCause | 'dry' | null;
  endTimer: number;
  dryTimer: number;
  clearedNow: boolean;
  newBest: boolean;
  ticks: number;
  nextSign: number;
  originX: number;
}

const START_X = 0;
const STEAM_MAX = 100;
const STEAM_THROTTLE = 2.4;
const HOP_COST = 10;
const WATER_GAIN = 18;
const FLIP_GAIN = 20;

let cleanup: (() => void) | null = null;

export function mount(el: HTMLElement): void {
  unmount();

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  canvas.tabIndex = 0;
  canvas.style.width = 'min(100vw, calc(100vh * 16 / 9))';
  canvas.style.imageRendering = 'auto';
  canvas.style.touchAction = 'none';
  el.append(canvas);
  canvas.focus();
  const ctx = canvas.getContext('2d')!;

  const keys = new Keyboard();
  const p1 = keys.player(SINGLE_PLAYER);
  const sfx = new Synth();
  const store = createStore<Save>(SLUG, { best: [0, 0, 0], unlocked: 1, cleared: [false, false, false], runs: 0, flips: 0 });
  const save = store.load();
  const view = new Renderer(ctx, W, H);

  let scene: Scene = 'title';
  let selected = Math.min(save.unlocked, TIERS.length) - 1;
  let run = newRun(selected, 0x51ab1e);
  const puffs: Puff[] = [];
  const toasts: Toast[] = [];
  const bursts: Burst[] = [];
  let shake = 0;
  let titleTime = 0;
  let engineTick = 0;
  let menu: Menu = 'main';
  let menuIndex = 0;
  let menuTime = 0;
  let resultChoice = 0;
  let slapped = false;
  let hover: string | null = null;

  const scribble = () => sfx.noise({ duration: 0.06, filterFreq: 5200, filterTo: 2400, volume: 0.07 });
  const pageFlip = () => sfx.noise({ duration: 0.22, filterFreq: 3200, filterTo: 500, volume: 0.12 });
  const thud = () => sfx.tone({ freq: 140, duration: 0.12, type: 'square', volume: 0.12 });

  function pick(i: number): void {
    const next = Math.max(0, Math.min(TIERS.length - 1, i));
    if (next !== selected) pageFlip();
    selected = next;
  }

  function toTitle(view_: Menu): void {
    scene = 'title';
    menu = view_;
    menuIndex = view_ === 'tracks' ? 1 : 0;
    selected = run.tier;
    run = newRun(selected, 0x51ab1e);
    puffs.length = bursts.length = toasts.length = 0;
  }

  function ride(tier: number): void {
    if (tier < save.unlocked) start(tier);
    else {
      thud();
      toast('That one is still locked');
    }
  }

  function activate(id: string): void {
    if (id === 'sound') {
      const muted = sfx.toggleMuted();
      if (scene !== 'title') toast(muted ? 'sound off' : 'sound on', '#ddd');
      return;
    }
    if (id === 'more') {
      window.location.href = '../';
      return;
    }
    if (scene === 'title') {
      const [kind, arg] = id.split(':');
      const n = Number(arg);
      if (kind === 'menu') {
        if (n !== menuIndex) menuTime = 0;
        menuIndex = n;
        if (n === 0) ride(selected);
        else if (n === 1) { menu = 'tracks'; pageFlip(); }
        else if (n === 2) { menu = 'howto'; pageFlip(); }
        else activate('more');
      } else if (kind === 'tab') {
        pick(n);
      } else if (kind === 'track') {
        if (n === selected) ride(n);
        else pick(n);
      } else if (id === 'back') {
        menu = 'main';
        pageFlip();
      }
    } else if (scene === 'paused') {
      if (id === 'resume') scene = 'playing';
      else if (id === 'tracks') toTitle('tracks');
    } else if (scene === 'lost' && run.endTimer > 0.7) {
      if (id === 'again') start(run.tier);
      else if (id === 'tracks') toTitle('tracks');
    }
  }

  const toCanvas = (e: PointerEvent): [number, number] => {
    const r = canvas.getBoundingClientRect();
    return [((e.clientX - r.left) * W) / r.width, ((e.clientY - r.top) * H) / r.height];
  };
  const onMove = (e: PointerEvent) => {
    const hit = view.hitAt(...toCanvas(e));
    hover = hit?.id ?? null;
    canvas.style.cursor = hit ? 'pointer' : 'default';
    if (!hit) return;
    if (scene === 'title' && hit.id.startsWith('menu:')) {
      const n = Number(hit.id.slice(5));
      if (n !== menuIndex) {
        menuIndex = n;
        menuTime = 0;
        scribble();
      }
    }
    if (scene === 'lost') {
      if (hit.id === 'again') resultChoice = 0;
      if (hit.id === 'tracks') resultChoice = 1;
    }
  };
  const onDown = (e: PointerEvent) => {
    const hit = view.hitAt(...toCanvas(e));
    if (hit) activate(hit.id);
  };
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerdown', onDown);

  function newRun(tier: number, seed: number): Run {
    const track = new Track(seed, TIERS[tier]);
    const world = new World(track);
    track.ensure(START_X + 2000);
    const kart = new Kart(world, START_X - 23, track.heightAt(START_X) - 13);
    return {
      world, track, kart, tier, steam: STEAM_MAX, distance: 0, flips: 0, water: 0, cause: null,
      endTimer: 0, dryTimer: 0, clearedNow: false, newBest: false, ticks: 0, nextSign: 100, originX: kart.x,
    };
  }

  function start(tier: number): void {
    selected = tier;
    run = newRun(tier, (Math.random() * 2 ** 32) >>> 0);
    puffs.length = toasts.length = bursts.length = 0;
    scene = 'playing';
    save.runs++;
    store.save(save);
    view.resetCamera(run);
    hover = null;
    sfx.sequence([392, 523, 659, 784], 0.07, { type: 'triangle', volume: 0.2 });
  }

  function toast(text: string, color = '#fff', big = false): void {
    toasts.push({ text, color, life: big ? 2.6 : 1.6, max: big ? 2.6 : 1.6, big });
    if (toasts.length > 4) toasts.shift();
  }

  function puff(x: number, y: number, vx: number, vy: number, size: number, life = 0.9): void {
    if (puffs.length > 90) puffs.shift();
    puffs.push({ x, y, vx, vy, size, life, max: life });
  }

  function crash(cause: CrashCause | 'dry'): void {
    const k = run.kart;
    run.cause = cause;
    run.endTimer = 0;
    k.detach();
    scene = 'lost';
    resultChoice = 0;
    slapped = false;
    shake = cause === 'dry' ? 0 : 10;
    const words: Record<CrashCause | 'dry', string> = {
      bonk: 'BONK!', splosh: 'SPLOSH!', topple: 'KER-FLUMP!', eject: 'WHOOPS!', dry: 'PFFFT...',
    };
    bursts.push({ x: k.head.x, y: k.head.y - 10, text: words[cause], t: 0 });
    if (cause === 'splosh') {
      sfx.noise({ duration: 0.5, filterFreq: 900, filterTo: 120, volume: 0.35 });
      sfx.tone({ freq: 300, slideTo: 90, duration: 0.35, type: 'sine', volume: 0.25 });
    } else if (cause === 'dry') {
      sfx.tone({ freq: 220, slideTo: 60, duration: 0.8, type: 'sawtooth', volume: 0.12 });
    } else {
      sfx.tone({ freq: 420, slideTo: 70, duration: 0.3, type: 'triangle', volume: 0.35 });
      sfx.noise({ duration: 0.18, filterFreq: 1400, filterTo: 200, volume: 0.3 });
      sfx.sequence([1568, 1319, 1568, 1319], 0.08, { type: 'sine', volume: 0.08 });
    }
    const best = save.best[run.tier] ?? 0;
    if (run.distance > best) {
      save.best[run.tier] = run.distance;
      run.newBest = best > 0 || run.distance > 0;
    }
    save.flips += run.flips;
    store.save(save);
  }

  function updatePlaying(dt: number): void {
    const r = run;
    const k = r.kart;
    const live = scene === 'playing';
    const canThrottle = live && r.steam > 0;
    const controls = {
      throttle: canThrottle && p1.isDown('up'),
      brake: live && p1.isDown('down'),
      lean: live ? p1.axisX() : 0,
      hop: live && p1.wasPressed('action'),
    };
    const hopped = k.drive(controls, dt, r.steam >= HOP_COST);
    if (hopped) {
      r.steam -= HOP_COST;
      sfx.tone({ freq: 900, slideTo: 1900, duration: 0.22, type: 'sine', volume: 0.18 });
      sfx.noise({ duration: 0.25, filterFreq: 3000, filterTo: 600, volume: 0.15 });
      for (let i = 0; i < 10; i++) puff(k.x + (Math.random() - 0.5) * 40, k.y + 6, (Math.random() - 0.5) * 120, 40 + Math.random() * 60, 6 + Math.random() * 6);
    }
    if (controls.throttle) r.steam = Math.max(0, r.steam - STEAM_THROTTLE * dt);

    r.world.step(dt);
    r.ticks++;
    const res = k.afterStep();

    const springHit = k.rw.contactKind === 'spring' || k.fw.contactKind === 'spring';
    if (springHit && k.airSteps === 0 && r.ticks % 4 === 0) sfx.tone({ freq: 180, slideTo: 720, duration: 0.25, type: 'square', volume: 0.12 });

    if (live) {
      const m = Math.max(0, Math.floor((k.x - r.originX) / PX_PER_M));
      if (m > r.distance) r.distance = m;
      if (r.distance >= r.nextSign) {
        toast(`${r.nextSign} m!`, '#ffe9a8');
        r.nextSign += 100;
      }
      const tier = TIERS[r.tier];
      if (!r.clearedNow && r.distance >= tier.goal && !save.cleared[r.tier]) {
        r.clearedNow = true;
        save.cleared[r.tier] = true;
        save.unlocked = Math.max(save.unlocked, Math.min(TIERS.length, r.tier + 2));
        store.save(save);
        const next = TIERS[r.tier + 1];
        toast('TRACK DONE!', '#ffd84a', true);
        if (next) toast(`${next.name} unlocked`, '#b8f0ff');
        sfx.sequence([523, 659, 784, 1047, 784, 1047], 0.09, { type: 'square', volume: 0.15 });
        view.confetti(k.x, k.y - 80);
      }
      if (res.flips && !res.crash) {
        const n = Math.abs(res.flips);
        r.flips += n;
        r.steam = Math.min(STEAM_MAX, r.steam + FLIP_GAIN * n);
        toast(`${n > 1 ? n + 'x ' : ''}${res.flips < 0 ? 'backflip' : 'frontflip'}! +steam`, '#ffb3e6');
        sfx.sequence([659, 880, 1175], 0.06, { type: 'triangle', volume: 0.18 });
      }
      for (const d of r.track.droplets) {
        if (d.taken) continue;
        const near = [k.lid, k.rw, k.fw, k.head, k.spout].some((p) => Math.abs(p.x - d.x) < 22 && Math.abs(p.y - d.y) < 26);
        if (near) {
          d.taken = true;
          r.water++;
          r.steam = Math.min(STEAM_MAX, r.steam + WATER_GAIN);
          sfx.tone({ freq: 880, slideTo: 1320, duration: 0.1, type: 'sine', volume: 0.18 });
        }
      }
      if (res.crash) crash(res.crash);
      else if (r.steam <= 0 && k.grounded && Math.abs(k.speed) < 20) {
        if (++r.dryTimer > 90) crash('dry');
      } else r.dryTimer = 0;
    } else {
      r.endTimer += dt;
    }

    // Steam effects and engine putter.
    if (k.attached && (controls.throttle ? r.ticks % 3 === 0 : r.ticks % 14 === 0)) {
      const a = k.angle;
      puff(k.spout.x + Math.cos(a) * 4, k.spout.y - 4, Math.cos(a) * 40 - 20, -50 - Math.random() * 30, controls.throttle ? 5 : 3.5);
    }
    if (controls.throttle && ++engineTick % Math.max(4, Math.round(12 - Math.abs(k.speed) / 50)) === 0) {
      sfx.tone({ freq: 70 + Math.abs(k.speed) / 6, duration: 0.05, type: 'square', volume: 0.05 });
    }

    r.track.ensure(k.x + W * 2);
    r.track.prune(r.distance * PX_PER_M - W * 4);
  }

  const loop: Loop = createLoop({
    update(dt) {
      if (keys.wasPressed('KeyM')) activate('sound');
      if (scene === 'title') {
        titleTime += dt;
        menuTime += dt;
        if (menu === 'main') {
          if (p1.wasPressed('up') || p1.wasPressed('down')) {
            menuIndex = (menuIndex + (p1.wasPressed('up') ? 3 : 1)) % 4;
            menuTime = 0;
            scribble();
          }
          if (p1.wasPressed('left')) pick(selected - 1);
          if (p1.wasPressed('right')) pick(selected + 1);
          if (p1.wasPressed('action')) activate(`menu:${menuIndex}`);
        } else if (menu === 'tracks') {
          if (p1.wasPressed('left') || p1.wasPressed('up')) pick(selected - 1);
          if (p1.wasPressed('right') || p1.wasPressed('down')) pick(selected + 1);
          if (p1.wasPressed('action')) ride(selected);
          else if (keys.wasPressed('Escape') || keys.wasPressed('Backspace')) activate('back');
        } else if (p1.wasPressed('action') || keys.wasPressed('Escape') || keys.wasPressed('Backspace')) activate('back');
        // Idle demo: the kart putters on the start line.
        run.kart.drive({ throttle: false, brake: false, lean: 0, hop: false }, dt, false);
        run.world.step(dt);
        run.ticks++;
        if (run.ticks % 12 === 0) puff(run.kart.spout.x, run.kart.spout.y - 4, -10, -45 - Math.random() * 25, 4);
      } else if (scene === 'paused') {
        if (keys.wasPressed('KeyP') || p1.wasPressed('action')) scene = 'playing';
        else if (keys.wasPressed('Escape')) toTitle('tracks');
      } else {
        if (scene === 'playing' && (keys.wasPressed('KeyP') || keys.wasPressed('Escape'))) {
          scene = 'paused';
        } else {
          updatePlaying(dt);
          if (scene === 'playing' && keys.wasPressed('KeyR')) start(run.tier);
          else if (scene === 'lost') {
            if (!slapped && run.endTimer > 0.9) {
              slapped = true;
              sfx.noise({ duration: 0.09, filterFreq: 900, filterTo: 200, volume: 0.3 });
              sfx.tone({ freq: 110, slideTo: 60, duration: 0.1, type: 'sine', volume: 0.25 });
            }
            if (run.endTimer > 0.7) {
              if (p1.wasPressed('left') || p1.wasPressed('right')) {
                resultChoice = 1 - resultChoice;
                scribble();
              }
              if (keys.wasPressed('KeyR')) start(run.tier);
              else if (p1.wasPressed('action')) activate(resultChoice === 0 ? 'again' : 'tracks');
              else if (keys.wasPressed('Escape')) toTitle('tracks');
            }
          }
        }
      }

      for (const p of puffs) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.97;
        p.vy *= 0.97;
        p.life -= dt;
      }
      while (puffs.length && puffs[0].life <= 0) puffs.shift();
      for (const t of toasts) t.life -= dt;
      while (toasts.length && toasts[0].life <= 0) toasts.shift();
      for (const b of bursts) b.t += dt;
      shake *= 0.88;
      view.tick(dt, run, scene === 'title', scene === 'lost');
      keys.endFrame();
    },
    render() {
      view.draw({
        scene, run, save, selected, puffs, toasts, bursts, shake, titleTime,
        muted: sfx.isMuted, steamMax: STEAM_MAX, menu, menuIndex, menuTime, resultChoice, hover,
      });
    },
  });
  view.resetCamera(run);
  loop.start();

  const clearHooks = exposeTestHooks(SLUG, () => ({
    state: scene,
    score: run.distance,
    level: run.tier + 1,
    best: save.best[run.tier] ?? 0,
    unlocked: save.unlocked,
    steam: Math.round(run.steam),
    flips: run.flips,
    cause: run.cause,
    canRetry: scene === 'lost' && run.endTimer > 0.7,
    attached: run.kart.attached,
    x: Math.round(run.kart.x),
    speed: Math.round(run.kart.speed),
    angle: Number(run.kart.angle.toFixed(2)),
    grounded: run.kart.grounded,
    slope: Number(Math.atan2(run.track.heightAt(run.kart.x + 25) - run.track.heightAt(run.kart.x - 25), 50).toFixed(2)),
    ticks: loop.ticks,
  }));

  cleanup = () => {
    loop.stop();
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerdown', onDown);
    keys.dispose();
    sfx.dispose();
    clearHooks();
    canvas.remove();
  };
}

export function unmount(): void {
  cleanup?.();
  cleanup = null;
}
