# Go-live runbook

Everything up to this point runs locally. This is the last milestone, and it
needs the owner's Cloudflare account. Work top to bottom; each step ends
with a check you can see.

## 0. Once

- Cloudflare Workers Paid plan active, workers.dev subdomain enabled.
- Spending limits: Durable Objects $25, Workers $10, and a $20 budget alert.
- GitHub repository secrets: `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`
  (token needs Workers Scripts: Edit and Workers R2/SQLite storage as the
  account requires). Optionally `LOADTEST_KEY`, a random 32+ character
  string used only to lift rate limits during the staged load test.
- If `LOADTEST_KEY` is set, add it to the staging Worker:
  `npx wrangler secret put LOADTEST_KEY -c server/wrangler.jsonc --name flash-arcade-v2-staging`.

## 1. Staging

```sh
git push origin v2                      # runs the staging workflow
gh run watch $(gh run list --branch v2 --limit 1 --json databaseId --jq '.[0].databaseId')
```

Check: the run summary links the workers.dev URL; opening it shows the wall,
`/presence` returns counts, and two browsers can play a party round.

## 2. Staged load test

Follow [tools/loadtest](../tools/loadtest/README.md#staged-run-5000-players)
with `--target wss://… --origin https://… --confirm`. Keep the report JSON:
its `shards`, `steady` latency and `traffic` rates are the launch numbers,
and `cost` recomputes the monthly table in [cost-model.md](cost-model.md).
Stop and fix before going further if any bot fails, if `steady.minOnline`
drops, or if p95 tick lag exceeds roughly a frame.

Update `matchesPerShard` in [tools/cost.ts](../tools/cost.ts) to the measured
ceiling before publishing the cost figure.

## 3. Production

```sh
npm run live:config                                   # writes server/.wrangler/live/
npx wrangler deploy -c server/.wrangler/live/bootstrap.json   # creates the Durable Objects
npx wrangler deploy -c server/.wrangler/live/blue.json
npx wrangler deploy -c server/.wrangler/live/green.json
npx wrangler secret put ROLLOUT_TOKEN -c server/.wrangler/live/gateway.json   # random, 32+ chars
npx wrangler deploy -c server/.wrangler/live/gateway.json
```

Bootstrap runs once: it creates the hub, presence shards, lobbies and match
namespaces without exposing a URL. Deploy both match backends before the
gateway, since it binds them.

Check: `curl https://<gateway>/presence` returns zero counts, a party round
plays on blue, then

```sh
curl -X POST -H "Authorization: Bearer $ROLLOUT_TOKEN" https://<gateway>/_rollout/green
```

and a fresh round still plays. See [drain.md](drain.md) for the release
rules from here on.

## 4. Player-facing verification

- Two browsers on different networks (one on a phone hotspot) finish a party
  round, a quickplay round and a rematch for each wave-1 and wave-2 game.
- Kill one browser mid-round: the other sees the waiting screen, then the
  round resumes on reconnect or ends cleanly after 15 seconds.
- Watch the portal counters rise and fall with real sockets.
- Confirm zero console errors in the browser, and check
  `npx wrangler tail flash-arcade-gateway` for rejected frames.

## 5. Launch

Open the single `v2` → `main` PR, and set `VITE_WORKER_ORIGIN` to the gateway
URL in the Pages build environment (the build warns when it is missing). Pages deploys the client at the existing
URL, and the Worker URL must already be live because the client build reads
`VITE_WORKER_ORIGIN`. Re-check the wall, a party link from a fresh browser,
and that the deployed client and Worker agree on the protocol.
