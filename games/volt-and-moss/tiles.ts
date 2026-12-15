import { workshop } from './art.ts';

export const controls = {
  players: ['Volt', 'Moss'] as [string, string],
  up: 'Jump',
  down: 'Flip switch',
  move: 'Move',
};

export const tiles = ['First Light', 'Cross Feed', 'Hold Tight', 'Dead Lift', 'Ballast'].map((name, i) => ({
  id: `level-${i + 1}`, label: `Level ${i + 1}: ${name}`, params: { level: String(i + 1) },
}));

export function drawTile(ctx: CanvasRenderingContext2D, id: string, size: number) {
  ctx.save();
  const art = workshop(ctx);
  const level = tiles.findIndex(tile => tile.id === id);
  if (level < 0) art.icon(size);
  else {
    ctx.scale(size / 128, size / 128);
    art.B(0, 0, 128, 128, art.V(0, 128, ['#243b50', '#468379', '#092333']));
    switch (level) {
      case 0: art.volt(52, 61, 0.46, 0.22); break;
      case 1: art.moss(71, 71, 0.44, -0.15); break;
      case 2: art.door(62, 114, false); break;
      case 3: art.lift(64, 94); art.volt(63, 64, 0.24); break;
      case 4: art.at(64, 96, 1.65, -0.1); art.crate(0, 0); art.end(); break;
    }
    art.iron(0, 112, 128, 16);
    art.B(78, 91, 50, 37, art.ink);
    art.segment(`0${level + 1}`, 103, 108, 22);
  }
  ctx.restore();
}
