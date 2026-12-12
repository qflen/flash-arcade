# Shared helpers

Small, dependency-free modules every game may import as `@shared/<module>`. Only input, audio,
saves, the loop, the test harness and shared types live here. Game threads do not edit this
folder; ask the Captain for changes.

| Module | What it gives you |
| --- | --- |
| `input.ts` | `Keyboard` (held / pressed / released by `KeyboardEvent.code`), `PLAYER_ONE` (WASD + F/G), `PLAYER_TWO` (arrows + K/L/Enter), `SINGLE_PLAYER` (arrows or WASD + Space/Enter/Z). Arrow keys, Space, Tab and page keys have their default prevented. `keys.player(scheme)` returns `isDown/wasPressed/wasReleased(action)` and `axisX()/axisY()`. Keys release on window blur. |
| `audio.ts` | `Synth`: `tone({ freq, duration, type, slideTo, attack, release, volume, delay })`, `noise({ duration, filterFreq, filterTo, ... })`, `sequence(freqs, step, opts)`, `setMuted/toggleMuted` (shared across games). Context is created and resumed on the first gesture; earlier calls are no-ops. |
| `storage.ts` | `createStore<T>(namespace, defaults, version?)` → `load/save/update/clear`, stored as `flash-arcade:<namespace>`. Never throws; corrupt or old-version data falls back to defaults. |
| `loop.ts` | `createLoop({ update(dt), render(alpha), step?, maxFrame? })` → `start/stop`, `ticks`. Fixed 60 Hz update, clamped catch-up, paused while the tab is hidden. |
| `harness.ts` | `exposeTestHooks(slug, getState)` sets `window.__arcade` so Playwright can read `{ state, score, level, ... }`. Returns a cleanup function. |
| `types.ts` | `GameModule`, `GameEntry`, `BuildLogEntry`, `CATEGORIES`. |

Typical game skeleton:

```ts
const keys = new Keyboard();
const p1 = keys.player(PLAYER_ONE);
const p2 = keys.player(PLAYER_TWO);
const sfx = new Synth();
const save = createStore('my-game', { unlocked: 1 });

const loop = createLoop({
  update(dt) {
    world.step(dt, p1, p2);
    keys.endFrame();          // last thing in update
  },
  render(alpha) {
    draw(ctx, alpha);
  },
});
```
