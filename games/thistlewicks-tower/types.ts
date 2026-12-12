import type { ItemId } from './items';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface RoomState {
  flags: Record<string, boolean>;
  /** Game time (seconds) at which each flag was set, for little animations. */
  since: Record<string, number>;
  nums: Record<string, number[]>;
  /** 'main' or the id of a close-up view. */
  view: string;
  inv: ItemId[];
}

export interface Hotspot extends Rect {
  id: string;
  label: string | ((s: RoomState) => string);
  when?: (s: RoomState) => boolean;
}

export type Sfx = 'click' | 'pickup' | 'combine' | 'fail' | 'unlock' | 'tick' | 'cuckoo' | 'bell' | 'dial' | 'scrape' | 'match';

export interface Api {
  readonly s: RoomState;
  /** Game time in seconds. */
  readonly now: number;
  say(text: string): void;
  give(item: ItemId): void;
  remove(item: ItemId): void;
  /** Sets a flag; returns true (and awards points) only the first time. */
  solve(flag: string): boolean;
  sfx(kind: Sfx): void;
  goto(view: string): void;
  complete(): void;
}

export interface RoomDef {
  id: string;
  name: string;
  intro: string;
  outro: string;
  views: Record<string, Hotspot[]>;
  initial(): Pick<RoomState, 'flags' | 'nums'>;
  /** Returns false when an item use had no special effect (the game then prints a generic reply). */
  interact(a: Api, id: string, item: ItemId | null): boolean;
  hints: Array<{ done: (s: RoomState) => boolean; text: string }>;
  draw(g: CanvasRenderingContext2D, s: RoomState, t: number): void;
  drawCloseup(g: CanvasRenderingContext2D, s: RoomState, t: number): void;
}
