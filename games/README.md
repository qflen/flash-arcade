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
