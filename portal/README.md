# Portal

The arcade front page, published at the site root (`https://qflen.github.io/flash-arcade/`).

- `index.html`, `main.ts`, `style.css`: hash-routed single page. `#/` is the grid, `#/category/<id>`
  filters by category (`2-player`, `puzzle`, `strategy`, `action`), `#/about` is the About page.
- `data.ts`: reads `games.json` and `build-log.json` (bundled at build time) and the thumbnail manifest
  from `<meta name="arcade-thumbs">`.
- `plays.ts`: play counts and the chosen sort, stored in localStorage as `flash-arcade:portal`. A play is
  counted when a card is clicked (left or middle click).
- `tile.ts`: category icons and the generated fallback tile for games without a rendered thumbnail.
- `thumbnails.ts`: the thumbnail pipeline (see below).

## Thumbnails

Thumbnails are rendered, never drawn by hand, and never committed:

```sh
npm run build
npm run thumbnails          # every slug in games.json
node portal/thumbnails.ts _template   # or any slugs, e.g. the template
```

The script serves `dist/` under `/flash-arcade/`, opens each `/<slug>/` in headless Chromium with no
input, waits for the game's test hooks to report `state: 'title'`, screenshots the game canvas, fits it into
a 480x320 PNG at `dist/assets/thumbs/<slug>.png`, and lists the rendered slugs (with a content hash for cache
busting) in the `arcade-thumbs` meta tag of `dist/index.html`. CI and the Pages deploy run it after
`npm run build`, so every game that lands gets a current thumbnail with no work from its thread. A game that
fails to render (no canvas, blank canvas, HTTP error) is logged and gets the generated fallback tile; the
portal never requests an image that is not in the manifest, so there are no 404s.

## Tests

`tests/portal.spec.ts` (real data), `portal-grid.spec.ts`, `portal-about.spec.ts`,
`portal-thumbnails.spec.ts`; fixtures in `tests/portal-fixtures.ts` are injected through
`window.__ARCADE_PORTAL_FIXTURE__`.
