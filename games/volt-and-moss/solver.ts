/**
 * Scripted solves: a tiny input DSL that drives the real World simulation.
 * Used by the Node-side test that proves every level is finishable (with every gem),
 * and by the title screen's attract-mode demo.
 */
import { HEROES, IDLE, STEP, TILE, World, type LevelDef, type PadInput, type Who } from './world';

export type Hero = 'v' | 'm';

/** One scripted step. Columns are tile columns; fractions are fine (4.5 = between tiles 4 and 5). */
export type Cmd =
  | { go: Hero; x: number }
  | { jump: Hero; x?: number; hold?: number; run?: number }
  | { use: Hero }
  | { wait: number }
  | { until: (w: World) => boolean; max?: number }
  | { both: [Cmd, Cmd] };

export type Frame = Record<Who, PadInput>;
type Script = Generator<Partial<Record<Who, PadInput>>, void, void>;

const heroOf = (h: Hero): Who => (h === 'v' ? 'volt' : 'moss');
const colX = (x: number) => x * TILE + TILE / 2;

function* goTo(w: World, who: Who, x: number): Script {
  const target = colX(x);
  for (let i = 0; i < 900; i++) {
    const p = w.players[who];
    const cx = p.x + p.w / 2;
    const d = target - cx;
    const stop = (p.vx * p.vx) / (2 * 3600) + 1;
    if (Math.abs(d) < 3 && Math.abs(p.vx) < 15 && p.grounded) return;
    const dir = Math.abs(d) <= stop ? 0 : Math.sign(d);
    yield { [who]: { ...IDLE, left: dir < 0, right: dir > 0 } };
  }
  throw new Error(`${who} could not reach column ${x}`);
}

function* jumpTo(w: World, who: Who, x: number | undefined, hold: number, run: number): Script {
  const target = x === undefined ? NaN : colX(x);
  for (let i = 0; i < run; i++) {
    const d = Number.isNaN(target) ? 0 : target - (w.players[who].x + w.players[who].w / 2);
    yield { [who]: { ...IDLE, left: d < 0, right: d > 0 } };
  }
  for (let i = 0; i < 400; i++) {
    const p = w.players[who];
    const cx = p.x + p.w / 2;
    const d = Number.isNaN(target) ? 0 : target - cx;
    const stop = (p.vx * p.vx) / (2 * 900) + 1;
    const dir = Math.abs(d) <= stop || Math.abs(d) < 3 ? 0 : Math.sign(d);
    if (i > 2 && p.grounded) {
      if (Math.abs(p.vx) < 15) return;
      yield { [who]: IDLE };
      continue;
    }
    yield { [who]: { left: dir < 0, right: dir > 0, jump: i < hold, jumpPressed: i === 0, usePressed: false } };
  }
  throw new Error(`${who} never landed after jumping toward column ${x}`);
}

function* run(w: World, cmd: Cmd): Script {
  if ('go' in cmd) yield* goTo(w, heroOf(cmd.go), cmd.x);
  else if ('jump' in cmd) yield* jumpTo(w, heroOf(cmd.jump), cmd.x, cmd.hold ?? 60, cmd.run ?? 0);
  else if ('use' in cmd) yield { [heroOf(cmd.use)]: { ...IDLE, usePressed: true } };
  else if ('wait' in cmd) for (let i = 0; i < cmd.wait; i++) yield {};
  else if ('until' in cmd) {
    const max = cmd.max ?? 1200;
    for (let i = 0; !cmd.until(w); i++) {
      if (i > max) throw new Error('until(...) never became true');
      yield {};
    }
  } else {
    const a = run(w, cmd.both[0]);
    const b = run(w, cmd.both[1]);
    let da = false;
    let db = false;
    while (!da || !db) {
      const fa = da ? undefined : a.next();
      const fb = db ? undefined : b.next();
      if (fa?.done) da = true;
      if (fb?.done) db = true;
      if (da && db) return;
      yield { ...(fa && !fa.done ? fa.value : {}), ...(fb && !fb.done ? fb.value : {}) };
    }
  }
}

/** Turns a command list into a lazy stream of frames for World.step. */
export function* frames(w: World, cmds: readonly Cmd[], onCmd?: (i: number) => void): Generator<Frame, void, void> {
  for (const [i, cmd] of cmds.entries()) {
    for (const partial of run(w, cmd)) {
      yield { volt: partial.volt ?? IDLE, moss: partial.moss ?? IDLE };
    }
    onCmd?.(i);
  }
  // Let the exit timer finish.
  for (let i = 0; i < 60; i++) yield { volt: IDLE, moss: IDLE };
}

export interface SolveResult {
  cleared: boolean;
  gems: number;
  gemTotal: number;
  seconds: number;
  error?: string;
  died?: string;
}

/** Runs a scripted solve headlessly against a fresh world. */
export function solve(def: LevelDef, cmds: readonly Cmd[], trace?: (w: World, i: number) => void): SolveResult {
  const w = new World(def);
  let error: string | undefined;
  let died: string | undefined;
  try {
    for (const f of frames(w, cmds, trace && ((i) => trace(w, i)))) {
      w.step(f);
      for (const e of w.events) if (e.type === 'die') died = `${e.who} died (${e.cause}) at ${(e.x / TILE).toFixed(1)},${(e.y / TILE).toFixed(1)} t=${w.time.toFixed(2)}`;
      if (w.status !== 'playing') break;
    }
  } catch (err) {
    const p = HEROES.map((h) => `${h}@${(w.players[h].x / TILE).toFixed(2)},${(w.players[h].y / TILE).toFixed(2)}`).join(' ');
    error = `${(err as Error).message} [${p} t=${w.time.toFixed(2)}]`;
  }
  return { cleared: w.status === 'cleared', gems: w.gemsTaken, gemTotal: w.gemTotal, seconds: Math.round(w.time * 10) / 10, error, died };
}

export const SECONDS_PER_STEP = STEP;
