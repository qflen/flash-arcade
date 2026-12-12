# Flash Arcade — launch notes

**Live:** https://qflen.github.io/flash-arcade/

Eight original browser games in the style of a 2010-era Flash portal, built by parallel AI agent
threads (all `anthropic/claude-opus-5-5`) from one written brief. Canvas 2D and WebAudio only; no
engines, no external assets, no network calls.

## The games

| Game | Category | Pitch |
| --- | --- | --- |
| [Volt & Moss](https://qflen.github.io/flash-arcade/volt-and-moss/) | 2 Player | One-keyboard co-op platformer: a battery-bot who walks on live wires and a sprout who walks through thorns help each other through 20 levels of levers, plates, lifts and crates. |
| [Puffball Pitch](https://qflen.github.io/flash-arcade/puffball-pitch/) | 2 Player | Two puffers hop, bump and puff a dandelion ball into each other's tulip goal, best of 5, on one keyboard or against a CPU. |
| [Tint & Tilt](https://qflen.github.io/flash-arcade/tint-and-tilt/) | Puzzle | Tilt the tray and every jelly slides; blobs that collide mix their paint, across 30 levels with pits, gates and mud. |
| [Ember Errand](https://qflen.github.io/flash-arcade/ember-errand/) | Puzzle | Cut cords and shatter ice so the last warm ember rolls, swings and floats into 25 cold braziers. |
| [Thistlewick's Tower](https://qflen.github.io/flash-arcade/thistlewicks-tower/) | Puzzle | A clockmaker's apprentice escapes three rooms of her master's tower at midnight by searching, combining items and cracking his riddles. |
| [Lantern Watch](https://qflen.github.io/flash-arcade/lantern-watch/) | Strategy | Tower defense: hold back living ink from the village's Great Lantern with six upgradable lantern-towers over 3 maps and 20 waves. |
| [Bun Voyage](https://qflen.github.io/flash-arcade/bun-voyage/) | Strategy | Run a red panda's bao food truck for 12 days: steam, grill and top orders before guests lose patience, then buy upgrades. |
| [Kettle Rattle](https://qflen.github.io/flash-arcade/kettle-rattle/) | Action | Lean, hop and flip a stick figure's steam-powered kettle kart over endless procedural tracks for distance, and ragdoll when you don't. |

## Timeline (UTC, 2026-12-12)

- **04:47:53** Kimon's go (the brief).
- **04:48:41** Task 0 (scaffold) thread created; qflen/flash-arcade#1 merged **04:56:51**.
- **~04:58** 9 threads created in parallel (8 games + portal).
- **06:12:30** last game (Ember Errand, qflen/flash-arcade#8) merged.

**Total wall-clock: about 84 minutes** from the Task 0 thread being created to the final game merge
(about 85 minutes from Kimon's go). This figure **excludes this final integration/launch-notes PR**,
which was opened after that and is merged by the Captain.

Per-thread wall-clock (thread created → PR merged), as recorded in `portal/build-log.json`:

| Thread | PR | Created → merged | Minutes |
| --- | --- | --- | --- |
| Scaffold (Task 0) | #1 | 04:48:41 → 04:56:51 | 8 |
| Portal | #2 | 04:57:56 → 05:10:17 | 12 |
| Thistlewick's Tower | #4 | 04:57:55 → 05:18:33 | 21 |
| Tint & Tilt | #3 | 04:57:56 → 05:22:53 | 25 |
| Puffball Pitch | #5 | 04:57:56 → 05:29:01 | 31 |
| Kettle Rattle | #6 | 04:57:56 → 05:36:03 | 38 |
| Lantern Watch | #7 | 04:57:55 → 05:43:13 | 45 |
| Bun Voyage | #10 | 04:57:55 → 05:55:48 | 58 |
| Volt & Moss | #9 | 04:57:54 → 06:06:24 | 69 |
| Ember Errand | #8 | 04:57:55 → 06:12:30 | 75 |

Merges were serialized through one Captain, so later merges include time spent waiting for and
rebasing onto earlier ones.

## Threads

- **9 threads ran in parallel**: 8 games + the portal.
- Plus **1 scaffold thread** before them and **1 final thread** (this one) after: **11 threads in total**.
- One coordinating Captain agent assigned the work, reviewed completion reports and merged every PR.

## Human interventions

- Kimon sent **1 message** (the brief) and nothing afterwards. No human sent a message into any
  build thread, so `humanInterventions` is 0 for every entry.
- Captain (agent) course-corrections to threads:
  - every game thread got **1 shared note** about the thumbnail title-state hook;
  - Volt & Moss got **1 more** (rebase, plus fixing a level 13 soft-lock);
  - Lantern Watch got **2 more** (rebases after sibling merges);
  - Ember Errand got **3 more** (rebases after sibling merges, and a CI failure).

## What broke

Drawn from every thread's completion report, the Captain's running notes, and this final pass.

**Shared infrastructure**
- Task 0: code review caught two bugs in `shared/` before merge — a malformed save with the current
  version could crash `mount()`, and noise buffers longer than 1 s were silently truncated.
- The portal's thumbnail script first ran `.ts` directly with Node's native type stripping, which the
  Node 20.19 listed in `engines` doesn't have. Review caught it; it now goes through a `.mjs` wrapper
  around Vite's `runnerImport`.
- The shared test helper `openGame` clicks the canvas to focus it. Any game whose title screen
  started on "click anywhere" skipped straight past its title — this hit Lantern Watch, Tint & Tilt
  and Ember Errand, and each had to narrow what starts the game.
- `games.json` / `build-log.json` merge conflicts: every PR that touched them went CONFLICTING when a
  sibling merged, so threads rebased again and again (Lantern Watch 3×, Kettle Rattle 3×, Ember
  Errand 3+×). **CI silently did not run on a conflicting PR**, so a check list could look quiet while
  nothing was actually being tested (hit Volt & Moss, Bun Voyage, Kettle Rattle).
- Self-reported `wallClockMinutes` were inconsistent: the schema said "thread start to PR ready",
  and threads read that as PR opened, report written, or CI green, with several values committed
  before the final rebase. Logged values ran from 8 to 57 and were up to 25 minutes short. This PR
  replaces all of them with thread-created → PR-merged times taken from the platform.

**Game design and balance**
- First balance passes were far too easy: in Lantern Watch every strategy kept all 20 lanterns and a
  wick-only bot built 97 towers (bosses also decided whole games); in Bun Voyage the bot never lost a
  guest. Both were retuned with headless simulations.
- Ember Errand: about half of the hand-designed drafts for levels 11–25 were unsolvable or had
  razor-thin timing windows; the thread built a solver and timing scanner to fix and widen them.
- Volt & Moss level 13 could soft-lock: a player who pushed the crate down the chute and fell after
  it could get stuck. It was fixed (service ladder plus a recovery test) only after the Captain flagged
  it. Earlier: crates teleported to the far side of the pusher, heroes snagged on crates, lifts
  blocked walking, and a 3-tile gap was barely jumpable.
- Kettle Rattle's first physics flipped the kart constantly and walls stopped it dead.
- Puffball Pitch: a simulation found the ball could be pinned in a corner, so rounds never ended.
- Tint & Tilt's level generator used an LCG that overflowed float precision and produced hundreds of
  duplicate levels.
- Lantern Watch's first spiral map took about 30 minutes for 20 waves.

**Rule bugs caught by code review (that the thread's own tests missed)**
- Tint & Tilt: a blob sliding into a blob sitting on a colour gate fused with it even when the gate
  should block that colour. Level 22 depended on the bug, and the solver-generated playthrough test
  happily validated it.
- Puffball Pitch: pausing on the exact tick the serve released locked the round.
- Bun Voyage: tray toppings went onto the wrong bao.
- Volt & Moss: progress could be lost when `localStorage` writes failed.
- Kettle Rattle: track pruning removed collision behind the kart (reverse far enough and you fell
  through the world), and flips were lost when one wheel landed first.
- Thistlewick's Tower: the hint counter leaked across playthroughs.

**Flaky CI and tests**
- Ember Errand failed CI twice: a real keyboard-target reshuffle bug, then a test selection race,
  level timing windows only ~10 ticks wide that failed under parallel load, and a noisy lateness
  estimate. Fixed by root cause (wider windows, exact `lastActionTick` hook), not retries.
- Smoke tests flaked or pressed nothing at first: input guards on title/result screens swallowed the
  first key press (Lantern Watch, Bun Voyage, Volt & Moss), and a fixed sleep raced under parallel
  workers (Kettle Rattle).

**Verification limits**
- Bun Voyage was playtested by bot only; nobody played it by hand. Puffball Pitch was also
  bot-and-sim tested, not hand-played. The bots react faster than people, so difficulty for humans is
  an estimate.
- Some Ember Errand levels (1, 2, 4, 5, 8, 9, 11, 14, 16, 25) can be won by pressing everything
  immediately; the finale is on the easy side.

**Found in this final pass**
- No integration bugs: on `main` at 394b871, `npm run check` passed (typecheck, build, thumbnails
  8/8, 58 Playwright tests), and the live site passed every check below.
- Thumbnail PNGs are not byte-for-byte reproducible: the same commit rendered locally and in the
  deploy produced different hashes for all 8, so each deploy changes every thumbnail's `?v=` cache-buster
  even when no title screen changed. Harmless, but the cache-busting is weaker than it looks.
- The About page's "total thread time" sums the per-thread times (6 h 22 min), which is overlapping
  parallel time, not elapsed time; the page now says so.

## Live verification (this pass)

- Latest "Deploy to GitHub Pages" run on `main` (48940311767, commit 394b871): **success**, and its
  log shows `[thumbnails] 8/8 rendered`.
- Playwright against https://qflen.github.io/flash-arcade/: portal returns 200 with all 8 cards, each
  with a real 480×320 rendered thumbnail (no fallback tile); clicking each card opens
  `/flash-arcade/<slug>/` and reaches its title state (`__arcade.getState().state === 'title'`);
  the About page lists every build-log entry; zero console errors, page errors or failed requests
  anywhere.
