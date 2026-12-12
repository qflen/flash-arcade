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
import { PALETTES, drawBall, drawGoal, drawPuffer, drawShadow, lerp, logo, panel, paintBackdrop, roundRect, text } from './draw';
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
  const backdrop = paintBackdrop(dpr);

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
    scene = next;
    sceneTime = 0;
  }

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
    const colors = ['#ffd24a', '#ff8a6e', '#58d6a0', '#fff', '#c58cff', '#ff6fae'];
    fx.add({
      kind: 'petal', x: Math.random() * W, y: -10 - Math.random() * 200,
      vx: (Math.random() - 0.5) * 60, vy: 60 + Math.random() * 80, gravity: 30,
      life: 4 + Math.random() * 2, size: 4 + Math.random() * 4, spin: (Math.random() - 0.5) * 8,
      color: colors[(Math.random() * colors.length) | 0],
    });
  }

  function handleEvent(e: WorldEvent): void {
    switch (e.kind) {
      case 'hop':
        sfx.tone({ freq: 320, slideTo: 620, duration: 0.1, type: 'sine', volume: 0.16 });
        fx.burst(e.x, e.y, 6, { color: 'rgba(240,255,220,0.8)', size: 3, speed: 90, dir: -Math.PI / 2, spread: Math.PI, life: 0.35 });
        break;
      case 'land':
        sfx.noise({ duration: 0.07, filterFreq: 500, volume: Math.min(0.2, e.speed / 4000) });
        fx.burst(e.x, e.y, 8, { color: 'rgba(230,245,210,0.8)', size: 3, speed: 120, dir: -Math.PI / 2, spread: Math.PI * 0.9, life: 0.35 });
        break;
      case 'puff': {
        sfx.noise({ duration: 0.2, filterFreq: 2400, filterTo: 300, volume: 0.16, attack: 0.01 });
        for (let i = 0; i < 9; i++) {
          const a = (e.dir > 0 ? 0 : Math.PI) + (e.dir > 0 ? -0.3 : 0.3) + (Math.random() - 0.5) * 0.9;
          const s = 260 + Math.random() * 260;
          fx.add({ kind: 'swirl', x: e.x, y: e.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, size: 6 + Math.random() * 8, life: 0.45, spin: e.dir * 10, color: 'rgba(255,255,255,0.85)' });
        }
        if (e.hitBall) {
          sfx.tone({ freq: 660, slideTo: 1180, duration: 0.12, type: 'triangle', volume: 0.18 });
          shake = Math.max(shake, 4);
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
      shake = 14;
      if (rounds[scorer] >= WINS_NEEDED) winner = scorer;
      setScene('goal');
    }
  }

  const loop: Loop = createLoop({
    update(dt) {
      time += dt;
      if (scene !== 'paused') sceneTime += dt;
      bounceCd = Math.max(0, bounceCd - dt);
      shake = Math.max(0, shake - dt * 40);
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
          let pick = confirm() ? menuIndex : -1;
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
          if (confirm() || back()) {
            setScene('title');
            sfx.tone({ freq: 520, duration: 0.06, type: 'triangle', volume: 0.15 });
          }
          break;
        case 'serve': {
          if (back() || keys.wasPressed('KeyP')) {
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
          if (back() || keys.wasPressed('KeyP')) {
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
          if (back() || keys.wasPressed('KeyP') || confirm()) {
            scene = pausedFrom;
            sfx.tone({ freq: 420, duration: 0.08, type: 'triangle', volume: 0.15 });
          } else if (keys.wasPressed('KeyQ')) {
            setScene('title');
          }
          break;
        case 'won':
          if (Math.random() < 0.3) confetti();
          if (sceneTime > 0.8) {
            if (confirm() || keys.wasPressed('KeyR')) startMatch(mode);
            else if (back()) setScene('title');
          }
          break;
      }
      keys.endFrame();
    },
    render(alpha) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.save();
      if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      ctx.drawImage(backdrop, 0, 0, W, H);
      drawFireflies();
      drawGoal(ctx, 0, scene === 'title' || scene === 'howto' ? 270 : world.goalTop, PALETTES[0], goalFlash[0], time);
      drawGoal(ctx, 1, scene === 'title' || scene === 'howto' ? 270 : world.goalTop, PALETTES[1], goalFlash[1], time);

      if (scene === 'title') drawTitle();
      else if (scene === 'howto') drawHowTo();
      else drawMatch(scene === 'paused' || scene === 'won' ? 1 : alpha);
      ctx.restore();
    },
  });

  function drawFireflies(): void {
    ctx.fillStyle = '#fff6a8';
    for (let i = 0; i < 12; i++) {
      const x = (i * 97 + Math.sin(time * 0.4 + i) * 60 + time * 8 * ((i % 3) - 1)) % W;
      const y = 250 + Math.sin(time * 0.7 + i * 2.1) * 90 + (i % 4) * 20;
      ctx.globalAlpha = 0.35 + 0.35 * Math.sin(time * 3 + i * 1.3);
      ctx.beginPath();
      ctx.arc((x + W) % W, y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawMatch(alpha: number): void {
    const b = world.ball;
    const bx = lerp(b.px, b.x, alpha);
    const by = lerp(b.py, b.y, alpha);
    if (scene === 'won') {
      drawWon();
      fx.draw(ctx);
      return;
    }
    for (const p of world.players) drawShadow(ctx, lerp(p.px, p.x, alpha), lerp(p.py, p.y, alpha), PLAYER_R);
    drawShadow(ctx, bx, by, BALL_R);

    for (let i = 0; i < trail.length; i++) {
      const speed = Math.hypot(b.vx, b.vy);
      if (speed < 350) break;
      ctx.globalAlpha = (i / trail.length) * 0.35;
      ctx.fillStyle = '#fffbe6';
      ctx.beginPath();
      ctx.arc(trail[i].x, trail[i].y, BALL_R * (0.4 + (0.6 * i) / trail.length), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (const p of world.players) {
      let x = lerp(p.px, p.x, alpha);
      let y = lerp(p.py, p.y, alpha);
      if (scene === 'goal' && p.side === lastScorer) y -= Math.abs(Math.sin(sceneTime * 9)) * 26;
      x = Math.max(PLAYER_R, Math.min(W - PLAYER_R, x));
      drawPuffer(ctx, p, x, y, PALETTES[p.side], bx, by, time);
      if (scene === 'serve' || (scene === 'playing' && world.roundTime < 2.5)) {
        const tag = p.side === 0 ? (mode === 'cpu' ? 'YOU' : 'P1') : mode === 'cpu' ? 'CPU' : 'P2';
        const ty = y - PLAYER_R - 26 + Math.sin(time * 5) * 2;
        text(ctx, tag, x, ty, 14, PALETTES[p.side].light, { stroke: PALETTES[p.side].dark, line: 4 });
        ctx.fillStyle = PALETTES[p.side].dark;
        ctx.beginPath();
        ctx.moveTo(x - 5, ty + 10);
        ctx.lineTo(x + 5, ty + 10);
        ctx.lineTo(x, ty + 16);
        ctx.fill();
      }
    }
    drawBall(ctx, b, bx, by, time);
    fx.draw(ctx);
    drawHud();

    if (scene === 'serve') {
      const n = 3 - Math.floor(sceneTime / 0.5);
      const label = n > 0 ? String(n) : 'PUFF!';
      const k = (sceneTime % 0.5) / 0.5;
      const round = rounds[0] + rounds[1] + 1;
      text(ctx, round === 5 ? 'FINAL ROUND' : `ROUND ${round}`, W / 2, 200, 30, '#fff4c0', { stroke: '#2a1540', line: 7 });
      text(ctx, label, W / 2, 262, 64 + (1 - k) * 24, '#fff', { stroke: '#2a1540', line: 10 });
    }
    if (scene === 'goal') {
      const s = PALETTES[lastScorer === -1 ? 0 : lastScorer];
      const pop = Math.min(1, sceneTime * 5);
      const scale = 0.6 + 0.4 * pop + Math.sin(sceneTime * 8) * 0.03;
      ctx.save();
      ctx.translate(W / 2, 220);
      ctx.scale(scale, scale);
      logo(ctx, 'GOAL!', 0, 0, 92, time, [s.body, s.light]);
      ctx.restore();
      const who = lastScorer === 0 ? (mode === 'cpu' ? 'YOU score' : 'FERN scores') : mode === 'cpu' ? 'CPU scores' : 'POPPY scores';
      text(ctx, `${who}  ·  ${rounds[0]} – ${rounds[1]}`, W / 2, 292, 26, '#fff', { stroke: '#2a1540', line: 6 });
      if (winner !== -1) text(ctx, 'MATCH POINT WON!', W / 2, 330, 20, '#ffd24a', { stroke: '#2a1540', line: 5 });
    }
    if (scene === 'paused') drawPause();
  }

  function drawHud(): void {
    const w = 380;
    const x = W / 2 - w / 2;
    panel(ctx, x, 10, w, 56);
    const names = [mode === 'cpu' ? 'YOU' : 'FERN', mode === 'cpu' ? 'CPU' : 'POPPY'];
    for (const side of [0, 1] as const) {
      const pal = PALETTES[side];
      const cx = side === 0 ? x + 72 : x + w - 72;
      text(ctx, names[side], cx, 28, 17, pal.dark);
      for (let i = 0; i < WINS_NEEDED; i++) {
        const px = cx + (i - 1) * 24;
        const filled = rounds[side] > (side === 0 ? i : WINS_NEEDED - 1 - i);
        ctx.fillStyle = filled ? pal.body : 'rgba(120,90,60,0.2)';
        ctx.strokeStyle = filled ? pal.dark : 'rgba(120,90,60,0.5)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px, 50, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    const round = Math.min(5, rounds[0] + rounds[1] + (scene === 'goal' || scene === 'won' ? 0 : 1));
    text(ctx, `ROUND ${round}`, W / 2, 26, 15, '#7a5235');
    text(ctx, 'BEST OF 5', W / 2, 42, 10, '#a07a55');
    const bloom = Math.min(1, world.roundTime / BLOOM_AFTER);
    ctx.fillStyle = 'rgba(120,90,60,0.2)';
    roundRect(ctx, W / 2 - 34, 52, 68, 6, 3);
    ctx.fill();
    ctx.fillStyle = bloom >= 1 ? '#ff6fae' : '#e0b25c';
    roundRect(ctx, W / 2 - 34, 52, 68 * bloom, 6, 3);
    ctx.fill();
    if (world.roundTime > BLOOM_AFTER && world.roundTime < BLOOM_AFTER + 2.5 && scene === 'playing') {
      text(ctx, 'BLOOM! The tulips open wide', W / 2, 96, 22, '#ffd6ec', { stroke: '#5a1f4a', line: 6 });
    }
    text(ctx, sfx.isMuted ? 'M: sound off' : 'M: sound on', W - 12, 16, 11, 'rgba(255,255,255,0.6)', { align: 'right', weight: 'normal' });
    text(ctx, 'Esc: pause', 12, 16, 11, 'rgba(255,255,255,0.6)', { align: 'left', weight: 'normal' });
  }

  function dim(a: number): void {
    ctx.fillStyle = `rgba(25,12,40,${a})`;
    ctx.fillRect(0, 0, W, H);
  }

  function drawPause(): void {
    dim(0.55);
    panel(ctx, W / 2 - 170, 170, 340, 170);
    text(ctx, 'PAUSED', W / 2, 212, 38, '#7a5235');
    text(ctx, 'Esc / P / Space: resume', W / 2, 262, 17, '#5a3d27', { weight: 'normal' });
    text(ctx, 'Q: quit to menu', W / 2, 292, 17, '#5a3d27', { weight: 'normal' });
  }

  function drawWon(): void {
    dim(Math.min(0.5, sceneTime));
    const side = winner === -1 ? 0 : winner;
    const pal = PALETTES[side];
    const humanWon = mode === 'pvp' || side === 0;
    const headline = mode === 'cpu' ? (side === 0 ? 'YOU WIN!' : 'CPU WINS') : `${pal.name} WINS!`;
    const pw = 500;
    const px = W / 2 - pw / 2;
    for (const s of [0, 1] as const) {
      const won = s === side;
      const x = s === 0 ? 125 : W - 125;
      const hop = won ? Math.abs(Math.sin(sceneTime * 6)) * 34 : 0;
      drawShadow(ctx, x, FLOOR - hop, PLAYER_R * 1.5);
      drawPuffer(
        ctx,
        { side: s, facing: s === 0 ? 1 : -1, squash: won ? 0 : 0.5, puffAge: won && hop < 6 ? 0.14 : 9, blink: 1, stun: won ? 0 : 1, onGround: hop < 2, vy: 0 },
        x, FLOOR - PLAYER_R * 1.5 - hop, PALETTES[s], W / 2, 200, time, 1.5,
      );
    }
    const rows = Math.max(1, Math.min(5, save.history.length));
    const footY = 288 + rows * 24 + 14;
    panel(ctx, px, 112, pw, footY + 30 - 112);
    ctx.save();
    ctx.translate(W / 2, 98);
    const pop = Math.min(1, sceneTime * 4);
    ctx.scale(0.5 + 0.5 * pop, 0.5 + 0.5 * pop);
    logo(ctx, headline, 0, 0, 64, time, humanWon ? [pal.body, '#ffd24a'] : [pal.body, pal.light]);
    ctx.restore();
    text(ctx, `${rounds[0]}  –  ${rounds[1]}`, W / 2, 166, 46, '#4a2f1d');
    const mins = Math.floor(matchTime / 60);
    const secs = Math.floor(matchTime % 60).toString().padStart(2, '0');
    const sub = mode === 'cpu' ? `vs CPU (${DIFFICULTY_NAMES[save.difficulty]})` : 'Fern vs Poppy';
    text(ctx, `${sub}  ·  match time ${mins}:${secs}`, W / 2, 204, 15, '#7a5235', { weight: 'normal' });

    const statLine = mode === 'cpu'
      ? `Record vs CPU: ${save.cpuWins}W ${save.cpuLosses}L  ·  streak ${save.streak}  ·  best ${save.bestStreak}`
      : `Head to head: Fern ${save.pvpWins[0]} – ${save.pvpWins[1]} Poppy`;
    text(ctx, statLine, W / 2, 232, 15, '#4a2f1d');

    ctx.strokeStyle = 'rgba(122,82,53,0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px + 30, 250);
    ctx.lineTo(px + pw - 30, 250);
    ctx.stroke();
    text(ctx, 'RECENT MATCHES', W / 2, 266, 12, '#a07a55');
    drawHistory(px + 40, 288, pw - 80, 5);
    if (sceneTime > 0.8) {
      ctx.globalAlpha = 0.65 + 0.35 * Math.sin(time * 5);
      text(ctx, 'Space / Enter: rematch     Esc: menu', W / 2, footY, 18, '#2f8a5a');
      ctx.globalAlpha = 1;
    }
  }

  function drawHistory(x: number, y: number, w: number, max: number): void {
    const rows = save.history.slice(0, max);
    if (rows.length === 0) {
      text(ctx, 'No matches yet', x + w / 2, y, 14, '#a07a55', { weight: 'normal' });
      return;
    }
    rows.forEach((r, i) => {
      const ry = y + i * 24;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(122,82,53,0.08)' : 'rgba(0,0,0,0)';
      roundRect(ctx, x, ry - 10, w, 21, 6);
      ctx.fill();
      const pal = PALETTES[r.winner];
      ctx.fillStyle = pal.body;
      ctx.beginPath();
      ctx.arc(x + 14, ry, 6, 0, Math.PI * 2);
      ctx.fill();
      const who = r.mode === 'cpu' ? (r.winner === 0 ? 'You beat CPU' : 'CPU beat you') : `${pal.name === 'FERN' ? 'Fern' : 'Poppy'} won`;
      const extra = r.mode === 'cpu' ? ` (${DIFFICULTY_NAMES[r.difficulty] ?? ''})` : ' (2P)';
      text(ctx, who + extra, x + 28, ry, 13, '#4a2f1d', { align: 'left', weight: 'normal' });
      text(ctx, `${r.score[0]} – ${r.score[1]}`, x + w - 110, ry, 14, '#4a2f1d', { align: 'center' });
      text(ctx, ago(r.at), x + w - 10, ry, 12, '#a07a55', { align: 'right', weight: 'normal' });
    });
  }

  function ago(at: number): string {
    const s = Math.max(0, (Date.now() - at) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return `${Math.floor(s / 60)} min ago`;
    if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
    return `${Math.floor(s / 86400)} d ago`;
  }

  /** Title: the two puffers volley the puffball over the menu sign. */
  function drawTitle(): void {
    const period = 1.6;
    const phase = (time % (period * 2)) / period;
    const leg = Math.floor(phase);
    const t = phase - leg;
    const fromX = 168;
    const toX = W - 168;
    const ax = leg === 0 ? fromX : toX;
    const bx2 = leg === 0 ? toX : fromX;
    const ballX = lerp(ax, bx2, t);
    const ballY = 360 - Math.sin(t * Math.PI) * 120;
    const hit = (side: Side) => {
      const near = side === 0 ? (leg === 0 ? t : 1 - t) : leg === 0 ? 1 - t : t;
      return Math.max(0, 1 - near * 6);
    };
    for (const side of [0, 1] as const) {
      const x = side === 0 ? 150 : W - 150;
      const k = hit(side);
      const hop = Math.abs(Math.sin(time * 2.2 + side * 1.4)) * 10 + k * 24;
      drawShadow(ctx, x, FLOOR - hop, PLAYER_R * 1.7);
      drawPuffer(
        ctx,
        { side, facing: side === 0 ? 1 : -1, squash: 0, puffAge: k > 0 ? 0.14 : 9, blink: Math.sin(time * 0.9 + side * 3) > 0.97 ? -1 : 1, stun: 0, onGround: hop < 2, vy: 0 },
        x, FLOOR - PLAYER_R * 1.7 - hop, PALETTES[side], ballX, ballY, time, 1.7,
      );
    }

    logo(ctx, 'PUFFBALL', W / 2, 86, 88, time, ['#7ff0bd', '#ffa08a']);
    logo(ctx, 'PITCH', W / 2, 158, 62, time + 1, ['#ffd24a', '#ffd24a']);

    // Ribbon tagline.
    ctx.fillStyle = '#5a1f4a';
    roundRect(ctx, W / 2 - 230, 194, 460, 26, 13);
    ctx.fill();
    text(ctx, 'A garden duel for two puffers on one keyboard', W / 2, 207, 15, '#ffe7f3', { weight: 'normal' });

    // The puffball sails behind the menu sign.
    drawBall(ctx, { angle: time * 3, lastTouch: leg === 0 ? 0 : 1 }, ballX, ballY, time, 1.2);

    const mx = W / 2 - 170;
    const my = 236;
    panel(ctx, mx, my, 340, 152);
    MENU.forEach((label, i) => {
      const y = my + 30 + i * 44;
      const sel = i === menuIndex;
      if (sel) {
        ctx.fillStyle = '#58d6a0';
        roundRect(ctx, mx + 22, y - 17, 296, 34, 17);
        ctx.fill();
        ctx.strokeStyle = '#1d7a58';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        drawBall(ctx, { angle: time * 2, lastTouch: -1 }, mx + 40 + Math.sin(time * 6) * 3, y, time, 0.7);
      }
      const color = sel ? '#103d2b' : '#7a5235';
      if (i === 0) {
        text(ctx, label, mx + 150, y, 22, color);
        const d = DIFFICULTY_NAMES[save.difficulty];
        text(ctx, sel ? `◀ ${d} ▶` : d, mx + 255, y, 15, sel ? '#103d2b' : '#a07a55');
      } else {
        text(ctx, label, mx + 170, y, 22, color);
      }
    });


    text(ctx, 'Fern: A D move · W hop · S puff        Poppy: ← → move · ↑ hop · ↓ puff', W / 2, 412, 14, '#fff', { stroke: 'rgba(30,20,50,0.85)', line: 4, weight: 'normal' });
    const blink = Math.sin(time * 4) > -0.4;
    if (blink) text(ctx, 'Space / Enter to play', W / 2, 438, 18, '#ffd24a', { stroke: '#2a1540', line: 5 });

    const played = save.history.length;
    const summary = played === 0
      ? 'No matches yet: the lawn awaits!'
      : `2P: Fern ${save.pvpWins[0]} – ${save.pvpWins[1]} Poppy   ·   vs CPU: ${save.cpuWins}W ${save.cpuLosses}L (best streak ${save.bestStreak})   ·   ${save.goals} goals`;
    ctx.fillStyle = 'rgba(20,50,25,0.55)';
    roundRect(ctx, W / 2 - 330, 496, 660, 30, 15);
    ctx.fill();
    text(ctx, summary, W / 2, 511, 14, '#f4ffe8', { weight: 'normal' });
    text(ctx, sfx.isMuted ? 'M: sound off' : 'M: sound on', W - 12, 16, 11, 'rgba(255,255,255,0.65)', { align: 'right', weight: 'normal' });
  }

  function drawHowTo(): void {
    dim(0.35);
    panel(ctx, 110, 30, W - 220, 486);
    text(ctx, 'HOW TO PLAY', W / 2, 70, 34, '#7a5235');
    const lines: [string, string][] = [
      ['Goal', 'Bop or blow the puffball into the tulip on the other side.'],
      ['Match', 'Each goal wins a round. First to 3 rounds takes the best of 5.'],
      ['Puff', 'Blow a gust forward: launches the puffball and shoves your rival.'],
      ['Hop', 'Jump to head the ball. Hold longer to hop higher.'],
      ['Bloom', 'After 25 s without a goal, both tulips open wider.'],
      ['Sprout', 'A puffball left sitting still springs back into the air.'],
    ];
    lines.forEach(([k, v], i) => {
      const y = 120 + i * 31;
      text(ctx, k, 200, y, 17, '#2f8a5a', { align: 'right' });
      text(ctx, v, 216, y, 16, '#4a2f1d', { align: 'left', weight: 'normal' });
    });
    const cy = 392;
    for (const side of [0, 1] as const) {
      const pal = PALETTES[side];
      const x = side === 0 ? 300 : W - 300;
      drawPuffer(ctx, { side, facing: side === 0 ? 1 : -1, squash: 0, puffAge: 9, blink: 1, stun: 0, onGround: true, vy: 0 }, x, cy - 36, pal, W / 2, cy, time, 1);
      text(ctx, side === 0 ? 'FERN (left)' : 'POPPY (right)', x, cy + 40, 16, pal.dark);
      text(ctx, side === 0 ? 'A / D move · W hop' : '← / → move · ↑ hop', x, cy + 62, 14, '#4a2f1d', { weight: 'normal' });
      text(ctx, side === 0 ? 'S or F puff' : '↓ or K puff', x, cy + 82, 14, '#4a2f1d', { weight: 'normal' });
    }
    text(ctx, 'Solo vs CPU: you are Fern and may use either set of keys (Space puffs too).', W / 2, 494, 13, '#7a5235', { weight: 'normal' });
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
    canvas.remove();
  };
}

export function unmount(): void {
  cleanup?.();
  cleanup = null;
}
