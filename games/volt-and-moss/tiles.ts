import { workshop } from './art.ts';
import type { GameTiles } from '../../portal/catalog.ts';

export const controls: GameTiles['controls'] = {
  players: ['Volt', 'Moss'],
  up: 'Jump',
  down: 'Flip switch',
  move: 'Move',
};

const chapters = ['Switchyard', 'Turbine Hall', 'Greenhouse', 'Winding Room'];

const levelNames = [
  'First Light', 'Cross Feed', 'Hold Tight', 'Dead Lift', 'Ballast',
  'Catwalks', 'Night Train', 'Switchback', 'Slip Ring', 'Turbine Lock',
  'Bud Break', 'Cuttings', 'Seed Vault', 'Double Graft', 'Canopy',
  'Coil Bank', 'Hot Swap', 'Updraft', 'Split Phase', 'Daybreak',
];

export const tiles: GameTiles['tiles'] = [
  ...chapters.map((name, i) => ({ id: `chapter-${i + 1}`, label: `Chapter ${i + 1}: ${name}`, params: { chapter: String(i + 1) } })),
  ...levelNames.map((name, i) => ({ id: `level-${i + 1}`, label: `Level ${i + 1}: ${name}`, params: { level: String(i + 1) } })),
];

const skies = [
  ['#0d3a55', '#2a7f76', '#123243'],
  ['#1b3345', '#3f6270', '#16232f'],
  ['#1d5347', '#5f9466', '#2a4a34'],
  ['#3d1f2c', '#8b4a35', '#2a1725'],
];

function floor(a: ReturnType<typeof workshop>, chapter: number) {
  const y = 92;
  if (chapter === 1) {
    a.bridge(-6, y, 140, 34);
    a.fern(16, y + 2, 0.4, 0.5, ['#2f6b3a', '#4c9a3e', '#9cc85a'], null);
  } else if (chapter === 2) {
    a.B(-6, y, 140, 40, '#3a4d55', a.ink, 2);
    a.B(-6, y, 140, 10, '#8ea4a8', a.ink, 2);
    for (let i = 4; i < 132; i += 30) a.screw(i, y + 24, 0.7);
    a.L([-2, y + 11, 134, y + 11], '#5d757e', 2);
  } else if (chapter === 3) {
    a.B(-6, y, 140, 40, '#356057', a.ink, 2);
    a.B(-6, y, 140, 9, '#cd7f4a', a.ink, 2);
    for (let i = 4; i < 132; i += 26) a.L([i, y + 12, i, y + 36], '#22403c', 2);
    a.leaf(24, y + 2, 0.4, 0.4);
    a.leaf(96, y + 2, 0.36, -0.5);
  } else {
    a.B(-6, y, 140, 40, '#8e3f28', a.ink, 2);
    for (let i = y + 12; i < y + 40; i += 9) a.L([-4, i, 132, i], '#5c2a20', 2);
    a.B(-6, y, 140, 9, '#e2a45c', a.ink, 2);
    for (const u of [30, 96]) a.screw(u, y + 5, 0.7);
  }
}

export function drawTile(ctx: CanvasRenderingContext2D, id: string, size: number) {
  ctx.save();
  const art = workshop(ctx);
  const chapter = /^chapter-(\d)$/.exec(id);
  const level = tiles.find(tile => tile.id === id)?.params.level;
  const index = level ? Number(level) - 1 : chapter ? (Number(chapter[1]) - 1) * 5 : 0;
  const trim = Math.floor(index / 5);
  ctx.scale(size / 128, size / 128);
  ctx.beginPath();
  ctx.rect(0, 0, 128, 128);
  ctx.clip();
  const sky = skies[trim];
  art.B(0, 0, 128, 128, sky[0]);
  art.B(0, 46, 128, 82, sky[1]);
  art.B(0, 74, 128, 54, sky[2]);
  if (!chapter && !level) {
    art.B(0, 0, 128, 128, skies[0][0]);
    art.B(0, 34, 128, 94, skies[0][1]);
    art.B(0, 78, 128, 50, skies[0][2]);
    art.dot(98, 26, 26, '#f4f8cc');
    art.L('M-8 44Q64 -14 136 40', '#20403b', 4);
    art.wire('M-10 96Q64 122 138 56', 6, '#a63f1b', '#e0821f');
    art.coil(30, 108, 0.5);
    art.pot(104, 112, 0.42);
    art.volt(40, 100, 0.52, 0.08);
    art.moss(92, 106, 0.5, -0.08);
    art.B(0, 112, 128, 16, '#153f3c');
    art.B(0, 112, 128, 3, '#2f6b58');
    ctx.restore();
    return;
  }
  if (chapter) {
    const n = Number(chapter[1]);
    const mark = ['#ffd363', '#cfe3e6', '#d6f07c', '#ffb06a'][n - 1];
    if (n === 1) {
      art.B(14, 30, 26, 66, sky[2]);
      art.B(58, 16, 30, 80, sky[2]);
      art.L([14, 26, 40, 26], '#e2a273', 3);
      art.L([58, 12, 88, 12], '#e2a273', 3);
    } else if (n === 2) {
      art.dot(64, 58, 40, '#2b414c', art.ink, 3);
      for (let j = 0; j < 8; j++) {
        art.at(64, 58, 1, (j * Math.PI) / 4);
        art.P('M-6 8Q-8 26 10 32L-4 32Q-16 24 -12 7Z', '#557881', null, 0);
        art.end();
      }
      art.dot(64, 58, 12, '#8ea4a8', art.ink, 2);
    } else if (n === 3) {
      art.L('M12 96Q64 8 116 96', '#20403b', 5);
      art.L('M64 12V96', '#20403b', 4);
      art.L('M30 60Q64 30 98 60', '#20403b', 3);
      art.dot(38, 30, 20, '#f4f8cc');
    } else {
      art.B(24, 20, 80, 72, '#4a2320', art.ink, 3);
      for (let j = 0; j < 5; j++) art.E(64, 28 + j * 14, 40, 8, j % 2 ? '#a63f1b' : '#e0821f', art.ink, 2);
      art.bolt(64, 62, 1.4, '#ffd363');
    }
    floor(art, n);
    art.B(10, 8, 108, 20, '#12181c', art.ink, 2, 3);
    art.segment(`CH ${n}`, 64, 18, 11, mark);
    ctx.restore();
    return;
  }
  switch (index) {
    case 0: art.volt(50, 90, 0.5, 0.16); art.gem(96, 34, true, 1.1); break;
    case 1: art.moss(66, 92, 0.46, -0.14); art.gem(24, 44, false, 1); break;
    case 2: art.door(74, 96, false); art.brassleaf(28, 40, 1.3, '#c8f04f'); break;
    case 3: art.lift(76, 96); art.volt(48, 44, 0.3, 0.05); break;
    case 4: art.at(72, 92, 1.6, -0.08); art.crate(0, 0); art.end(); art.plate(28, 92, true); break;
    case 5: art.catwalk(-4, 74, 78, true); art.moss(76, 40, 0.4, 0.18); break;
    case 6: art.at(56, 96, 1.5, 0.16); art.knife(0, 0); art.end(); art.gem(96, 40, true, 1); break;
    case 7: art.at(76, 96, 1.5, 0.1); art.crate(0, 0); art.end(); art.volt(44, 58, 0.42, -0.18); break;
    case 8: art.wire('M-14 100Q70 132 138 20', 9, '#a63f1b', '#e0821f'); art.gem(88, 34, false, 1.1); break;
    case 9: art.lift(64, 98); art.at(64, 78, 1.3, 0.06); art.crate(0, 0); art.end(); break;
    case 10: art.spring(64, 96, true); art.at(64, 24, 0.9, -0.6, 0.9); art.volt(0, 0, 0.5, 0.05, 'jump'); art.end(); break;
    case 11: art.fern(28, 132, 0.72, 0.2); art.fungus(84, 66, 1, 0.24); break;
    case 12: art.pot(64, 66, 0.44); art.moss(64, 40, 0.4, -0.12); break;
    case 13: art.volt(50, 54, 0.4, -0.16, 'jump'); art.spring(66, 100, true); break;
    case 14: art.fern(6, 128, 0.7, 0.22); art.fern(120, 96, 0.6, -0.14); art.gem(64, 34, true, 1.1); break;
    case 15: art.coil(64, 30, 0.5); art.flash('M52 34L30 16L56 26L76 6L92 34'); break;
    case 16: art.crate(30, 88); art.crate(84, 88); art.crate(58, 44); art.plate(58, 96, true); break;
    case 17: art.moss(62, 46, 0.42, 0.2, 'jump'); art.lift(56, 112); break;
    case 18: art.gem(36, 40, true, 1.2); art.gem(88, 62, false, 1.2); break;
    case 19: art.door(34, 96, true); art.door(98, 96, false); art.glow(64, 40, 70, '#fffbc0'); break;
  }
  floor(art, trim);
  art.B(80, 78, 44, 30, art.ink, null, 0);
  art.segment(String(index + 1).padStart(2, '0'), 102, 93, 18);
  ctx.restore();
}
