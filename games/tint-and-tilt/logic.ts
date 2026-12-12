/**
 * Pure rules for Tint & Tilt. No DOM here: the game, the level generator and the
 * Playwright spec all share this file.
 *
 * Colours are 3-bit masks of the primaries: red 1, yellow 2, blue 4. Two blobs of
 * disjoint colours fuse into their sum (red + blue = purple); any overlap, or all
 * three primaries, curdles into mud (7). Stone (0) and mud never fuse.
 */

export const STONE = 0;
export const RED = 1;
export const YELLOW = 2;
export const ORANGE = 3;
export const BLUE = 4;
export const PURPLE = 5;
export const GREEN = 6;
export const MUD = 7;

export type Dir = 0 | 1 | 2 | 3;
export const UP: Dir = 0;
export const RIGHT: Dir = 1;
export const DOWN: Dir = 2;
export const LEFT: Dir = 3;
export const DX = [0, 1, 0, -1] as const;
export const DY = [-1, 0, 1, 0] as const;
export const DIR_NAMES = ['up', 'right', 'down', 'left'] as const;

/** Static tiles. Gates hold the colour that may pass; every other colour treats them as wall. */
export const Tile = { Void: 0, Floor: 1, Wall: 2, Pit: 3, Gate: 4 } as const;
export type Tile = (typeof Tile)[keyof typeof Tile];

export interface Board {
  w: number;
  h: number;
  /** Tile per cell, row-major. */
  tiles: Tile[];
  /** Gate colour per cell (only meaningful where tiles[i] === Gate). */
  gate: number[];
  /** Target colour per cell, -1 where there is no target. */
  target: number[];
}

export interface Blob {
  id: number;
  color: number;
  /** Cell index. */
  at: number;
}

export interface State {
  blobs: Blob[];
  /** Pits that were filled by a falling blob become floor. Sorted cell indices. */
  filled: number[];
}

export interface Level {
  name: string;
  /** Map rows. See parseLevel for the legend. */
  map: string[];
  /** Fewest tilts that solve the level (verified by the solver). */
  par: number;
  /** One-line tip shown when the level opens. */
  tip?: string;
}

const BLOB_CHARS: Record<string, number> = { r: RED, y: YELLOW, b: BLUE, o: ORANGE, g: GREEN, p: PURPLE, s: STONE, m: MUD };
const TARGET_CHARS: Record<string, number> = { R: RED, Y: YELLOW, B: BLUE, O: ORANGE, G: GREEN, P: PURPLE };
const GATE_CHARS: Record<string, number> = { '1': RED, '2': YELLOW, '4': BLUE, '3': ORANGE, '6': GREEN, '5': PURPLE };

/**
 * Legend: '#' wall, '.' floor, ' ' void, 'x' pit,
 * r y b o g p blobs (s stone, m mud), R Y B O G P targets,
 * 1 2 4 / 3 5 6 gates (red, yellow, blue / orange, purple, green).
 */
export function parseLevel(map: string[]): { board: Board; state: State } {
  const h = map.length;
  const w = Math.max(...map.map((r) => r.length));
  const board: Board = { w, h, tiles: [], gate: [], target: [] };
  const blobs: Blob[] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const c = map[y][x] ?? ' ';
      let tile: Tile = Tile.Floor;
      let gate = -1;
      let target = -1;
      if (c === ' ') tile = Tile.Void;
      else if (c === '#') tile = Tile.Wall;
      else if (c === 'x') tile = Tile.Pit;
      else if (c in GATE_CHARS) {
        tile = Tile.Gate;
        gate = GATE_CHARS[c];
      } else if (c in TARGET_CHARS) target = TARGET_CHARS[c];
      else if (c in BLOB_CHARS) blobs.push({ id: blobs.length, color: BLOB_CHARS[c], at: y * w + x });
      else if (c !== '.') throw new Error(`Unknown map char '${c}'`);
      board.tiles.push(tile);
      board.gate.push(gate);
      board.target.push(target);
    }
  }
  return { board, state: { blobs, filled: [] } };
}

export function mix(a: number, b: number): number | null {
  if (a === STONE || b === STONE || a === MUD || b === MUD || a === b) return null;
  return a & b ? MUD : a | b;
}

/** What happened to one blob during a tilt, for animation. */
export interface Move {
  id: number;
  color: number;
  from: number;
  /** Cell where it ends (or where it vanished: into a pit, or into the blob it fused with). */
  to: number;
  steps: number;
  fate: 'rest' | 'fell' | 'fused';
  /** For 'fused': id of the blob it fused into, and the colour that blob became. */
  into?: number;
  newColor?: number;
}

export interface TiltResult {
  state: State;
  moves: Move[];
  changed: boolean;
}

function passable(board: Board, filled: ReadonlySet<number>, cell: number, color: number): 'stop' | 'go' | 'pit' {
  const t = board.tiles[cell];
  if (t === Tile.Void || t === Tile.Wall) return 'stop';
  if (t === Tile.Gate) return board.gate[cell] === color ? 'go' : 'stop';
  if (t === Tile.Pit) return filled.has(cell) ? 'go' : 'pit';
  return 'go';
}

/** Tilts the board: every blob slides as far as it can, leading blobs first. */
export function tilt(board: Board, state: State, dir: Dir): TiltResult {
  const { w, h } = board;
  const dx = DX[dir];
  const dy = DY[dir];
  const lead = (b: Blob) => {
    const x = b.at % w;
    const y = (b.at - x) / w;
    return x * dx + y * dy;
  };
  const order = [...state.blobs].sort((a, b) => lead(b) - lead(a));
  const filled = new Set(state.filled);
  const occupant = new Map<number, Blob>();
  const moves: Move[] = [];
  const out: Blob[] = [];
  let changed = false;

  for (const src of order) {
    const blob: Blob = { ...src };
    let x = blob.at % w;
    let y = (blob.at - x) / w;
    let steps = 0;
    let fate: Move['fate'] = 'rest';
    let into: Blob | undefined;
    for (;;) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) break;
      const n = ny * w + nx;
      const other = occupant.get(n);
      if (other) {
        const m = mix(blob.color, other.color);
        if (m !== null) {
          other.color = m;
          into = other;
          fate = 'fused';
          x = nx;
          y = ny;
          steps++;
        }
        break;
      }
      const p = passable(board, filled, n, blob.color);
      if (p === 'stop') break;
      x = nx;
      y = ny;
      steps++;
      if (p === 'pit') {
        fate = 'fell';
        filled.add(n);
        break;
      }
    }
    const to = y * w + x;
    if (steps > 0) changed = true;
    moves.push({ id: blob.id, color: blob.color, from: src.at, to, steps, fate, into: into?.id });
    if (fate === 'rest') {
      blob.at = to;
      occupant.set(to, blob);
      out.push(blob);
    }
  }
  for (const m of moves) if (m.fate === 'fused') m.newColor = out.find((b) => b.id === m.into)!.color;
  out.sort((a, b) => a.id - b.id);
  return { state: { blobs: out, filled: [...filled].sort((a, b) => a - b) }, moves, changed };
}

export function isSolved(board: Board, state: State): boolean {
  const colorAt = new Map<number, number>();
  for (const b of state.blobs) colorAt.set(b.at, b.color);
  for (let i = 0; i < board.target.length; i++) {
    const t = board.target[i];
    if (t >= 0 && colorAt.get(i) !== t) return false;
  }
  return true;
}

/** Ids don't matter for solving; only (cell, colour) pairs and filled pits do. */
export function stateKey(state: State): string {
  const parts = state.blobs.map((b) => b.at * 8 + b.color).sort((a, b) => a - b);
  return parts.join(',') + '|' + state.filled.join(',');
}

export interface SolveResult {
  /** Shortest list of tilts, or null when no solution exists. */
  path: Dir[] | null;
  explored: number;
  /** True when the search hit its node limit before finishing. */
  truncated: boolean;
}

/**
 * Breadth-first search over tilt sequences, as a generator that yields every
 * `chunk` expansions so the game can spread a search over several frames.
 */
export function* solveSteps(board: Board, start: State, limit = 200_000, chunk = 400): Generator<void, SolveResult> {
  if (isSolved(board, start)) return { path: [], explored: 1, truncated: false };
  const seen = new Map<string, { prev: string | null; dir: Dir | -1 }>();
  const startKey = stateKey(start);
  seen.set(startKey, { prev: null, dir: -1 });
  let frontier: Array<[string, State]> = [[startKey, start]];
  let work = 0;
  while (frontier.length) {
    const next: Array<[string, State]> = [];
    for (const [key, s] of frontier) {
      if (++work % chunk === 0) yield;
      for (const d of [UP, RIGHT, DOWN, LEFT] as Dir[]) {
        const r = tilt(board, s, d);
        if (!r.changed) continue;
        const k = stateKey(r.state);
        if (seen.has(k)) continue;
        seen.set(k, { prev: key, dir: d });
        if (isSolved(board, r.state)) {
          const path: Dir[] = [];
          let cur: string | null = k;
          while (cur) {
            const e: { prev: string | null; dir: Dir | -1 } = seen.get(cur)!;
            if (e.dir === -1) break;
            path.push(e.dir);
            cur = e.prev;
          }
          return { path: path.reverse(), explored: seen.size, truncated: false };
        }
        if (seen.size >= limit) return { path: null, explored: seen.size, truncated: true };
        next.push([k, r.state]);
      }
    }
    frontier = next;
  }
  return { path: null, explored: seen.size, truncated: false };
}

export function solve(board: Board, start: State, limit = 200_000): SolveResult {
  const it = solveSteps(board, start, limit);
  for (;;) {
    const r = it.next();
    if (r.done) return r.value;
  }
}
