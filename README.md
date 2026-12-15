# Flash Arcade

Work against `v2`. The frozen first release is tagged `v1-final`. The Pages
deployment workflow still runs only on `main`.

Use Node 24 and `npm ci`. Run `npm run dev` for `/flash-arcade/` and
`npm run worker` in another terminal for local Wrangler on port 8787.
Restart Wrangler when adding or removing a game.

Run `npm run test:install` once, then `npm run check` (with ports 4173 and
8787 free). This typechecks browser and Worker separately, runs Node tests,
builds static Pages output in `dist/`, bundles the Worker without deploying,
and runs Chromium against a dedicated test build and local Durable Objects.
`npm test` rebuilds the test client. Keep `dist-e2e/` out of deployments.

See [games](games/README.md) for the game entry points. Unit tests live in
`tests/**/*.test.ts` (Node's native TypeScript, use explicit `.ts` imports);
Playwright picks up `tests/**/*.spec.ts`.

See [multiplayer](net/README.md) for the session API and two-browser harness.
The Worker is same-origin in staging. On Pages, build with
`VITE_WORKER_ORIGIN` set to the public HTTPS Worker origin (no secret).
