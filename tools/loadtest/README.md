# Local multiplayer load test

Use Node 24 and `npm ci`. Start `npm run loadtest:worker` in one terminal.
This is a local Wrangler process on port 8790 with the two test sims and
timing enabled. Do not deploy this entry point. In another terminal:

```sh
npm run --silent loadtest
npm run --silent loadtest -- --party 88 --quickplay 128 --presence 84 \
  --ramp 300 --duration 40 --rate 4 > /tmp/arcade-local.json
```

Start the large run on a fresh local Worker to avoid hitting limits left
over from earlier runs. Defaults are 8 party, 8 quickplay and 8 presence
players, a 5-second ramp and a 20-second hold. Party and quickplay counts
are **players**, in pairs. Admission is spread over the ramp, not retried.
The production limiter settings still apply: 20 party upgrades (including
guests) and 30 quickplay upgrades per minute per IP. Increase ramp time
if needed. The client connects only to the loopback test Worker.

`--games test-grid,test-rally` alternates games for each pair. Other slugs
load the matching `games/<slug>/sim/index.ts` directly in Node. Ensure the
sim's imports work in Node. Both players use the real `Timeline`, switching
between valid single-button controls and neutral at `--rate` changes per
second. They vote for rematches so the same matches can run through the
ramp. Presence bots join a mix of game pages and the wall, decode counts
and send hibernation keepalives. These controls exercise protocol and
simulation cost, not player skill or the full distribution of levels.

## Reading the JSON

- Progress goes to stderr; stdout contains one JSON document. Compare
  `joined`, `peak`, `online`, `steady.minOnline` and `failures` to the
  requested mix. Exit is nonzero for failures, incomplete final population
  or missing shard telemetry in a match run. No tickets are printed.
- `latency` covers the ramp and hold; `steady` covers only the hold.
  Times use nearest-rank p50 and p95 in whole milliseconds. `tickLagMs`
  is **server scheduling lateness**, not network RTT or CPU time. Once a
  second per playing match the Worker samples how far the first due step
  is behind its scheduled time before catch-up. `Op.Timing` goes to seat
  zero only when `LOADTEST_METRICS=true`, never in the default deployment.
  `shards` lists observed region/index pairs and peak occupied slots.
- `admissionMs` measures each player's lobby start through first match
  frame. `inputToSnapshotMs` times a sent authoritative input through the
  first matching snapshot acknowledgement. `inputToRelayMs` times a
  rollback input to the other bot's receipt. Only correlated inputs in
  this process count. These are different paths from server tick lag.
- `traffic` counts application messages, excluding lobby handoff and final
  teardown. Upstream includes input changes, acks (piggybacked on a change
  when one follows within a second), hashes, resync requests,
  votes or keepalives. Divide by actual connected player-seconds, not
  target players × elapsed time. Downstream counts binary packets,
  including test telemetry but excluding text pongs.

Local timing includes contention between the generator and emulator. An
observed occupancy of 100 confirms slot allocation, not production capacity.
Staging load, production capacity and the monthly cost model are separate
launch checks after the games land.

## Staged run (5,000 players)

The local Worker is not a capacity proxy. The launch measurement runs the
same bots against the Cloudflare staging Worker:

```sh
npm run --silent loadtest -- \
  --target wss://flash-arcade-v2-staging.<account>.workers.dev \
  --origin https://flash-arcade-v2-staging.<account>.workers.dev \
  --party 1700 --quickplay 2300 --presence 1000 \
  --ramp 900 --duration 600 --rate 4 \
  --games volt-and-moss,puffball-pitch,snowbank-scramble \
  --key "$LOADTEST_KEY" --confirm > staging-run.json
```

The staged Worker must have telemetry on for this run, or `shards` is empty
and the script exits nonzero: deploy it once with
`npm run deploy:staging:metrics` (same bundle, plus `LOADTEST_METRICS=true`),
then revert with `npm run deploy:staging` after the run. Keep it off
otherwise, since it adds one small packet per second per live match.

`--confirm` is required for any non-loopback target so a remote run cannot
start by accident, and the script prints its projected spend first: about
$0.35 at these numbers, inside the $5 test budget. Without `--key` the
rate limiters apply per client IP (20 party and 30 quickplay upgrades per
minute), which caps a single machine at a slow ramp; set `LOADTEST_KEY` as
a Worker secret on the staging Worker and pass the same value here to
bypass them for the run only. Never set it on production.

Run it from several cloud machines with the counts split between them when
`--key` is unavailable, and sum `joined`, `shards` and `traffic` across the
reports. What to record in the launch summary:

- `steady` p50/p95 for `tickLagMs`, `inputToSnapshotMs` and `inputToRelayMs`.
- Peak per-shard occupancy from `shards`, which sets the real capacity
  behind the 100-matches-per-shard assumption.
- `traffic.*.upstreamPerPlayerSecond`, which feeds the cost model.
- `cost` in the JSON, recomputed from the measured rates, plus
  `npm run cost` for the monthly table in [server/cost-model.md](../../server/cost-model.md).
