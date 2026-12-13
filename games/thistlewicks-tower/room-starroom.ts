import type { RoomDef, RoomState } from './types';
import { INK, LAMP, NIGHT, type Pt, RUST, SEPIA, SHEET, VERD, ellipsePath, hatch, inkCircle, inkLine, inkPoly, pathOf, rectPts, rgba, rng, sprite, wash } from './ink';
import { nibText, nibWidth, pencil, typeText } from './letters';
import { Persp, clockFace, clockHands, drawShell, inked, lampPool, noteCard, roomCanvas, shade } from './room-kit';

export const WALL_HOURS = [2, 7, 4, 9];
const ROPES = ['red', 'green', 'blue'] as const;
const ROPE_COLORS: Record<(typeof ROPES)[number], string> = { red: '#b03a2a', green: '#4f8a46', blue: '#3f5f9a' };
const RIGHT_ROPE = 'green';
const P = new Persp(214, 118, 690, 368, 452, 250, 2.1);
const BRASS = '#c9a04a';

const HATCH: Pt[] = [P.ceil(0.36, 0.06), P.ceil(0.64, 0.06), P.ceil(0.64, 0.34), P.ceil(0.36, 0.34)];
const WIN = { cx: 614, cy: 196, r: 50 };
const CLOCKS = [0, 1, 2, 3].map((i): Pt => [254 + i * 46, 178]);
const DESK = { x0: 60, x1: 330, top: 338 };
const BOX = { x: 156, y: 298, w: 90, h: 40 };
const DRAWERS = { x0: 590, x1: 684, top: 262, base: 372 };
const PLAQUE = [P.right(0.08, 0.06), P.right(0.42, 0.06), P.right(0.42, 0.2), P.right(0.08, 0.2)];
const ropeX = (i: number) => 774 + i * 50;
const ROPE_TOP = 64;
const ROPE_END = 360;

function bbox(pts: Pt[], pad = 0): { x: number; y: number; w: number; h: number } {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x = Math.min(...xs) - pad, y = Math.min(...ys) - pad;
  return { x: Math.round(x), y: Math.round(y), w: Math.round(Math.max(...xs) + pad - x), h: Math.round(Math.max(...ys) + pad - y) };
}

const L = (g: CanvasRenderingContext2D, pts: Pt[], w = 1.6, seed = 1, color?: string) => inkLine(g, pts, { w, seed, taper: 0.15, color });

function star(g: CanvasRenderingContext2D, x: number, y: number, r: number, seed: number, color = INK): void {
  L(g, [[x - r, y], [x + r, y]], Math.max(0.5, r * 0.18), seed, color);
  L(g, [[x, y - r], [x, y + r]], Math.max(0.5, r * 0.18), seed + 1, color);
}

let bg: HTMLCanvasElement | null = null;

function background(): HTMLCanvasElement {
  bg ??= roomCanvas(31, (g) => {
    drawShell(g, P, { back: '#8a8f86', side: '#7c8278', floor: SEPIA, ceil: '#6a5a48', walls: 'stone', seed: 32, beams: false });
    lampPool(g, 108, 300, 220, 0.42);
    // rafters of the tower roof and the roof hatch in the ceiling
    for (const u of [-0.1, 0.18, 0.82, 1.1]) {
      const a = P.ceil(u, 0), b = P.ceil(u, 1);
      L(g, [a, b], 3 + Math.abs(u - 0.5) * 3, 40 + u * 10);
      L(g, [[a[0] + 6, a[1]], [b[0] + 12, b[1]]], 1, 41 + u * 10);
    }
    for (const d of [0.25, 0.6, 0.95]) L(g, [P.ceil(-0.3, d), P.ceil(1.3, d)], 2.2, 45 + d * 10);
    inked(g, HATCH, '#6a4024', { alpha: 0.85, seed: 50, w: 2.2 });
    shade(g, HATCH, { angle: 0.1, spacing: 4, w: 0.6, seed: 51 });
    for (const u of [0.45, 0.55]) L(g, [P.ceil(u, 0.08), P.ceil(u, 0.32)], 0.8, 52 + u * 10);
    // bolts with cords running to the pulleys by the ropes
    for (let i = 0; i < 3; i++) {
      const b = P.ceil(0.4 + i * 0.1, 0.3);
      inkCircle(g, b[0], b[1] + 4, 3.4, { w: 1.2, seed: 54 + i });
      L(g, [[b[0], b[1] + 6], [ropeX(i) - 10, ROPE_TOP - 6 + i * 2], [ropeX(i), ROPE_TOP]], 0.8, 57 + i, rgba(INK, 0.8));
      inkCircle(g, ropeX(i), ROPE_TOP, 5, { w: 1.2, seed: 60 + i });
    }

    // star charts pinned all over the back wall, with pencil sums
    {
      const r = rng(70);
      const charts: Array<[number, number, number, number, number]> = [[440, 132, 80, 62, -0.04], [530, 270, 52, 44, 0.06], [236, 230, 70, 54, 0.03]];
      charts.forEach(([x, y, w, h, rot], i) => {
        noteCard(g, x, y, w, h, rot, 71 + i, i === 1 ? '' : RUST);
        g.save();
        g.translate(x, y);
        g.rotate(rot);
        let px = 8 + r() * 10, py = 10 + r() * 10;
        for (let k = 0; k < 6; k++) {
          const nx = 8 + r() * (w - 16), ny = 8 + r() * (h - 16);
          pencil(g, [[px, py], [nx, ny]], 80 + i * 10 + k, 0.6);
          star(g, nx, ny, 2.2, 90 + i * 10 + k);
          px = nx;
          py = ny;
        }
        g.restore();
      });
      typeText(g, '2+7+4+9=22', 452, 214, { size: 8, seed: 99, color: '#5a5048' });
    }

    // the four little clocks on a board
    {
      const bd: Pt[] = [[230, 150], [438, 152], [436, 206], [232, 204]];
      inked(g, bd, '#6a4024', { alpha: 0.8, seed: 100, w: 1.8 });
      CLOCKS.forEach(([x, y], i) => {
        clockFace(g, x, y, 17, { seed: 101 + i * 7, rim: BRASS });
        clockHands(g, x, y, 17, WALL_HOURS[i], 0, 102 + i * 7);
      });
      typeText(g, 'L', 236, 216, { size: 9, seed: 110, color: '#5a5048' });
      pencil(g, [[246, 213], [420, 213]], 111, 0.8);
      L(g, [[414, 209], [422, 213], [414, 217]], 0.8, 112, rgba(INK, 0.6));
    }

    // the round window: Lowmarsh far below
    {
      const { cx, cy, r } = WIN;
      const glass = ellipsePath(cx, cy, r, r);
      wash(g, glass, NIGHT, { alpha: 0.7, seed: 120, gran: 0.4, dx: 0, dy: 0 });
      g.save();
      g.clip(glass);
      const rr = rng(121);
      for (let i = 0; i < 9; i++) star(g, cx - r + rr() * 2 * r, cy - r + rr() * r, 2, 122 + i, rgba(SHEET, 0.9));
      let x = cx - r;
      while (x < cx + r) {
        const w = 8 + rr() * 10, h = 10 + rr() * 22;
        wash(g, pathOf([[x, cy + r], [x, cy + r - h], [x + w / 2, cy + r - h - 6], [x + w, cy + r - h], [x + w, cy + r]]), '#3a4656', { alpha: 0.8, seed: 130 + x, gran: 0, edge: 0 });
        if (rr() < 0.5) {
          g.fillStyle = rgba(LAMP, 0.85);
          g.fillRect(x + w / 2 - 1, cy + r - h + 4, 2, 3);
        }
        x += w;
      }
      g.restore();
      inkCircle(g, cx, cy, r, { w: 2, seed: 140 });
      inkCircle(g, cx, cy, r + 9, { w: 2.6, seed: 141 });
      wash(g, (() => { const p = new Path2D(); p.arc(cx, cy, r + 9, 0, 7); p.arc(cx, cy, r, 0, 7, true); return p; })(), '#6a4024', { alpha: 0.75, seed: 142, gran: 0.2 });
      L(g, [[cx - r, cy], [cx + r, cy]], 2.2, 143);
      L(g, [[cx, cy - r], [cx, cy + r]], 2.2, 144);
    }

    // the chest of drawers, one drawer ajar
    {
      const { x0, x1, top, base } = DRAWERS;
      const body: Pt[] = [[x0, top], [x1, top], [x1, base], [x0, base]];
      inked(g, body, '#7a4a2a', { alpha: 0.78, seed: 150, w: 2 });
      shade(g, [[x1 - 16, top], [x1, top], [x1, base], [x1 - 16, base]], { angle: 1.2, spacing: 3.5, w: 0.6, seed: 151 });
      for (let i = 0; i < 3; i++) {
        const y = top + 10 + i * 32;
        inkPoly(g, rectPts(x0 + 8, y, x1 - x0 - 16, 26), { w: 1.2, seed: 152 + i });
        inkCircle(g, (x0 + x1) / 2, y + 13, 3, { w: 1, seed: 155 + i });
      }
      L(g, [[x0 - 6, top], [x1 + 6, top]], 3, 158);
      // socks hanging out of the top drawer
      L(g, [[x0 + 30, top + 34], [x0 + 32, top + 46], [x0 + 38, top + 50]], 3.4, 159, RUST);
      // a spare pair of spectacles on top and a candle
      inkCircle(g, x0 + 22, top - 5, 5, { w: 1, seed: 160, sy: 0.5 });
      inkCircle(g, x0 + 36, top - 5, 5, { w: 1, seed: 161, sy: 0.5 });
      L(g, [[x0 + 27, top - 5], [x0 + 31, top - 5]], 0.8, 162);
    }

    // the brass plaque on the right wall
    {
      inked(g, PLAQUE, BRASS, { alpha: 0.8, seed: 170, w: 1.6 });
      const c = P.right(0.25, 0.13);
      typeText(g, 'MIND ITS', c[0] - 22, c[1] - 1, { size: 9, seed: 171 });
      typeText(g, 'COLOUR', c[0] - 20, c[1] + 10, { size: 9, seed: 172 });
    }

    // the desk of star charts with its lamp
    {
      const { x0, x1, top } = DESK;
      const tp: Pt[] = [[x0 + 8, top], [x1 - 4, top], [x1 + 8, top + 18], [x0 - 4, top + 18]];
      inked(g, tp, '#6a4024', { alpha: 0.82, seed: 180, w: 2 });
      const fr: Pt[] = [[x0 - 4, top + 18], [x1 + 8, top + 18], [x1 + 8, top + 36], [x0 - 4, top + 36]];
      inked(g, fr, '#5a3420', { alpha: 0.85, seed: 181, w: 1.6 });
      for (const lx of [x0 + 6, x1 - 2]) inked(g, [[lx - 5, top + 36], [lx + 5, top + 36], [lx + 4, top + 110], [lx - 4, top + 110]], '#5a3420', { alpha: 0.85, seed: 182 + lx, w: 1.4, open: true });
      // a chart spread out, curling
      g.save();
      g.translate(x0 + 200, top + 2);
      g.rotate(0.05);
      g.fillStyle = SHEET;
      g.fill(pathOf([[0, 0], [60, -2], [64, 14], [-4, 16]]));
      inkPoly(g, [[0, 0], [60, -2], [64, 14], [-4, 16]], { w: 0.8, seed: 183 });
      for (let i = 0; i < 5; i++) star(g, 8 + i * 12, 5 + (i % 2) * 5, 1.6, 184 + i);
      g.restore();
      // desk lamp
      const lx = 96;
      L(g, [[lx, top], [lx + 4, top - 44], [lx + 22, top - 60]], 2.4, 190, BRASS);
      inked(g, [[lx + 8, top - 62], [lx + 36, top - 70], [lx + 40, top - 52], [lx + 14, top - 46]], VERD, { alpha: 0.8, seed: 191, w: 1.4 });
      inked(g, [[lx - 12, top], [lx + 12, top], [lx + 8, top - 6], [lx - 8, top - 6]], BRASS, { alpha: 0.85, seed: 192, w: 1.2 });
    }

    // pencil on the floorboards: the master's own height, and his scribbled moon phases
    for (let i = 0; i < 5; i++) {
      const [x, y] = P.back(0.06 + i * 0.05, 0.08);
      inkCircle(g, x, y, 5, { w: 0.8, seed: 200 + i, color: rgba(INK, 0.6) });
      g.fillStyle = rgba(INK, 0.55);
      g.beginPath();
      g.arc(x, y, 5, Math.PI / 2, -Math.PI / 2, i < 2);
      g.ellipse(x, y, Math.abs(5 - i * 2.5), 5, 0, -Math.PI / 2, Math.PI / 2, i >= 2);
      g.fill();
    }
  });
  return bg;
}

function wheels(s: RoomState): number[] {
  return s.nums.box;
}

function telescope(g: CanvasRenderingContext2D, s: RoomState): void {
  sprite(g, 'sr-scope-' + (s.flags.lens ? 1 : 0), 0, 0, [370, 170, 230, 280], (c) => {
    const hub: Pt = [486, 318];
    for (const [x2, y2, w] of [[420, 440, 2.6], [556, 440, 3], [494, 450, 2.4]] as Array<[number, number, number]>) inkLine(c, [hub, [x2, y2]], { w, taper: 0.05, seed: 300 + x2 });
    c.save();
    c.translate(486, 300);
    c.rotate(-0.5);
    const tube: Pt[] = [[-96, -12], [96, -17], [96, 17], [-96, 12]];
    inked(c, tube, BRASS, { alpha: 0.75, seed: 310, w: 2 });
    shade(c, [[-96, 4], [96, 6], [96, 17], [-96, 12]], { angle: 0.2, spacing: 3.5, w: 0.6, seed: 311 });
    const obj: Pt[] = [[96, -22], [128, -24], [128, 24], [96, 22]];
    inked(c, obj, BRASS, { alpha: 0.8, seed: 312, w: 2 });
    wash(c, ellipsePath(128, 0, 6, 22), VERD, { alpha: 0.8, seed: 313 });
    inkCircle(c, 128, 0, 6, { w: 1.4, seed: 314, sy: 3.6 });
    const eye: Pt[] = [[-124, -8], [-96, -8], [-96, 8], [-124, 8]];
    inked(c, eye, BRASS, { alpha: 0.85, seed: 315, w: 1.6 });
    wash(c, ellipsePath(-124, 0, 3, 7), s.flags.lens ? '#c9dde0' : INK, { alpha: 0.9, seed: 316, gran: 0 });
    for (const x of [-40, 40]) inkLine(c, [[x, -15], [x, 15]], { w: 2.2, seed: 317 + x });
    c.restore();
    inkCircle(c, hub[0], hub[1], 7, { w: 1.6, seed: 320 });
  });
}

export const starroom: RoomDef = {
  id: 'starroom',
  name: 'The Star Room',
  intro:
    'The top of the tower: Master Odo\'s star room. A brass telescope, a desk of charts, a hatch in the ceiling with cords running to three coloured ropes.\n\n' +
    'Beyond that hatch is the roof, and the end of the master\'s game.',
  outro: '',
  views: {
    main: [
      { id: 'window', ...bbox([[WIN.cx - WIN.r - 10, WIN.cy - WIN.r - 10], [WIN.cx + WIN.r + 10, WIN.cy + WIN.r + 10]]), label: 'Round window' },
      { id: 'hatch', ...bbox(HATCH, 6), label: 'Roof hatch' },
      { id: 'clocks', x: 226, y: 146, w: 216, h: 62, label: 'Four little clocks' },
      { id: 'desk', x: DESK.x0 - 8, y: DESK.top - 70, w: DESK.x1 - DESK.x0 + 20, h: 180, label: 'Desk of star charts' },
      { id: 'box', x: BOX.x - 8, y: BOX.y - 14, w: BOX.w + 16, h: BOX.h + 16, label: 'Brass puzzle box' },
      { id: 'telescope', x: 372, y: 210, w: 192, h: 240, label: 'Telescope' },
      { id: 'drawers', x: DRAWERS.x0 - 6, y: DRAWERS.top - 12, w: DRAWERS.x1 - DRAWERS.x0 + 12, h: DRAWERS.base - DRAWERS.top + 14, label: 'Chest of drawers' },
      { id: 'plaque', ...bbox(PLAQUE, 6), label: 'Brass plaque' },
      ...ROPES.map((c, i) => ({ id: 'rope-' + c, x: ropeX(i) - 18, y: ROPE_TOP + 40, w: 36, h: ROPE_END - ROPE_TOP, label: c[0].toUpperCase() + c.slice(1) + ' rope' })),
    ],
    clockwall: [],
    boxlock: [0, 1, 2, 3].map((i) => ({ id: 'wheel' + i, x: 252 + i * 120, y: 120, w: 96, h: 170, label: 'Turn wheel ' + (i + 1) })),
    scope: [],
  },
  initial: () => ({ flags: {}, nums: { box: [0, 0, 0, 0], pulled: [-1] } }),
  interact(a, id, item) {
    const s = a.s;
    switch (id) {
      case 'window':
        if (item) return false;
        a.say('Stars over the rooftops of Lowmarsh. Too far to make anything out with the naked eye.');
        return true;
      case 'hatch':
        if (item) return false;
        a.say('A hatch to the roof, bolted from this side. Cords run from its bolts to the three ropes by the wall.');
        return true;
      case 'clocks':
        if (item) return false;
        a.goto('clockwall');
        a.say('Four little clocks in a row, each stopped at a different hour.');
        return true;
      case 'desk':
        if (item) return false;
        a.say('Star charts, scribbled sums and a brass puzzle box. On a chart: "Mind the little clocks. They never forget a number."');
        return true;
      case 'box':
        if (item) return false;
        if (s.flags.box) {
          a.say('The puzzle box sits open and empty.');
          return true;
        }
        a.goto('boxlock');
        a.say('A brass box with four number wheels. Engraved on the lid: "Ask the little clocks, left to right."');
        return true;
      case 'drawers':
        if (item) return false;
        if (!s.flags.cloth) {
          a.solve('cloth');
          a.give('cloth');
          a.sfx('scrape');
          a.say('Socks, a spare pair of spectacles... and a soft polishing cloth. Taken.');
        } else a.say('Socks and spectacles. Nothing useful.');
        return true;
      case 'telescope':
        if (item === 'clear-lens') {
          a.remove('clear-lens');
          a.solve('lens');
          a.sfx('click');
          a.say('The polished lens clicks into the eyepiece. Now, what was the master looking at?');
          return true;
        }
        if (item === 'sooty-lens') {
          a.say('It fits, but it\'s far too sooty to see through. It needs a good polish first.');
          return true;
        }
        if (item) return false;
        if (!s.flags.lens) {
          a.say('A fine brass telescope, aimed out of the round window. The eyepiece is empty: its lens is missing.');
          return true;
        }
        a.solve('scope');
        a.goto('scope');
        a.say('Over the rooftops: the town hall tower, flying a single GREEN flag. And far beyond it, a tiny airship drifts south with its lantern blinking.');
        return true;
      case 'plaque':
        if (item) return false;
        a.say('"One cord opens the sky. I flew its colour from the town hall tower, so I\'d never forget. Mind its colour. O.T."');
        return true;
    }
    const wheel = /^wheel(\d)$/.exec(id);
    if (wheel) {
      if (item) return false;
      if (s.flags.box) {
        a.say('Already open.');
        return true;
      }
      const i = Number(wheel[1]);
      wheels(s)[i] = (wheels(s)[i] + 1) % 10;
      if (wheels(s).every((v, k) => v === WALL_HOURS[k])) {
        a.solve('box');
        a.sfx('unlock');
        a.give('sooty-lens');
        a.say(`${WALL_HOURS.join(' ')}. The lid springs open! Inside, a telescope lens, smeared black with soot.`);
      } else {
        a.sfx('dial');
        a.say(`The wheels read ${wheels(s).join(' ')}.`);
      }
      return true;
    }
    const rope = /^rope-(\w+)$/.exec(id);
    if (rope) {
      if (item) return false;
      const color = rope[1] as (typeof ROPES)[number];
      s.nums.pulled[0] = ROPES.indexOf(color);
      s.since.pull = a.now;
      if (color === RIGHT_ROPE) {
        a.solve('hatch');
        a.sfx('unlock');
        a.complete();
      } else {
        a.sfx('bell');
        a.say(`You pull the ${color} rope. DONNNG! A bell rings out over Lowmarsh. Lovely, but the hatch stays shut.`);
      }
      return true;
    }
    return false;
  },
  hints: [
    { done: (s) => !!s.flags.box, text: 'The puzzle box wants four numbers. Read the hours on the four little clocks, left to right: 2, 7, 4, 9.' },
    { done: (s) => !!s.flags.cloth || !!s.flags.lens || s.inv.includes('clear-lens'), text: 'The lens is too sooty. Look in the chest of drawers for something to clean it with.' },
    { done: (s) => !!s.flags.lens || s.inv.includes('clear-lens'), text: 'Combine the sooty lens with the polishing cloth.' },
    { done: (s) => !!s.flags.lens, text: 'Put the polished lens into the telescope.' },
    { done: (s) => !!s.flags.scope, text: 'Look through the telescope: the plaque says the right rope matches the flag on the town hall.' },
    { done: () => false, text: 'The town hall flies a green flag. Pull the green rope.' },
  ],
  draw(g, s, t) {
    g.drawImage(background(), 0, 0);
    // twinkle in the round window
    const a = 0.5 + 0.5 * Math.sin(t * 2.3);
    star(g, WIN.cx - 18, WIN.cy - 24, 2 + a * 2, 400, rgba(SHEET, 0.6 + 0.4 * a));
    // puzzle box
    sprite(g, 'sr-box-' + (s.flags.box ? 'open' : wheels(s).join('')), BOX.x, BOX.y, [-6, -34, BOX.w + 12, BOX.h + 40], (c) => {
      const body: Pt[] = [[0, 8], [BOX.w, 8], [BOX.w, BOX.h], [0, BOX.h]];
      inked(c, body, BRASS, { alpha: 0.75, seed: 410, w: 1.8 });
      if (s.flags.box) {
        const lid: Pt[] = [[4, 8], [BOX.w - 4, 8], [BOX.w - 10, -26], [10, -26]];
        inked(c, lid, BRASS, { alpha: 0.6, seed: 411, w: 1.6 });
        wash(c, pathOf([[4, 8], [BOX.w - 4, 8], [BOX.w - 8, 14], [8, 14]]), INK, { alpha: 0.85, seed: 412, gran: 0 });
      } else {
        inked(c, [[-3, 0], [BOX.w + 3, 0], [BOX.w + 3, 10], [-3, 10]], BRASS, { alpha: 0.85, seed: 413, w: 1.6 });
        for (let i = 0; i < 4; i++) {
          const wx = 10 + i * 19;
          inked(c, rectPts(wx, 16, 15, 19), SHEET, { alpha: 0.95, seed: 414 + i, w: 1 });
          typeText(c, String(wheels(s)[i]), wx + 3.5, 30, { size: 12, seed: 418 + i, bold: true });
        }
      }
    });
    telescope(g, s);
    if (s.flags.lens) {
      const k = Math.max(0, Math.sin(t * 2));
      if (k > 0.1) star(g, 382, 352, 6 * k, 420, rgba('#fff3c0', k));
    }
    // the ropes
    const pulledAgo = t - (s.since.pull ?? -99);
    ROPES.forEach((c, i) => {
      const x = ropeX(i);
      const sway = Math.sin(t * 1.3 + i) * 2;
      const tug = s.nums.pulled[0] === i ? Math.max(0, 1 - pulledAgo * 2) * 26 : 0;
      const end = ROPE_END + tug;
      const pts: Pt[] = [[x, ROPE_TOP + 4], [x + sway, (ROPE_TOP + end) / 2], [x + sway * 2, end]];
      inkLine(g, pts, { w: 7.5, taper: 0.02, wob: 0.3, seed: 430 + i });
      inkLine(g, pts, { w: 4.6, taper: 0.02, wob: 0.3, seed: 430 + i, color: ROPE_COLORS[c] });
      for (let k = ROPE_TOP + 14; k < end - 6; k += 9) {
        const u = (k - ROPE_TOP) / (end - ROPE_TOP);
        const rx = x + sway * 2 * u;
        inkLine(g, [[rx - 2.5, k], [rx + 2.5, k + 4]], { w: 0.6, wob: 0, seed: 440 + k, color: rgba(INK, 0.6) });
      }
      const tx = x + sway * 2;
      sprite(g, 'sr-tassel-' + c, tx, end, [-12, -4, 24, 44], (cg) => {
        const tas: Pt[] = [[-4, 0], [4, 0], [9, 30], [-9, 30]];
        inked(cg, tas, ROPE_COLORS[c], { alpha: 0.85, seed: 450 + i, w: 1.2 });
        for (let k = 0; k < 6; k++) inkLine(cg, [[-3 + k * 1.2, 4], [-8 + k * 3.2, 30]], { w: 0.5, seed: 451 + k + i * 9 });
        inked(cg, rectPts(-5, -2, 10, 6), BRASS, { alpha: 0.9, seed: 460 + i, w: 1 });
      });
    });
  },
  drawCloseup(g, s, t) {
    if (s.view === 'clockwall') {
      sprite(g, 'sr-clockwall', 0, 0, [150, 50, 660, 380], (c) => {
        const bd: Pt[] = [[176, 112], [786, 108], [784, 300], [178, 304]];
        inked(c, bd, '#6a4024', { alpha: 0.7, seed: 500, w: 2.2 });
        WALL_HOURS.forEach((h, i) => {
          const x = 252 + i * 152;
          clockFace(c, x, 200, 58, { roman: true, rim: BRASS, seed: 501 + i * 11 });
          clockHands(c, x, 200, 58, h, 0, 502 + i * 11);
          typeText(c, ['first', 'second', 'third', 'fourth'][i], x, 292, { size: 15, seed: 503 + i, align: 'center', color: '#e8dcc0' });
        });
        typeText(c, 'each stopped at a different hour.', 480, 360, { size: 16, seed: 520, align: 'center' });
      });
      return;
    }
    if (s.view === 'boxlock') {
      sprite(g, 'sr-boxlid', 0, 0, [150, 50, 660, 380], (c) => {
        const lid: Pt[] = [[206, 66], [754, 62], [758, 334], [202, 338]];
        inked(c, lid, BRASS, { alpha: 0.62, seed: 530, w: 2.6 });
        wash(c, pathOf(lid), VERD, { alpha: 0.15, seed: 531, gran: 0.5 });
        hatch(c, pathOf([[680, 64], [754, 62], [758, 334], [684, 336]]), [670, 60, 760, 340], { angle: 1.2, spacing: 5, w: 0.6, alpha: 0.5, seed: 532 });
        const line = 'ASK THE LITTLE CLOCKS, LEFT TO RIGHT.';
        nibText(c, line, 480 - nibWidth(line, 15, 2) / 2, 104, { size: 15, nib: 2.4, track: 2, seed: 533, color: '#3a2a1e' });
        for (let i = 0; i < 4; i++) {
          const x = 300 + i * 120;
          inked(c, rectPts(x - 40, 126, 80, 158), '#6a4024', { alpha: 0.85, seed: 540 + i, w: 2 });
          inked(c, rectPts(x - 30, 138, 60, 134), SHEET, { alpha: 0.95, seed: 545 + i, w: 1.6 });
          hatch(c, pathOf(rectPts(x - 30, 138, 60, 30)), [x - 30, 138, x + 30, 168], { angle: 0.1, spacing: 3.5, w: 0.5, alpha: 0.6, seed: 550 + i });
          hatch(c, pathOf(rectPts(x - 30, 242, 60, 30)), [x - 30, 242, x + 30, 272], { angle: 0.1, spacing: 3.5, w: 0.5, alpha: 0.6, seed: 555 + i });
          const arrow: Pt[] = [[x - 38, 194], [x - 28, 205], [x - 38, 216]];
          inked(c, arrow, RUST, { alpha: 0.9, seed: 560 + i, w: 1 });
        }
      });
      for (let i = 0; i < 4; i++) {
        const x = 300 + i * 120;
        const v = wheels(s)[i];
        const dg = (n: number, y: number, size: number, col: string) => nibText(g, String(n), x - nibWidth(String(n), size, 0) / 2, y, { size, nib: size * 0.16, track: 0, seed: 570 + n + i * 10, color: col, serif: size > 30 });
        dg((v + 9) % 10, 164, 22, rgba(INK, 0.4));
        dg(v, 228, 52, INK);
        dg((v + 1) % 10, 268, 22, rgba(INK, 0.4));
      }
      typeText(g, s.flags.box ? 'open!' : 'click a wheel to turn it', 480, 372, { size: 16, seed: 590, align: 'center', color: s.flags.box ? VERD : INK });
      return;
    }
    if (s.view !== 'scope') return;
    const cx = 480, cy = 236, R = 178;
    sprite(g, 'sr-scope-view', 0, 0, [cx - R - 30, cy - R - 30, 2 * R + 60, 2 * R + 60], (c) => {
      const circ = ellipsePath(cx, cy, R, R);
      c.fillStyle = '#efe4c8';
      c.fill(circ);
      c.save();
      c.clip(circ);
      wash(c, circ, NIGHT, { alpha: 0.75, seed: 600, gran: 0.4, dx: 0, dy: 0 });
      const r = rng(601);
      for (let i = 0; i < 26; i++) star(c, cx - R + r() * 2 * R, cy - R + r() * R, 1.5 + r() * 2, 602 + i, rgba(SHEET, 0.85));
      // rooftops of Lowmarsh
      let x = cx - R;
      while (x < cx + R) {
        const w = 26 + r() * 30, h = 50 + r() * 60;
        if (Math.abs(x + w / 2 - cx) < 40) {
          x += w;
          continue;
        }
        const roof: Pt[] = [[x, cy + R], [x, cy + R - h], [x + w / 2, cy + R - h - 18 - r() * 10], [x + w, cy + R - h], [x + w, cy + R]];
        wash(c, pathOf(roof), '#3a4656', { alpha: 0.85, seed: 630 + x, gran: 0.2 });
        inkPoly(c, roof, { w: 1.2, seed: 631 + x, open: true });
        for (let k = 0; k < 4; k++) if (r() < 0.45) {
          const wx = x + 6 + r() * (w - 14), wy = cy + R - h + 12 + k * 16;
          wash(c, pathOf(rectPts(wx, wy, 5, 7)), LAMP, { alpha: 0.9, seed: 640 + k + x, gran: 0, edge: 0 });
        }
        x += w + 2;
      }
      // the town hall tower with its clock
      const tw: Pt[] = [[cx - 30, cy + R], [cx - 28, cy - 50], [cx + 28, cy - 50], [cx + 30, cy + R]];
      inked(c, tw, '#a89478', { alpha: 0.85, seed: 650, w: 2 });
      shade(c, [[cx + 8, cy + R], [cx + 8, cy - 50], [cx + 28, cy - 50], [cx + 30, cy + R]], { angle: 1, spacing: 4, w: 0.6, seed: 651 });
      inked(c, [[cx - 38, cy - 48], [cx, cy - 96], [cx + 38, cy - 48]], '#6a4a3a', { alpha: 0.85, seed: 652, w: 2 });
      clockFace(c, cx, cy - 18, 17, { seed: 653, rim: BRASS });
      clockHands(c, cx, cy - 18, 17, 12, 58, 654);
      inkLine(c, [[cx, cy - 96], [cx, cy - 152]], { w: 2.2, seed: 655 });
      c.restore();
      inkCircle(c, cx, cy, R, { w: 3, seed: 660 });
      const ring = new Path2D();
      ring.arc(cx, cy, R + 18, 0, 7);
      ring.arc(cx, cy, R, 0, 7, true);
      wash(c, ring, BRASS, { alpha: 0.75, seed: 661, gran: 0.2 });
      hatch(c, ring, [cx - R - 20, cy, cx + R + 20, cy + R + 20], { angle: 0.9, spacing: 4, w: 0.6, alpha: 0.6, seed: 662 });
      inkCircle(c, cx, cy, R + 18, { w: 2.4, seed: 663 });
    });
    // the green flag, flapping
    g.save();
    g.beginPath();
    g.arc(cx, cy, R, 0, 7);
    g.clip();
    const flag: Pt[] = [];
    for (let i = 0; i <= 10; i++) flag.push([cx + 2 + i * 6, cy - 150 + Math.sin(t * 5 + i * 0.6) * 3]);
    for (let i = 10; i >= 0; i--) flag.push([cx + 2 + i * 6, cy - 118 + Math.sin(t * 5 + i * 0.6) * 3]);
    wash(g, pathOf(flag), ROPE_COLORS.green, { alpha: 0.9, seed: 670, gran: 0, edge: 0 });
    inkLine(g, [...flag, flag[0]], { w: 1.4, taper: 0.02, wob: 0.2, seed: 671 });
    // a tiny airship drifting south with its lantern blinking
    const ax = cx - 120 + ((t * 4) % 60);
    sprite(g, 'sr-airship', ax, cy - 110, [-24, -12, 48, 30], (c) => {
      inked(c, [[-18, 0], [-10, -7], [10, -7], [18, 0], [10, 7], [-10, 7]], '#a89478', { alpha: 0.85, seed: 680, w: 1 });
      inkPoly(c, rectPts(-5, 10, 10, 4), { w: 0.8, seed: 681 });
      inkLine(c, [[-4, 7], [-4, 10]], { w: 0.5, seed: 682 });
      inkLine(c, [[4, 7], [4, 10]], { w: 0.5, seed: 683 });
    });
    if (Math.sin(t * 4) > 0) {
      g.fillStyle = LAMP;
      g.fillRect(ax - 1, cy - 96, 2, 2);
    }
    g.restore();
  },
};
