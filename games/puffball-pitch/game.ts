import { Keyboard, PLAYER_ONE, PLAYER_TWO, SINGLE_PLAYER, type PlayerInput } from '@shared/input';
import { Synth } from '@shared/audio';
import { createStore } from '@shared/storage';
import { createLoop, type Loop } from '@shared/loop';
import { exposeTestHooks } from '@shared/harness';
import {
  BALL_R, BLOOM_AFTER, FLOOR, GOAL_DEPTH, H, PLAYER_R, W, WINS_NEEDED,
  driftBall, makeWorld, resetRound, serve, stepWorld,
  type Controls, type Side, type World, type WorldEvent,
} from './physics';
import { DIFFICULTY_NAMES, makeBrain, think, type CpuBrain, type Difficulty } from './cpu';
import {
  CREAM, INK, LIME, PALETTES, SUN, coinButton, drawBall, drawClouds, drawGoal, drawPuffer, drawShadow, drawSpeedLines,
  drawSun, keyCap, lerp, tulipIcon, paintGarden, paintSky, pip, plank, type PufferPose,
} from './draw';
import { button, clamp01, easeOutBack, easeOutElastic, hudText, letters, panel, playButton, spring, sunburst, type Box } from './flash-art';
import { Particles } from './fx';

const SLUG = 'puffball-pitch';
const HISTORY_LEN = 10;
const SERVE_TIME = 1.9;
const GOAL_TIME = 2.4;

type Scene = 'title' | 'howto' | 'serve' | 'playing' | 'goal' | 'paused' | 'won';
type Mode = 'cpu' | 'pvp';

interface MatchRecord {
  at: number;
  mode: Mode;
  difficulty: Difficulty;
  score: [number, number];
  winner: Side;
  seconds: number;
}

interface Save {
  history: MatchRecord[];
  pvpWins: [number, number];
  cpuWins: number;
  cpuLosses: number;
  streak: number;
  bestStreak: number;
  goals: number;
  difficulty: Difficulty;
  menu: number;
}

const DEFAULT_SAVE: Save = {
  history: [],
  pvpWins: [0, 0],
  cpuWins: 0,
  cpuLosses: 0,
  streak: 0,
  bestStreak: 0,
  goals: 0,
  difficulty: 1,
  menu: 0,
};

const MENU = ['VS CPU', '2 PLAYERS', 'HOW TO PLAY'] as const;

/** Title layout: hero and logo own the centre square (x 210-750); buttons live in the right third. */
const PLAY_C = { x: 856, y: 150, r: 60 };
const DIFF_TAG: Box = { x: 772, y: 224, w: 168, h: 46 };
const DIFF_LEFT: Box = { x: 772, y: 224, w: 52, h: 46 };
const DIFF_RIGHT: Box = { x: 888, y: 224, w: 52, h: 46 };
const BTN_2P: Box = { x: 770, y: 296, w: 172, h: 64 };
const BTN_HOW: Box = { x: 770, y: 380, w: 172, h: 64 };
const TITLE_HIT: (Box | { x: number; y: number; r: number })[] = [PLAY_C, BTN_2P, BTN_HOW];
const hitTitle = (pt: { x: number; y: number } | null, h: Box | { x: number; y: number; r: number }) =>
  !!pt && ('r' in h ? Math.hypot(pt.x - h.x, pt.y - h.y) <= h.r : pt.x >= h.x && pt.x <= h.x + h.w && pt.y >= h.y && pt.y <= h.y + h.h);
const PAUSE_RESUME: Box = { x: 410, y: 246, w: 220, h: 62 };
const PAUSE_QUIT: Box = { x: 410, y: 326, w: 220, h: 62 };
const WON_REMATCH: Box = { x: 262, y: 424, w: 214, h: 66 };
const WON_MENU: Box = { x: 500, y: 424, w: 198, h: 66 };
const HOWTO_BACK: Box = { x: 390, y: 446, w: 180, h: 56 };

let cleanup: (() => void) | null = null;

export function mount(el: HTMLElement): void {
  unmount();

  const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
  const canvas = document.createElement('canvas');
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', 'Puffball Pitch');
  el.append(canvas);
  canvas.focus();
  const ctx = canvas.getContext('2d')!;
  const skyLayer = paintSky(dpr);
  const pitchLayer = paintGarden(dpr, true);
  const titleLayer = paintGarden(dpr, false);
  const reduceMotion = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const springs = Array.from({ length: 8 }, () => ({ x: 0, v: 0 }));
  let pointer = { x: -1, y: -1 };
  let click: { x: number; y: number } | null = null;
  let pointerMoved = false;
  let iris = 0;
  const toLogical = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  };
  const onMove = (e: PointerEvent) => { pointer = toLogical(e); pointerMoved = true; };
  const onDown = (e: PointerEvent) => { pointer = toLogical(e); click = { ...pointer }; };
  const onLeave = () => { pointer = { x: -1, y: -1 }; };
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointerleave', onLeave);

  const keys = new Keyboard();
  const p1 = keys.player(PLAYER_ONE);
  const p2 = keys.player(PLAYER_TWO);
  const menu = keys.player(SINGLE_PLAYER);
  const sfx = new Synth();
  const store = createStore<Save>(SLUG, DEFAULT_SAVE);
  let save = store.load();
  if (![0, 1, 2].includes(save.difficulty)) save.difficulty = 1;

  let scene: Scene = 'title';
  let pausedFrom: Scene = 'playing';
  let mode: Mode = 'cpu';
  let menuIndex = Math.max(0, Math.min(MENU.length - 1, save.menu | 0));
  let world: World = makeWorld();
  let rounds: [number, number] = [0, 0];
  let brain: CpuBrain = makeBrain(1, save.difficulty);
  let sceneTime = 0;
  let time = 0;
  let matchTime = 0;
  let lastScorer: Side | -1 = -1;
  let winner: Side | -1 = -1;
  let shake = 0;
  let bounceCd = 0;
  let bloomAnnounced = false;
  const goalFlash: [number, number] = [0, 0];
  const trail: { x: number; y: number }[] = [];
  const fx = new Particles();

  const confirm = () => menu.wasPressed('action') || keys.wasPressed('KeyF');
  const back = () => keys.wasPressed('Escape') || keys.wasPressed('Backspace');

  function human(inputs: PlayerInput[], extraPuff = false): Controls {
    let axis = 0;
    let jump = false;
    let jumpHeld = false;
    let puff = extraPuff;
    for (const i of inputs) {
      axis += i.axisX();
      jump ||= i.wasPressed('up');
      jumpHeld ||= i.isDown('up');
      puff ||= i.wasPressed('down') || i.wasPressed('action');
    }
    return { axis: Math.max(-1, Math.min(1, axis)), jump, jumpHeld, puff };
  }

  function persist(): void {
    store.save(save);
  }

  function setScene(next: Scene): void {
    if (!reduceMotion && (next === 'title' || (next === 'serve' && (scene === 'title' || scene === 'won')))) iris = 1;
    scene = next;
    sceneTime = 0;
  }

  const inBox = (pt: { x: number; y: number } | null, b: Box) => !!pt && pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h;
  const inCircle = (pt: { x: number; y: number } | null, cx: number, cy: number, r: number) => !!pt && Math.hypot(pt.x - cx, pt.y - cy) <= r;
  const blip = () => sfx.tone({ freq: 760, slideTo: 980, duration: 0.06, type: 'triangle', volume: 0.15 });

  /** Pauses without resetting sceneTime, so a serve countdown resumes where it stopped. */
  function setPaused(): void {
    scene = 'paused';
    sfx.tone({ freq: 300, duration: 0.08, type: 'triangle', volume: 0.15 });
  }

  function startMatch(m: Mode): void {
    mode = m;
    rounds = [0, 0];
    matchTime = 0;
    lastScorer = -1;
    winner = -1;
    brain = makeBrain(1, save.difficulty);
    fx.clear();
    beginRound();
    sfx.sequence([523, 659, 784], 0.07, { type: 'triangle', volume: 0.2 });
  }

  function beginRound(): void {
    resetRound(world);
    trail.length = 0;
    bloomAnnounced = false;
    setScene('serve');
  }

  function finishMatch(): void {
    if (winner === -1) return;
    const record: MatchRecord = {
      at: Date.now(),
      mode,
      difficulty: save.difficulty,
      score: [rounds[0], rounds[1]],
      winner,
      seconds: Math.round(matchTime),
    };
    save.history = [record, ...save.history].slice(0, HISTORY_LEN);
    save.goals += rounds[0] + rounds[1];
    if (mode === 'pvp') {
      save.pvpWins = [save.pvpWins[0] + (winner === 0 ? 1 : 0), save.pvpWins[1] + (winner === 1 ? 1 : 0)];
    } else if (winner === 0) {
      save.cpuWins++;
      save.streak++;
      save.bestStreak = Math.max(save.bestStreak, save.streak);
    } else {
      save.cpuLosses++;
      save.streak = 0;
    }
    persist();
    setScene('won');
    const humanLost = mode === 'cpu' && winner === 1;
    if (humanLost) sfx.sequence([523, 466, 392, 330], 0.16, { type: 'triangle', volume: 0.22 });
    else sfx.sequence([523, 659, 784, 1047, 0, 784, 1047], 0.11, { type: 'square', volume: 0.16 });
    for (let i = 0; i < 70; i++) confetti();
  }

  function confetti(): void {
    const colors = [SUN, '#ff6b3d', '#ff5fa2', '#4fc3ff', LIME, PALETTES[0].body];
    fx.add({
      kind: 'confetti', x: Math.random() * W, y: -10 - Math.random() * 200,
      vx: (Math.random() - 0.5) * 60, vy: 60 + Math.random() * 80, gravity: 30,
      life: 4 + Math.random() * 2, size: 4 + Math.random() * 4, spin: (Math.random() - 0.5) * 8,
      color: colors[(Math.random() * colors.length) | 0],
    });
  }

  function handleEvent(e: WorldEvent): void {
    switch (e.kind) {
      case 'hop':
        sfx.tone({ freq: 320, slideTo: 620, duration: 0.1, type: 'sine', volume: 0.16 });
        fx.burst(e.x, e.y, 6, { color: '#fffbe6', size: 3.5, speed: 90, dir: -Math.PI / 2, spread: Math.PI, life: 0.35 });
        break;
      case 'land':
        sfx.noise({ duration: 0.07, filterFreq: 500, volume: Math.min(0.2, e.speed / 4000) });
        fx.burst(e.x, e.y, 8, { color: '#fffbe6', size: 3.5, speed: 120, dir: -Math.PI / 2, spread: Math.PI * 0.9, life: 0.35 });
        break;
      case 'puff': {
        sfx.noise({ duration: 0.2, filterFreq: 2400, filterTo: 300, volume: 0.16, attack: 0.01 });
        for (let i = 0; i < 9; i++) {
          const a = (e.dir > 0 ? 0 : Math.PI) + (e.dir > 0 ? -0.3 : 0.3) + (Math.random() - 0.5) * 0.9;
          const s = 260 + Math.random() * 260;
          fx.add({ kind: 'swirl', x: e.x, y: e.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, size: 6 + Math.random() * 8, life: 0.45, spin: e.dir * 10, color: '#ffffff' });
        }
        for (let i = 0; i < 3; i++) {
          const s = 140 + i * 90;
          fx.add({ kind: 'cloud', x: e.x + e.dir * (30 + i * 10), y: e.y - 6 + (Math.random() - 0.5) * 10, vx: e.dir * s, vy: -20 - Math.random() * 30, size: 9 - i * 1.5, life: 0.4 + i * 0.05, color: '#ffffff' });
        }
        if (e.hitBall) {
          sfx.tone({ freq: 660, slideTo: 1180, duration: 0.12, type: 'triangle', volume: 0.18 });
          if (!reduceMotion) shake = Math.max(shake, 3);
          const b = world.ball;
          fx.burst(b.x, b.y, 10, { kind: 'seed', color: '#fff', size: 7, speed: 160, life: 0.7 });
        }
        if (e.hitPlayer) sfx.tone({ freq: 180, slideTo: 90, duration: 0.18, type: 'sawtooth', volume: 0.1 });
        break;
      }
      case 'bounce':
        if (bounceCd <= 0) {
          bounceCd = 0.06;
          const v = Math.min(1, e.speed / 900);
          const base = e.surface === 'player' ? 520 : e.surface === 'goal' ? 760 : 300;
          sfx.tone({ freq: base + v * 200, slideTo: base * 0.7, duration: 0.07, type: e.surface === 'goal' ? 'square' : 'sine', volume: 0.06 + v * 0.12 });
        }
        if (e.speed > 400) fx.burst(e.x, e.y, 4, { kind: 'seed', color: '#fff', size: 6, speed: 90, life: 0.5 });
        break;
      case 'sprout':
        sfx.sequence([392, 523, 659], 0.05, { type: 'sine', volume: 0.15 });
        fx.burst(e.x, e.y + BALL_R, 10, { color: '#b5f28a', size: 3, speed: 150, dir: -Math.PI / 2, spread: 1.6, life: 0.5 });
        break;
      case 'goal': {
        const pal = PALETTES[e.scorer];
        sfx.sequence([523, 659, 784, 1047], 0.08, { type: 'triangle', volume: 0.24 });
        sfx.noise({ duration: 0.5, filterFreq: 3000, filterTo: 600, volume: 0.12, delay: 0.05 });
        for (let i = 0; i < 40; i++) {
          const a = (e.scorer === 1 ? 0 : Math.PI) + (Math.random() - 0.5) * 2.4;
          const s = 150 + Math.random() * 350;
          fx.add({ kind: 'petal', x: e.x, y: e.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 100, gravity: 260, life: 1.4, size: 5 + Math.random() * 4, spin: (Math.random() - 0.5) * 12, color: Math.random() < 0.5 ? pal.body : '#fff4c0' });
        }
        fx.add({ kind: 'ring', x: e.x, y: e.y, size: 50, life: 0.6, color: '#fff' });
        break;
      }
    }
  }

  function updateGame(dt: number): void {
    const solo = mode === 'cpu';
    const c0 = solo ? human([p1, p2], keys.wasPressed('Space')) : human([p1]);
    const c1 = solo ? think(brain, world, dt) : human([p2]);
    const scorer = stepWorld(world, dt, c0, c1);
    matchTime += dt;
    for (const e of world.events) handleEvent(e);
    world.events.length = 0;
    trail.push({ x: world.ball.x, y: world.ball.y });
    if (trail.length > 10) trail.shift();
    if (!bloomAnnounced && world.roundTime > BLOOM_AFTER) {
      bloomAnnounced = true;
      sfx.sequence([784, 988, 1175], 0.09, { type: 'sine', volume: 0.18 });
      for (const side of [0, 1] as const) {
        fx.burst(side === 0 ? GOAL_DEPTH / 2 : W - GOAL_DEPTH / 2, world.goalTop, 16, { kind: 'petal', color: PALETTES[side].petal, size: 5, speed: 160, gravity: 200, life: 1 });
      }
    }
    if (scorer !== -1) {
      rounds[scorer]++;
      lastScorer = scorer;
      goalFlash[scorer === 0 ? 1 : 0] = 1;
      if (!reduceMotion) shake = 7;
      if (rounds[scorer] >= WINS_NEEDED) winner = scorer;
      setScene('goal');
    }
  }

  const loop: Loop = createLoop({
    update(dt) {
      time += dt;
      if (scene !== 'paused') sceneTime += dt;
      bounceCd = Math.max(0, bounceCd - dt);
      shake = Math.max(0, shake - dt * 30);
      iris = Math.max(0, iris - dt * 2.6);
      if (click && inCircle(click, 926, 34, 26)) {
        sfx.toggleMuted();
        blip();
        click = null;
      }
      goalFlash[0] = Math.max(0, goalFlash[0] - dt * 1.2);
      goalFlash[1] = Math.max(0, goalFlash[1] - dt * 1.2);
      if (keys.wasPressed('KeyM')) sfx.toggleMuted();
      if (scene !== 'paused') fx.update(dt);

      switch (scene) {
        case 'title': {
          const dy = (menu.wasPressed('down') ? 1 : 0) - (menu.wasPressed('up') ? 1 : 0);
          if (dy !== 0) {
            menuIndex = (menuIndex + dy + MENU.length) % MENU.length;
            sfx.tone({ freq: 620, duration: 0.05, type: 'triangle', volume: 0.15 });
          }
          const dx = (menu.wasPressed('right') ? 1 : 0) - (menu.wasPressed('left') ? 1 : 0);
          if (dx !== 0 && menuIndex === 0) {
            save.difficulty = (((save.difficulty + dx) % 3) + 3) % 3 as Difficulty;
            persist();
            sfx.tone({ freq: 500 + save.difficulty * 160, duration: 0.06, type: 'triangle', volume: 0.15 });
          }
          const hoverIdx = pointerMoved ? TITLE_HIT.findIndex((h) => hitTitle(pointer, h)) : -1;
          if (hoverIdx >= 0 && hoverIdx !== menuIndex) {
            menuIndex = hoverIdx;
            sfx.tone({ freq: 620, duration: 0.04, type: 'triangle', volume: 0.1 });
          }
          let pick = confirm() ? menuIndex : -1;
          if (click) {
            if (inBox(click, DIFF_LEFT) || inBox(click, DIFF_RIGHT)) {
              save.difficulty = (((save.difficulty + (inBox(click, DIFF_LEFT) ? -1 : 1)) % 3) + 3) % 3 as Difficulty;
              menuIndex = 0;
              persist();
              sfx.tone({ freq: 500 + save.difficulty * 160, duration: 0.06, type: 'triangle', volume: 0.15 });
            } else {
              const hit = TITLE_HIT.findIndex((h) => hitTitle(click, h));
              if (hit >= 0) pick = hit;
            }
          }
          if (keys.wasPressed('Digit1')) pick = 0;
          if (keys.wasPressed('Digit2')) pick = 1;
          if (pick >= 0) {
            menuIndex = pick;
            save.menu = pick;
            persist();
            if (pick === 2) {
              setScene('howto');
              sfx.tone({ freq: 700, duration: 0.06, type: 'triangle', volume: 0.15 });
            } else {
              startMatch(pick === 0 ? 'cpu' : 'pvp');
            }
          }
          break;
        }
        case 'howto':
          if (confirm() || back() || inBox(click, HOWTO_BACK)) {
            setScene('title');
            sfx.tone({ freq: 520, duration: 0.06, type: 'triangle', volume: 0.15 });
          }
          break;
        case 'serve': {
          if (back() || keys.wasPressed('KeyP') || inCircle(click, 34, 34, 26)) {
            pausedFrom = 'serve';
            setPaused();
            break;
          }
          const before = sceneTime - dt;
          for (const mark of [0, 0.5, 1.0]) {
            if (before < mark && sceneTime >= mark) sfx.tone({ freq: 440, duration: 0.09, type: 'square', volume: 0.12 });
          }
          world.ball.px = world.ball.x;
          world.ball.py = world.ball.y;
          world.ball.y = 150 + Math.sin(time * 3) * 6;
          world.ball.angle += dt;
          if (sceneTime >= SERVE_TIME - 0.4 && world.ball.vx === 0 && world.ball.vy === 0) {
            sfx.tone({ freq: 880, slideTo: 1320, duration: 0.18, type: 'square', volume: 0.14 });
            serve(world, lastScorer === -1 ? -1 : lastScorer === 0 ? 1 : 0);
            setScene('playing');
          }
          break;
        }
        case 'playing':
          if (back() || keys.wasPressed('KeyP') || inCircle(click, 34, 34, 26)) {
            pausedFrom = 'playing';
            setPaused();
            break;
          }
          updateGame(dt);
          break;
        case 'goal':
          driftBall(world, dt * (sceneTime < 1 ? 0.3 : 0.8));
          world.events.length = 0;
          if (Math.random() < 0.5) {
            const side = lastScorer === 0 ? 1 : 0;
            fx.add({ kind: 'petal', x: side === 0 ? Math.random() * 80 : W - Math.random() * 80, y: world.goalTop, vx: (Math.random() - 0.5) * 80, vy: -60, gravity: 120, life: 1.4, size: 5, spin: 6, color: PALETTES[side].petal });
          }
          if (sceneTime >= GOAL_TIME) {
            if (winner !== -1) finishMatch();
            else beginRound();
          }
          break;
        case 'paused':
          if (back() || keys.wasPressed('KeyP') || confirm() || inBox(click, PAUSE_RESUME)) {
            scene = pausedFrom;
            sfx.tone({ freq: 420, duration: 0.08, type: 'triangle', volume: 0.15 });
          } else if (keys.wasPressed('KeyQ') || inBox(click, PAUSE_QUIT)) {
            setScene('title');
          }
          break;
        case 'won':
          if (Math.random() < 0.3) confetti();
          if (sceneTime > 0.8) {
            if (confirm() || keys.wasPressed('KeyR') || inBox(click, WON_REMATCH)) startMatch(mode);
            else if (back() || inBox(click, WON_MENU)) setScene('title');
          }
          break;
      }
      keys.endFrame();
      click = null;
      pointerMoved = false;
    },
    render(alpha) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.save();
      if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      ctx.drawImage(skyLayer, 0, 0, W, H);
      if (scene === 'title') {
        sunburst(ctx, W / 2, 150, 760, 20, '#ffffff', reduceMotion ? 0 : time * 0.15, 0.28);
        drawClouds(ctx, time);
        ctx.drawImage(titleLayer, 0, 0, W, H);
        drawTitle();
      } else {
        if (scene === 'won') sunburst(ctx, W / 2, 70, 760, 20, '#ffffff', reduceMotion ? 0 : time * 0.15, 0.28);
        else drawSun(ctx, 846, 96, 38, time);
        drawClouds(ctx, time);
        ctx.drawImage(pitchLayer, 0, 0, W, H);
        const top = scene === 'howto' ? 270 : world.goalTop;
        drawGoal(ctx, 0, top, PALETTES[0], goalFlash[0], time);
        drawGoal(ctx, 1, top, PALETTES[1], goalFlash[1], time);
        if (scene === 'howto') drawHowTo();
        else drawMatch(scene === 'paused' || scene === 'won' ? 1 : alpha);
      }
      ctx.restore();
      if (iris > 0) drawIris(iris);
    },
  });

  /** Iris wipe: a circle opening out of solid ink. */
  function drawIris(t: number): void {
    const r = Math.pow(1 - t, 1.6) * 620;
    ctx.save();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.arc(W / 2, H / 2, Math.max(0.1, r), 0, Math.PI * 2, true);
    ctx.fill('evenodd');
    ctx.restore();
  }

  const pose = (side: Side, extra: Partial<PufferPose> = {}): PufferPose => ({
    side, facing: side === 0 ? 1 : -1, squash: 0, puffAge: 9, blink: 1, stun: 0, onGround: true, vy: 0, vx: 0, ...extra,
  });

  /** Shared eased hover for a menu object: 0..1 with spring overshoot. */
  function hoverOf(i: number, on: boolean): number {
    return spring(springs[i], on ? 1 : 0, 1 / 60);
  }

  /** Pop-in scale for staggered UI entrance: 0 until delay, then elastic overshoot to 1. */
  function popIn(delay: number, dur = 0.35): number {
    if (reduceMotion) return 1;
    return easeOutElastic(clamp01((sceneTime - delay) / dur));
  }

  function scaled(cx: number, cy: number, s: number, draw: () => void): void {
    if (s <= 0.001) return;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    ctx.translate(-cx, -cy);
    draw();
    ctx.restore();
  }

  function label(str: string, x: number, y: number, size: number, color = INK, align: CanvasTextAlign = 'center'): void {
    ctx.save();
    ctx.font = '900 ' + size + 'px "Arial Black", "Arial Rounded MT Bold", "Trebuchet MS", Verdana, "DejaVu Sans", sans-serif';
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
    ctx.restore();
  }

  function drawCorners(): void {
    coinButton(ctx, 34, 34, 22, 'pause', hoverOf(6, inCircle(pointer, 34, 34, 26)));
    drawSoundCoin();
  }

  function drawSoundCoin(): void {
    coinButton(ctx, 926, 34, 22, sfx.isMuted ? 'mute' : 'sound', hoverOf(7, inCircle(pointer, 926, 34, 26)));
  }

  function drawMatch(alpha: number): void {
    const b = world.ball;
    const bx = lerp(b.px, b.x, alpha);
    const by = lerp(b.py, b.y, alpha);
    if (scene === 'won') {
      drawWon();
      return;
    }
    for (const p of world.players) drawShadow(ctx, lerp(p.px, p.x, alpha), lerp(p.py, p.y, alpha), PLAYER_R);
    drawShadow(ctx, bx, by, BALL_R);
    if (scene === 'playing') drawSpeedLines(ctx, bx, by, b.vx, b.vy);

    for (const p of world.players) {
      let x = lerp(p.px, p.x, alpha);
      let y = lerp(p.py, p.y, alpha);
      const cheering = scene === 'goal' && p.side === lastScorer;
      if (cheering) y -= Math.abs(Math.sin(sceneTime * 9)) * 26;
      x = Math.max(PLAYER_R, Math.min(W - PLAYER_R, x));
      const mood = scene === 'goal' ? (cheering ? 'happy' : 'sad') : 'play';
      drawPuffer(ctx, { ...p, mood, onGround: cheering ? false : p.onGround }, x, y, PALETTES[p.side], bx, by, time);
      if (scene === 'serve' || (scene === 'playing' && world.roundTime < 2.5)) {
        const tag = p.side === 0 ? (mode === 'cpu' ? 'YOU' : 'P1') : mode === 'cpu' ? 'CPU' : 'P2';
        const ty = y - PLAYER_R - 46 + Math.sin(time * 5) * 2;
        hudText(ctx, tag, x, ty, 18, PALETTES[p.side].body, INK, 'center');
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.moveTo(x - 7, ty + 13);
        ctx.lineTo(x + 7, ty + 13);
        ctx.lineTo(x, ty + 21);
        ctx.fill();
      }
    }
    drawBall(ctx, b, bx, by, time);
    fx.draw(ctx);
    drawHud();

    if (scene === 'serve') {
      const n = 3 - Math.floor(sceneTime / 0.5);
      const lbl = n > 0 ? String(n) : 'PUFF!';
      const k = (sceneTime % 0.5) / 0.5;
      const round = rounds[0] + rounds[1] + 1;
      scaled(W / 2, 364, reduceMotion ? 1 : easeOutBack(clamp01(sceneTime * 4), 2.4), () => {
        letters(ctx, round === 5 ? 'FINAL ROUND' : 'ROUND ' + round, W / 2, 364, { size: 40, fill: SUN, ink: INK, seed: 21, tracking: -4, depth: 10 });
      });
      scaled(W / 2, 252, reduceMotion ? 1 : easeOutBack(clamp01(k * 3.5), 2.6), () => {
        letters(ctx, lbl, W / 2, 252, { size: n > 0 ? 96 : 76, fill: n > 0 ? '#ffffff' : LIME, ink: INK, seed: 5 + n, depth: 14 });
      });
      drawBall(ctx, b, bx, by, time);
    }
    if (scene === 'goal') {
      const side = lastScorer === -1 ? 0 : lastScorer;
      const pal = PALETTES[side];
      sunburst(ctx, W / 2, 210, 420, 18, '#ffffff', reduceMotion ? 0 : time * 0.4, 0.3 * clamp01(sceneTime * 4));
      letters(ctx, 'GOAL!', W / 2, 206, { size: 104, fill: pal.body, ink: INK, seed: 41, tracking: -6, depth: 16, appear: reduceMotion ? 1 : clamp01(sceneTime * 2.2), time });
      const who = side === 0 ? (mode === 'cpu' ? 'YOU SCORE!' : 'FERN SCORES!') : mode === 'cpu' ? 'CPU SCORES!' : 'POPPY SCORES!';
      scaled(W / 2, 312, popIn(0.3), () => {
        hudText(ctx, who, W / 2, 300, 26, '#ffffff', INK, 'center');
        letters(ctx, rounds[0] + ' - ' + rounds[1], W / 2, 352, { size: 48, fill: [PALETTES[0].body, '#ffffff', PALETTES[1].body], ink: INK, seed: 9, depth: 10 });
      });
      if (winner !== -1) scaled(W / 2, 410, popIn(0.6), () => hudText(ctx, "THAT'S THE MATCH!", W / 2, 410, 24, SUN, INK, 'center'));
    }
    if (scene === 'paused') drawPause();
  }

  function drawHud(): void {
    const w = 400;
    const x = W / 2 - w / 2;
    plank(ctx, { x, y: 6, w, h: 68 }, 4);
    const names = [mode === 'cpu' ? 'YOU' : 'FERN', mode === 'cpu' ? 'CPU' : 'POPPY'];
    for (const side of [0, 1] as const) {
      const pal = PALETTES[side];
      const cx = side === 0 ? x + 78 : x + w - 78;
      hudText(ctx, names[side], cx, 26, 18, pal.body, INK, 'center');
      for (let i = 0; i < WINS_NEEDED; i++) {
        const slot = side === 0 ? i : WINS_NEEDED - 1 - i;
        const filled = rounds[side] > slot;
        const fresh = scene === 'goal' && lastScorer === side && rounds[side] - 1 === slot;
        const pop = fresh && !reduceMotion ? Math.sin(clamp01(sceneTime / 0.4) * Math.PI) : 0;
        pip(ctx, cx + (i - 1) * 27, 54, 11, filled, pal.petal, pop);
      }
    }
    const round = Math.min(5, rounds[0] + rounds[1] + (scene === 'goal' || scene === 'won' ? 0 : 1));
    hudText(ctx, 'ROUND ' + round, W / 2, 26, 17, CREAM, INK, 'center');
    const bloom = Math.min(1, world.roundTime / BLOOM_AFTER);
    const bar = { x: W / 2 - 38, y: 47, w: 76, h: 14 };
    ctx.save();
    ctx.fillStyle = '#7a4a22';
    ctx.beginPath();
    ctx.roundRect(bar.x, bar.y, bar.w, bar.h, 7);
    ctx.fill();
    if (bloom > 0.02) {
      ctx.fillStyle = bloom >= 1 ? '#ff5fa2' : SUN;
      ctx.beginPath();
      ctx.roundRect(bar.x, bar.y, Math.max(14, bar.w * bloom), bar.h, 7);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillRect(bar.x + 5, bar.y + 3, Math.max(4, bar.w * bloom - 10), 3);
    }
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.beginPath();
    ctx.roundRect(bar.x, bar.y, bar.w, bar.h, 7);
    ctx.stroke();
    ctx.restore();
    if (world.roundTime > BLOOM_AFTER && world.roundTime < BLOOM_AFTER + 2.5 && scene === 'playing') {
      const t = world.roundTime - BLOOM_AFTER;
      scaled(W / 2, 124, reduceMotion ? 1 : easeOutBack(clamp01(t * 3), 2.4), () => {
        letters(ctx, 'BLOOM!', W / 2, 122, { size: 46, fill: '#ff5fa2', ink: INK, seed: 17, tracking: -4, depth: 10, time });
        hudText(ctx, 'THE TULIPS OPEN WIDE', W / 2, 168, 18, '#ffffff', INK, 'center');
      });
    }
    drawCorners();
  }

  function dim(a: number): void {
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = INK;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  function drawPause(): void {
    dim(0.4);
    {
      panel(ctx, { x: 310, y: 122, w: 340, h: 296 }, { color: CREAM, ink: INK, tilt: -0.02, seed: 8 });
      letters(ctx, 'PAUSED', W / 2, 186, { size: 52, fill: SUN, ink: INK, seed: 13, tracking: -4, depth: 10 });
      button(ctx, PAUSE_RESUME, 'RESUME', { color: LIME, ink: INK, hover: hoverOf(3, inBox(pointer, PAUSE_RESUME)), seed: 3, labelSize: 26 });
      button(ctx, PAUSE_QUIT, 'QUIT', { color: '#ff9f1c', ink: INK, hover: hoverOf(4, inBox(pointer, PAUSE_QUIT)), seed: 5, labelSize: 26 });
      keyCap(ctx, 368, PAUSE_RESUME.y + 28, 'ESC', 34);
      keyCap(ctx, 368, PAUSE_QUIT.y + 28, 'Q', 34);
    }
  }

  function drawWon(): void {
    const side = winner === -1 ? 0 : winner;
    const pal = PALETTES[side];
    const headline = mode === 'cpu' ? (side === 0 ? 'YOU WIN!' : 'CPU WINS!') : pal.name + ' WINS!';
    for (const s of [0, 1] as const) {
      const won = s === side;
      const x = s === 0 ? 128 : W - 128;
      const hopT = (sceneTime * 2.2) % 1;
      const hop = won && !reduceMotion ? Math.sin(hopT * Math.PI) * 44 : 0;
      const sc = 2;
      drawShadow(ctx, x, FLOOR - hop, PLAYER_R * sc);
      drawPuffer(ctx, pose(s, {
        mood: won ? 'happy' : 'sad', onGround: hop < 2, vy: won ? (hopT < 0.5 ? -400 : 400) : 0,
        squash: won && hop < 2 ? 0.6 : 0, blink: 1,
      }), x, FLOOR - PLAYER_R * sc - hop, PALETTES[s], W / 2, 200, time, sc);
    }
    fx.draw(ctx);
    const panelPop = reduceMotion ? 1 : easeOutBack(clamp01(sceneTime * 3.2), 1.8);
    scaled(W / 2, 260, panelPop, () => {
      panel(ctx, { x: 250, y: 112, w: 460, h: 296 }, { color: CREAM, ink: INK, tilt: 0.012, seed: 12 });
      letters(ctx, rounds[0] + ' - ' + rounds[1], W / 2, 162, { size: 58, fill: [PALETTES[0].body, '#ffffff', PALETTES[1].body], ink: INK, seed: 9, depth: 12 });
      const mins = Math.floor(matchTime / 60);
      const secs = Math.floor(matchTime % 60).toString().padStart(2, '0');
      const sub = mode === 'cpu' ? 'VS ' + DIFFICULTY_NAMES[save.difficulty].toUpperCase() + ' CPU IN ' + mins + ':' + secs : 'FERN VS POPPY IN ' + mins + ':' + secs;
      label(sub, W / 2, 228, 17, '#7a4a22');
      const stat = mode === 'cpu'
        ? 'RECORD ' + save.cpuWins + 'W ' + save.cpuLosses + 'L    STREAK ' + save.streak + '    BEST ' + save.bestStreak
        : 'HEAD TO HEAD  FERN ' + save.pvpWins[0] + ' - ' + save.pvpWins[1] + ' POPPY';
      hudText(ctx, stat, W / 2, 258, 17, SUN, INK, 'center');
      label('RECENT MATCHES', W / 2, 292, 16, '#a0642d');
      drawHistory(282, 320, 396, 3);
    });
    letters(ctx, headline, W / 2, 62, { size: 58, fill: side === 0 ? PALETTES[0].body : PALETTES[1].body, ink: INK, seed: 33, tracking: -5, depth: 12, appear: reduceMotion ? 1 : clamp01(sceneTime * 1.8), time });
    const pop = popIn(0.8, 0.45);
    scaled(WON_REMATCH.x + WON_REMATCH.w / 2, WON_REMATCH.y + WON_REMATCH.h / 2, pop, () => {
      button(ctx, WON_REMATCH, 'REMATCH', { color: LIME, ink: INK, hover: hoverOf(3, inBox(pointer, WON_REMATCH) || (sceneTime > 0.8 && Math.sin(time * 4) > 0.6)), seed: 7, labelSize: 26 });
      keyCap(ctx, WON_REMATCH.x + WON_REMATCH.w / 2, WON_REMATCH.y + 96, 'SPACE', 30);
    });
    scaled(WON_MENU.x + WON_MENU.w / 2, WON_MENU.y + WON_MENU.h / 2, popIn(0.9, 0.45), () => {
      button(ctx, WON_MENU, 'MENU', { color: '#ff9f1c', ink: INK, hover: hoverOf(4, inBox(pointer, WON_MENU)), seed: 2, labelSize: 26 });
      keyCap(ctx, WON_MENU.x + WON_MENU.w / 2, WON_MENU.y + 96, 'ESC', 30);
    });
    drawSoundCoin();
  }

  function drawHistory(x: number, y: number, w: number, max: number): void {
    const rows = save.history.slice(0, max);
    if (rows.length === 0) {
      label('PLAY A MATCH TO START YOUR RECORD', x + w / 2, y, 16, '#7a4a22');
      return;
    }
    rows.forEach((r, i) => {
      const ry = y + i * 28;
      if (i % 2 === 0) {
        ctx.fillStyle = 'rgba(160,100,45,0.14)';
        ctx.beginPath();
        ctx.roundRect(x, ry - 12, w, 25, 8);
        ctx.fill();
      }
      pip(ctx, x + 16, ry, 9, true, PALETTES[r.winner].body);
      const who = r.mode === 'cpu' ? (r.winner === 0 ? 'YOU BEAT CPU' : 'CPU BEAT YOU') : PALETTES[r.winner].name + ' WON';
      const extra = r.mode === 'cpu' ? ' (' + (DIFFICULTY_NAMES[r.difficulty] ?? '').toUpperCase() + ')' : ' (2P)';
      label(who + extra, x + 34, ry + 1, 16, INK, 'left');
      label(r.score[0] + ' - ' + r.score[1], x + w - 96, ry + 1, 16, INK, 'center');
      label(ago(r.at), x + w - 8, ry + 1, 14, '#7a4a22', 'right');
    });
  }

  function ago(at: number): string {
    const s = Math.max(0, (Date.now() - at) / 1000);
    if (s < 60) return 'NOW';
    if (s < 3600) return Math.floor(s / 60) + ' MIN';
    if (s < 86400) return Math.floor(s / 3600) + ' H';
    return Math.floor(s / 86400) + ' D';
  }

  /** Title: the two puffers volley the puffball under the logo, buttons in the right third. */
  function drawTitle(): void {
    const appear = reduceMotion ? 1 : clamp01(sceneTime / 0.6);
    // Hero volley in the centre square.
    const period = 1.25;
    const phase = (time % (period * 2)) / period;
    const leg = Math.floor(phase);
    const t = phase - leg;
    const fromX = 414;
    const toX = W - 414;
    const ballX = lerp(leg === 0 ? fromX : toX, leg === 0 ? toX : fromX, t);
    const ballY = 300 - Math.sin(t * Math.PI) * 52;
    const hit = (side: Side) => {
      const near = side === 0 ? (leg === 0 ? t : 1 - t) : leg === 0 ? 1 - t : t;
      return Math.max(0, 1 - near * 5);
    };
    const sc = 2.55;
    for (const side of [0, 1] as const) {
      const x = side === 0 ? 326 : W - 326;
      const k = hit(side);
      const hop = k * 14;
      const foot = 492;
      drawShadow(ctx, x, FLOOR + 14 - hop * 0.2, PLAYER_R * sc * 0.95);
      const blinking = ((time + side * 1.7) % 3.4) < 0.13;
      drawPuffer(ctx, pose(side, { puffAge: k > 0 ? 0.14 : 9, blink: blinking ? -1 : 1, onGround: hop < 2, vy: -hop * 40 }),
        x, foot - PLAYER_R * sc - hop, PALETTES[side], ballX, ballY, time, sc);
    }
    drawBall(ctx, { angle: time * 3, lastTouch: leg === 0 ? 0 : 1 }, ballX, ballY, time, 1.9);

    // Logo: two bubble lines, each its own colour, inside the top of the centre square.
    letters(ctx, 'PUFFBALL', W / 2, 74, { size: 78, fill: '#ffffff', ink: INK, seed: 3, tracking: -7, depth: 14, appear, time: reduceMotion ? 0 : time });
    letters(ctx, 'PITCH', W / 2, 170, { size: 80, fill: SUN, ink: INK, seed: 12, tracking: -6, depth: 14, appear: reduceMotion ? 1 : clamp01((sceneTime - 0.12) / 0.55), time: reduceMotion ? 0 : time + 1 });

    // Right third: PLAY (vs CPU) with its difficulty tag, then 2 PLAYERS and HOW TO.
    const sel = (i: number) => menuIndex === i;
    scaled(PLAY_C.x, PLAY_C.y, popIn(0.25), () => {
      playButton(ctx, PLAY_C.x, PLAY_C.y + (sel(0) ? Math.sin(time * 5) * 2 : 0), PLAY_C.r, LIME, hoverOf(0, sel(0)), INK);
    });
    scaled(DIFF_TAG.x + DIFF_TAG.w / 2, DIFF_TAG.y + DIFF_TAG.h / 2, popIn(0.32), () => {
      plank(ctx, DIFF_TAG, 6);
      hudText(ctx, DIFFICULTY_NAMES[save.difficulty].toUpperCase(), DIFF_TAG.x + DIFF_TAG.w / 2, DIFF_TAG.y + DIFF_TAG.h / 2, 19, CREAM, INK, 'center');
      for (const dir of [-1, 1]) {
        const ax = DIFF_TAG.x + DIFF_TAG.w / 2 + dir * 66 + (sel(0) ? dir * Math.abs(Math.sin(time * 5)) * 3 : 0);
        const ay = DIFF_TAG.y + DIFF_TAG.h / 2;
        ctx.beginPath();
        ctx.moveTo(ax + dir * 9, ay);
        ctx.lineTo(ax - dir * 6, ay - 10);
        ctx.lineTo(ax - dir * 6, ay + 10);
        ctx.closePath();
        ctx.lineJoin = 'round';
        ctx.lineWidth = 4;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.fillStyle = sel(0) ? SUN : '#f2d9a8';
        ctx.fill();
      }
    });
    scaled(PLAY_C.x, 70, popIn(0.3), () => hudText(ctx, 'VS CPU', PLAY_C.x, 70, 18, CREAM, INK, 'center'));
    scaled(BTN_2P.x + BTN_2P.w / 2, BTN_2P.y + BTN_2P.h / 2, popIn(0.4), () => {
      button(ctx, BTN_2P, '2 PLAYERS', { color: '#4fc3ff', ink: INK, hover: hoverOf(1, sel(1)), seed: 4, labelSize: 22 });
    });
    scaled(BTN_HOW.x + BTN_HOW.w / 2, BTN_HOW.y + BTN_HOW.h / 2, popIn(0.48), () => {
      button(ctx, BTN_HOW, 'HOW TO', { color: '#ff9f1c', ink: INK, hover: hoverOf(2, sel(2)), seed: 6, labelSize: 24 });
    });
    // Bouncing pointer beside the selected button.
    const target = menuIndex === 0 ? { x: PLAY_C.x - PLAY_C.r - 12, y: PLAY_C.y } : menuIndex === 1 ? { x: BTN_2P.x - 10, y: BTN_2P.y + 28 } : { x: BTN_HOW.x - 10, y: BTN_HOW.y + 28 };
    if (sceneTime > 0.5 || reduceMotion) {
      const ax = target.x - 6 - Math.abs(Math.sin(time * 6)) * 6;
      ctx.beginPath();
      ctx.moveTo(ax, target.y);
      ctx.lineTo(ax - 18, target.y - 13);
      ctx.lineTo(ax - 18, target.y + 13);
      ctx.closePath();
      ctx.lineJoin = 'round';
      ctx.lineWidth = 4;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.fillStyle = SUN;
      ctx.fill();
    }

    // Left third: the record board on a garden stake.
    drawRecordBoard();
    drawSoundCoin();
  }

  function drawRecordBoard(): void {
    const b = { x: 22, y: 168, w: 168, h: 148 };
    ctx.save();
    ctx.lineWidth = 4;
    ctx.strokeStyle = INK;
    ctx.fillStyle = '#a0642d';
    ctx.beginPath();
    ctx.rect(b.x + b.w / 2 - 9, b.y + b.h - 6, 18, FLOOR + 6 - (b.y + b.h));
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    plank(ctx, b, 9);
    const cx = b.x + b.w / 2;
    if (save.history.length === 0) {
      hudText(ctx, 'NO MATCHES', cx, b.y + 46, 17, CREAM, INK, 'center');
      hudText(ctx, 'YET!', cx, b.y + 74, 17, CREAM, INK, 'center');
      pip(ctx, cx, b.y + 112, 14, true, PALETTES[0].petal);
      return;
    }
    hudText(ctx, '2P', cx, b.y + 26, 16, CREAM, INK, 'center');
    pip(ctx, b.x + 30, b.y + 56, 11, true, PALETTES[0].body);
    hudText(ctx, save.pvpWins[0] + ' - ' + save.pvpWins[1], cx, b.y + 56, 20, '#ffffff', INK, 'center');
    pip(ctx, b.x + b.w - 30, b.y + 56, 11, true, PALETTES[1].body);
    hudText(ctx, 'VS CPU', cx, b.y + 90, 16, CREAM, INK, 'center');
    hudText(ctx, save.cpuWins + 'W  ' + save.cpuLosses + 'L', cx, b.y + 120, 20, SUN, INK, 'center');
  }

  function drawHowTo(): void {
    dim(0.3);
    const pop = reduceMotion ? 1 : easeOutBack(clamp01(sceneTime * 3.5), 1.8);
    scaled(W / 2, H / 2, pop, () => {
      panel(ctx, { x: 92, y: 22, w: 776, h: 496 }, { color: CREAM, ink: INK, tilt: -0.008, seed: 14 });
      letters(ctx, 'HOW TO PLAY', W / 2, 74, { size: 46, fill: SUN, ink: INK, seed: 19, tracking: -5, depth: 10 });
      const cols: [Side, string[][], string][] = [
        [0, [['A', 'D'], ['W'], ['S', 'F']], 'FERN'],
        [1, [['arrowleft', 'arrowright'], ['arrowup'], ['arrowdown', 'K']], 'POPPY'],
      ];
      const verbs = ['MOVE', 'HOP', 'PUFF'];
      for (const [side, rows, name] of cols) {
        const ox = side === 0 ? 150 : 520;
        const pal = PALETTES[side];
        drawPuffer(ctx, pose(side, { blink: ((time + side) % 3) < 0.12 ? -1 : 1, puffAge: (time % 2) < 0.28 ? (time % 2) : 9 }), ox + 50, 176, pal, ox + 300, 176, time, 1.45);
        hudText(ctx, name, ox + 50, 246, 20, pal.body, INK, 'center');
        rows.forEach((keysRow, i) => {
          const y = 136 + i * 50;
          keysRow.forEach((k, j) => keyCap(ctx, ox + 140 + j * 46, y, k, 38));
          label(verbs[i], ox + 234, y, 18, INK, 'left');
        });
      }
      ctx.strokeStyle = '#d9b98a';
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.moveTo(130, 284);
      ctx.lineTo(830, 284);
      ctx.stroke();
      ctx.setLineDash([]);
      const rules: [string, (x: number, y: number) => void][] = [
        ["PUFF THE BALL INTO YOUR RIVAL'S TULIP", (x, y) => drawBall(ctx, { angle: time, lastTouch: -1 }, x, y, time, 0.85)],
        ['FIRST TO 3 GOALS WINS THE MATCH', (x, y) => pip(ctx, x, y, 14, true, PALETTES[1].petal)],
        ['NO GOAL FOR 25 S? THE TULIPS BLOOM WIDER', (x, y) => tulipIcon(ctx, x, y - 2, 14, '#ff5fa2')],
        ['SOLO VS CPU: YOU ARE FERN, SPACE PUFFS TOO', (x, y) => keyCap(ctx, x - 10, y, 'SPACE', 30)],
      ];
      rules.forEach(([txt, icon], i) => {
        const y = 314 + i * 34;
        icon(190, y);
        label(txt, 226, y + 1, 17, INK, 'left');
      });
      button(ctx, HOWTO_BACK, 'BACK', { color: LIME, ink: INK, hover: hoverOf(5, true), seed: 9, labelSize: 24 });
      keyCap(ctx, HOWTO_BACK.x + HOWTO_BACK.w + 34, HOWTO_BACK.y + 26, 'ESC', 32);
    });
    drawSoundCoin();
  }

  loop.start();

  const clearHooks = exposeTestHooks(SLUG, () => ({
    state: scene,
    score: rounds[0] + rounds[1],
    level: Math.min(5, rounds[0] + rounds[1] + 1),
    rounds: [rounds[0], rounds[1]],
    mode,
    difficulty: save.difficulty,
    winner,
    matchesPlayed: save.history.length,
    ball: { x: Math.round(world.ball.x), y: Math.round(world.ball.y) },
    players: world.players.map((p) => ({ x: Math.round(p.x), y: Math.round(p.y) })),
    ticks: loop.ticks,
  }));

  cleanup = () => {
    loop.stop();
    keys.dispose();
    sfx.dispose();
    clearHooks();
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointerleave', onLeave);
    canvas.remove();
  };
}

export function unmount(): void {
  cleanup?.();
  cleanup = null;
}
