# Adding a game

Create `games/<lowercase-kebab-slug>/`. The folder name is the only slug.

- `manifest.ts`: default-export metadata only, no browser or asset imports.
- `client.ts`: export `mount` for the Canvas 2D client. Only the selected
  game's client loads. Each game owns its visuals and lobby.
- `sim/`: rules shared by the client and Worker, without DOM or Node APIs.

```ts
import type { GameManifest } from '../../net/protocol/manifest';

export default {
  title: 'Example',
  width: 960,
  height: 540,
  netcode: 'rollback',
} satisfies GameManifest;
```

```ts
import type { Mount } from '../../net/client/game';

export const mount: Mount = (canvas, game, launch) => {
  const ctx = canvas.getContext('2d')!;
  ctx.fillText(`${game.title}: ${launch.mode}`, 24, 32);
};
```

`netcode` is `authoritative` or `rollback`. Vite discovers manifests and
emits `/flash-arcade/games/<slug>/index.html` for direct visits on Pages.
Append `?mode=party`, `?mode=quickplay`, or `?mode=solo` to skip the title.
`?room=ABC234` yields `{ mode: 'join', room: 'ABC234' }`. Treat the room
value as untrusted. Use `import.meta.env.BASE_URL` for the portal link.

The Worker catalog is generated locally by `npm run generate` and never
committed. Do not edit a central registry or add game-specific HTML.

For online play, default-export `sim: Sim<State>` from `sim/index.ts` and
pass it to `connect({slug: game.slug, sim, launch, onStatus})`. Import `Sim`
from `../../net/protocol/game.ts` and `connect` from `../../net/client/index.ts`.
Call `session.input(bits)` on control changes, `session.sample()` to render
and `session.close()` when leaving. See the [integration guide](../net/README.md)
for simulation rules, lobbies and tests.

## Portal art and shortcuts

Add `games/<slug>/tiles.ts` with **20-30 content tiles**. Vite loads this module
separately from `client.ts`; keep it small and independent of the client,
simulation, network and audio. Import only your game's drawing code. With no
module the wall shows one plain title tile for the game. The wall is a dense
period grid judged at the same scale as the reference board, so a tile has to
read as one subject at 44 px. Export these named values:

```ts
import type { GameTiles } from '../../portal/catalog';

export const tiles: GameTiles['tiles'] = [
  { id: 'level-4', label: 'Level 4', params: { level: '4' } },
];

export const controls: GameTiles['controls'] = {
  players: ['First', 'Second'], up: 'Jump', down: 'Use', move: 'Run',
};

export function drawTile(ctx: CanvasRenderingContext2D, id: string, size: number) {
  if (id === 'main') drawPoster(ctx, size);
  else drawLevel(ctx, id, size);
}
```

Draw synchronously across the whole `size` × `size` canvas. `main` is
reserved for the title art, not an entry in `tiles`: the wall draws it at
*2×2 cells* (about 150-190 px), so compose it as a square poster, not as a
tile with a border around it. Other IDs are unique per game and are drawn at
one cell (44-96 px): one subject, flat period fills, no text smaller than a
single numeral. Vary palette and framing across the set — a wall of
near-identical crops reads as one game, not a portal. Supply only real
characters, levels, plots or arenas the player can open from `params`, not
mode buttons and never filler. `controls` is optional; it describes the
WASD / arrow-key diagram. Keep action names short.

Each shortcut links to the game with `params` as query parameters. Use
`new URLSearchParams(location.search)` at mount to read your own keys,
e.g. `level`, `arena` or `character`. Accept only supported values, enforce
unlock rules, and ignore client choices that don't apply to an online
match. `mode` and `room` belong to the portal, not `params`. A party URL
shows an invitation before mounting with `mode: 'join'`.
Use `acceptInvite: guest => guest.getByRole('button', { name: 'Join party' }).click()`
in the two-browser driver to exercise that step.
