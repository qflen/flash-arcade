import { workshop, type Art } from './art.ts';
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

function field(a: Art, top: string, bottom?: string) {
  a.B(0, 0, 128, 128, bottom ? a.V(0, 128, [top, bottom]) : top);
}

function rays(a: Art, x: number, y: number, n: number, r0: number, r1: number, colour: string, turn = 0) {
  for (let i = 0; i < n; i++) {
    const th = turn + (i * Math.PI * 2) / n;
    a.poly([x + Math.cos(th) * r0, y + Math.sin(th) * r0, x + Math.cos(th + 0.17) * r1, y + Math.sin(th + 0.17) * r1,
      x + Math.cos(th - 0.17) * r1, y + Math.sin(th - 0.17) * r1], colour);
  }
}

function rotor(a: Art, x: number, y: number, r: number, blade: string, hub: string) {
  a.dot(x, y, r, '#22303a');
  for (let i = 0; i < 10; i++) {
    a.at(x, y, 1, (i * Math.PI) / 5);
    a.P(`M-${r * 0.16} ${r * 0.26}Q-${r * 0.2} ${r * 0.72} ${r * 0.3} ${r * 0.94}L-${r * 0.12} ${r * 0.96}Q-${r * 0.42} ${r * 0.76} -${r * 0.36} ${r * 0.24}Z`, blade);
    a.end();
  }
  a.dot(x, y, r * 0.3, hub, '#131d24', 2.5);
  a.dot(x, y, r * 0.1, '#a4b3b4');
}

function coils(a: Art, x: number, y: number, s: number) {
  a.at(x, y, s);
  for (let j = 0; j < 6; j++) {
    a.E(0, j * 17, 56, 8, j % 2 ? '#d4803a' : '#a04a22', '#33170f', 2.5);
    a.L([-54, j * 17 - 3, 54, j * 17 - 3], '#ffc079', 1.2);
  }
  a.end();
}

export function drawTile(ctx: CanvasRenderingContext2D, id: string, size: number) {
  ctx.save();
  const a = workshop(ctx);
  ctx.scale(size / 128, size / 128);
  ctx.beginPath();
  ctx.rect(0, 0, 128, 128);
  ctx.clip();
  const index = Number(/^level-(\d+)$/.exec(id)?.[1] ?? 0) - 1;
  const chapter = Number(/^chapter-(\d)$/.exec(id)?.[1] ?? 0);
  if (chapter === 1) {
    field(a, '#6b3216', '#c0702c');
    rays(a, 64, 64, 14, 20, 78, '#8a4520', 0.14);
    a.dot(64, 64, 36, '#1d1210', null, 0);
    a.bolt(64, 64, 3.1, '#ffd34d');
  } else if (chapter === 2) {
    field(a, '#1b2c38', '#47687a');
    rotor(a, 64, 62, 62, '#5f7d8a', '#2a3a45');
  } else if (chapter === 3) {
    field(a, '#12361f', '#3f8a38');
    a.leaf(112, 18, 2.2, 0.55, ['#2f7a2c', '#8fc93a', '#d8f06a']);
    a.at(64, 116, 1.1);
    a.moss(0, 0, 1, 0);
    a.end();
  } else if (chapter === 4) {
    field(a, '#4a1c10', '#a3542a');
    a.B(14, 22, 100, 78, '#b8bfae', '#171f22', 4);
    a.B(20, 28, 88, 66, '#5d6b6d', '#171f22', 2);
    a.key(45, 46, 34, 22, '', false);
    a.key(83, 46, 34, 22, '', true);
    a.key(45, 76, 34, 22, '', false);
    a.key(83, 76, 34, 22, '', false);
    a.wire('M20 110Q64 96 108 110', 6, '#5d4b41', '#d6a664');
  } else if (index === 0) {
    field(a, '#7a3a12', '#f0b25a');
    rays(a, 64, 64, 12, 26, 86, '#c47a2e', 0.2);
    a.at(64, 96, 1.42, 0.02);
    a.volt(0, 0, 1, 0.02);
    a.end();
  } else if (index === 1) {
    field(a, '#3a6b16', '#a6d94e');
    a.leaf(108, 12, 0.9, 2.1);
    a.at(62, 94, 1.4, -0.03);
    a.moss(0, 0, 1, -0.02);
    a.end();
  } else if (index === 2) {
    field(a, '#0d3a44', '#2f9a84');
    a.dot(64, 60, 30, '#d9ff7a3a');
    a.at(64, 116, 2.3);
    a.door(0, 0, false);
    a.end();
  } else if (index === 3) {
    field(a, '#232a2f', '#5a6a63');
    a.at(64, 92, 2.4);
    a.lift(0, 0);
    a.end();
    a.at(64, 44, 0.9);
    a.crate(0, 0);
    a.end();
  } else if (index === 4) {
    field(a, '#7a5a1c', '#d8a63c');
    a.at(64, 104, 2.3);
    a.crate(0, 0);
    a.end();
  } else if (index === 5) {
    field(a, '#12333c', '#276870');
    a.at(64, 96, 1, -0.1);
    a.catwalk(-48, 0, 128, true);
    a.catwalk(-48, 26, 128, true);
    a.end();
    a.at(96, 104, 1.35, 0.14);
    a.moss(0, 0, 1, 0.05);
    a.end();
  } else if (index === 6) {
    field(a, '#2a1636', '#6b2f7a');
    a.at(66, 104, 2.3);
    a.knife(0, 0, true);
    a.end();
  } else if (index === 7) {
    field(a, '#3d2317', '#96522c');
    a.at(52, 118, 1.9);
    a.crate(0, 0);
    a.end();
    a.at(98, 92, 1.45);
    a.crate(0, 0);
    a.end();
  } else if (index === 8) {
    field(a, '#0d1a3c', '#20518f');
    a.wire('M-12 124Q64 -6 140 88', 5, '#a63f1b', '#e0821f');
    a.gem(64, 62, true, 4.2);
  } else if (index === 9) {
    field(a, '#1a262d', '#4d6b78');
    rotor(a, 64, 64, 46, '#6b8794', '#2a3a45');
    a.B(48, 58, 32, 30, '#d9a94a', '#3a2a16', 3, 4);
    a.L([58, 58, 58, 44, 70, 44, 70, 58], '#3a2a16', 6);
    a.L([58, 58, 58, 44, 70, 44, 70, 58], '#d9a94a', 3);
    a.dot(64, 72, 4, '#3a2a16');
  } else if (index === 10) {
    field(a, '#22400f', '#7ec23c');
    a.spring(64, 116, true);
    a.at(64, 58, 1.25, -0.62, 1.25);
    a.volt(0, 0, 1, 0.04, 'jump');
    a.end();
  } else if (index === 11) {
    field(a, '#12311c', '#3f7a2a');
    a.fern(14, 136, 1.15, 0.1);
    a.at(76, 128, 1.55);
    a.fungus(0, 0, 1, 0.1);
    a.end();
  } else if (index === 12) {
    field(a, '#54261a', '#b8653a');
    a.at(64, 92, 1.55);
    a.pot(0, 0, 1);
    a.end();
    a.at(64, 76, 1.15, -0.06);
    a.moss(0, 0, 1, -0.04);
    a.end();
  } else if (index === 13) {
    field(a, '#1c2d0c', '#78b02e');
    a.wire('M-14 96Q64 58 142 100', 8, '#5d4b41', '#d6a664');
    a.B(52, 74, 24, 20, '#c9812f', '#4a2320', 3);
    a.dot(64, 84, 5, '#ffd873');
    a.gem(50, 62, true, 2.1);
    a.gem(80, 52, true, 2.1, false);
  } else if (index === 14) {
    field(a, '#0e2a1c', '#2c6b46');
    a.poly([0, 0, 128, 0, 128, 20, 96, 30, 64, 22, 30, 34, 0, 26], '#123a22', '#0a2417', 3);
    a.leaf(28, 6, 1.7, 2.6, ['#123a22', '#1f5c34', '#2f7a3a']);
    a.leaf(104, 4, 1.6, 3.4, ['#123a22', '#1f5c34', '#2f7a3a']);
    a.at(-18, 128, 1.5);
    a.trench(0, 0, 58, false);
    a.end();
    a.at(120, 128, 1.5);
    a.trench(0, 0, 58, false);
    a.end();
    a.at(70, 78, 0.45);
    a.volt(0, 0, 1, 0.05, 'jump');
    a.end();
  } else if (index === 15) {
    field(a, '#3a1712', '#8f4324');
    coils(a, 64, 30, 1.05);
    a.bolt(64, 70, 1.7, '#ffd34d');
  } else if (index === 16) {
    field(a, '#4a0e22', '#a62450');
    rays(a, 64, 64, 12, 26, 80, '#c9315c', 0.2);
    a.at(64, 74, 1.5, 0.16);
    a.moss(0, 0, 1, 0.08);
    a.end();
  } else if (index === 17) {
    field(a, '#0f1a3e', '#2b4b96');
    a.L([-10, 116, 54, 38, 100, 84, 140, 12], '#8fb6ff2e', 26);
    a.gem(46, 84, true, 3);
    a.gem(86, 54, false, 3);
  } else if (index === 18) {
    field(a, '#241436', '#5e3480');
    a.at(44, 126, 1.28);
    a.door(0, 0, true);
    a.end();
    a.at(86, 126, 1.28);
    a.door(0, 0, false);
    a.end();
  } else if (index === 19) {
    field(a, '#8a4412', '#ffc167');
    a.dot(64, 74, 46, '#fff3bb');
    a.at(44, 126, 1.02);
    a.door(0, 0, true);
    a.end();
    a.at(86, 126, 1.02);
    a.door(0, 0, false);
    a.end();
  } else {
    a.icon(128);
  }
  ctx.restore();
}
