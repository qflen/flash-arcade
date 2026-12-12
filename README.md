# flash-arcade
Original Flash-era browser games, built by parallel Capy agents.

Live: https://qflen.github.io/flash-arcade/

Vite + TypeScript, plain Canvas 2D, WebAudio. No game engine, no external assets, no runtime
network calls.

## Develop

Requires Node 20.19+ (CI uses Node 24).

```sh
npm install
npm run dev            # http://localhost:5173/flash-arcade/ (portal), /flash-arcade/<slug>/ (games)
npm run typecheck      # tsc --noEmit over portal, games, shared, tests
npm run build          # dist/: portal at the root, each game at /<slug>/, base /flash-arcade/
npm run preview        # serve dist/ at http://localhost:4173/flash-arcade/
npm run test:install   # once: Playwright Chromium
npm test               # Playwright against the built site (run build first)
npm run check          # typecheck + build + test, the same as CI
```

Screenshots from tests are written to `screenshots/`.

## Where things live

- [`games/README.md`](games/README.md): adding a game, the `mount(el)` / `unmount()` contract.
- [`shared/README.md`](shared/README.md): input, audio, save, loop and test-harness helpers.
- [`CONTRIBUTING.md`](CONTRIBUTING.md): `portal/games.json` and `portal/build-log.json` schemas, lanes, CI.

Pull requests run typecheck, build and Playwright; merges to `main` deploy to GitHub Pages.
