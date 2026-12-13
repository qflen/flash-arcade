# Flash Arcade — launch notes

**Live:** https://qflen.github.io/flash-arcade/

Eight original browser games in the style of a 2010-era Flash portal, built by parallel AI agent
threads (all `anthropic/claude-opus-5-5`) from one written brief. Canvas 2D and WebAudio only; no
engines, no external assets, no network calls.

The games launched on 2026-12-12 and then had their art and UI rebuilt twice after Kimon's feedback,
ending on 2026-12-13 (see [Post-launch art overhaul](#post-launch-art-overhaul)). Gameplay, levels
and rules are the ones that launched; the sections from "Timeline" to "Live verification at launch"
describe the original launch build.

## The games

| Game | Category | Pitch |
| --- | --- | --- |
| [Volt & Moss](https://qflen.github.io/flash-arcade/volt-and-moss/) | 2 Player | One-keyboard co-op platformer in a painted industrial substation at dusk: a dented, taped battery-bot who walks on live wires and a moss clump who walks through thorns work chain lifts, knife-switch levers and brass plates through 20 levels. |
| [Puffball Pitch](https://qflen.github.io/flash-arcade/puffball-pitch/) | 2 Player | A 2011 TV-sports-style garden duel: big-head puffer captains hop, bump and puff a dandelion ball into each other's tulip goal in front of a packed show-stand crowd, best of 5, on one keyboard or against a CPU. |
| [Tint & Tilt](https://qflen.github.io/flash-arcade/tint-and-tilt/) | Puzzle | 2x pixel art in a night-time art-school storeroom: tilt the tray and every paint blob slides, and blobs that collide mix their colour, across 30 levels with pits, gates and mud. |
| [Ember Errand](https://qflen.github.io/flash-arcade/ember-errand/) | Puzzle | A snowy papercraft-and-felt diorama: cut red wool cords and shatter ice so the last warm paper ember rolls, swings and floats into 25 sleeping braziers. |
| [Thistlewick's Tower](https://qflen.github.io/flash-arcade/thistlewicks-tower/) | Puzzle | Pen, ink and watercolour on foxed paper: a clockmaker's apprentice escapes three rooms of her master's tower at midnight by searching, combining items and cracking his riddles. |
| [Lantern Watch](https://qflen.github.io/flash-arcade/lantern-watch/) | Strategy | Tower defense on a painted night-village map with carved wood and brass menus: hold back living ink from the Great Lantern with six upgradable lantern-towers over 3 maps and 20 waves. |
| [Bun Voyage](https://qflen.github.io/flash-arcade/bun-voyage/) | Strategy | Thin-ink restaurant illustration with paper tickets and steel appliances: run a red panda's bao food truck for 12 days, cooking orders before guests lose patience, then buy upgrades. |
| [Kettle Rattle](https://qflen.github.io/flash-arcade/kettle-rattle/) | Action | A ballpoint doodle in a maths exercise book: lean, hop and flip a stick figure's felt-tip kettle kart over endless hand-drawn tracks for distance, and ragdoll when you don't. |

## Timeline (UTC, 2026-12-12, original launch)

- **04:47:53** Kimon's go (the brief).
- **04:48:41** Task 0 (scaffold) thread created; qflen/flash-arcade#1 merged **04:56:51**.
- **~04:58** 9 threads created in parallel (8 games + portal).
- **06:12:30** last game (Ember Errand, qflen/flash-arcade#8) merged.

**Total wall-clock: about 84 minutes** from the Task 0 thread being created to the final game merge
(about 85 minutes from Kimon's go). This figure **excludes the launch-notes PR**
(qflen/flash-arcade#11, merged 06:26:04), which was opened after that, and everything after launch.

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

## Threads (launch)

- **9 threads ran in parallel**: 8 games + the portal.
- Plus **1 scaffold thread** before them and **1 final launch-notes thread** after: **11 threads in total**
  for the launch. The post-launch rounds added 20 more (see below).
- One coordinating Captain agent assigned the work, reviewed completion reports and merged every PR.

## Human interventions (launch)

- During the launch build Kimon sent **1 message** (the brief). No human sent a message into any
  build thread, so `humanInterventions` is 0 for every entry in `portal/build-log.json`.
- That is no longer the whole story: after launch Kimon sent five messages that redirected the art
  (a question about keeping the old style and a "yes" to a portal rework, two rounds of "AI slop"
  feedback, and an approval). They went to the Captain, not into build threads. The About page now
  logs them as three art-overhaul entries with 5 human interventions in total.
- Captain (agent) course-corrections to threads:
  - every game thread got **1 shared note** about the thumbnail title-state hook;
  - Volt & Moss got **1 more** (rebase, plus fixing a level 13 soft-lock);
  - Lantern Watch got **2 more** (rebases after sibling merges);
  - Ember Errand got **3 more** (rebases after sibling merges, and a CI failure).

## What broke (launch)

Drawn from every thread's completion report, the Captain's running notes, and the launch integration pass.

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

**Found in the launch integration pass**
- No integration bugs: on `main` at 394b871, `npm run check` passed (typecheck, build, thumbnails
  8/8, 58 Playwright tests), and the live site passed every check below.
- Thumbnail PNGs are not byte-for-byte reproducible: the same commit rendered locally and in the
  deploy produced different hashes for all 8, so each deploy changes every thumbnail's `?v=` cache-buster
  even when no title screen changed. Harmless, but the cache-busting is weaker than it looks.
- The About page's "total thread time" sums the per-thread times (6 h 22 min), which is overlapping
  parallel time, not elapsed time; the page now says so.

## Live verification at launch

- Latest "Deploy to GitHub Pages" run on `main` (48940311767, commit 394b871): **success**, and its
  log shows `[thumbnails] 8/8 rendered`.
- Playwright against https://qflen.github.io/flash-arcade/: portal returns 200 with all 8 cards, each
  with a real 480×320 rendered thumbnail (no fallback tile); clicking each card opens
  `/flash-arcade/<slug>/` and reaches its title state (`__arcade.getState().state === 'title'`);
  the About page lists every build-log entry; zero console errors, page errors or failed requests
  anywhere.

## Post-launch art overhaul

After launch, Kimon judged the art, and he was right. The games were rebuilt twice. Times are UTC
and come from thread creation times and GitHub PR open, merge and close times.

### Round 1: an older-looking portal (2026-12-12)

- **07:46** Kimon: *"did u make sure to keep the old style and make it clean?"* The Captain offered
  to rework the front page to feel more old-school; at **11:08** Kimon replied *"yes"*.
- **1 thread.** Created 11:08:15; qflen/flash-arcade#12 (dense square-tile grid) merged 11:38:22:
  **30 minutes**, including one Captain redo (the first pass was a single row of blurred square crops).

### Round 2: one shared art guide, rejected (2026-12-12)

- **12:29** Kimon: *"these look like ai slop games. please the friv aesthetic. look up the designs or
  skill if you need to. take as long as you need"*.
- **12:29:41** one thread starts on a shared Flash-era art guide plus a drawing kit (bubble lettering,
  round PLAY coin, sunburst skies, big cartoon eyes). The guide was ready at about 12:41.
- **12:41:22** 8 restyle threads start, one per game, all working from that guide and kit.
- **13:11:19, 13:11:48, 13:13:11** restyles merge for Thistlewick's Tower (qflen/flash-arcade#17),
  Volt & Moss (qflen/flash-arcade#15) and Puffball Pitch (qflen/flash-arcade#16), each about 30
  minutes after its thread started.
- **13:13** Kimon: *"i don't know if these are old but it still looks completely like ai slop. be
  more creative and attentive to detail. take reference images from old friv games"*. All work
  stopped. Kettle Rattle (qflen/flash-arcade#14), Bun Voyage (qflen/flash-arcade#18), Ember Errand
  (qflen/flash-arcade#19) and Tint & Tilt (qflen/flash-arcade#20) were never merged and were closed
  at 06:22 the next day. Lantern Watch's restyle was stopped before it opened a PR.
- **9 threads; about 44 minutes** from Kimon's message to the halt.

### Round 3: real references and one art bible per game (2026-12-12 → 2026-12-13)

- **13:14:18** one research thread starts. It built a study-only board of 81 real frames from about
  45 Friv-era games (kept out of the repo), one art bible per game in a deliberately different visual
  language, and three pilot mock-ups.
- **06:21 (next day)** Kimon approves the direction. The roughly 17 hours in between were mostly
  waiting overnight for that approval.
- **06:22:37** 8 rebuild threads start, one per game. The portal thread from round 2 reworks its
  held PR into a flat purple icon wall: qflen/flash-arcade#13 (opened 12:50:58 the day before)
  merged **06:39:27**.
- Rebuilds merged (thread created → PR merged):

  | Game | Look | PR | Merged | Minutes |
  | --- | --- | --- | --- | --- |
  | Tint & Tilt | 2x pixel art storeroom | #21 | 06:51:44 | 29 |
  | Kettle Rattle | ballpoint doodle in an exercise book | #24 | 07:01:01 | 38 |
  | Puffball Pitch | TV-sports bevels and big heads | #25 | 07:01:26 | 39 |
  | Volt & Moss | painted industrial diorama | #23 | 07:02:23 | 40 |
  | Thistlewick's Tower | pen, ink and watercolour | #26 | 07:05:32 | 43 |
  | Ember Errand | papercraft and felt | #22 | 07:08:07 | 46 |
  | Bun Voyage | thin-ink restaurant illustration | #27 | 07:20:28 | 58 |
  | Lantern Watch | painted night village, carved wood and brass | #28 | 07:25:09 | 63 |

- **9 threads** (research + 8 rebuilds), plus the round-2 portal thread finishing #13 (counted in round 2). About
  **63 minutes** from the rebuild threads starting to the last merge. Merges were serialized through
  the Captain, as at launch.

### Totals

- About **18 h 56 min** elapsed from Kimon's first "AI slop" message (12:29) to the last rebuild
  merge (07:25 the next day). Most of it was overnight waiting for approval, not agent work.
- **20 threads** after launch: 1 (round 1) + 9 (round 2) + 9 (round 3) + 1 integration thread
  (this one). The round-2 portal thread that finished #13 is counted once, in round 2. Together
  with the 11 launch threads that makes **31 threads**, all `anthropic/claude-opus-5-5`, coordinated
  by one Captain agent.

## What broke after launch

**The Captain's art direction**
- Round 2's single shared art guide and drawing kit made all eight games look the same: one bubble
  font, one round green PLAY coin, one sunburst sky, one big-eyed face template. That reads as modern
  mobile, not 2010 Flash, and it is exactly what Kimon called "AI slop". The Captain approved it,
  judging each restyle against our previous version instead of against real games from the era.
  Three of those restyles were merged and were live from about 13:11 on 12 Dec until the round-3
  rebuilds replaced them the next morning.
- The guide's own rules ("brightness above 55%, no gradients, no glow") pushed the games *away* from
  the period, where dark painted title screens, gradients and bevels were common. Its proposed light
  portal was the later clone-site look; the real portal at its peak was a flat purple wall.
- Round 1 also needed a Captain redo before it merged.

**Third-party reference images in PR bodies**
- **Five rebuild threads** embedded comparison sheets that included third-party reference frames in
  their PR bodies: Ember Errand (#22), Kettle Rattle (#24), Puffball Pitch (#25),
  Thistlewick's Tower (#26) and Tint & Tilt (#21). The round-3 brief had asked for comparison sheets
  in the PR, and the crew rule against reference images in PR bodies came only after several had been
  posted.
- Four were swapped for reference-free sheets within minutes of the rule. The fifth, #21, kept its
  reference sheet in the body until this pass replaced it on 2026-12-13.
- **All five uploads still exist at unlinked public `pr-assets` URLs.** They are no longer linked
  from any PR body, but anyone with a URL can still open them, and we cannot delete them from here.
- This pass checked all 152 images now embedded in the bodies of qflen/flash-arcade#12 through #28
  after #21's fix. None of them shows third-party frames.

**Performance and tests**
- Hand-drawn styles were expensive at first. Under 4× CPU throttling, Ember Errand's map went from
  17 to 100 ms per frame in round 2. Thistlewick's title fell to 24 fps in round 2 and to 16 fps in
  round 3 (a per-frame blur filter), and Bun Voyage fell to about 21 fps. Puffball Pitch also hit a
  blur-filter slowdown. All were fixed before merge by caching static layers and lettering as sprites.
- Rounded canvas corners broke the shared test helper's focus click at (1,1) (Puffball Pitch,
  round 2).
- The square icon wall cut lettering out of several title screens. Five games now carry a
  `thumbCrop` in `games.json`. Tint & Tilt's icon cut its logo to "TINT & TIL" until a follow-up
  moved its crop onto the whole logo; at 64 px the logo is still small.

**Scope creep in "art-only" rounds**
- Small gameplay-adjacent changes came along with the art: Bun Voyage gained replaying cleared stops
  and a new title flow, Puffball Pitch gained trophies, Kettle Rattle's results controls changed,
  Tint & Tilt's level select moves by a shelf, Ember Errand draws its world at 90% and gained a
  "Solution" replay, and level-select and menu hotspots moved in several games. Rules, levels and
  the existing tests did not change, and every test still passes.

**Still weak, by the threads' own accounts**
- In-play heroes are small in Volt & Moss (about 38 px), Ember Errand, Kettle Rattle and Puffball
  Pitch, so their character mostly sells on title and menu screens.
- Lantern Watch's maps are sparser and darker than its references. Tint & Tilt's boards are heavy on
  brown walls. Thistlewick's rooftop pose is stiff.
- The portal art bible's game-page frame and sponsor splash were not built.
- Everything is still procedural drawing by an AI. The research thread's own verdict: a human
  illustrator would still beat it on character appeal.

**Found in this pass**
- No integration bugs. On `main` at 7529475, `npm run check` passed: typecheck, build, thumbnails
  8/8, and 63 Playwright tests.
- The About page and `portal/build-log.json` covered only the launch build: 10 builds,
  "6 h 22 min total thread time" and "0 human interventions", with none of the 20 post-launch threads
  or Kimon's five follow-up messages. Fixed in a follow-up: the log now has one entry per art round
  (Kimon's words as the prompt, 2 + 1 + 2 interventions, wall-clock from GitHub), and the About page's
  "how the numbers are counted" note explains the round entries. The total (now 25 h 47 min, relabelled
  "total logged wall-clock") includes round 3's overnight wait, so it is not agent working time.
- No automated test covers any game's "More games" link; only this live pass checks them.
- Thumbnails are still not byte-for-byte reproducible. Rendered locally from 7529475, 7 of 8 hashes
  differ from the deployed ones (Tint & Tilt's pixel art is the only match).

## Live verification (after the overhaul)

- Latest "Deploy to GitHub Pages" run on `main` (49081685664, commit 7529475): **success**.
- Playwright against https://qflen.github.io/flash-arcade/ at 1280×800:
  - the portal returns 200 with all 8 icons, each a real 320×320 rendered thumbnail (no fallback
    tile);
  - clicking each icon opens `/flash-arcade/<slug>/` and reaches `__arcade.getState().state ===
    'title'`;
  - clicking each game's own "More games" control on its title screen returns to the portal, which
    then shows all 8 icons;
  - the About page lists all 10 build-log entries;
  - zero console errors, page errors or failed or 4xx/5xx requests on any page.
