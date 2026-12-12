# Games

Every folder here that contains an `index.html` is a game. Discovery is automatic: adding
`games/<slug>/` needs **no** edit to `vite.config.ts`, `package.json` or `tsconfig.json`.

| Source | Published at |
| --- | --- |
| `games/<slug>/index.html` | `https://qflen.github.io/flash-arcade/<slug>/` (`dist/<slug>/index.html`) |
| `portal/index.html` | `https://qflen.github.io/flash-arcade/` (`dist/index.html`) |

`npm run dev` serves the same layout: `http://localhost:5173/flash-arcade/<slug>/`.

## Rules for the folder

- `<slug>` is lowercase kebab-case (`volt-and-moss`), and it is the URL. Folders starting with `_`
  (like `_template`) are reference code: they are built, but never listed in `portal/games.json`.
- A game thread touches only `games/<slug>/`, `tests/<slug>.spec.ts`, and its own entries in
  `portal/games.json` and `portal/build-log.json` (see [CONTRIBUTING.md](../CONTRIBUTING.md)).
- No external assets, CDNs or network calls. Draw art in code, make sound with `@shared/audio`.
- Import shared helpers as `@shared/<module>`; never import from another game.
- Keep everything the game needs inside its folder; shared code goes through `@shared` only.

## The contract

```
games/<slug>/
  index.html   page shell: <div id="game"></div> + <script type="module" src="./main.ts">
  main.ts      entry: mount(document.getElementById('game')!)
  game.ts      export function mount(el: HTMLElement): void
               export function unmount(): void
  README.md    controls, mechanics, and "inspired by the <genre> genre; all characters,
               levels and art are original"
```

- `mount(el)` creates its canvas inside `el`, starts listening, starts the loop.
- `unmount()` stops the loop, disposes `Keyboard` and `Synth`, clears test hooks, removes the
  canvas. It must be idempotent, and `mount` should call it first.
- The game calls `exposeTestHooks(slug, () => ({ state, score, level, ... }))` from
  `@shared/harness` so its Playwright spec can read progress. `state` is the current scene name
  (`'title'`, `'playing'`, `'won'`, `'lost'`, ...).
- Every game has a title screen, a win/lose screen, restart, and saves progress with
  `createStore('<slug>', defaults)` from `@shared/storage`.

See [`_template/`](./_template) for a ~100-line working example of all of the above, and
[`shared/README.md`](../shared/README.md) for the helper APIs.

## Start a new game

```sh
cp -r games/_template games/my-game
cp tests/_template.spec.ts tests/my-game.spec.ts
# set SLUG = 'my-game' in games/my-game/game.ts and the slug in the spec, then
npm run dev           # http://localhost:5173/flash-arcade/my-game/
npm run check         # typecheck + build + Playwright, exactly what CI runs
```

## Testing tips

- `openGame(page, slug)` from `tests/helpers.ts` loads `/<slug>/`, collects console errors,
  waits for the test hooks and focuses the canvas. Finish with `game.expectNoErrors()`.
- Save screenshots with `game.screenshot('<slug>')`; they land in `screenshots/` and CI uploads
  them as the `screenshots` artifact.
- `Keyboard.wasPressed` is an edge per update step: two taps inside one step count once. In
  tests, wait for the state change after each tap (`game.waitForState(...)`) or use
  `game.hold(key, ms)` for movement. Headless Chromium may run animation frames slower than
  60 Hz, so assert on state, not on elapsed time.
