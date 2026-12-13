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
  BLUE, CORAL, GOLD, GOLD_DARK, MINT, NAVY, barText, bevelBar, clamp01, drawSport, easeOutBack, lerp, makeCanvas, mix, starburst,
  type BarStyle, type SportStyle,
} from './art';
import {
  GOAL_COLORS, KITS, LAWN_EXT, LAWN_TOP, TEAM, drawBall, drawCaptain, drawChalk, drawCrowdHeads, drawGnome, drawHaze, drawGoal, drawShadow,
  drawSnail, drawSpeedLines, drawTrophy, iconButton, keyCap, padlock, paintLawn, paintSky, paintStand, pip,
  type CaptainPose, type CrowdHead, type IconGlyph, type Weather, WEATHERS,
} from './draw';
import { Particles } from './fx';

const SLUG = 'puffball-pitch';
const HISTORY_LEN = 10;
const SERVE_TIME = 1.9;
const GOAL_TIME = 2.4;
const GOAL_FREEZE = 0.4;
const SNAIL_TRIP = 240;

type Scene = 'title' | 'howto' | 'trophies' | 'serve' | 'playing' | 'goal' | 'paused' | 'won';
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
  trophies: string[];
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
  trophies: [],
};

const TROPHIES: { id: string; name: string; how: string }[] = [
  { id: 'first', name: 'FIRST WIN', how: 'Beat the CPU once' },
  { id: 'breezy', name: 'BREEZY BEATEN', how: 'Beat the Breezy CPU' },
  { id: 'gusty', name: 'GUSTY BEATEN', how: 'Beat the Gusty CPU' },
  { id: 'gale', name: 'GALE BEATEN', how: 'Beat the Gale CPU' },
  { id: 'clean', name: 'CLEAN SHEET', how: 'Win 3-0 against the CPU' },
  { id: 'streak', name: 'HAT-TRICK RUN', how: 'Beat the CPU 3 times running' },
  { id: 'thumb', name: 'GREEN THUMB', how: 'Score 25 goals in total' },
  { id: 'derby', name: 'GARDEN DERBY', how: 'Play a 2-player match' },
];

const MENU = ['1 PLAYER', '2 PLAYERS', 'HOW TO PLAY', 'TROPHIES', 'MORE GAMES'] as const;
interface Box { x: number; y: number; w: number; h: number }
const MENU_X = 752;
const MENU_W = 188;
const MENU_Y = [176, 264, 314, 364, 414];
const MENU_BOX: Box[] = MENU_Y.map((y) => ({ x: MENU_X, y, w: MENU_W, h: 40 }));
const DIFF_Y = 222;
const DIFF_BOX: Box[] = [0, 1, 2].map((i) => ({ x: MENU_X + 8 + i * 60, y: DIFF_Y, w: 58, h: 30 }));
const PAUSE_BTN: Box = { x: 12, y: 12, w: 40, h: 40 };
const SOUND_BTN: Box = { x: 908, y: 12, w: 40, h: 40 };
const PAUSE_RESUME: Box = { x: 370, y: 236, w: 220, h: 46 };
const PAUSE_QUIT: Box = { x: 370, y: 296, w: 220, h: 46 };
const WON_REMATCH: Box = { x: 712, y: 318, w: 220, h: 48 };
const WON_MENU: Box = { x: 712, y: 380, w: 220, h: 48 };
const BACK_BTN: Box = { x: 390, y: 458, w: 180, h: 42 };

const LOGO_STYLE: SportStyle = { size: 64, outlineW: 4, shadow: 6, track: 5, weight: 22 };
const SHOUT: SportStyle = { size: 96, outlineW: 5, shadow: 7, track: 7 };
const FOOTER_Y = 514;

const BAR_TEAM: [BarStyle, BarStyle] = [
  { top: '#62dba8', bottom: '#2fae7d', bevel: '#b8f5d8', outline: '#0e4a32' },
  { top: '#ff7f70', bottom: '#d8463a', bevel: '#ffc0b8', outline: '#5a1410' },
];
const BAR_GOLD: BarStyle = { top: '#ffd84a', bottom: '#f0a800', bevel: '#fff0a0', outline: '#7a4a00' };

let cleanup: (() => void) | null = null;

export function mount(el: HTMLElement): void {
  unmount();

  const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
  const canvas = document.createElement('canvas');
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', 'Puffball Pitch');
  canvas.style.cursor = makeCursor();
  el.append(canvas);
  canvas.focus();
  const ctx = canvas.getContext('2d')!;
  const res = Math.ceil(dpr * 1.5);
  const bigRes = Math.ceil(dpr * 3);

  interface Stadium { sky: HTMLCanvasElement; stand: HTMLCanvasElement; lawn: HTMLCanvasElement; heads: CrowdHead[] }
  const stadiums = new Map<Weather, Stadium>();
  const stadium = (w: Weather): Stadium => {
    let s = stadiums.get(w);
    if (!s) {
      const stand = paintStand(dpr, w);
      s = { sky: paintSky(dpr, w), stand: stand.layer, lawn: paintLawn(dpr, w), heads: stand.heads };
      stadiums.set(w, s);
    }
    return s;
  };
  stadium('sunny');

  const reduceMotion = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hovers = new Map<string, number>();
  let pointer = { x: -1, y: -1 };
  let click: { x: number; y: number } | null = null;
  let pointerMoved = false;
  let wipe = 0;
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
  if (!Array.isArray(save.trophies)) save.trophies = [];
  awardFromStats();

  let scene: Scene = 'title';
  let pausedFrom: Scene = 'playing';
  let mode: Mode = 'cpu';
  let menuIndex = Math.max(0, Math.min(3, save.menu | 0));
  let world: World = makeWorld();
  let rounds: [number, number] = [0, 0];
  let brain: CpuBrain = makeBrain(1, save.difficulty);
  let weather: Weather = 'sunny';
  let sceneTime = 0;
  let time = 0;
  let matchTime = 0;
  let lastScorer: Side | -1 = -1;
  let winner: Side | -1 = -1;
  let shake = 0;
  let bounceCd = 0;
  let bloomAnnounced = false;
  let cheer = 0;
  let waveT = -1;
  let newTrophies: string[] = [];
  const goalFlash: [number, number] = [0, 0];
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

  function unlock(id: string): void {
    if (save.trophies.includes(id)) return;
    save.trophies = [...save.trophies, id];
    newTrophies.push(id);
  }

  function awardFromStats(): void {
    if (!Array.isArray(save.trophies)) save.trophies = [];
    const before = save.trophies.length;
    const add = (id: string, ok: boolean) => { if (ok && !save.trophies.includes(id)) save.trophies = [...save.trophies, id]; };
    add('first', save.cpuWins > 0);
    add('streak', save.bestStreak >= 3);
    add('thumb', save.goals >= 25);
    add('derby', save.pvpWins[0] + save.pvpWins[1] > 0);
    for (const r of save.history) {
      if (r.mode === 'cpu' && r.winner === 0) {
        add(['breezy', 'gusty', 'gale'][r.difficulty] ?? 'first', true);
        if (r.score[1] === 0) add('clean', true);
      }
    }
    if (save.trophies.length !== before) persist();
  }

  function setScene(next: Scene): void {
    if (!reduceMotion && (next === 'title' || (next === 'serve' && (scene === 'title' || scene === 'won')))) wipe = 1;
    scene = next;
    sceneTime = 0;
  }

  const inBox = (pt: { x: number; y: number } | null, b: Box) => !!pt && pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h;
  const blip = () => sfx.tone({ freq: 760, slideTo: 980, duration: 0.06, type: 'triangle', volume: 0.15 });
  const tick = () => sfx.tone({ freq: 620, duration: 0.05, type: 'square', volume: 0.08 });

  function whistle(long = 0.28, delay = 0): void {
    for (let i = 0; i < 5; i++) sfx.tone({ freq: i % 2 ? 2350 : 2120, duration: 0.05, type: 'sine', volume: 0.09, delay: delay + i * 0.04 });
    sfx.tone({ freq: 2240, slideTo: 2180, duration: long, type: 'sine', volume: 0.1, delay: delay + 0.2 });
  }
  function roar(volume = 0.16, duration = 1.6): void {
    sfx.noise({ duration, filterFreq: 1400, filterTo: 420, volume, attack: 0.18 });
  }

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
    newTrophies = [];
    brain = makeBrain(1, save.difficulty);
    weather = WEATHERS[Math.floor(Math.random() * WEATHERS.length)];
    stadium(weather);
    fx.clear();
    beginRound();
    sfx.sequence([523, 659, 784], 0.07, { type: 'square', volume: 0.12 });
  }

  function beginRound(): void {
    resetRound(world);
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
      unlock('derby');
    } else if (winner === 0) {
      save.cpuWins++;
      save.streak++;
      save.bestStreak = Math.max(save.bestStreak, save.streak);
      unlock('first');
      unlock(['breezy', 'gusty', 'gale'][save.difficulty]);
      if (rounds[1] === 0) unlock('clean');
      if (save.streak >= 3) unlock('streak');
    } else {
      save.cpuLosses++;
      save.streak = 0;
    }
    if (save.goals >= 25) unlock('thumb');
    persist();
    setScene('won');
    const humanLost = mode === 'cpu' && winner === 1;
    whistle(0.5);
    if (humanLost) sfx.sequence([523, 466, 392, 330], 0.16, { type: 'triangle', volume: 0.2 });
    else {
      sfx.sequence([523, 659, 784, 1047, 0, 784, 1047], 0.11, { type: 'square', volume: 0.13 });
      roar(0.18, 2.2);
    }
    for (let i = 0; i < 70; i++) confetti();
  }

  function confetti(): void {
    const colors = [GOLD, MINT, CORAL, '#6aa0ff', '#ffffff'];
    fx.add({
      kind: 'confetti', x: Math.random() * W, y: -10 - Math.random() * 200,
      vx: (Math.random() - 0.5) * 60, vy: 60 + Math.random() * 80, gravity: 30,
      life: 4 + Math.random() * 2, size: 3 + Math.random() * 3, spin: (Math.random() - 0.5) * 8,
      color: colors[(Math.random() * colors.length) | 0],
    });
  }

  function seeds(x: number, y: number, n: number, speed: number): void {
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
      const s = speed * (0.3 + Math.random() * 0.7);
      fx.add({ kind: 'seed', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, gravity: -14, life: 1.6 + Math.random() * 1.4, size: 7 + Math.random() * 3, spin: (Math.random() - 0.5) * 1.5, angle: -Math.PI / 2 + (Math.random() - 0.5) * 0.6 });
    }
  }

  function handleEvent(e: WorldEvent): void {
    switch (e.kind) {
      case 'hop':
        sfx.tone({ freq: 300, slideTo: 560, duration: 0.09, type: 'square', volume: 0.07 });
        fx.burst(e.x, e.y, 5, { size: 2.5, speed: 70, dir: -Math.PI / 2, spread: Math.PI, life: 0.3 });
        break;
      case 'land':
        sfx.noise({ duration: 0.06, filterFreq: 420, volume: Math.min(0.18, e.speed / 4000) });
        fx.burst(e.x, e.y, 6, { size: 2.5, speed: 90, dir: -Math.PI / 2, spread: Math.PI * 0.9, life: 0.3 });
        break;
      case 'puff': {
        sfx.noise({ duration: 0.22, filterFreq: 2600, filterTo: 300, volume: 0.16, attack: 0.01 });
        for (let i = 0; i < 6; i++) {
          const a = (e.dir > 0 ? 0 : Math.PI) + (e.dir > 0 ? -0.25 : 0.25) + (Math.random() - 0.5) * 0.8;
          const s = 260 + Math.random() * 240;
          fx.add({ kind: 'swirl', x: e.x, y: e.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, size: 5 + Math.random() * 6, life: 0.4, spin: e.dir * 10 });
        }
        for (let i = 0; i < 4; i++) {
          const s = 300 + i * 70;
          fx.add({ kind: 'cloud', x: e.x + e.dir * (20 + i * 6), y: e.y - 12 + i * 8, vx: e.dir * s, vy: -10 + (Math.random() - 0.5) * 30, size: 6 - i, life: 0.3 + i * 0.03 });
        }
        if (e.hitBall) {
          sfx.tone({ freq: 640, slideTo: 1200, duration: 0.11, type: 'triangle', volume: 0.16 });
          if (!reduceMotion) shake = Math.max(shake, 3);
          seeds(world.ball.x, world.ball.y, 6, 120);
        }
        if (e.hitPlayer) sfx.tone({ freq: 180, slideTo: 90, duration: 0.18, type: 'sawtooth', volume: 0.1 });
        break;
      }
      case 'bounce':
        if (bounceCd <= 0) {
          bounceCd = 0.06;
          const v = Math.min(1, e.speed / 900);
          const base = e.surface === 'player' ? 420 : e.surface === 'goal' ? 760 : 260;
          sfx.tone({ freq: base + v * 200, slideTo: base * 0.7, duration: 0.07, type: e.surface === 'goal' ? 'square' : 'sine', volume: 0.06 + v * 0.12 });
          if (e.surface === 'goal' && e.speed > 300) sfx.noise({ duration: 0.5, filterFreq: 700, filterTo: 300, volume: 0.08, attack: 0.08 });
        }
        if (e.speed > 400) seeds(e.x, e.y, 2, 80);
        break;
      case 'sprout':
        sfx.sequence([392, 523, 659], 0.05, { type: 'sine', volume: 0.15 });
        fx.burst(e.x, e.y + BALL_R, 10, { kind: 'petal', color: '#9fe08a', size: 3, speed: 150, dir: -Math.PI / 2, spread: 1.6, life: 0.5 });
        break;
      case 'goal': {
        sfx.tone({ freq: 140, slideTo: 60, duration: 0.3, type: 'sine', volume: 0.25 });
        for (let i = 0; i < 40; i++) {
          const a = (e.scorer === 1 ? 0 : Math.PI) + (Math.random() - 0.5) * 2.4;
          const s = 150 + Math.random() * 350;
          fx.add({ kind: 'petal', x: e.x, y: e.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 100, gravity: 260, life: 1.4, size: 5 + Math.random() * 4, spin: (Math.random() - 0.5) * 12, color: Math.random() < 0.5 ? GOAL_COLORS[e.scorer === 0 ? 1 : 0] : '#fff4c0' });
        }
        seeds(e.x, e.y, 14, 220);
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
    if (!bloomAnnounced && world.roundTime > BLOOM_AFTER) {
      bloomAnnounced = true;
      sfx.sequence([784, 988, 1175], 0.09, { type: 'square', volume: 0.12 });
      for (const side of [0, 1] as const) {
        fx.burst(side === 0 ? GOAL_DEPTH / 2 : W - GOAL_DEPTH / 2, world.goalTop, 16, { kind: 'petal', color: GOAL_COLORS[side], size: 5, speed: 160, gravity: 200, life: 1 });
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
      wipe = Math.max(0, wipe - dt * 2.4);
      cheer = Math.max(0, cheer - dt * 0.45);
      if (waveT >= 0) {
        waveT += dt;
        if (waveT > 1.4) waveT = -1;
      }
      if (click && inBox(click, SOUND_BTN)) {
        sfx.toggleMuted();
        blip();
        click = null;
      }
      goalFlash[0] = Math.max(0, goalFlash[0] - dt * 1.2);
      goalFlash[1] = Math.max(0, goalFlash[1] - dt * 1.2);
      if (keys.wasPressed('KeyM')) sfx.toggleMuted();
      if (scene !== 'paused' && !(scene === 'goal' && sceneTime < GOAL_FREEZE)) fx.update(dt);

      switch (scene) {
        case 'title': {
          const dy = (menu.wasPressed('down') ? 1 : 0) - (menu.wasPressed('up') ? 1 : 0);
          if (dy !== 0) {
            menuIndex = (menuIndex + dy + MENU.length) % MENU.length;
            tick();
          }
          const dx = (menu.wasPressed('right') ? 1 : 0) - (menu.wasPressed('left') ? 1 : 0);
          if (dx !== 0) setDifficulty((((save.difficulty + dx) % 3) + 3) % 3 as Difficulty);
          const hoverIdx = pointerMoved ? MENU_BOX.findIndex((b) => inBox(pointer, b)) : -1;
          if (hoverIdx >= 0 && hoverIdx !== menuIndex) {
            menuIndex = hoverIdx;
            sfx.tone({ freq: 620, duration: 0.04, type: 'square', volume: 0.05 });
          }
          let pick = confirm() ? menuIndex : -1;
          if (click) {
            const d = DIFF_BOX.findIndex((b) => inBox(click, b));
            if (d >= 0) setDifficulty(d as Difficulty);
            else {
              const hit = MENU_BOX.findIndex((b) => inBox(click, b));
              if (hit >= 0) pick = hit;
            }
          }
          if (keys.wasPressed('Digit1')) pick = 0;
          if (keys.wasPressed('Digit2')) pick = 1;
          if (pick >= 0) {
            menuIndex = pick;
            if (pick < 4) {
              save.menu = pick;
              persist();
            }
            if (pick === 4) {
              blip();
              window.location.href = new URL('../', window.location.href).href;
            } else if (pick === 2 || pick === 3) {
              setScene(pick === 2 ? 'howto' : 'trophies');
              blip();
            } else {
              startMatch(pick === 0 ? 'cpu' : 'pvp');
            }
          }
          break;
        }
        case 'howto':
        case 'trophies':
          if (confirm() || back() || inBox(click, BACK_BTN)) {
            setScene('title');
            sfx.tone({ freq: 520, duration: 0.06, type: 'triangle', volume: 0.15 });
          }
          break;
        case 'serve': {
          if (back() || keys.wasPressed('KeyP') || inBox(click, PAUSE_BTN)) {
            pausedFrom = 'serve';
            setPaused();
            break;
          }
          const before = sceneTime - dt;
          for (const mark of [0, 0.5, 1.0]) {
            if (before < mark && sceneTime >= mark) sfx.tone({ freq: 440, duration: 0.09, type: 'square', volume: 0.1 });
          }
          world.ball.px = world.ball.x;
          world.ball.py = world.ball.y;
          world.ball.y = 150 + Math.sin(time * 3) * 6;
          world.ball.angle += dt;
          if (sceneTime >= SERVE_TIME - 0.4 && world.ball.vx === 0 && world.ball.vy === 0) {
            whistle(0.22);
            serve(world, lastScorer === -1 ? -1 : lastScorer === 0 ? 1 : 0);
            setScene('playing');
          }
          break;
        }
        case 'playing':
          if (back() || keys.wasPressed('KeyP') || inBox(click, PAUSE_BTN)) {
            pausedFrom = 'playing';
            setPaused();
            break;
          }
          updateGame(dt);
          break;
        case 'goal': {
          const before = sceneTime - dt;
          if (before < GOAL_FREEZE && sceneTime >= GOAL_FREEZE) {
            cheer = 1;
            waveT = 0;
            sfx.sequence([523, 659, 784, 1047], 0.08, { type: 'square', volume: 0.14 });
            roar(0.2, 1.8);
          }
          if (sceneTime >= GOAL_FREEZE) {
            driftBall(world, dt * (sceneTime < 1 ? 0.3 : 0.8));
            if (Math.random() < 0.5) {
              const side = lastScorer === 0 ? 1 : 0;
              fx.add({ kind: 'petal', x: side === 0 ? Math.random() * 80 : W - Math.random() * 80, y: world.goalTop, vx: (Math.random() - 0.5) * 80, vy: -60, gravity: 120, life: 1.4, size: 5, spin: 6, color: GOAL_COLORS[side] });
            }
          }
          world.events.length = 0;
          if (sceneTime >= GOAL_TIME) {
            if (winner !== -1) finishMatch();
            else beginRound();
          }
          break;
        }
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
      const onTitle = scene === 'title' || ((scene === 'howto' || scene === 'trophies'));
      drawStadium(onTitle ? 'sunny' : weather);
      if (scene === 'title') drawTitle();
      else if (scene === 'howto') drawHowTo();
      else if (scene === 'trophies') drawTrophies();
      else {
        const top = world.goalTop;
        drawGoal(ctx, 0, top, goalFlash[0], dpr);
        drawGoal(ctx, 1, top, goalFlash[1], dpr);
        drawMatch(scene === 'paused' || scene === 'won' ? 1 : alpha);
      }
      ctx.restore();
      if (wipe > 0) drawWipe(wipe);
    },
  });

  function setDifficulty(d: Difficulty): void {
    if (d === save.difficulty) return;
    save.difficulty = d;
    persist();
    sfx.tone({ freq: 500 + d * 160, duration: 0.06, type: 'square', volume: 0.1 });
  }

  function hoverOf(key: string, on: boolean): number {
    const v = hovers.get(key) ?? 0;
    const next = v + ((on ? 1 : 0) - v) * 0.3;
    hovers.set(key, next);
    return next;
  }

  /* --------------------------------------------------------- backdrop */

  function drawStadium(w: Weather): void {
    const s = stadium(w);
    ctx.drawImage(s.sky, 0, 0, W, H);
    ctx.drawImage(s.stand, 0, 0, W, H);
    drawCrowdHeads(ctx, s.heads, time, cheer, waveT);
    drawHaze(ctx, w);
    const round = rounds[0] + rounds[1];
    const shift = scene === 'title' || scene === 'howto' || scene === 'trophies' ? 0 : ((round * 23) % 60) - 30;
    ctx.drawImage(s.lawn, -LAWN_EXT + shift, LAWN_TOP, W + LAWN_EXT * 2, H - LAWN_TOP);
    drawChalk(ctx);
  }

  /** TV-style transition: two slanted bars sweep across and off the screen. */
  function drawWipe(t: number): void {
    const e = 1 - t;
    const x = -200 + e * (W + 900);
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = BLUE;
    ctx.beginPath();
    ctx.moveTo(x - 1400, 0);
    ctx.lineTo(x, 0);
    ctx.lineTo(x - 260, H);
    ctx.lineTo(x - 1660, H);
    ctx.fill();
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 46, 0);
    ctx.lineTo(x - 214, H);
    ctx.lineTo(x - 260, H);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(x + 60, 0);
    ctx.lineTo(x + 70, 0);
    ctx.lineTo(x - 190, H);
    ctx.lineTo(x - 200, H);
    ctx.fill();
    ctx.restore();
  }

  function footer(left: string, right: string, sponsor = 'Brought to you by MULCHMORE COMPOST'): void {
    const y = FOOTER_Y;
    const g = ctx.createLinearGradient(0, y, 0, H);
    g.addColorStop(0, '#2a5fb8');
    g.addColorStop(0.5, BLUE);
    g.addColorStop(0.5, '#173c80');
    g.addColorStop(1, '#0f2c66');
    ctx.fillStyle = g;
    ctx.fillRect(0, y, W, H - y);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillRect(0, y, W, 1);
    ctx.fillStyle = GOLD;
    ctx.fillRect(0, y - 3, W, 3);
    barText(ctx, left, 12, y + 13, 11, { align: 'left', maxW: 300 });
    barText(ctx, right, W - 12, y + 13, 11, { align: 'right', maxW: 300 });
    // Sponsor slot: a white tab in the middle.
    const sw = 300;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(W / 2 - sw / 2 + 10, y);
    ctx.lineTo(W / 2 + sw / 2 + 10, y);
    ctx.lineTo(W / 2 + sw / 2 - 2, H);
    ctx.lineTo(W / 2 - sw / 2 - 2, H);
    ctx.fill();
    ctx.save();
    ctx.font = 'italic bold 12px Georgia, "Times New Roman", "Liberation Serif", serif';
    ctx.fillStyle = '#5a3820';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(sponsor, W / 2 + 4, y + 13, sw - 16);
    ctx.restore();
  }

  function menuBar(b: Box, text: string, selected: boolean, key: string, style: BarStyle = {}, size = 17): void {
    const h = hoverOf(key, selected);
    const dx = -h * 10;
    bevelBar(ctx, b.x + dx, b.y, b.w, b.h, { skew: 5, glow: h * 0.5, ...style });
    barText(ctx, text, b.x + dx + b.w / 2, b.y + b.h / 2 + 1, size, { maxW: b.w - 16 });
    if (selected) {
      const ax = b.x + dx - 10 - Math.abs(Math.sin(time * 6)) * 5;
      const ay = b.y + b.h / 2;
      ctx.save();
      ctx.fillStyle = GOLD;
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 2;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(ax - 16, ay - 11);
      ctx.lineTo(ax - 16, ay + 11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function soundButton(): void {
    iconButton(ctx, SOUND_BTN.x, SOUND_BTN.y, SOUND_BTN.w, (sfx.isMuted ? 'mute' : 'sound') as IconGlyph, hoverOf('snd', inBox(pointer, SOUND_BTN)));
  }

  /* ------------------------------------------------------------ title */

  function drawLogo(cx: number, cy: number, appear: number): void {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.045);
    // The scarf banner: knitted stripes with a tasselled fringe at each end.
    const bw = 470, bh = 64, by = 6;
    const stripes = ['#1f4fa0', '#ffffff', '#ffcc22', '#ffffff'];
    ctx.save();
    ctx.translate(4, 5);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(-bw / 2, by - bh / 2, bw, bh);
    ctx.restore();
    const sw = 26;
    for (let i = 0; i * sw < bw; i++) {
      ctx.fillStyle = stripes[i % stripes.length];
      ctx.fillRect(-bw / 2 + i * sw, by - bh / 2, Math.min(sw, bw - i * sw), bh);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (let x = -bw / 2; x < bw / 2; x += 4) ctx.fillRect(x, by - bh / 2, 1, bh);
    const sh = ctx.createLinearGradient(0, by - bh / 2, 0, by + bh / 2);
    sh.addColorStop(0, 'rgba(255,255,255,0.25)');
    sh.addColorStop(0.5, 'rgba(255,255,255,0)');
    sh.addColorStop(1, 'rgba(0,0,0,0.25)');
    ctx.fillStyle = sh;
    ctx.fillRect(-bw / 2, by - bh / 2, bw, bh);
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 2;
    ctx.strokeRect(-bw / 2, by - bh / 2, bw, bh);
    for (const side of [-1, 1]) {
      const ex = side * bw / 2;
      for (let i = 0; i < 9; i++) {
        const ty = by - bh / 2 + 4 + i * 7;
        const len = 16 + ((i * 7) % 5) * 2 + Math.sin(time * 3 + i) * 1.5;
        ctx.strokeStyle = i % 2 ? GOLD : BLUE;
        ctx.lineWidth = 3.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ex, ty);
        ctx.quadraticCurveTo(ex + side * len * 0.6, ty + 3, ex + side * len, ty + 1 + Math.sin(time * 4 + i) * 2);
        ctx.stroke();
      }
    }
    const s1 = reduceMotion ? 1 : easeOutBack(clamp01(appear * 2.2), 2.2);
    const s2 = reduceMotion ? 1 : easeOutBack(clamp01(appear * 2.2 - 0.35), 2.2);
    if (s1 > 0.01) drawSport(ctx, 'PUFFBALL', -4, -26, LOGO_STYLE, s1 * 1.05);
    if (s2 > 0.01) drawSport(ctx, 'PITCH', 26, 50, { ...LOGO_STYLE, size: 78 }, s2);
    ctx.restore();
  }

  function drawTitle(): void {
    const appear = reduceMotion ? 1 : clamp01(sceneTime / 0.55);
    // Ref on his deckchair, tossing a coin now and then.
    const coin = (time % 4.2) / 1.2;
    drawGnome(ctx, 150, 470, time, coin <= 1 ? coin : -1, 1.5);
    // Captains nose to nose, the puffball floating between them.
    const sc = 2.75;
    const by = 300 + Math.sin(time * 2.2) * 8;
    const bx = W / 2 + Math.sin(time * 1.1) * 6;
    for (const side of [0, 1] as const) {
      const x = side === 0 ? 384 : W - 384;
      const foot = 496;
      const blinking = ((time + side * 1.7) % 3.6) < 0.12;
      const lean = Math.sin(time * 2 + side * 2) * 1.2;
      drawShadow(ctx, x, FLOOR, PLAYER_R * sc * 0.9);
      drawCaptain(ctx, pose(side, { blink: blinking ? -1 : 1 }), x + lean, foot - 30 * sc, bx, by, time, sc, bigRes);
    }
    drawBall(ctx, time * 0.6, bx, by, 1.7, bigRes);
    drawLogo(W / 2, 88, appear);

    // Sticker.
    ctx.save();
    ctx.translate(112, 118);
    ctx.rotate(-0.22 + Math.sin(time * 2.5) * 0.03);
    const pulse = 1 + Math.sin(time * 5) * 0.03;
    ctx.scale(pulse, pulse);
    starburst(ctx, 0, 0, 74, { points: 22, inner: 0.82, seed: 9 });
    barText(ctx, 'NOW WITH', 0, -24, 15, { color: '#c8302a', shadow: 'rgba(255,255,255,0.6)' });
    barText(ctx, '3 CPU', 0, 0, 25, { color: BLUE, shadow: 'rgba(255,255,255,0.6)' });
    barText(ctx, 'LEVELS!', 0, 24, 18, { color: BLUE, shadow: 'rgba(255,255,255,0.6)' });
    ctx.restore();

    // Menu stack.
    const slide = (i: number) => (reduceMotion ? 0 : (1 - easeOutBack(clamp01((sceneTime - 0.05 - i * 0.05) / 0.3), 1.4)) * 260);
    const sel = (i: number) => menuIndex === i;
    MENU.forEach((label, i) => {
      const b = MENU_BOX[i];
      ctx.save();
      ctx.translate(slide(i), 0);
      const style: BarStyle = i === 0 ? BAR_GOLD : i === 4 ? { top: '#62c84a', bottom: '#2f8a2a', bevel: '#c8f5a8', outline: '#0e3a0e' } : {};
      menuBar(b, label, sel(i), 'm' + i, style, i === 0 ? 19 : 16);
      ctx.restore();
    });
    // CPU difficulty: a three-segment slider bar under 1 PLAYER.
    ctx.save();
    ctx.translate(slide(0.5), 0);
    bevelBar(ctx, MENU_X + 2, DIFF_Y - 4, MENU_W - 4, 38, { r: 5, top: '#203a70', bottom: '#0f2450', bevel: '#4a6aa8' });
    DIFFICULTY_NAMES.forEach((name, i) => {
      const b = DIFF_BOX[i];
      const on = save.difficulty === i;
      const g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
      const lit = ['#7fe07a', '#ffd84a', '#ff7a5a'][i];
      g.addColorStop(0, on ? mix(lit, '#ffffff', 0.4) : '#3a4a6a');
      g.addColorStop(0.5, on ? lit : '#2a3858');
      g.addColorStop(1, on ? mix(lit, '#000000', 0.3) : '#1a2440');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(b.x + 2, b.y + 2, b.w - 4, b.h - 4, 3);
      ctx.fill();
      ctx.strokeStyle = on ? '#ffffff' : 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 1;
      ctx.stroke();
      barText(ctx, name.toUpperCase(), b.x + b.w / 2, b.y + b.h / 2 + 1, 10, { color: on ? NAVY : 'rgba(255,255,255,0.55)', shadow: on ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.5)', italic: false });
    });
    barText(ctx, 'CPU', MENU_X - 2, DIFF_Y + 15, 10, { align: 'right', color: '#ffffff' });
    ctx.restore();

    soundButton();
    footer('\u2191\u2193 CHOOSE   \u2190\u2192 CPU LEVEL   SPACE PLAY', 'v1.4   A TURFNUT SPORTS GAME  \u00a9 2011');
  }

  /* ------------------------------------------------------------ match */

  const pose = (side: Side, extra: Partial<CaptainPose> = {}): CaptainPose => ({
    side, facing: side === 0 ? 1 : -1, squash: 0, puffAge: 9, blink: 1, stun: 0, onGround: true, vy: 0, vx: 0, ...extra,
  });

  function drawMatch(alpha: number): void {
    const b = world.ball;
    const bx = lerp(b.px, b.x, alpha);
    const by = lerp(b.py, b.y, alpha);
    // Slow snail along the back of the pitch, and the ref at the halfway line.
    const snailX = 70 + Math.min(1, matchTime / SNAIL_TRIP) * 820;
    drawSnail(ctx, snailX, LAWN_TOP + 16, time);
    const coin = scene === 'serve' ? sceneTime / (SERVE_TIME - 0.4) : -1;
    drawGnome(ctx, W / 2 + 36, LAWN_TOP + 22, time, coin, 0.9);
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
      const cheering = scene === 'goal' && p.side === lastScorer && sceneTime > GOAL_FREEZE;
      if (cheering) y -= Math.abs(Math.sin((sceneTime - GOAL_FREEZE) * 9)) * 26;
      x = Math.max(PLAYER_R, Math.min(W - PLAYER_R, x));
      const mood = scene === 'goal' ? (p.side === lastScorer ? 'happy' : 'sad') : 'play';
      drawCaptain(ctx, { ...p, mood, onGround: cheering ? false : p.onGround }, x, y, bx, by, time, 1, res);
      if (scene === 'serve' || (scene === 'playing' && world.roundTime < 2.5)) {
        const tag = p.side === 0 ? (mode === 'cpu' ? 'YOU' : 'P1') : mode === 'cpu' ? 'CPU' : 'P2';
        const ty = y - 86 + Math.sin(time * 6) * 3;
        bevelBar(ctx, x - 24, ty - 12, 48, 22, { ...BAR_TEAM[p.side], r: 5, skew: 3 });
        barText(ctx, tag, x, ty, 13);
        ctx.fillStyle = TEAM[p.side];
        ctx.strokeStyle = BAR_TEAM[p.side].outline!;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x - 8, ty + 11);
        ctx.lineTo(x + 8, ty + 11);
        ctx.lineTo(x, ty + 21);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
    drawBall(ctx, b.angle, bx, by, 1, res);
    fx.draw(ctx);
    drawHud();

    if (scene === 'serve') {
      const n = 3 - Math.floor(sceneTime / 0.5);
      const lbl = n > 0 ? String(n) : 'PUFF!';
      const k = (sceneTime % 0.5) / 0.5;
      const round = rounds[0] + rounds[1] + 1;
      const golden = rounds[0] === WINS_NEEDED - 1 && rounds[1] === WINS_NEEDED - 1;
      const s = reduceMotion ? 1 : easeOutBack(clamp01(sceneTime * 4), 2.4);
      if (golden) {
        ctx.save();
        ctx.translate(W / 2, 336);
        ctx.scale(s, s);
        starburst(ctx, 0, 0, 150, { points: 26, inner: 0.86, rot: time * 0.4, seed: 5, ry: 46 });
        drawSport(ctx, 'GOLDEN PUFF!', 0, 0, { ...SHOUT, size: 46 });
        ctx.restore();
      } else {
        ctx.save();
        ctx.translate(W / 2, 336);
        ctx.scale(s, s);
        bevelBar(ctx, -95, -20, 190, 40, { skew: 8 });
        barText(ctx, round === 5 ? 'FINAL ROUND' : 'ROUND ' + round, 0, 1, 22);
        ctx.restore();
      }
      const sk = reduceMotion ? 1 : easeOutBack(clamp01(k * 3.5), 2.6);
      drawSport(ctx, lbl, W / 2, 236, n > 0 ? { ...SHOUT, size: 110 } : { ...SHOUT, size: 80, fill: ['#ffffff', '#b8f5d8', '#2fae7d'] }, sk);
      drawBall(ctx, b.angle, bx, by, 1, res);
    }
    if (scene === 'goal') drawGoalShout();
    if (scene === 'paused') drawPause();
  }

  function drawGoalShout(): void {
    const t = sceneTime - GOAL_FREEZE;
    if (t < 0) {
      // The freeze: a white flash frame, like a TV replay cut.
      ctx.fillStyle = 'rgba(255,255,255,' + (0.35 * (1 - sceneTime / GOAL_FREEZE)) + ')';
      ctx.fillRect(0, 0, W, H);
      return;
    }
    const side = lastScorer === -1 ? 0 : lastScorer;
    const s = reduceMotion ? 1 : t < 0.12 ? 2.6 - (t / 0.12) * 1.75 : easeOutBack(clamp01((t - 0.12) / 0.25 + 0.6), 3);
    ctx.save();
    ctx.translate(W / 2, 220);
    starburst(ctx, 0, 0, 190 * Math.min(1, t * 5), { points: 24, inner: 0.72, rot: time * 0.6, seed: 3, fill: GOLD, ry: 120 * Math.min(1, t * 5) });
    ctx.restore();
    drawSport(ctx, 'GOAL!', W / 2, 214, { ...SHOUT, size: 120 }, s, -0.04);
    // Replay-style banner wiping across.
    const bt = clamp01((t - 0.55) / 0.5);
    if (bt > 0) {
      const x = lerp(-520, W / 2, easeOutBack(bt, 1.2));
      const who = side === 0 ? (mode === 'cpu' ? 'YOU SCORE!' : 'FERN SCORES!') : mode === 'cpu' ? 'CPU SCORES!' : 'POPPY SCORES!';
      bevelBar(ctx, x - 230, 312, 460, 50, { ...BAR_TEAM[side], skew: 14 });
      barText(ctx, who, x - 60, 338, 24);
      bevelBar(ctx, x + 96, 318, 110, 38, { skew: 10 });
      barText(ctx, rounds[0] + ' : ' + rounds[1], x + 151, 338, 24);
      if (winner !== -1) {
        bevelBar(ctx, x - 140, 368, 280, 34, { ...BAR_GOLD, skew: 10 });
        barText(ctx, "THAT'S THE MATCH!", x, 386, 18, { color: NAVY, shadow: 'rgba(255,255,255,0.6)' });
      }
    }
  }

  function drawHud(): void {
    const names = [mode === 'cpu' ? 'YOU' : 'FERN', mode === 'cpu' ? 'CPU' : 'POPPY'];
    const x = W / 2 - 200, w = 400;
    bevelBar(ctx, x, 10, w, 42, { skew: 10, r: 6 });
    for (const side of [0, 1] as const) {
      const nx = side === 0 ? x + 8 : x + w - 138;
      bevelBar(ctx, nx, 15, 130, 32, { ...BAR_TEAM[side], skew: 8, r: 5, shadow: false });
      barText(ctx, names[side], nx + 65, 32, 18);
    }
    // Score boxes.
    for (const side of [0, 1] as const) {
      const sx = side === 0 ? W / 2 - 52 : W / 2 + 12;
      const fresh = scene === 'goal' && lastScorer === side && sceneTime > GOAL_FREEZE;
      const pop = fresh && !reduceMotion ? Math.sin(clamp01((sceneTime - GOAL_FREEZE) / 0.4) * Math.PI) * 0.25 : 0;
      ctx.save();
      ctx.translate(sx + 20, 31);
      ctx.scale(1 + pop, 1 + pop);
      const g = ctx.createLinearGradient(0, -16, 0, 16);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(1, '#c8d4ea');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(-20, -16, 40, 32, 4);
      ctx.fill();
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      barText(ctx, String(rounds[side]), 0, 1, 24, { color: BLUE, shadow: 'rgba(255,255,255,0.9)' });
      ctx.restore();
    }
    barText(ctx, ':', W / 2, 30, 20);
    // Lower strip: pips under each name and the match clock in the middle.
    bevelBar(ctx, W / 2 - 180, 50, 360, 24, { r: 4, top: '#203a70', bottom: '#0f2450', bevel: '#4a6aa8', skew: 6 });
    for (const side of [0, 1] as const) {
      for (let i = 0; i < WINS_NEEDED; i++) {
        const slot = side === 0 ? i : WINS_NEEDED - 1 - i;
        const filled = rounds[side] > slot;
        const fresh = scene === 'goal' && lastScorer === side && rounds[side] - 1 === slot && sceneTime > GOAL_FREEZE;
        const pop = fresh && !reduceMotion ? Math.sin(clamp01((sceneTime - GOAL_FREEZE) / 0.4) * Math.PI) : 0;
        pip(ctx, (side === 0 ? W / 2 - 150 : W / 2 + 106) + i * 22, 62, 7, filled, TEAM[side], pop);
      }
    }
    const mins = Math.floor(matchTime / 60);
    const secs = Math.floor(matchTime % 60).toString().padStart(2, '0');
    barText(ctx, mins + ':' + secs, W / 2 - 24, 62, 13, { italic: false });
    const bloom = Math.min(1, world.roundTime / BLOOM_AFTER);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(W / 2 + 4, 58, 48, 8);
    ctx.fillStyle = bloom >= 1 ? CORAL : GOLD;
    ctx.fillRect(W / 2 + 4, 58, 48 * bloom, 8);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(W / 2 + 4, 58, 48, 8);

    if (world.roundTime > BLOOM_AFTER && world.roundTime < BLOOM_AFTER + 2.5 && scene === 'playing') {
      const t = world.roundTime - BLOOM_AFTER;
      const s = reduceMotion ? 1 : easeOutBack(clamp01(t * 3), 2.4);
      ctx.save();
      ctx.translate(W / 2, 150);
      ctx.scale(s, s);
      ctx.rotate(-0.05);
      starburst(ctx, 0, 0, 120, { points: 20, inner: 0.8, rot: time, seed: 12, fill: '#ff8fb0', edge: '#a0204a', ry: 66 });
      drawSport(ctx, 'BLOOM!', 0, -10, { ...SHOUT, size: 50, fill: ['#ffffff', '#ffd0e0', '#ff5a8a'], outline: '#5a0a2a' });
      barText(ctx, 'TULIPS OPEN WIDE', 0, 32, 14, { color: '#5a0a2a', shadow: 'rgba(255,255,255,0.6)' });
      ctx.restore();
    }
    iconButton(ctx, PAUSE_BTN.x, PAUSE_BTN.y, PAUSE_BTN.w, 'pause', hoverOf('pause', inBox(pointer, PAUSE_BTN)));
    soundButton();
    const right = mode === 'cpu' ? 'CPU: ' + DIFFICULTY_NAMES[save.difficulty].toUpperCase() + '   ESC PAUSE' : '\u2190\u2192 MOVE   \u2191 HOP   \u2193 PUFF';
    footer(mode === 'cpu' ? 'A/D MOVE   W HOP   S PUFF' : 'A/D MOVE   W HOP   S PUFF', right);
  }

  function dim(a: number): void {
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  function drawPause(): void {
    dim(0.45);
    bevelBar(ctx, 340, 150, 280, 214, { r: 10, top: '#2a5fb8', bottom: '#173c80' });
    drawSport(ctx, 'PAUSED', W / 2, 196, { ...SHOUT, size: 44 });
    menuBar(PAUSE_RESUME, 'RESUME', inBox(pointer, PAUSE_RESUME) || !inBox(pointer, PAUSE_QUIT), 'resume', BAR_GOLD, 18);
    menuBar(PAUSE_QUIT, 'QUIT TO MENU', inBox(pointer, PAUSE_QUIT), 'quit', {}, 16);
    keyCap(ctx, PAUSE_RESUME.x + PAUSE_RESUME.w + 30, PAUSE_RESUME.y + 22, 'ESC', 28);
    keyCap(ctx, PAUSE_QUIT.x + PAUSE_QUIT.w + 30, PAUSE_QUIT.y + 22, 'Q', 28);
  }

  /* -------------------------------------------------------------- won */

  function drawWon(): void {
    const side = winner === -1 ? 0 : winner;
    const loser: Side = side === 0 ? 1 : 0;
    const headline = mode === 'cpu' ? (side === 0 ? 'YOU WIN!' : 'CPU WINS!') : KITS[side].name + ' WINS!';
    // Podium.
    const steps = [
      { x: 404, w: 152, top: 404, label: '1' },
      { x: 556, w: 120, top: 440, label: '2' },
    ];
    for (const s of steps) {
      const g = ctx.createLinearGradient(s.x, 0, s.x + s.w, 0);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.7, '#e4e8f0');
      g.addColorStop(1, '#aab4c8');
      ctx.fillStyle = g;
      ctx.fillRect(s.x, s.top, s.w, 500 - s.top);
      ctx.fillStyle = BLUE;
      ctx.fillRect(s.x, s.top, s.w, 8);
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(s.x, s.top, s.w, 500 - s.top);
      barText(ctx, s.label, s.x + s.w / 2, s.top + (500 - s.top) / 2 + 4, 30, { color: s.label === '1' ? GOLD : '#9aa4b8', shadow: NAVY });
    }
    drawTrophy(ctx, 368, 500, 1.3, time);
    const hopT = (sceneTime * 2.2) % 1;
    const hop = reduceMotion ? 0 : Math.sin(hopT * Math.PI) * 30;
    drawCaptain(ctx, pose(side, { mood: 'happy', facing: 1, onGround: hop < 2, vy: hopT < 0.5 ? -400 : 400 }), 480, 404 - 30 * 1.6 - hop, 368, 420, time, 1.6, bigRes);
    drawCaptain(ctx, pose(loser, { mood: 'sad', facing: -1, blink: 1 }), 616, 440 - 30 * 1.3, 560, 520, time, 1.3, bigRes);
    fx.draw(ctx);

    const hs = reduceMotion ? 1 : easeOutBack(clamp01(sceneTime * 2.5), 2.2);
    ctx.save();
    ctx.translate(W / 2, 128);
    ctx.scale(hs, hs);
    starburst(ctx, 0, 0, 200, { points: 28, inner: 0.84, rot: time * 0.3, seed: 8, ry: 70 });
    ctx.restore();
    drawSport(ctx, headline, W / 2, 124, { ...SHOUT, size: 74 }, hs, -0.03);

    // Final score bug.
    bevelBar(ctx, W / 2 - 120, 196, 240, 40, { skew: 10 });
    const nm = mode === 'cpu' ? ['YOU', 'CPU'] : [KITS[0].name, KITS[1].name];
    barText(ctx, nm[0] + '  ' + rounds[0] + ' : ' + rounds[1] + '  ' + nm[1], W / 2, 217, 18);

    // Match report panel.
    const px = 22, py = 176, pw = 300;
    bevelBar(ctx, px, py, pw, 34, { skew: 6 });
    barText(ctx, 'MATCH REPORT', px + pw / 2, py + 18, 17);
    ctx.save();
    ctx.fillStyle = 'rgba(230,240,255,0.92)';
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(px + 6, py + 38, pw - 12, 214, 6);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    const mins = Math.floor(matchTime / 60);
    const secs = Math.floor(matchTime % 60).toString().padStart(2, '0');
    const rows = mode === 'cpu'
      ? ['VS ' + DIFFICULTY_NAMES[save.difficulty].toUpperCase() + ' CPU  \u00b7  ' + mins + ':' + secs, 'RECORD  ' + save.cpuWins + 'W  ' + save.cpuLosses + 'L', 'STREAK ' + save.streak + '   BEST ' + save.bestStreak]
      : ['FERN VS POPPY  \u00b7  ' + mins + ':' + secs, 'HEAD TO HEAD  ' + save.pvpWins[0] + ' - ' + save.pvpWins[1], 'TOTAL GOALS  ' + save.goals];
    rows.forEach((r, i) => barText(ctx, r, px + 18, py + 58 + i * 24, 13, { align: 'left', color: NAVY, shadow: 'rgba(255,255,255,0.8)', italic: i === 0 }));
    barText(ctx, 'RECENT MATCHES', px + 18, py + 136, 11, { align: 'left', color: '#5a6a8a', shadow: 'rgba(255,255,255,0.8)', italic: false });
    save.history.slice(0, 3).forEach((r, i) => {
      const ry = py + 158 + i * 22;
      pip(ctx, px + 24, ry, 6, true, TEAM[r.winner]);
      const who = r.mode === 'cpu' ? (r.winner === 0 ? 'BEAT CPU' : 'LOST TO CPU') + ' (' + (DIFFICULTY_NAMES[r.difficulty] ?? '').toUpperCase() + ')' : KITS[r.winner].name + ' WON (2P)';
      barText(ctx, who, px + 38, ry + 1, 11, { align: 'left', color: NAVY, shadow: 'rgba(255,255,255,0.8)', italic: false });
      barText(ctx, r.score[0] + '-' + r.score[1], px + pw - 70, ry + 1, 12, { color: NAVY, shadow: 'rgba(255,255,255,0.8)', italic: false });
      barText(ctx, ago(r.at), px + pw - 18, ry + 1, 10, { align: 'right', color: '#5a6a8a', shadow: 'rgba(255,255,255,0.8)', italic: false });
    });

    // New trophies.
    if (newTrophies.length > 0) {
      const t = TROPHIES.find((x) => x.id === newTrophies[0]);
      ctx.save();
      ctx.translate(822, 236);
      ctx.rotate(0.08);
      const s = reduceMotion ? 1 : easeOutBack(clamp01((sceneTime - 0.6) * 3), 2);
      ctx.scale(s, s);
      starburst(ctx, 0, 0, 62, { points: 18, seed: 21 });
      barText(ctx, 'NEW TROPHY!', 0, -10, 12, { color: '#c8302a', shadow: 'rgba(255,255,255,0.6)' });
      barText(ctx, t ? t.name : '', 0, 10, 11, { color: BLUE, shadow: 'rgba(255,255,255,0.6)', maxW: 100 });
      ctx.restore();
    }

    const pop = (d: number) => (reduceMotion ? 1 : easeOutBack(clamp01((sceneTime - d) / 0.35), 1.8));
    ctx.save();
    ctx.translate((1 - pop(0.7)) * 300, 0);
    menuBar(WON_REMATCH, 'REMATCH', !inBox(pointer, WON_MENU), 'rematch', BAR_GOLD, 19);
    keyCap(ctx, WON_REMATCH.x + WON_REMATCH.w - 30, WON_REMATCH.y - 14, 'SPACE', 24);
    menuBar(WON_MENU, 'MENU', inBox(pointer, WON_MENU), 'wmenu', {}, 17);
    ctx.restore();
    soundButton();
    footer('SPACE REMATCH   ESC MENU', 'GARDEN LEAGUE  \u00b7  BEST OF 5');
  }

  function ago(at: number): string {
    const s = Math.max(0, (Date.now() - at) / 1000);
    if (s < 60) return 'NOW';
    if (s < 3600) return Math.floor(s / 60) + ' MIN';
    if (s < 86400) return Math.floor(s / 3600) + ' H';
    return Math.floor(s / 86400) + ' D';
  }

  /* ------------------------------------------------- how to & trophies */

  function sheet(title: string): void {
    dim(0.35);
    const pop = reduceMotion ? 1 : easeOutBack(clamp01(sceneTime * 4), 1.6);
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(pop, pop);
    ctx.translate(-W / 2, -H / 2);
    ctx.save();
    ctx.translate(5, 6);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.roundRect(70, 28, 820, 480, 14);
    ctx.fill();
    ctx.restore();
    const g = ctx.createLinearGradient(0, 28, 0, 508);
    g.addColorStop(0, '#e8f6ff');
    g.addColorStop(1, '#b8dcf4');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(70, 28, 820, 480, 14);
    ctx.fill();
    ctx.strokeStyle = BLUE;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(76, 34, 808, 468, 10);
    ctx.stroke();
    // Faint dotted grid, like a period menu panel.
    ctx.fillStyle = 'rgba(31,79,160,0.07)';
    for (let y = 50; y < 500; y += 14) for (let x = 90 + ((y / 14) % 2) * 7; x < 880; x += 14) ctx.fillRect(x, y, 3, 3);
    bevelBar(ctx, W / 2 - 200, 14, 400, 56, { skew: 10 });
    drawSport(ctx, title, W / 2, 41, { ...SHOUT, size: 38 });
    menuBar(BACK_BTN, 'BACK', true, 'back', BAR_GOLD, 18);
    keyCap(ctx, BACK_BTN.x + BACK_BTN.w + 32, BACK_BTN.y + 22, 'ESC', 28);
    ctx.restore();
  }

  function drawHowTo(): void {
    sheet('HOW TO PLAY');
    if (!reduceMotion && sceneTime < 0.2) return;
    const cols: [Side, string[][]][] = [
      [0, [['A', 'D'], ['W'], ['S', 'F']]],
      [1, [['arrowleft', 'arrowright'], ['arrowup'], ['arrowdown', 'K']]],
    ];
    const verbs = ['MOVE', 'HOP', 'PUFF'];
    for (const [side, rows] of cols) {
      const cx = side === 0 ? 230 : 730;
      const puffAge = (time + side) % 2.2;
      drawCaptain(ctx, pose(side, { blink: ((time + side) % 3) < 0.12 ? -1 : 1, puffAge: puffAge < 0.28 ? puffAge : 9 }), cx, 270 - 30 * 1.5, W / 2, 200, time, 1.5, bigRes);
      // P1 / P2 arrow over the head.
      const ay = 112 + Math.sin(time * 5 + side) * 4;
      barText(ctx, side === 0 ? 'P1' : 'P2', cx, ay - 14, 22, { color: TEAM[side], shadow: NAVY });
      ctx.fillStyle = TEAM[side];
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 10, ay + 2);
      ctx.lineTo(cx + 10, ay + 2);
      ctx.lineTo(cx, ay + 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      bevelBar(ctx, cx - 60, 284, 120, 26, { ...BAR_TEAM[side], skew: 5, r: 5 });
      barText(ctx, KITS[side].name, cx, 298, 15);
      rows.forEach((keysRow, i) => {
        const y = 336 + i * 36;
        barText(ctx, verbs[i], cx - 36, y, 13, { align: 'right', color: NAVY, shadow: 'rgba(255,255,255,0.8)' });
        keysRow.forEach((k, j) => keyCap(ctx, cx - 10 + j * 38, y, k, 32));
      });
    }
    const lines = [
      ["PUFF THE BALL INTO", "YOUR RIVAL'S TULIP"],
      ['FIRST TO 3 GOALS', 'WINS THE MATCH'],
      ['NO GOAL FOR 25 S?', 'THE TULIPS BLOOM WIDER'],
      ['SOLO VS CPU: YOU ARE', 'FERN, SPACE PUFFS TOO'],
    ];
    lines.forEach(([a, b], i) => {
      const y = 112 + i * 76;
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.strokeStyle = 'rgba(31,79,160,0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(370, y - 26, 220, 58, 8);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      if (i === 0) drawBall(ctx, time, 396, y + 3, 0.75, bigRes);
      else if (i === 1) {
        pip(ctx, 386, y + 3, 7, true, MINT);
        pip(ctx, 404, y + 3, 7, true, MINT);
        pip(ctx, 395, y - 10, 7, true, MINT);
      } else if (i === 2) {
        ctx.fillStyle = GOAL_COLORS[1];
        ctx.strokeStyle = NAVY;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(384, y - 12);
        ctx.lineTo(390, y - 2);
        ctx.lineTo(396, y - 14);
        ctx.lineTo(402, y - 2);
        ctx.lineTo(408, y - 12);
        ctx.quadraticCurveTo(410, y + 14, 396, y + 14);
        ctx.quadraticCurveTo(382, y + 14, 384, y - 12);
        ctx.fill();
        ctx.stroke();
      } else keyCap(ctx, 396, y + 3, 'SPACE', 22);
      barText(ctx, a, 422, y - 8, 12, { align: 'left', color: NAVY, shadow: 'rgba(255,255,255,0.8)', maxW: 160 });
      barText(ctx, b, 422, y + 12, 12, { align: 'left', color: BLUE, shadow: 'rgba(255,255,255,0.8)', maxW: 160 });
    });
  }

  function drawTrophies(): void {
    sheet('TROPHIES');
    if (!reduceMotion && sceneTime < 0.2) return;
    TROPHIES.forEach((t, i) => {
      const col = i % 4, row = Math.floor(i / 4);
      const x = 120 + col * 186, y = 90 + row * 166;
      const got = save.trophies.includes(t.id);
      bevelBar(ctx, x, y, 170, 150, got ? { r: 8, top: '#3d72cf', bottom: BLUE } : { r: 8, top: '#8a96aa', bottom: '#5a6478', bevel: '#c0c8d8', outline: '#2a3040' });
      ctx.save();
      ctx.fillStyle = got ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.15)';
      ctx.beginPath();
      ctx.arc(x + 85, y + 60, 40, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      if (got) drawTrophy(ctx, x + 80, y + 96, 0.85, time + i);
      else {
        ctx.save();
        ctx.globalAlpha = 0.35;
        drawTrophy(ctx, x + 80, y + 96, 0.85, 0);
        ctx.restore();
        padlock(ctx, x + 85, y + 58, 1.6);
      }
      barText(ctx, t.name, x + 85, y + 114, 13, { maxW: 156, color: got ? GOLD : '#e0e4ec' });
      barText(ctx, t.how, x + 85, y + 133, 10, { maxW: 156, italic: false, color: got ? '#ffffff' : 'rgba(255,255,255,0.7)' });
    });
    const stat = 'CPU RECORD ' + save.cpuWins + 'W ' + save.cpuLosses + 'L   \u00b7   BEST STREAK ' + save.bestStreak + '   \u00b7   GOALS ' + save.goals + '   \u00b7   2P  FERN ' + save.pvpWins[0] + '-' + save.pvpWins[1] + ' POPPY';
    barText(ctx, stat, W / 2, 438, 12, { color: NAVY, shadow: 'rgba(255,255,255,0.8)' });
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
    weather,
    trophies: save.trophies.length,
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

/** A gold arrow cursor with a blue outline, drawn in code. */
function makeCursor(): string {
  const c = makeCanvas(28, 28);
  const g = c.getContext('2d')!;
  g.beginPath();
  g.moveTo(3, 2);
  g.lineTo(3, 22);
  g.lineTo(8.5, 17);
  g.lineTo(12.5, 25);
  g.lineTo(16, 23.5);
  g.lineTo(12, 15.5);
  g.lineTo(19.5, 15);
  g.closePath();
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.save();
  g.translate(2, 2);
  g.fill();
  g.restore();
  const gr = g.createLinearGradient(0, 2, 0, 25);
  gr.addColorStop(0, '#fff4b0');
  gr.addColorStop(0.5, GOLD);
  gr.addColorStop(1, GOLD_DARK);
  g.fillStyle = gr;
  g.fill();
  g.lineWidth = 2;
  g.strokeStyle = NAVY;
  g.lineJoin = 'round';
  g.stroke();
  return 'url(' + c.toDataURL() + ') 3 2, auto';
}

export function unmount(): void {
  cleanup?.();
  cleanup = null;
}

