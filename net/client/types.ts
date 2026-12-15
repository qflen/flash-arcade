import type { Launch } from './game.ts';
import type { Result, Seat, Sim } from '../protocol/game.ts';

export type Phase = 'connecting' | 'hosting' | 'searching' | 'still-searching' |
  'playing' | 'reconnecting' | 'opponent-disconnected' | 'opponent-left' |
  'finished' | 'error' | 'closed';

export interface Status {
  phase: Phase;
  link?: string;
  seat?: Seat;
  result?: Result | 'forfeit';
  forfeitedBy?: Seat;
  voted?: boolean;
  opponentVoted?: boolean;
  reason?: string;
  restartAt?: number;
  restarted?: boolean;
  match?: string;
  round?: number;
}

export interface Options<S> {
  slug: string;
  sim: Sim<S>;
  launch: Launch;
  onStatus(status: Status): void;
}

export interface Session<S> {
  input(bits: number): void;
  select(bits: number): void;
  sample(): S | null;
  forfeit(): void;
  rematch(): void;
  close(): void;
}
