/**
 * Keyboard input keyed by `KeyboardEvent.code` (physical key, layout independent).
 *
 *   const keys = new Keyboard();          // starts listening on window
 *   // inside a fixed-step update:
 *   if (keys.isDown('ArrowLeft')) ...     // held
 *   if (keys.wasPressed('Space')) ...     // pressed since the last endFrame()
 *   keys.endFrame();                      // call once at the end of each update step
 *   keys.dispose();                       // in unmount()
 *
 * Two players on one keyboard: `keys.player(PLAYER_ONE)` / `keys.player(PLAYER_TWO)`.
 */

export type Action = 'up' | 'down' | 'left' | 'right' | 'action' | 'alt';
export type KeyScheme = Record<Action, readonly string[]>;

/** Player 1: WASD + F/G. Player 2: arrows + K/L (also Enter / right Shift as action). */
export const PLAYER_ONE: KeyScheme = {
  up: ['KeyW'],
  down: ['KeyS'],
  left: ['KeyA'],
  right: ['KeyD'],
  action: ['KeyF', 'ShiftLeft'],
  alt: ['KeyG'],
};

export const PLAYER_TWO: KeyScheme = {
  up: ['ArrowUp'],
  down: ['ArrowDown'],
  left: ['ArrowLeft'],
  right: ['ArrowRight'],
  action: ['KeyK', 'Enter', 'ShiftRight'],
  alt: ['KeyL'],
};

/** Single player: arrows or WASD, Space / Enter / Z as action. */
export const SINGLE_PLAYER: KeyScheme = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  action: ['Space', 'Enter', 'KeyZ'],
  alt: ['KeyX', 'ShiftLeft', 'ShiftRight'],
};

/** Keys whose browser default (scrolling, button activation) is suppressed while a game listens. */
export const DEFAULT_PREVENTED = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'PageUp', 'PageDown', 'Home', 'End', 'Tab',
]);

export interface PlayerInput {
  isDown(action: Action): boolean;
  wasPressed(action: Action): boolean;
  wasReleased(action: Action): boolean;
  /** -1, 0 or 1 on the horizontal axis. */
  axisX(): number;
  /** -1, 0 or 1 on the vertical axis (down is positive, like canvas y). */
  axisY(): number;
}

export class Keyboard {
  private readonly down = new Set<string>();
  private readonly pressed = new Set<string>();
  private readonly released = new Set<string>();
  private readonly target: Window | HTMLElement;

  constructor(target: Window | HTMLElement = window, private readonly prevent: ReadonlySet<string> = DEFAULT_PREVENTED) {
    this.target = target;
    target.addEventListener('keydown', this.onKeyDown as EventListener);
    target.addEventListener('keyup', this.onKeyUp as EventListener);
    window.addEventListener('blur', this.reset);
  }

  isDown(code: string): boolean {
    return this.down.has(code);
  }

  /** True once per physical press, until the next `endFrame()`. */
  wasPressed(code: string): boolean {
    return this.pressed.has(code);
  }

  wasReleased(code: string): boolean {
    return this.released.has(code);
  }

  anyPressed(codes?: readonly string[]): boolean {
    return codes ? codes.some((c) => this.pressed.has(c)) : this.pressed.size > 0;
  }

  player(scheme: KeyScheme): PlayerInput {
    const any = (set: Set<string>, action: Action) => scheme[action].some((c) => set.has(c));
    return {
      isDown: (a) => any(this.down, a),
      wasPressed: (a) => any(this.pressed, a),
      wasReleased: (a) => any(this.released, a),
      axisX: () => (any(this.down, 'right') ? 1 : 0) - (any(this.down, 'left') ? 1 : 0),
      axisY: () => (any(this.down, 'down') ? 1 : 0) - (any(this.down, 'up') ? 1 : 0),
    };
  }

  /** Clears the per-frame pressed/released edges. Call after each update step. */
  endFrame(): void {
    this.pressed.clear();
    this.released.clear();
  }

  /** Releases every key, e.g. when the game pauses or the window loses focus. */
  readonly reset = (): void => {
    for (const code of this.down) this.released.add(code);
    this.down.clear();
    this.pressed.clear();
  };

  dispose(): void {
    this.target.removeEventListener('keydown', this.onKeyDown as EventListener);
    this.target.removeEventListener('keyup', this.onKeyUp as EventListener);
    window.removeEventListener('blur', this.reset);
    this.down.clear();
    this.endFrame();
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (this.prevent.has(event.code)) event.preventDefault();
    if (event.repeat) return;
    this.down.add(event.code);
    this.pressed.add(event.code);
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    if (this.prevent.has(event.code)) event.preventDefault();
    if (this.down.delete(event.code)) this.released.add(event.code);
  };
}
