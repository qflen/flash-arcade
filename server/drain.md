# Zero-downtime match releases

A code update can reset an active Durable Object, drop its sockets and
lose its in-memory matches and signing key. Cloudflare provides
[no reliable pre-shutdown callback](https://developers.cloudflare.com/durable-objects/concepts/durable-object-lifecycle/),
and deferred updates are best effort. Production therefore releases onto a
standby match backend and lets the previous one finish its matches.

## Layout

`npm run live:config` writes three configs to `server/.wrangler/live/`
(config `main` paths are resolved per config, so one checkout serves all):

- `gateway` (`flash-arcade-gateway`) is the public Worker and the only
  one with `workers_dev`. It owns presence, party rooms and matchmaking,
  so invites and queue sockets survive a backend switch. It binds both
  match backends: `MATCHES` → blue, `GREEN` → green.
- `blue` (`flash-arcade-match-blue`) and `green` (`flash-arcade-match-green`)
  each export only `MatchShard` with `COLOR` set, their own namespace, and
  `PRESENCE_HUB` bound back to the gateway.

Staging stays a single Worker (`wrangler.jsonc`) with no `GREEN` binding;
all colour logic is inert without one.

## Promotion

`POST /_rollout/blue` or `POST /_rollout/green` with
`Authorization: Bearer $ROLLOUT_TOKEN` (a Worker secret of at least 32
characters, never in the client or config files). The gateway rejects
other methods, browser origins, short secrets and missing secrets, and
always returns 404 when no green backend is configured.

Promotion is stored in the presence hub, so every isolate agrees. The hub
refuses to switch while the previous drain is still within its report
expiry; releases queue rather than overwrite a draining colour.

1. Decorated tickets now carry the issuing colour; the gateway routes a
   reconnect by that colour before the backend validates the signature,
   so old matches never reach the new namespace.
2. Allocation asks the hub for the active colour on every new match, so
   party rooms created before the switch (host still waiting) and queued
   quickplay players are allocated to the new backend. A shard that has
   just started draining refuses with `moved` and allocation re-reads.
3. The draining backend has a 32 minute deadline (the round cap plus a
   minute of grace), re-checked on each 10 second presence report and
   before every rematch. It sends `Op.Drain` with the remaining time on
   every reconnect and at 60 seconds to go. Rematch votes are refused.
   At the deadline it sends `Op.Restarted` instead of `Op.Left`, which
   players see as "server restarted" rather than an opponent leaving.
   A forced closure never counts as a forfeit.

Each game reports its own restart state: both wave-1 games name
"SERVER RESTARTED" and offer a new match, and the portal draws a
countdown under the cabinet with a link back to the game page.

## Runbook

1. Deploy the standby colour only after CI is green on the head you
   intend to promote; it runs the same code and must be able to serve
   the current client.
2. Smoke a party and a quickplay round on the standby colour.
3. Promote with the token, then watch `GET /presence` and gateway logs.
   New matches report under `<colour>:<shard>` in the hub, so a
   mismatched colour shows up as falling match counts.
4. Do not redeploy the draining colour until it is empty. Roll back by
   promoting the other colour; the same deadline rules apply.

`npm run test:cutover` exercises the whole thing locally with all three
Workers and a 20 second deadline: both games playing, a party room that
was already open at switch time landing on the new colour, the countdown,
reconnect on the old colour, fenced rematch, restart notice and the
portal return link.

This covers planned releases only. A platform reset still ends live
matches; recovering those needs persisted checkpoints, which are a
separate contract.
