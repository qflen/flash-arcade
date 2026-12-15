import type { Seat, Sim } from './game.ts';

export type Pair<T> = [T, T];
export type Change = { frame: number; seat: Seat; bits: number };
export const seats = [0, 1] as const;
export const other = (seat: Seat): Seat => seat === 0 ? 1 : 0;

export function rates<S>(sim: Sim<S>) {
  return sim.mode === 'rollback' ? { simHz: 60, netHz: 60 } : sim;
}

export function copy<S>(sim: Sim<S>, state: S): S {
  return sim.clone ? sim.clone(state) : structuredClone(state);
}

export function advance<S>(sim: Sim<S>, state: S, controls: Pair<number>, local?: Seat) {
  for (const seat of seats) sim.applyInput(state, seat, controls[seat]);
  sim.step(state, local);
}

export function remember<T>(history: Map<number, T>, frame: number, value: T, limit: number) {
  history.set(frame, value);
  if (history.size > limit) history.delete(history.keys().next().value!);
}
