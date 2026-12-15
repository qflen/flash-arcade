import type { Seat, Sim } from '../../../net/protocol/game.ts';
import { Reader, Writer } from '../../../net/protocol/wire.ts';
import { cols, plots, rows } from './plots.ts';

export const UP = 1, RIGHT = 2, DOWN = 3, LEFT = 4, DIG = 8, SELECT = 32, READY = 64;
export const SNOW = 1, FIND = 2;
export const limit = (level: number) => Math.max(1800, plots[level].par * 15);
const size = cols * rows;
const dx = [0, 0, 1, 0, -1], dy = [0, -1, 0, 1, 0];

export interface Actor {
  x: number;
  y: number;
  dir: number;
  wait: number;
}
export interface Mole extends Actor {
  input: number;
  held: boolean;
  shovel: number;
  grace: number;
}
export interface Pest extends Actor {
  kind: 'roller' | 'crab' | 'digger';
  under: number;
}
export interface State {
  chooser: number;
  reached: number[];
  level: number;
  tick: number;
  wave: number;
  left: number;
  hearts: number;
  ground: Uint8Array;
  players: Mole[];
  pests: Pest[];
}

export const cell = (a: Actor) => a.x + a.y * cols;
const point = (i: number) => ({ x: i % cols, y: Math.floor(i / cols) });
const solid = (s: State, i: number) => i < 0 || '#tcw'.includes(plots[s.level].cells[i]);

export function start(level: number, solo: boolean): State {
  const plot = plots[level];
  const players = plot.spawns.slice(0, solo ? 1 : 2).map((i, n) => ({
    ...point(i), dir: n ? LEFT : RIGHT, input: 0, held: false, wait: 0, shovel: 0, grace: 0,
  }));
  const ground = new Uint8Array(size);
  const pests: Pest[] = [];
  for (let i = 0; i < size; i++) {
    const c = plot.cells[i];
    if (c === 's') ground[i] = SNOW;
    if ('<>xg'.includes(c)) {
      pests.push({
        ...point(i), kind: c === 'x' ? 'crab' : c === 'g' ? 'digger' : 'roller',
        dir: c === '<' ? LEFT : RIGHT, wait: 16, under: c === 'g' ? 8 : 0,
      });
    }
  }
  for (const i of plot.waves[0]) ground[i] = FIND;
  return { chooser: -1, reached: [-1, -1], level, tick: 0, wave: 0, left: plot.waves[0].length, hearts: 3, ground, players, pests };
}

function adjacent(i: number, dir: number) {
  const x = i % cols + dx[dir], y = Math.floor(i / cols) + dy[dir];
  return x < 0 || x >= cols || y < 0 || y >= rows ? -1 : x + y * cols;
}

function shovel(s: State, p: Mole) {
  let i = adjacent(cell(p), p.dir);
  const smash = !!(s.ground[i] & SNOW);
  while (!solid(s, i) && !!(s.ground[i] & SNOW) === smash) {
    if (!smash && (s.ground[i] || s.players.some(a => cell(a) === i) || s.pests.some(a => cell(a) === i))) break;
    s.ground[i] ^= SNOW;
    i = adjacent(i, p.dir);
  }
}

function walk(s: State, p: Mole) {
  if (p.wait) p.wait--;
  if (p.shovel) p.shovel--;
  if (p.grace) p.grace--;
  const dir = p.input & 7;
  if (dir) p.dir = dir;
  const dig = !!(p.input & DIG);
  if (dig && !p.held && !p.shovel) {
    shovel(s, p);
    p.shovel = 2;
  } else if (dir && !p.wait) {
    const i = adjacent(cell(p), dir);
    if (!solid(s, i) && !(s.ground[i] & SNOW) && !s.players.some(a => a !== p && cell(a) === i)) {
      Object.assign(p, point(i));
      p.wait = 2;
    }
  }
  p.held = dig;
}

function chase(s: State, crab: Pest) {
  const queue = [cell(crab)];
  const first = new Uint8Array(size);
  first[queue[0]] = 5;
  for (let head = 0; head < queue.length; head++) {
    const i = queue[head];
    for (let dir = UP; dir <= LEFT; dir++) {
      const j = adjacent(i, dir);
      if (solid(s, j) || first[j] || s.ground[j] & SNOW) continue;
      first[j] = head === 0 ? dir : first[i];
      if (s.players.some(p => cell(p) === j)) return first[j];
      queue.push(j);
    }
  }
  return 0;
}

function burrow(s: State, digger: Pest) {
  if (digger.under > 1) {
    digger.under--;
    if (digger.wait > 0) digger.wait--;
    else {
      digger.wait = 4;
      const mole = s.players
        .map(p => ({ p, d: Math.abs(p.x - digger.x) + Math.abs(p.y - digger.y) }))
        .sort((a, b) => a.d - b.d)[0];
      if (mole && mole.d > 1) {
        const x = digger.x + Math.sign(mole.p.x - digger.x), y = digger.y + Math.sign(mole.p.y - digger.y);
        const i = x + y * cols;
        if (!'#tcw'.includes(plots[s.level].cells[i]) && !s.players.some(a => cell(a) === i)) {
          s.ground[i] &= ~SNOW;
          Object.assign(digger, { x, y });
        }
      }
    }
    return;
  }
  if (digger.under === 1) {
    digger.under = 0;
    digger.wait = 16;
    return;
  }
  const near = s.players.some(p => Math.abs(p.x - digger.x) + Math.abs(p.y - digger.y) <= 1);
  if (digger.wait > 0 && !near) {
    digger.wait--;
    return;
  }
  digger.under = 22;
}

function patrol(s: State, enemy: Pest) {
  if (--enemy.wait > 0) return;
  const roller = enemy.kind === 'roller';
  enemy.wait = roller ? 5 : 7;
  if (!roller) {
    const dir = chase(s, enemy);
    if (!dir) return;
    enemy.dir = dir;
  }
  const i = adjacent(cell(enemy), enemy.dir);
  if (solid(s, i) || s.pests.some(a => a !== enemy && cell(a) === i)) {
    if (roller) enemy.dir = enemy.dir === LEFT ? RIGHT : LEFT;
  } else {
    s.ground[i] &= ~SNOW;
    Object.assign(enemy, point(i));
  }
}

function hit(s: State) {
  for (const p of s.players) {
    if (!p.grace && s.hearts && s.pests.some(a => cell(a) === cell(p) && !(a.kind === 'digger' && (a.under || a.wait > 8)))) {
      s.hearts--;
      p.grace = 22;
    }
  }
}

function step(s: State) {
  if (s.chooser !== -1) {
    const level = s.players[s.chooser].input - SELECT;
    if (level >= 0 && level < plots.length && level <= Math.max(...s.reached)) {
      const { reached } = s;
      Object.assign(s, start(level, false), { reached });
    }
    return;
  }
  s.tick++;
  for (const p of s.players) walk(s, p);
  hit(s);
  for (const a of s.pests) if (a.kind === 'digger') burrow(s, a); else patrol(s, a);
  hit(s);
  for (const p of s.players) {
    const i = cell(p);
    if (s.ground[i] & FIND) {
      s.ground[i] = 0;
      s.left--;
    }
  }
  const waves = plots[s.level].waves;
  if (!s.left && s.wave + 1 < waves.length) {
    const next = waves[++s.wave];
    for (const i of next) s.ground[i] = FIND;
    s.left = next.length;
  }
}

export function rank(s: State) {
  return 1 + Number(s.hearts === 3) + Number(s.tick <= plots[s.level].par * 10);
}

function encodeSnapshot(s: State, base?: State) {
  const out = new Writer(s.level).uint(s.chooser + 1).uint(s.tick).uint(s.wave).uint(s.left).uint(s.hearts);
  out.uint(s.reached[0] + 1).uint(s.reached[1] + 1);
  out.uint(s.players.length);
  for (const a of [...s.players, ...s.pests]) out.uint(cell(a)).uint(a.dir).uint(a.wait);
  for (const a of s.pests) out.uint(a.under);
  for (const p of s.players) out.uint(p.input).uint(+p.held).uint(p.shovel).uint(p.grace);
  for (let i = 0; i < size; i++) {
    if (s.ground[i] !== (base?.ground[i] ?? 0)) out.uint(i).uint(s.ground[i]);
  }
  return out.uint(size).finish();
}

function decodeSnapshot(bytes: Uint8Array, base?: State) {
  const input = new Reader(bytes);
  const chooser = input.uint() - 1, tick = input.uint(), wave = input.uint(), left = input.uint(), hearts = input.uint();
  const reached = [input.uint() - 1, input.uint() - 1];
  const s = start(input.op, input.uint() === 1);
  Object.assign(s, { chooser, tick, wave, left, hearts, reached });
  for (const a of [...s.players, ...s.pests]) {
    Object.assign(a, point(input.uint()), { dir: input.uint(), wait: input.uint() });
  }
  for (const a of s.pests) a.under = input.uint();
  for (const p of s.players) {
    p.input = input.uint();
    p.held = !!input.uint();
    p.shovel = input.uint();
    p.grace = input.uint();
  }
  s.ground = base?.ground.slice() ?? new Uint8Array(size);
  for (let i = input.uint(); i !== size; i = input.uint()) s.ground[i] = input.uint();
  input.end();
  return s;
}

function blend<T extends Actor>(a: T, b: T, t: number): T {
  return { ...b, x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

const sim: Sim<State> = {
  mode: 'authoritative', simHz: 10, netHz: 10,
  init(_seed, context) {
    const s = start(0, false);
    if (context?.mode === 'party') s.chooser = context.host;
    return s;
  },
  validInput(bits) {
    return Number.isInteger(bits) && bits >= 0 && ((bits < 16 && (bits & 7) <= LEFT)
      || (bits >= SELECT && bits < SELECT + plots.length)
      || (bits >= READY && bits < READY + plots.length));
  },
  applyInput(s, seat, bits) {
    if (bits >= READY) {
      s.reached[seat] = Math.min(bits - READY, plots.length - 1);
      return;
    }
    const p = s.players[seat];
    if (p) p.input = (s.chooser === seat) === (bits >= SELECT) ? bits : 0;
  },
  step,
  result: s => !s.hearts ? 'lost' : !s.left ? 'won' : s.tick >= limit(s.level) ? 'lost' : null,
  encodeSnapshot, decodeSnapshot,
  interpolate(predicted, from, to, alpha, local: Seat) {
    if (from.chooser !== to.chooser || to.chooser !== -1) return to;
    return {
      ...to,
      players: to.players.map((p, i) => i === local ? predicted.players[i] : blend(from.players[i], p, alpha)),
      pests: to.pests.map((p, i) => blend(from.pests[i], p, alpha)),
    };
  },
};

export default sim;
