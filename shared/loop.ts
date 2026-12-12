/**
 * Fixed-timestep game loop: `update` runs at a constant rate (default 60 Hz)
 * regardless of display refresh, `render` runs once per animation frame with an
 * interpolation factor `alpha` in [0, 1). Long stalls (tab switch, debugger) are
 * clamped so the simulation never spirals. The loop pauses while the tab is hidden.
 *
 *   const loop = createLoop({
 *     update: (dt) => world.step(dt),        // dt is always `step` seconds
 *     render: (alpha) => draw(ctx, alpha),
 *   });
 *   loop.start();
 *   loop.stop();                              // in unmount()
 */

export interface LoopOptions {
  update(dt: number): void;
  render(alpha: number): void;
  /** Seconds per update. Default 1/60. */
  step?: number;
  /** Max simulated seconds per animation frame. Default 0.25. */
  maxFrame?: number;
}

export interface Loop {
  start(): void;
  stop(): void;
  readonly running: boolean;
  /** Number of update steps run since start, handy for tests and replays. */
  readonly ticks: number;
}

export function createLoop(options: LoopOptions): Loop {
  const step = options.step ?? 1 / 60;
  const maxFrame = options.maxFrame ?? 0.25;
  let raf = 0;
  let last = 0;
  let acc = 0;
  let ticks = 0;
  let running = false;

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const elapsed = Math.min((now - last) / 1000, maxFrame);
    last = now;
    acc += elapsed;
    while (acc >= step) {
      options.update(step);
      ticks++;
      acc -= step;
    }
    options.render(acc / step);
  };

  const onVisibility = () => {
    if (!running) return;
    if (document.hidden) {
      cancelAnimationFrame(raf);
    } else {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  };

  return {
    start() {
      if (running) return;
      running = true;
      acc = 0;
      last = performance.now();
      document.addEventListener('visibilitychange', onVisibility);
      raf = requestAnimationFrame(frame);
    },
    stop() {
      running = false;
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVisibility);
    },
    get running() {
      return running;
    },
    get ticks() {
      return ticks;
    },
  };
}
