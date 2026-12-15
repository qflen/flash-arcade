# Backend security posture

Audited 15 Dec 2026 for launch. Each section names the control, where it
lives, and how it is verified. Run `npm run check` for the automated part;
the two commands in *Verification* cover the parts CI cannot.

## Rate limits

| Surface | Limit | Where |
|---|---|---|
| Party create/join upgrades | 20 per minute per IP (`ROOMS`) | `server/wrangler.jsonc`, `server/index.ts` |
| Quickplay joins | 30 per minute per IP (`QUEUE`) | same |
| Turnstile/other HTTP | none needed: only `GET /presence` and `/` are served | `server/index.ts` |

The limiter key is `CF-Connecting-IP`, which Cloudflare always sets on a
Worker request, so the key cannot be spoofed by a header. `/_rollout/*`
runs before the limiters but is gated by `ROLLOUT_TOKEN` (32+ characters,
timing-safe compare, no `Origin` header allowed, 404 for everything else
when no green backend is configured).

`/presence` upgrades and `/match/*` upgrades are not rate limited in the
Worker. `/match/*` needs a signed ticket minted by allocation (an unsigned
or stale ticket is a 403 with no Durable Object work), and `/presence` is a
hibernated socket that costs nothing while idle. Both are still worth an
edge rule at launch; the go-live checklist adds one Cloudflare WAF rate
limiting rule for `/presence` (60 requests/minute/IP) because that is the
right layer for it and it keeps the local suite free of a shared per-IP
budget.

## Input validation

- Room codes: `/^[A-HJ-NP-Z2-9]{6}$/` at the router, before any Durable
  Object is touched (`server/lobby.ts`). The host's own code comes from
  `crypto.getRandomValues` over a 24-character alphabet: 24^6 = 191M codes,
  and joins are limited to 20/minute per IP, so a single address needs
  about 18 years to sweep the space. A wrong or expired code returns the
  same `4001 Room unavailable` as a full or wrong-game room, so a join
  attempt does not reveal whether a room exists.
- Game slugs: membership in the generated catalog, never a path.
- Presence: canonical lowercase v4 UUID client id, known game slug or none,
  and exactly the expected query parameters (`handlePresence`).
- Frames: one byte opcode, 24-byte ceiling per client frame, two token
  buckets per player (`server/match-shard.ts` `Budget`) at the net tick rate,
  and `Round.receive` validates opcode, round number, input bits, ack
  frames and hash cadence before touching state (`server/round.ts`). Any
  throw drops the match rather than the shard.
- Tickets: HMAC-SHA-256 over `region.index.match.seat.color`, verified by
  the backend that issued it; the gateway routes reconnects by colour
  before the backend validates the signature (`server/tickets.ts`).

## No secrets in the client

The client is static (GitHub Pages) and reads only `VITE_WORKER_ORIGIN`.
`tools/bundle-scan.ts` fails the build if `LOADTEST_KEY`, `LOADTEST_MODE`,
`LOADTEST_METRICS`, `ROLLOUT_TOKEN`, `CLOUDFLARE_API_TOKEN`,
`CLOUDFLARE_ACCOUNT_ID` or the `x-loadtest-key` header name appears in
`dist`, `dist-staging` or the generated production configs. CI runs it three
times: after the production build, after the staging build, and against
`server/.wrangler/live/`.

## Load test bypass never works in production

`LOADTEST_KEY` lifts the rate limiters so one machine can ramp 5,000 bots.
`server/loadtest.ts` requires **two** independent facts: the key matches by
constant-time comparison over SHA-256 digests and is at least 32 characters,
**and** `LOADTEST_MODE === "true"`.

`LOADTEST_MODE` only ever exists on the command line of a temporary staging
deploy (`npm run deploy:staging:metrics`) and on the local load test Worker
(`npm run loadtest:worker`). Every production config written by
`tools/live.ts` has `"vars": {}` for the gateway and only `COLOR` for the
match backends, and both `tools/live.ts` and `tools/bundle-scan.ts` refuse
to emit or accept a config that mentions `LOADTEST` at all. So a key that
leaks onto the production Worker is inert: the check returns false before it
looks at the header.

Verified by `tests/loadtest-gate.test.ts` (unit), the two CI scan steps, and
`npm run live:config` regenerating the production configs during CI.

## Verification

```sh
# rate limits actually refuse the 21st upgrade in a minute, on a published game
npm run worker &                                 # port 8787, real catalog
npm run ratelimit:check                          # -> {"attempts":24,"upgrades":20,"limited":4,"others":[]}

# against the test Worker (which also knows the fixture slugs)
npm run loadtest:worker &                        # port 8790
node tools/ratelimit-check.ts http://127.0.0.1:8790 test-grid

# the production gateway never lists a load test secret
npx wrangler secret list --name flash-arcade-gateway   # ROLLOUT_TOKEN only
```
