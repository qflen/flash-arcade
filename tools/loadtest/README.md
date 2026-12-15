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
