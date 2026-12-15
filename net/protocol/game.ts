export type Region = 'wnam' | 'enam' | 'sam' | 'weur' | 'apac';
export type Color = 'blue' | 'green';
export type Seat = 0 | 1;
export type StartContext = { mode: 'party' | 'quickplay'; host: Seat };
export type Result = 'p1' | 'p2' | 'draw' | 'won' | 'lost';

interface Rules<S> {
  init(seed: number, context?: StartContext): S;
  validInput(bits: number): boolean;
  applyInput(state: S, seat: Seat, bits: number): void;
  select?(state: S, seat: Seat, bits: number): void;
  step(state: S, predict?: Seat): void;
  result(state: S): Result | null;
  encodeSnapshot(state: S, base?: S): Uint8Array;
  decodeSnapshot(bytes: Uint8Array, base?: S): S;
  clone?(state: S): S;
}

export type Sim<S> = Rules<S> & (
  | {
      mode: 'authoritative';
      simHz: 10 | 60;
      netHz: 10 | 20;
      interpolate(predicted: S, from: S, to: S, alpha: number, local: Seat): S;
    }
  | {
      mode: 'rollback';
      hash(state: S): number;
    }
);
