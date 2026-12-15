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


const backgrounds = [
  ['#243b50', '#468379', '#092333'], ['#20466e', '#8ca5ac', '#192839'],
  ['#194636', '#dfd476', '#4e712b'], ['#44172b', '#cc6a27', '#48162b'],
];

export function drawTile(ctx: CanvasRenderingContext2D, id: string, size: number) {
  ctx.save();
  const art = workshop(ctx);
  const chapter = /^chapter-(\d)$/.exec(id);
  const level = tiles.find(tile => tile.id === id)?.params.level;
  if (chapter) {
    ctx.scale(size / 128, size / 128);
    art.B(0, 0, 128, 128, art.V(0, 128, backgrounds[Number(chapter[1]) - 1]));
    if (Number(chapter[1]) === 1) art.volt(50, 70, 0.5, 0.16);
    else if (Number(chapter[1]) === 2) art.coil(64, 34, 0.7);
    else if (Number(chapter[1]) === 3) art.fern(64, 130, 0.95, 0.1);
    else art.flash('M48 44L20 20L56 32L80 4L104 42');
    art.iron(0, 112, 128, 16);
    art.B(20, 90, 88, 20, art.V(90, 20, ['#d9b166', '#8a5f22']), art.ink, 2, 3);
    art.stamp(`CH ${['I', 'II', 'III', 'IV'][Number(chapter[1]) - 1]}`, 64, 100, 12, '#2a1a08');
  } else if (!level) art.icon(size);
  else {
    ctx.scale(size / 128, size / 128);
    const index = Number(level) - 1;
    art.B(0, 0, 128, 128, art.V(0, 128, backgrounds[Math.floor(index / 5)]));
    switch (index) {
      case 0: art.volt(52, 61, 0.46, 0.22); break;
      case 1: art.moss(71, 71, 0.44, -0.15); break;
      case 2: art.door(62, 114, false); break;
      case 3: art.lift(64, 94); art.volt(63, 64, 0.24); break;
      case 4: art.at(64, 96, 1.65, -0.1); art.crate(0, 0); art.end(); break;
      case 5: art.moss(63, 45, 0.34, 0.18); art.catwalk(3, 86, 122, true); break;
      case 6: art.at(51, 110, 1.82, 0.19); art.knife(0, 0); art.end(); art.gem(25, 32, true, 1.4); break;
      case 7: art.crate(84, 101); art.volt(45, 53, 0.4, -0.21); break;
      case 8: art.gem(52, 59, false, 3.1); art.wire('M-8 90Q82 148 135 18'); break;
      case 9: art.lift(67, 84); art.crate(65, 82); break;
      case 10: art.at(63, 87, 1.79); art.spring(0, 0, true); art.end(); break;
      case 11: art.fern(38, 146, 0.9, 0.24); art.fungus(61, 101, 1.08, 0.27); break;
      case 12: art.pot(63, 66, 0.41); art.moss(64, 50, 0.38, -0.14); break;
      case 13: art.volt(59, 52, 0.39, -0.2, 'jump'); art.spring(60, 112, true); break;
      case 14: art.fern(9, 133, 0.89, 0.22); art.fern(113, 106, 0.75, -0.14); art.gem(62, 54, true, 2.4); break;
      case 15: art.coil(62, 43, 0.57); art.flash('M45 39L19 16L52 28L78 3L98 38'); break;
      case 16: art.crate(34, 95); art.crate(80, 95); art.crate(60, 50); art.plate(58, 104); break;
      case 17: art.moss(61, 55, 0.4, 0.24, 'jump'); art.lift(49, 112); break;
      case 18: art.gem(34, 47, true, 2.2); art.gem(86, 65, false, 2.3); break;
      case 19: art.glow(65, 65, 95, '#fffbc0'); art.door(36, 101, true); art.door(103, 101, false); break;
    }
    art.iron(0, 112, 128, 16);
    art.B(78, 91, 50, 37, art.ink);
    art.segment(String(index + 1).padStart(2, '0'), 103, 108, 22);
  }
  ctx.restore();
}
