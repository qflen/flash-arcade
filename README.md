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
See [local load testing](tools/loadtest/README.md) for the Node bot ramp
and latency and traffic metrics, and [the cost model](server/cost-model.md)
for per-match and monthly figures (`npm run cost`).
The Worker is same-origin in staging. On Pages, build with
`VITE_WORKER_ORIGIN` set to the public HTTPS Worker origin (no secret).

## Cloudflare staging

Pushes to `v2` deploy `flash-arcade-v2-staging` with the production games
and client at `/` on the same workers.dev origin. The staging Vite mode
sets the public Worker origin to `location.origin`. Portal files and game
entry points are served as static assets; unmatched paths including
`/presence`, `/party/…`, `/quickplay/…` and `/match/…` go to the Worker.
Pages builds still use `/flash-arcade/`. Test fixtures are not deployed.

Configure `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` as Actions
repository secrets. Only the deploy step receives them. Enable workers.dev
on the target account and grant the token Worker deployment rights for
that account. Without both secrets the workflow posts a notice and skips
the deploy. Once configured, rerun the latest `v2` push workflow or push a
new commit. Manual dispatch requires the workflow on the default branch.
The job checks the portal HTML and `/presence`, then links to the site in
the run summary. `npm run build:staging` followed by
`npm run deploy:staging -- --dry-run` validates packaging without publishing.

Staging updates can interrupt active games. Production releases go through
the gateway plus blue/green match backends described in the
[drain runbook](server/drain.md): `npm run live:config` writes the three
deployable configs.
