import { Keyboard } from '@shared/input';
import { Synth } from '@shared/audio';
import { createStore } from '@shared/storage';
import { createLoop, type Loop } from '@shared/loop';
import { exposeTestHooks } from '@shared/harness';
import { LEVELS } from './levels';
import { TITLE_MAP } from './title';
import { SOLUTIONS } from './solutions';
import { frames, type Frame } from './solver';
import { HEROES, IDLE, TILE, World, starsFor, type Cause, type PadInput, type Who, type WorldEvent } from './world';
import {
  COLORS, FONT, VIEW_H, VIEW_W, bigText, buildStatic, drawCrate, drawDoor, drawExit, drawGem,
  drawGlow, drawHazards, drawHero, drawLever, drawPlate, drawPlatform, drawStar, drawTrack, label, roundRect, type HeroPose,
} from './render';

const SLUG = 'volt-and-moss';
const HUD = 40;
const W = VIEW_W;
const H = VIEW_H + HUD;

type Scene = 'title' | 'select' | 'playing' | 'paused' | 'cleared' | 'complete';

interface Save {
  unlocked: number;
  stars: number[];
  times: number[];
}

const KEYS: Record<Who, { left: string; right: string; jump: string; use: string }> = {
  volt: { left: 'KeyA', right: 'KeyD', jump: 'KeyW', use: 'KeyS' },
  moss: { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', use: 'ArrowDown' },
};

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  kind: 'dot' | 'spark' | 'leaf' | 'ring' | 'star';
  grav: number;
  spin: number;
}

interface HeroFx extends HeroPose {
  blinkT: number;
  dustT: number;
}

const fmt = (s: number) => {
  const m = Math.floor(s / 60);
  const r = s - m * 60;
  return `${m}:${r < 10 ? '0' : ''}${r.toFixed(1)}`;
};

let cleanup: (() => void) | null = null;

export function mount(el: HTMLElement): void {
  unmount();

  const canvas = document.createElement('canvas');
  const dpr = Math.min(2, Math.max(1, Math.round(window.devicePixelRatio || 1)));
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', 'Volt & Moss');
  el.append(canvas);
  canvas.focus();
  const ctx = canvas.getContext('2d')!;

  const keys = new Keyboard();
  const sfx = new Synth();
  const store = createStore<Save>(SLUG, { unlocked: 1, stars: [], times: [] });
  let save = store.load();

  let scene: Scene = 'title';
  let levelIndex = Math.min(save.unlocked, LEVELS.length) - 1;
  let cursor = levelIndex;
  let world = new World(LEVELS[levelIndex]);
  let staticLayer: HTMLCanvasElement | null = null;
  let deaths = 0;
  let deathTimer = 0;
  let clearTimer = 0;
  let sceneTime = 0;
  let t = 0;
  let shake = 0;
  let flash = 0;
  let flashColor = '#fff';
  let hintTime = 0;
  let lastCause: Cause = 'tar';
  let demo: Generator<Frame, void, void> | null = null;
  let demoDone = false;
  let result = { stars: 0, time: 0, gems: 0, total: 0, best: false, revealed: 0 };
  const particles: Particle[] = [];
  const prev = new Map<object, { x: number; y: number }>();
  const fx: Record<Who, HeroFx> = { volt: newFx(1), moss: newFx(-1) };
  const titleWorld = new World(TITLE_MAP);
  const titleLayer = buildStatic(titleWorld, dpr);

  function newFx(facing: number): HeroFx {
    return { sx: 1, sy: 1, facing, run: 0, air: false, vy: 0, blink: false, happy: 0, blinkT: 2 + Math.random() * 2, dustT: 0 };
  }

  const totalStars = () => save.stars.reduce((a, b) => a + (b || 0), 0);

  function startLevel(i: number, fresh = true, watch = false): void {
    levelIndex = i;
    world = new World(LEVELS[i]);
    demo = watch ? frames(world, SOLUTIONS[i]) : null;
    demoDone = false;
    staticLayer = buildStatic(world, dpr);
    prev.clear();
    particles.length = 0;
    fx.volt = newFx(1);
    fx.moss = newFx(-1);
    deathTimer = 0;
    clearTimer = 0;
    if (fresh) {
      deaths = 0;
      hintTime = 0;
    }
    scene = 'playing';
    sceneTime = 0;
  }

  function pad(who: Who): PadInput {
    const k = KEYS[who];
    return {
      left: keys.isDown(k.left),
      right: keys.isDown(k.right),
      jump: keys.isDown(k.jump),
      jumpPressed: keys.wasPressed(k.jump),
      usePressed: keys.wasPressed(k.use),
    };
  }

  const confirm = () => keys.anyPressed(['Enter', 'Space', 'NumpadEnter']);
  const back = () => keys.anyPressed(['Escape']);

  // ------------------------------------------------------------ particles

  function emit(x: number, y: number, n: number, o: Partial<Particle> & { speed?: number; spread?: number; dir?: number; colors?: string[] }): void {
    for (let i = 0; i < n && particles.length < 700; i++) {
      const a = (o.dir ?? -Math.PI / 2) + (Math.random() - 0.5) * (o.spread ?? Math.PI * 2);
      const sp = (o.speed ?? 120) * (0.4 + Math.random() * 0.8);
      const max = (o.max ?? 0.6) * (0.6 + Math.random() * 0.6);
      particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: max, max,
        size: (o.size ?? 3) * (0.6 + Math.random() * 0.8),
        color: o.colors ? o.colors[Math.floor(Math.random() * o.colors.length)] : (o.color ?? '#fff'),
        kind: o.kind ?? 'dot', grav: o.grav ?? 300, spin: (Math.random() - 0.5) * 10,
      });
    }
  }

  function updateParticles(dt: number): void {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.vy += p.grav * dt;
      if (p.kind === 'leaf') {
        p.vx *= 0.96;
        p.vy = Math.min(p.vy, 60);
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  function drawParticles(): void {
    for (const p of particles) {
      const a = Math.min(1, p.life / p.max * 1.5);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.strokeStyle = p.color;
      switch (p.kind) {
        case 'dot':
          ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
          break;
        case 'spark':
          ctx.lineWidth = Math.max(1, p.size * 0.5);
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
          ctx.stroke();
          break;
        case 'leaf':
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.spin * (p.max - p.life));
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size, p.size * 0.45, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          break;
        case 'ring': {
          const k = 1 - p.life / p.max;
          ctx.lineWidth = 3 * (1 - k) + 0.5;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size + k * 26, 0, Math.PI * 2);
          ctx.stroke();
          break;
        }
        case 'star':
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.spin * (p.max - p.life));
          ctx.fillRect(-p.size / 2, -p.size / 6, p.size, p.size / 3);
          ctx.fillRect(-p.size / 6, -p.size / 2, p.size / 3, p.size);
          ctx.restore();
          break;
      }
    }
    ctx.globalAlpha = 1;
  }

  // ------------------------------------------------------------ world events -> juice

  function onEvent(e: WorldEvent): void {
    switch (e.type) {
      case 'jump': {
        const f = fx[e.who];
        f.sx = 0.72;
        f.sy = 1.32;
        if (e.who === 'volt') {
          emit(e.x, e.y, 7, { kind: 'spark', colors: ['#fff27a', '#ffd23f', '#6ff7ff'], speed: 160, dir: Math.PI / 2, spread: 2.4, max: 0.3, grav: 0 });
          sfx.tone({ freq: 330, slideTo: 700, duration: 0.11, type: 'square', volume: 0.08 });
        } else {
          emit(e.x, e.y, 5, { kind: 'leaf', colors: ['#58d68d', '#8ef0b0', '#2f8f57'], speed: 90, dir: Math.PI / 2, spread: 2.6, max: 0.7, grav: 120, size: 4 });
          sfx.tone({ freq: 260, slideTo: 560, duration: 0.13, type: 'triangle', volume: 0.14 });
        }
        break;
      }
      case 'land': {
        if (e.speed < 160) break;
        const k = Math.min(1, e.speed / 800);
        const f = fx[e.who];
        f.sx = 1 + 0.35 * k;
        f.sy = 1 - 0.3 * k;
        emit(e.x, e.y, 4 + Math.floor(k * 6), { color: 'rgba(200,205,240,0.8)', speed: 90 * k + 30, dir: -Math.PI / 2, spread: Math.PI * 0.9, max: 0.35, grav: 200, size: 3 });
        if (e.speed > 700) shake = Math.max(shake, 3);
        sfx.noise({ duration: 0.06, filterFreq: 500 + k * 400, volume: 0.08 + k * 0.1 });
        break;
      }
      case 'gem': {
        const cols = e.who === 'volt' ? ['#fff27a', '#ffd23f', '#ffffff'] : ['#8ef0b0', '#58d68d', '#ffffff'];
        emit(e.x, e.y, 16, { kind: 'star', colors: cols, speed: 170, max: 0.55, grav: 120, size: 6 });
        emit(e.x, e.y, 1, { kind: 'ring', color: cols[0], speed: 0, max: 0.4, grav: 0, size: 6 });
        const base = e.who === 'volt' ? 880 : 660;
        const step = Math.pow(2, (Math.min(e.count, 12) - 1) / 12);
        sfx.sequence([base * step, base * step * 1.5], 0.06, { type: e.who === 'volt' ? 'square' : 'triangle', volume: 0.1 });
        break;
      }
      case 'die': {
        lastCause = e.cause;
        const cols = e.who === 'volt' ? ['#ffd23f', '#fff27a', '#f29e1f', '#2a2f55'] : ['#58d68d', '#1f9e5a', '#ff6fae', '#8ef0b0'];
        const cause = e.cause === 'electric' ? ['#6ff7ff', '#ffffff'] : e.cause === 'thorns' ? ['#a5397f', '#ff9bd2'] : ['#111018', '#5a3a8a'];
        emit(e.x, e.y, 34, { kind: e.who === 'moss' ? 'leaf' : 'spark', colors: cols, speed: 260, max: 0.9, grav: 500, size: 5 });
        emit(e.x, e.y, 18, { colors: cause, speed: 200, max: 0.7, grav: 300, size: 4 });
        emit(e.x, e.y, 1, { kind: 'ring', color: cols[0], speed: 0, max: 0.5, grav: 0, size: 8 });
        shake = 12;
        flash = 0.35;
        flashColor = e.cause === 'electric' ? '#bff8ff' : e.cause === 'thorns' ? '#ffb3dc' : '#b9a6ff';
        sfx.noise({ duration: 0.45, filterFreq: 2400, filterTo: 200, volume: 0.3 });
        sfx.tone({ freq: 520, slideTo: 60, duration: 0.5, type: 'sawtooth', volume: 0.12 });
        break;
      }
      case 'lever':
        emit(e.x, e.y, 6, { kind: 'spark', color: '#ffffff', speed: 120, max: 0.25, grav: 0 });
        sfx.tone({ freq: e.on ? 1200 : 900, duration: 0.03, type: 'square', volume: 0.12 });
        sfx.tone({ freq: e.on ? 600 : 450, duration: 0.06, type: 'square', volume: 0.08, delay: 0.04 });
        break;
      case 'plate':
        sfx.tone({ freq: e.down ? 180 : 240, slideTo: e.down ? 120 : 320, duration: 0.09, type: 'triangle', volume: 0.2 });
        if (e.down) emit(e.x, e.y, 5, { color: 'rgba(220,220,255,0.7)', speed: 60, dir: -Math.PI / 2, spread: 2.6, max: 0.3, grav: 150 });
        break;
      case 'door':
        sfx.noise({ duration: 0.35, filterFreq: e.open ? 300 : 1400, filterTo: e.open ? 1400 : 300, volume: 0.12 });
        sfx.tone({ freq: e.open ? 120 : 160, slideTo: e.open ? 200 : 90, duration: 0.3, type: 'sawtooth', volume: 0.04 });
        break;
      case 'exit':
        if (e.on) {
          sfx.tone({ freq: e.who === 'volt' ? 1046 : 784, duration: 0.12, type: 'triangle', volume: 0.12 });
          const ex = world.exits[e.who];
          emit(ex.x + TILE / 2, ex.y + TILE, 8, { kind: 'star', color: e.who === 'volt' ? COLORS.voltGlow : COLORS.mossGlow, speed: 70, max: 0.6, grav: -40, size: 5 });
        }
        break;
      case 'push':
        emit(e.x, e.y, 2, { color: 'rgba(200,180,150,0.7)', speed: 40, dir: -Math.PI / 2, spread: 2, max: 0.3, grav: 100 });
        sfx.noise({ duration: 0.05, filterFreq: 300, volume: 0.06 });
        break;
      case 'thud':
        emit(e.x, e.y, 8, { color: 'rgba(200,180,150,0.8)', speed: 80, dir: -Math.PI / 2, spread: 2.8, max: 0.4, grav: 150 });
        sfx.noise({ duration: 0.12, filterFreq: 260, volume: 0.25 });
        shake = Math.max(shake, 4);
        break;
      case 'clear':
        break;
    }
  }

  function onCleared(): void {
    const gems = world.gemsTaken;
    const stars = starsFor(world.def, world.time, gems, world.gemTotal);
    const i = levelIndex;
    const best = (save.stars[i] ?? 0) < stars || !save.times[i] || world.time < save.times[i];
    const next = { ...save, stars: [...save.stars], times: [...save.times] };
    next.stars[i] = Math.max(next.stars[i] ?? 0, stars);
    next.times[i] = next.times[i] ? Math.min(next.times[i], world.time) : world.time;
    next.unlocked = Math.max(next.unlocked, Math.min(LEVELS.length, i + 2));
    save = next;
    store.save(save);
    result = { stars, time: world.time, gems, total: world.gemTotal, best, revealed: 0 };
    scene = 'cleared';
    sceneTime = 0;
    sfx.sequence([523, 659, 784, 1046], 0.1, { type: 'square', volume: 0.1 });
    sfx.sequence([262, 330, 392, 523], 0.1, { type: 'triangle', volume: 0.14 });
  }

  // ------------------------------------------------------------ update

  function updateHeroFx(dt: number): void {
    for (const who of HEROES) {
      const f = fx[who];
      const p = world.players[who];
      f.sx += (1 - f.sx) * Math.min(1, dt * 14);
      f.sy += (1 - f.sy) * Math.min(1, dt * 14);
      f.facing = p.facing;
      f.air = !p.grounded;
      f.vy = p.vy;
      f.run = p.runTime;
      f.happy += ((p.atExit ? 1 : 0) - f.happy) * Math.min(1, dt * 8);
      f.blinkT -= dt;
      f.blink = f.blinkT < 0.12;
      if (f.blinkT < 0) f.blinkT = 2 + Math.random() * 3;
      if (p.grounded && Math.abs(p.vx) > 120 && p.alive) {
        f.dustT -= dt;
        if (f.dustT <= 0) {
          f.dustT = 0.11;
          emit(p.x + p.w / 2 - p.facing * 8, p.y + p.h, 1, { color: 'rgba(200,205,240,0.5)', speed: 30, dir: -Math.PI / 2 - p.facing * 0.8, spread: 0.6, max: 0.35, grav: -20, size: 4 });
        }
      }
      if (who === 'volt' && p.alive && Math.random() < dt * 2.5) {
        emit(p.x + p.w / 2 - p.facing * 2, p.y - 10, 2, { kind: 'spark', color: '#fff27a', speed: 70, max: 0.2, grav: 0 });
      }
    }
  }

  function ambient(dt: number): void {
    // Sparks off live floors, now and then.
    if (Math.random() < dt * 6) {
      const x = Math.floor(Math.random() * 30);
      const y = Math.floor(Math.random() * 18);
      if (world.tileAt(x, y) === 'E') emit(x * TILE + Math.random() * TILE, y * TILE, 2, { kind: 'spark', colors: ['#6ff7ff', '#fff27a'], speed: 110, dir: -Math.PI / 2, spread: 1.6, max: 0.25, grav: 200 });
    }
  }

  function snapshot(): void {
    for (const who of HEROES) prev.set(world.players[who], { x: world.players[who].x, y: world.players[who].y });
    for (const c of world.crates) prev.set(c, { x: c.x, y: c.y });
    for (const p of world.platforms) prev.set(p, { x: p.x, y: p.y });
  }

  function update(dt: number): void {
    t += dt;
    sceneTime += dt;
    shake = Math.max(0, shake - dt * 30);
    flash = Math.max(0, flash - dt);
    if (keys.wasPressed('KeyM')) sfx.toggleMuted();

    switch (scene) {
      case 'title':
        if (confirm()) {
          scene = 'select';
          sceneTime = 0;
          cursor = Math.min(save.unlocked, LEVELS.length) - 1;
          sfx.sequence([392, 523, 784], 0.07, { type: 'triangle', volume: 0.15 });
        }
        break;
      case 'select': {
        const dx = (keys.anyPressed(['ArrowRight', 'KeyD']) ? 1 : 0) - (keys.anyPressed(['ArrowLeft', 'KeyA']) ? 1 : 0);
        const dy = (keys.anyPressed(['ArrowDown', 'KeyS']) ? 1 : 0) - (keys.anyPressed(['ArrowUp', 'KeyW']) ? 1 : 0);
        if (dx || dy) {
          const next = Math.max(0, Math.min(LEVELS.length - 1, cursor + dx + dy * 5));
          if (next !== cursor) {
            cursor = next;
            sfx.tone({ freq: 660, duration: 0.04, type: 'square', volume: 0.06 });
          }
        }
        if (confirm()) {
          if (cursor < save.unlocked) {
            sfx.sequence([523, 784], 0.07, { type: 'square', volume: 0.1 });
            startLevel(cursor);
          } else sfx.tone({ freq: 140, duration: 0.15, type: 'sawtooth', volume: 0.1 });
        } else if (back()) {
          scene = 'title';
          sceneTime = 0;
        }
        break;
      }
      case 'playing': {
        if (back() || keys.wasPressed('KeyP')) {
          scene = 'paused';
          break;
        }
        if (keys.wasPressed('KeyR') && world.status === 'playing') {
          startLevel(levelIndex, false);
          break;
        }
        if (keys.wasPressed('KeyH') && !demo) {
          startLevel(levelIndex, false, true);
          break;
        }
        if (demo && (confirm() || keys.wasPressed('KeyH'))) {
          startLevel(levelIndex, false);
          break;
        }
        hintTime += dt;
        snapshot();
        let input: Frame = { volt: IDLE, moss: IDLE };
        if (demo) {
          const next = demo.next();
          if (next.done) demoDone = true;
          else input = next.value;
        } else if (world.status === 'playing') input = { volt: pad('volt'), moss: pad('moss') };
        world.step(input);
        for (const e of world.events) onEvent(e);
        updateHeroFx(dt);
        ambient(dt);
        if (demoDone && world.status === 'playing') startLevel(levelIndex, false);
        if (world.status === 'dead') {
          deathTimer += dt;
          if (deathTimer > 1.1) {
            deaths++;
            startLevel(levelIndex, false);
          }
        } else if (world.status === 'cleared') {
          clearTimer += dt;
          if (clearTimer === dt) {
            for (const who of HEROES) {
              const ex = world.exits[who];
              emit(ex.x + TILE / 2, ex.y + 10, 30, { kind: 'star', colors: ['#ffd23f', '#58d68d', '#ff6fae', '#6ff7ff', '#ffffff'], speed: 260, max: 1.2, grav: 260, size: 7 });
            }
          }
          if (clearTimer > 0.9) {
            if (demo) startLevel(levelIndex, false);
            else onCleared();
          }
        }
        break;
      }
      case 'paused':
        if (back() || confirm() || keys.wasPressed('KeyP')) scene = 'playing';
        else if (keys.wasPressed('KeyR')) startLevel(levelIndex, false);
        else if (keys.wasPressed('KeyH')) startLevel(levelIndex, false, true);
        else if (keys.wasPressed('KeyQ')) {
          scene = 'select';
          cursor = levelIndex;
        }
        break;
      case 'cleared': {
        const want = Math.min(result.stars, Math.floor((sceneTime - 0.35) / 0.35) + 1);
        if (want > result.revealed && sceneTime > 0.35) {
          result.revealed = want;
          sfx.tone({ freq: 660 * Math.pow(1.26, want - 1), duration: 0.18, type: 'square', volume: 0.12 });
          emit(W / 2 + (want - 2) * 70, 200 + HUD, 14, { kind: 'star', colors: ['#ffd23f', '#fff27a', '#ffffff'], speed: 200, max: 0.7, grav: 200, size: 7 });
        }
        if (sceneTime > 0.4) {
          if (confirm()) {
            if (levelIndex + 1 >= LEVELS.length) {
              scene = 'complete';
              sceneTime = 0;
              sfx.sequence([523, 659, 784, 1046, 784, 1046, 1318], 0.12, { type: 'triangle', volume: 0.15 });
            } else startLevel(levelIndex + 1);
          } else if (keys.wasPressed('KeyR')) startLevel(levelIndex);
          else if (back()) {
            scene = 'select';
            cursor = Math.min(levelIndex + 1, LEVELS.length - 1);
          }
        }
        break;
      }
      case 'complete':
        if (Math.random() < dt * 8) emit(Math.random() * W, -10, 6, { kind: 'star', colors: ['#ffd23f', '#58d68d', '#ff6fae', '#6ff7ff'], speed: 40, dir: Math.PI / 2, spread: 1, max: 3, grav: 60, size: 7 });
        if (sceneTime > 0.6 && (confirm() || back())) {
          scene = 'select';
          particles.length = 0;
          cursor = 0;
        }
        break;
    }
    updateParticles(dt);
    keys.endFrame();
  }

  // ------------------------------------------------------------ render

  function lerpPos(o: { x: number; y: number }, alpha: number): { x: number; y: number } {
    const p = prev.get(o);
    if (!p) return o;
    return { x: p.x + (o.x - p.x) * alpha, y: p.y + (o.y - p.y) * alpha };
  }

  function drawWorld(alpha: number): void {
    const w = world;
    ctx.drawImage(staticLayer!, 0, 0, VIEW_W, VIEW_H);
    for (const p of w.platforms) drawTrack(ctx, p);
    for (const who of HEROES) {
      const e = w.exits[who];
      drawExit(ctx, who, e.x, e.y, fx[who].happy, t);
    }
    drawHazards(ctx, w, t);
    for (const pl of w.plates) drawPlate(ctx, pl.x, pl.y, pl.ch, pl.down);
    for (const lv of w.levers) drawLever(ctx, lv.x, lv.y, lv.ch, lv.on, lv.flip);
    for (const g of w.gems) if (!g.taken) drawGem(ctx, g.who, g.x, g.y, t);
    for (const d of w.doors) drawDoor(ctx, d);
    for (const p of w.platforms) {
      const q = lerpPos(p, alpha);
      drawPlatform(ctx, p, q.x, q.y, t);
    }
    for (const c of w.crates) {
      const q = lerpPos(c, alpha);
      drawCrate(ctx, c, q.x, q.y);
    }
    for (const who of HEROES) {
      const p = w.players[who];
      if (!p.alive) continue;
      const q = lerpPos(p, alpha);
      if (fx[who].happy > 0.05) drawGlow(ctx, who === 'volt' ? COLORS.volt : COLORS.moss, q.x + p.w / 2, q.y + p.h / 2, 34, fx[who].happy * 0.5);
      drawHero(ctx, who, q.x + p.w / 2, q.y + p.h, fx[who], t);
    }
    drawParticles();
  }

  function drawHud(): void {
    const g = ctx.createLinearGradient(0, 0, 0, HUD);
    g.addColorStop(0, '#2b2f63');
    g.addColorStop(1, '#171a3d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, HUD);
    ctx.fillStyle = '#4a5a9a';
    ctx.fillRect(0, HUD - 2, W, 2);
    const def = LEVELS[levelIndex];
    bigText(ctx, `${levelIndex + 1}`, 26, HUD / 2, 22, '#ffd23f');
    label(ctx, def.name, 46, HUD / 2, 17, '#e9ecff', 'left', 800);
    // timer + par
    const time = world.time;
    const under = time <= def.par;
    label(ctx, fmt(time), W / 2, HUD / 2 - 1, 20, under ? '#ffffff' : '#ff9a9a', 'center', 800);
    drawStar(ctx, W / 2 + 62, HUD / 2, 8, under);
    label(ctx, `par ${fmt(def.par)}`, W / 2 + 74, HUD / 2, 12, '#a9b0d8', 'left');
    // gems
    const tot = { volt: 0, moss: 0 };
    const got = { volt: 0, moss: 0 };
    for (const gm of world.gems) {
      tot[gm.who]++;
      if (gm.taken) got[gm.who]++;
    }
    let x = W - 250;
    for (const who of HEROES) {
      drawGem(ctx, who, x, HUD / 2 + 1, 0);
      label(ctx, `${got[who]}/${tot[who]}`, x + 14, HUD / 2, 16, who === 'volt' ? COLORS.volt : COLORS.moss, 'left', 800);
      x += 74;
    }
    label(ctx, `✖ ${deaths}`, W - 80, HUD / 2, 15, '#ff9a9a', 'left', 800);
    label(ctx, sfx.isMuted ? 'M: ♪ off' : 'M: ♪', W - 12, HUD / 2, 11, '#8890c0', 'right');
  }

  function panel(x: number, y: number, w: number, h: number): void {
    ctx.fillStyle = 'rgba(8,10,28,0.55)';
    roundRect(ctx, x + 6, y + 8, w, h, 18);
    ctx.fill();
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, '#323a7a');
    g.addColorStop(1, '#1c2150');
    ctx.fillStyle = g;
    roundRect(ctx, x, y, w, h, 18);
    ctx.fill();
    ctx.strokeStyle = '#7f8be0';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    roundRect(ctx, x + 6, y + 6, w - 12, h - 12, 13);
    ctx.stroke();
  }

  function keyCap(text: string, x: number, y: number, wdt = 26): void {
    ctx.fillStyle = '#0e1230';
    roundRect(ctx, x - wdt / 2, y - 11, wdt, 25, 5);
    ctx.fill();
    ctx.fillStyle = '#e9ecff';
    roundRect(ctx, x - wdt / 2, y - 13, wdt, 23, 5);
    ctx.fill();
    label(ctx, text, x, y - 1, 13, '#1a1f45', 'center', 800);
  }

  function drawLogo(cx: number, cy: number, scale: number): void {
    const bob = Math.sin(t * 2) * 4;
    ctx.save();
    ctx.translate(cx, cy + bob);
    ctx.scale(scale, scale);
    ctx.rotate(-0.03);
    const gv = ctx.createLinearGradient(0, -40, 0, 30);
    gv.addColorStop(0, '#fffbe0');
    gv.addColorStop(0.45, '#ffd23f');
    gv.addColorStop(1, '#f28c1f');
    const gm = ctx.createLinearGradient(0, -40, 0, 30);
    gm.addColorStop(0, '#e6ffe9');
    gm.addColorStop(0.45, '#58d68d');
    gm.addColorStop(1, '#1f9e5a');
    drawGlow(ctx, '#ffd23f', -150, 0, 160, 0.35);
    drawGlow(ctx, '#58d68d', 150, 0, 160, 0.35);
    bigText(ctx, 'VOLT', -142, 0, 84, gv, '#1a1033');
    bigText(ctx, '&', 0, 6, 56, '#ff6fae', '#1a1033');
    bigText(ctx, 'MOSS', 150, 0, 84, gm, '#1a1033');
    // lightning through the V, a sprout on the S
    ctx.restore();
  }

  function drawBackdrop(): void {
    ctx.fillStyle = COLORS.sky0;
    ctx.fillRect(0, 0, W, HUD);
    ctx.save();
    ctx.translate(0, HUD);
    ctx.drawImage(titleLayer, 0, 0, VIEW_W, VIEW_H);
    drawHazards(ctx, titleWorld, t);
    for (const g of titleWorld.gems) drawGem(ctx, g.who, g.x, g.y, t);
    ctx.restore();
  }

  function drawTitle(): void {
    drawBackdrop();
    drawLogo(W / 2, 150, 1);
    label(ctx, 'a two-player co-op adventure through the night garden', W / 2, 222, 18, '#c9cff5', 'center', 700);

    // heroes on the stage
    const ground = 13 * TILE;
    const blink = 0.55 + 0.45 * Math.sin(t * 5);
    ctx.globalAlpha = blink;
    bigText(ctx, 'PRESS ENTER TO PLAY', W / 2, 292, 26, '#ffffff', '#1a1033');
    ctx.globalAlpha = 1;
    const hop = (k: number) => Math.max(0, Math.sin(t * 3 + k)) * 26;
    const pv: HeroPose = { sx: 1, sy: 1, facing: 1, run: 0, air: hop(0) > 1, vy: 0, blink: Math.sin(t * 1.3) > 0.97, happy: 0 };
    const pm: HeroPose = { sx: 1, sy: 1, facing: -1, run: 0, air: hop(1.6) > 1, vy: 0, blink: Math.sin(t * 1.1 + 2) > 0.97, happy: 0 };
    ctx.save();
    ctx.translate(0, HUD);
    drawGlow(ctx, COLORS.volt, 395, ground - 30, 60, 0.35);
    drawGlow(ctx, COLORS.moss, 565, ground - 30, 60, 0.35);
    ctx.save();
    ctx.translate(395, ground - hop(0));
    ctx.scale(2, 2);
    drawHero(ctx, 'volt', 0, 0, pv, t);
    ctx.restore();
    ctx.save();
    ctx.translate(565, ground - hop(1.6));
    ctx.scale(2, 2);
    drawHero(ctx, 'moss', 0, 0, pm, t);
    ctx.restore();
    drawParticles();
    ctx.restore();
    if (Math.random() < 0.08) emit(395 + (Math.random() - 0.5) * 20, ground - 80 - hop(0), 2, { kind: 'spark', color: '#fff27a', speed: 90, max: 0.3, grav: 0 });
    if (Math.random() < 0.03) emit(565 + (Math.random() - 0.5) * 30, ground - 70 - hop(1.6), 1, { kind: 'leaf', color: '#8ef0b0', speed: 40, max: 1.2, grav: 40, size: 4 });

    // control cards
    const cardY = 492;
    panel(150, cardY, 290, 96);
    panel(520, cardY, 290, 96);
    label(ctx, 'VOLT', 200, cardY + 24, 20, COLORS.volt, 'center', 900);
    label(ctx, 'MOSS', 570, cardY + 24, 20, COLORS.moss, 'center', 900);
    label(ctx, 'safe on live wires', 200, cardY + 46, 11, '#c9cff5');
    label(ctx, 'safe in thorns', 570, cardY + 46, 11, '#c9cff5');
    keyCap('W', 330, cardY + 30);
    keyCap('A', 302, cardY + 58);
    keyCap('S', 330, cardY + 58);
    keyCap('D', 358, cardY + 58);
    label(ctx, 'S: lever', 412, cardY + 72, 11, '#a9b0d8');
    keyCap('↑', 700, cardY + 30);
    keyCap('←', 672, cardY + 58);
    keyCap('↓', 700, cardY + 58);
    keyCap('→', 728, cardY + 58);
    label(ctx, '↓: lever', 782, cardY + 72, 11, '#a9b0d8');
    label(ctx, 'both die in tar', 200, cardY + 72, 11, '#b9a6ff');
    label(ctx, 'both die in tar', 570, cardY + 72, 11, '#b9a6ff');

    const stars = totalStars();
    if (stars > 0) label(ctx, `★ ${stars} / ${LEVELS.length * 3}`, W - 20, 20, 16, '#ffd23f', 'right', 800);
    label(ctx, 'M: sound', 20, 20, 12, '#8890c0', 'left');
  }

  function drawSelect(): void {
    drawBackdrop();
    ctx.fillStyle = 'rgba(8,10,30,0.55)';
    ctx.fillRect(0, 0, W, H);
    bigText(ctx, 'CHOOSE A LEVEL', W / 2, 46, 40, '#ffffff', '#1a1033');
    drawStar(ctx, W / 2 - 46, 88, 11, true);
    label(ctx, `${totalStars()} / ${LEVELS.length * 3}`, W / 2 - 30, 89, 18, '#ffd23f', 'left', 800);
    const cw = 160;
    const ch = 104;
    const gx = (W - (cw * 5 + 16 * 4)) / 2;
    const gy = 118;
    LEVELS.forEach((def, i) => {
      const x = gx + (i % 5) * (cw + 16);
      const y = gy + Math.floor(i / 5) * (ch + botGap);
      const locked = i >= save.unlocked;
      const sel = i === cursor;
      const lift = sel ? -4 - Math.sin(t * 6) * 2 : 0;
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      roundRect(ctx, x + 4, y + 6, cw, ch, 14);
      ctx.fill();
      const g = ctx.createLinearGradient(0, y, 0, y + ch);
      g.addColorStop(0, locked ? '#2a2d4a' : sel ? '#4b56b0' : '#343c82');
      g.addColorStop(1, locked ? '#1b1d33' : sel ? '#2c3480' : '#20255a');
      ctx.fillStyle = g;
      roundRect(ctx, x, y + lift, cw, ch, 14);
      ctx.fill();
      ctx.strokeStyle = sel ? '#ffd23f' : locked ? '#3a3e60' : '#6f7bd0';
      ctx.lineWidth = sel ? 4 : 2;
      ctx.stroke();
      if (locked) {
        ctx.fillStyle = '#4a4e72';
        roundRect(ctx, x + cw / 2 - 12, y + lift + 40, 24, 20, 4);
        ctx.fill();
        ctx.strokeStyle = '#4a4e72';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(x + cw / 2, y + lift + 40, 8, Math.PI, 0);
        ctx.stroke();
        label(ctx, `${i + 1}`, x + 18, y + lift + 18, 16, '#4a4e72', 'center', 900);
        return;
      }
      bigText(ctx, `${i + 1}`, x + cw / 2, y + lift + 32, 30, i % 2 ? COLORS.moss : COLORS.volt, '#141a33');
      label(ctx, def.name, x + cw / 2, y + lift + 62, 13, '#e9ecff', 'center', 700);
      const st = save.stars[i] ?? 0;
      for (let k = 0; k < 3; k++) drawStar(ctx, x + cw / 2 + (k - 1) * 24, y + lift + 84, 9, k < st);
    });
    label(ctx, 'Arrows / WASD choose  ·  Enter play  ·  In a level: R restart, Esc pause, H watch a solution', W / 2, H - 22, 14, '#a9b0d8');
  }
  const botGap = 14;

  function drawCleared(): void {
    ctx.fillStyle = `rgba(8,10,30,${Math.min(0.55, sceneTime * 2)})`;
    ctx.fillRect(0, 0, W, H);
    const pw = 460;
    const ph = 330;
    const k = Math.min(1, sceneTime * 4);
    const ease = 1 - Math.pow(1 - k, 3);
    const px = (W - pw) / 2;
    const py = (H - ph) / 2 + (1 - ease) * 80;
    ctx.globalAlpha = ease;
    panel(px, py, pw, ph);
    bigText(ctx, 'LEVEL CLEAR!', W / 2, py + 44, 38, '#ffd23f', '#1a1033');
    label(ctx, `${levelIndex + 1}. ${LEVELS[levelIndex].name}`, W / 2, py + 82, 16, '#c9cff5');
    for (let i = 0; i < 3; i++) {
      const on = i < result.revealed;
      const pop = on ? 1 + Math.max(0, 0.4 - (sceneTime - 0.35 - i * 0.35)) * 1.5 : 1;
      drawStar(ctx, W / 2 + (i - 1) * 70, py + 138, 26 * pop, on);
    }
    const def = LEVELS[levelIndex];
    const rows: [string, string, boolean][] = [
      ['Cleared', '★', true],
      ['All gems', `${result.gems} / ${result.total}`, result.gems >= result.total],
      [`Under par ${fmt(def.par)}`, fmt(result.time), result.time <= def.par],
    ];
    rows.forEach(([a, b, ok], i) => {
      const y = py + 190 + i * 26;
      label(ctx, ok ? '✔' : '✖', px + 70, y, 15, ok ? '#7dffb0' : '#ff8a8a');
      label(ctx, a, px + 92, y, 15, '#e9ecff', 'left');
      label(ctx, b, px + pw - 70, y, 15, '#ffffff', 'right', 800);
    });
    if (result.best) label(ctx, 'NEW BEST!', px + pw - 64, py + 120, 14, '#ff6fae', 'center', 900);
    label(ctx, levelIndex + 1 >= LEVELS.length ? 'Enter: finale   R: replay   Esc: levels' : 'Enter: next level   R: replay   Esc: levels', W / 2, py + ph - 26, 14, '#a9b0d8');
    ctx.globalAlpha = 1;
  }

  function drawComplete(): void {
    drawBackdrop();
    ctx.fillStyle = 'rgba(8,10,30,0.5)';
    ctx.fillRect(0, 0, W, H);
    drawParticles();
    drawLogo(W / 2, 130, 0.8);
    bigText(ctx, 'THE GARDEN IS LIT!', W / 2, 240, 40, '#ffffff', '#1a1033');
    label(ctx, 'Volt and Moss powered every greenhouse in the substation, together.', W / 2, 290, 17, '#c9cff5');
    drawStar(ctx, W / 2 - 60, 350, 22, true);
    bigText(ctx, `${totalStars()} / ${LEVELS.length * 3}`, W / 2 + 30, 350, 34, '#ffd23f', '#1a1033');
    label(ctx, totalStars() < LEVELS.length * 3 ? 'Replay levels for every gem and par time to collect all the stars.' : 'Every star collected. You two are unstoppable.', W / 2, 400, 15, '#a9b0d8');
    const pv: HeroPose = { sx: 1, sy: 1, facing: 1, run: 0, air: false, vy: 0, blink: false, happy: 1 };
    const pm: HeroPose = { ...pv, facing: -1 };
    ctx.save();
    ctx.translate(W / 2 - 40, 500 - Math.abs(Math.sin(t * 4)) * 20);
    ctx.scale(1.8, 1.8);
    drawHero(ctx, 'volt', 0, 0, pv, t);
    ctx.restore();
    ctx.save();
    ctx.translate(W / 2 + 40, 500 - Math.abs(Math.sin(t * 4 + 1.5)) * 20);
    ctx.scale(1.8, 1.8);
    drawHero(ctx, 'moss', 0, 0, pm, t);
    ctx.restore();
    label(ctx, 'Enter: level select', W / 2, H - 26, 14, '#a9b0d8');
  }

  function drawHint(): void {
    const def = LEVELS[levelIndex];
    const a = hintTime < 0.3 ? hintTime / 0.3 : hintTime > 7 ? Math.max(0, 1 - (hintTime - 7) / 0.6) : 1;
    if (a <= 0) return;
    ctx.globalAlpha = a;
    ctx.font = `700 15px ${FONT}`;
    const tw = Math.min(W - 80, ctx.measureText(def.hint).width + 40);
    ctx.fillStyle = 'rgba(10,12,34,0.82)';
    roundRect(ctx, (W - tw) / 2, HUD + 44, tw, 34, 17);
    ctx.fill();
    ctx.strokeStyle = 'rgba(160,170,240,0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    label(ctx, def.hint, W / 2, HUD + 61, 15, '#f1f3ff');
    ctx.globalAlpha = 1;
  }

  function render(alpha: number): void {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    if (scene === 'title') return drawTitle();
    if (scene === 'select') return drawSelect();
    if (scene === 'complete') return drawComplete();

    drawHud();
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, HUD, VIEW_W, VIEW_H);
    ctx.clip();
    const sx = shake ? (Math.random() - 0.5) * shake : 0;
    const sy = shake ? (Math.random() - 0.5) * shake : 0;
    ctx.translate(sx, HUD + sy);
    drawWorld(scene === 'playing' ? alpha : 1);
    ctx.restore();
    if (flash > 0) {
      ctx.globalAlpha = flash;
      ctx.fillStyle = flashColor;
      ctx.fillRect(0, HUD, W, VIEW_H);
      ctx.globalAlpha = 1;
    }
    if (scene === 'playing' && world.status === 'dead' && deathTimer > 0.35) {
      const who = world.deadWho === 'volt' ? 'Volt' : 'Moss';
      bigText(ctx, `${who} got ${causeWord()}!`, W / 2, H / 2, 34, '#ffffff', '#1a1033');
    }
    if (scene === 'playing' || scene === 'paused') drawHint();
    if (scene === 'playing' && demo) {
      const a = 0.75 + 0.25 * Math.sin(t * 4);
      ctx.globalAlpha = a;
      const msg = 'WATCHING A SOLUTION  ·  Enter or H to play it yourself';
      ctx.font = `800 14px ${FONT}`;
      const pw = ctx.measureText(msg).width + 40;
      ctx.fillStyle = 'rgba(10,12,34,0.85)';
      roundRect(ctx, (W - pw) / 2, HUD + 86, pw, 32, 16);
      ctx.fill();
      label(ctx, msg, W / 2, HUD + 102, 14, '#ffd23f', 'center', 800);
      ctx.globalAlpha = 1;
    }
    if (scene === 'paused') {
      ctx.fillStyle = 'rgba(8,10,30,0.6)';
      ctx.fillRect(0, 0, W, H);
      panel(W / 2 - 180, H / 2 - 110, 360, 230);
      bigText(ctx, 'PAUSED', W / 2, H / 2 - 62, 40, '#ffffff', '#1a1033');
      label(ctx, 'Enter / Esc   resume', W / 2, H / 2 - 4, 16);
      label(ctx, 'R   restart level', W / 2, H / 2 + 26, 16);
      label(ctx, 'Q   level select', W / 2, H / 2 + 56, 16);
      label(ctx, 'H   watch a solution', W / 2, H / 2 + 86, 14, '#a9b0d8');
    }
    if (scene === 'cleared') drawCleared();
  }

  function causeWord(): string {
    return lastCause === 'electric' ? 'fried' : lastCause === 'thorns' ? 'snagged' : lastCause === 'fall' ? 'lost' : 'stuck in tar';
  }

  const jumpTo = /[#&](level|demo)=(\d+)/.exec(location.hash);
  if (jumpTo) startLevel(Math.max(0, Math.min(LEVELS.length - 1, Number(jumpTo[2]) - 1)), true, jumpTo[1] === 'demo');

  const loop: Loop = createLoop({ update, render });
  loop.start();


  function heroState(who: Who) {
    const p = world.players[who];
    const ex = world.exits[who];
    return { x: (p.x + p.w / 2) / TILE, y: (p.y + p.h) / TILE, exitX: (ex.x + ex.w / 2) / TILE, alive: p.alive, grounded: p.grounded, atExit: p.atExit };
  }

  const clearHooks = exposeTestHooks(SLUG, () => ({
    state: scene === 'playing' && world.status !== 'playing' ? (world.status === 'dead' ? 'dead' : 'clearing') : scene,
    score: totalStars(),
    level: levelIndex + 1,
    levels: LEVELS.length,
    unlocked: save.unlocked,
    time: Math.round(world.time * 10) / 10,
    gems: world.gemsTaken,
    deaths,
    volt: heroState('volt'),
    moss: heroState('moss'),
    ticks: loop.ticks,
    demo: !!demo,
  }));

  cleanup = () => {
    loop.stop();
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
