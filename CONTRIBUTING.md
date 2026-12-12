# Contributing

## Layout

```
portal/            arcade front page (dist/index.html), games.json, build-log.json
games/<slug>/      one self-contained game each (dist/<slug>/index.html), see games/README.md
shared/            input, audio, save/load, loop, test harness, shared types
tests/             Playwright: portal.spec.ts, portal-data.spec.ts, <slug>.spec.ts, helpers.ts
```

Lanes: a game thread edits only `games/<slug>/`, `tests/<slug>.spec.ts`, and its own entries in
the two JSON files below. `shared/`, configs and workflows change only through the Captain.

## `portal/games.json`

An array; one object per playable game. The portal reads it at build time.

| Field | Type | Notes |
| --- | --- | --- |
| `slug` | string | Folder name under `games/` and URL path (`/flash-arcade/<slug>/`). Lowercase kebab-case. |
| `title` | string | Display name. |
| `category` | `"2 Player"` \| `"Puzzle"` \| `"Strategy"` \| `"Action"` | Exactly one of these. |
| `description` | string | One or two sentences for the game card. |
| `players` | integer ≥ 1 | Number of players (2 for one-keyboard duels/co-op). |

```json
{
  "slug": "volt-and-moss",
  "title": "Volt & Moss",
  "category": "2 Player",
  "description": "Two friends, one keyboard: guide Volt over live wires and Moss through thorns to their exits.",
  "players": 2
}
```

## `portal/build-log.json`

An array; one object per game, shown on the portal's About page. The portal itself also has an
entry with slug `"portal"`, and the Task 0 scaffold one with slug `"scaffold"` (neither has a
`games.json` entry).

| Field | Type | Notes |
| --- | --- | --- |
| `slug` | string | Same slug as in `games.json`. |
| `title` | string | Game title. |
| `prompt` | string | The task prompt the thread was given, verbatim. |
| `wallClockMinutes` | number ≥ 0 | Minutes from thread creation to PR merge. |
| `humanInterventions` | integer ≥ 0 | Times a human had to step in. |
| `model` | string | Model that built it, e.g. `"anthropic/claude-opus-5-5"`. |
| `prUrl` | string | `https://github.com/qflen/flash-arcade/pull/<n>`. |

```json
{
  "slug": "volt-and-moss",
  "title": "Volt & Moss",
  "prompt": "Two-player co-op platformer on one keyboard ...",
  "wallClockMinutes": 95,
  "humanInterventions": 0,
  "model": "anthropic/claude-opus-5-5",
  "prUrl": "https://github.com/qflen/flash-arcade/pull/12"
}
```

Both files are type-checked against `shared/types.ts` and validated by
`tests/portal-data.spec.ts` (unique slugs, valid category, every `games.json` slug has a
`games/<slug>/index.html`).

**Merge conflicts in these files:** rebase on `main` and keep every entry from both sides; the
order does not matter. Keep the files as valid JSON arrays (watch the commas).

## Checks

CI runs on every pull request: `npm ci`, `npm run typecheck`, `npm run build`, Playwright
(Chromium) against the built site, and uploads `screenshots/` as an artifact. Between build and
tests, `npm run thumbnails` opens every `games.json` slug in headless Chromium and saves its
title screen as `dist/assets/thumbs/<slug>.png` for the portal (the deploy workflow does the same);
games need no extra work for this beyond showing their title screen on load. The portal shows square
icons cropped from the centre square of the title screen, so keep the hero and title there (or set an
optional `thumbCrop` in your games.json entry; see portal/README.md). Run the same
locally with `npm run check`. Pushes to `main` deploy `dist/` to GitHub Pages.
