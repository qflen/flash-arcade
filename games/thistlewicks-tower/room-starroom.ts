import type { RoomDef, RoomState } from './types';
import { BRASS, CREAM, INK, boards, cached, caption, clock, closeupPanel, floorBoards, halo, rng } from './art';
import { ball, ellipsePath, flat, inked, mix, poly, rod, shadowOf, slab, starPath, wobblyRect } from './flash-art';
import { airship } from './scenery';

/** The four little clocks on the wall, left to right; also the puzzle box combination. */
export const WALL_HOURS = [2, 7, 4, 9];
const ROPES = ['red', 'green', 'blue'] as const;
const ROPE_COLORS: Record<(typeof ROPES)[number], string> = { red: '#ff4d4d', green: '#5fd13a', blue: '#3f8cff' };
const RIGHT_ROPE = 'green';
const WALL = '#8a6bff';
const NIGHT = '#3b2a8f';
const IRON = '#7d8aa3';

let bg: HTMLCanvasElement | null = null;

function twinkles(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, n: number, seed: number, t = 0): void {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const px = x + r() * w, py = y + r() * h, sz = 2.5 + r() * 3.5, sp = 1 + r() * 2;
    const k = t ? 0.6 + 0.4 * Math.sin(t * sp + i) : 1;
    flat(g, starPath(px, py, sz * k, 0.45, 4, 0), '#fff3a0', 0);
  }
}

function background(): HTMLCanvasElement {
  bg ??= cached(960, 440, (g) => {
    g.fillStyle = WALL;
    g.fillRect(0, 0, 960, 300);
    // painted constellations: fat yellow stars joined by dotted cream lines
    const r = rng(41);
    const groups: Array<Array<[number, number]>> = [
      [[356, 186], [392, 158], [430, 172], [462, 136], [500, 150]],
      [[420, 70], [462, 96], [506, 66], [548, 100]],
      [[140, 196], [186, 178], [232, 204], [280, 182]],
      [[744, 160], [762, 200], [746, 240]],
    ];
    for (const pts of groups) {
      g.setLineDash([3, 8]);
      g.lineCap = 'round';
      g.lineWidth = 3;
      g.strokeStyle = '#c9b8ff';
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
      g.setLineDash([]);
      for (const [x, y] of pts) flat(g, starPath(x, y, 7 + r() * 4), BRASS, 2.5, mix(WALL, INK, 0.6));
    }
    // dome ribs
    for (const x of [60, 340, 620, 900]) slab(g, x - 7, 30, 14, 270, shadowOf(WALL, 0.25), { r: 2, line: 3, shade: 0 });
    boards(g, 0, 300, 960, 84, '#6a4fd8', true, 46, 51);
    slab(g, -10, 292, 980, 14, '#4a35a8', { r: 3, line: 3, shade: 0.25 });
    floorBoards(g, 384, 56, '#c98a4b');
    // ceiling with the roof hatch
    slab(g, -10, -4, 980, 44, '#4a35a8', { r: 0, line: 4, shade: 0.2 });
    slab(g, 410, 4, 140, 34, '#c0603a', { r: 3, line: 3, shade: 0.16 });
    g.lineWidth = 2.5;
    g.strokeStyle = INK;
    g.beginPath();
    for (let x = 432; x < 550; x += 22) { g.moveTo(x, 6); g.lineTo(x, 36); }
    g.stroke();
    for (const y of [12, 26]) slab(g, 410, y, 140, 6, IRON, { r: 2, line: 2.5, shade: 0 });
    // pulleys and the cord along the ceiling
    rod(g, [550, 30, 900, 30], 2, CREAM);
    for (const x of [560, 790]) ball(g, x, 28, 8, 8, '#c9d4e8', { line: 3, gloss: false });

    // round window with the night sky
    ball(g, 650, 112, 68, 68, '#c0603a', { line: 4, gloss: false, shade: 0.12 });
    g.save();
    g.beginPath();
    g.arc(650, 112, 56, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = NIGHT;
    g.fillRect(590, 50, 120, 120);
    ball(g, 676, 92, 14, 14, CREAM, { line: 2.5, gloss: false, shade: 0.1 });
    flat(g, poly([594, 170, 594, 146, 612, 146, 622, 132, 632, 146, 650, 146, 650, 138, 668, 138, 668, 150, 710, 150, 710, 170]), '#2a1d6e', 0);
    g.restore();
    g.lineWidth = 4;
    g.strokeStyle = INK;
    g.beginPath();
    g.arc(650, 112, 56, 0, Math.PI * 2);
    g.stroke();
    rod(g, [594, 112, 706, 112], 5, '#c0603a');
    rod(g, [650, 56, 650, 168], 5, '#c0603a');

    // wall clocks board
    slab(g, 58, 66, 266, 92, '#c0603a', { r: 10, line: 4, shade: 0.12, seed: 3 });
    slab(g, 66, 74, 250, 76, '#ffe0b0', { r: 6, line: 3, shade: 0 });
    WALL_HOURS.forEach((h, i) => clock(g, 96 + i * 63, 112, 27, h, { line: 3 }));

    // desk
    for (const x of [80, 304]) slab(g, x, 306, 16, 82, '#a85a2e', { r: 3, line: 3, shade: 0.25 });
    slab(g, 90, 294, 220, 32, '#c98a4b', { r: 4, line: 3, shade: 0.2 });
    slab(g, 70, 278, 260, 20, '#e0a060', { r: 5, line: 4, shade: 0.3, seed: 6 });
    // rolled star chart
    g.save();
    g.translate(286, 268);
    g.rotate(0.1);
    slab(g, -28, -8, 56, 16, '#c8efff', { r: 7, line: 3, shade: 0.2 });
    flat(g, starPath(-8, 0, 5), BRASS, 1.5);
    g.restore();

    // chest of drawers
    slab(g, 616, 248, 130, 138, '#c0603a', { r: 6, line: 4, shade: 0.1, seed: 7 });
    for (let i = 0; i < 3; i++) {
      slab(g, 626, 258 + i * 42, 110, 34, '#e07a4a', { r: 5, line: 3, shade: 0.16, seed: i + 8 });
      ball(g, 681, 275 + i * 42, 6, 6, BRASS, { line: 2.5 });
    }

    rod(g, [790, 30, 900, 30], 2, CREAM);
  });
  return bg;
}

function wheels(s: RoomState): number[] {
  return s.nums.box;
}

function drawPlaque(g: CanvasRenderingContext2D): void {
    slab(g, 772, 58, 140, 46, BRASS, { r: 8, line: 4, shade: 0.16, seed: 2 });
    for (const x of [782, 902]) ball(g, x, 81, 3.5, 3.5, '#ffe680', { line: 2, gloss: false, shade: 0 });
    g.fillStyle = INK;
    g.font = '900 14px "Arial Black", "Trebuchet MS", Verdana, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('MIND ITS', 842, 72);
    g.fillText('COLOUR!', 842, 90);
}

function drawTelescope(g: CanvasRenderingContext2D, s: RoomState, t: number): void {
  for (const [x2, y2] of [[440, 390], [560, 390], [505, 392]]) rod(g, [500, 250, x2, y2], 6, '#a85a2e');
  ball(g, 500, 250, 10, 10, BRASS, { line: 3, gloss: false });
  g.save();
  g.translate(500, 240);
  g.rotate(-0.62);
  slab(g, -118, -11, 32, 22, '#c98a2a', { r: 5, line: 3, shade: 0.2 });
  slab(g, -90, -17, 210, 34, BRASS, { r: 10, line: 4, shade: 0.18 });
  slab(g, 110, -23, 38, 46, BRASS, { r: 8, line: 4, shade: 0.18 });
  g.fillStyle = 'rgba(255,255,255,0.5)';
  g.fillRect(-80, -11, 180, 5);
  for (const x of [-40, 60]) slab(g, x, -18, 9, 36, '#c0603a', { r: 2, line: 2.5, shade: 0 });
  flat(g, ellipsePath(-119, 0, 4, 8), s.flags.lens ? '#8fe0ff' : INK, 2);
  flat(g, ellipsePath(148, 0, 6, 19), '#5b3fc4', 3);
  g.restore();
  if (s.flags.lens) {
    const a = Math.max(0, Math.sin(t * 2));
    if (a > 0.1) flat(g, starPath(398, 307, 8 * a, 0.3, 4, 0), '#ffffff', 2);
  }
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
      { id: 'window', x: 584, y: 46, w: 132, h: 132, label: 'Round window' },
      { id: 'hatch', x: 400, y: 0, w: 160, h: 44, label: 'Roof hatch' },
      { id: 'clocks', x: 58, y: 66, w: 266, h: 92, label: 'Four little clocks' },
      { id: 'desk', x: 70, y: 262, w: 260, h: 124, label: 'Desk of star charts' },
      { id: 'box', x: 146, y: 226, w: 100, h: 56, label: 'Brass puzzle box' },
      { id: 'telescope', x: 384, y: 150, w: 200, h: 240, label: 'Telescope' },
      { id: 'drawers', x: 616, y: 248, w: 130, h: 138, label: 'Chest of drawers' },
      { id: 'plaque', x: 772, y: 58, w: 140, h: 46, label: 'Brass plaque' },
      ...ROPES.map((c, i) => ({ id: `rope-${c}`, x: 782 + i * 46, y: 112, w: 38, h: 250, label: `${c[0].toUpperCase()}${c.slice(1)} rope` })),
    ],
    clockwall: [],
    boxlock: [0, 1, 2, 3].map((i) => ({ id: `wheel${i}`, x: 252 + i * 120, y: 120, w: 96, h: 170, label: `Turn wheel ${i + 1}` })),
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
    g.save();
    g.beginPath();
    g.arc(650, 112, 56, 0, Math.PI * 2);
    g.clip();
    twinkles(g, 596, 60, 70, 70, 7, 62, t);
    g.restore();
    // puzzle box
    if (s.flags.box) {
      slab(g, 150, 244, 92, 40, BRASS, { r: 6, line: 3, shade: 0.16 });
      flat(g, wobblyRect(156, 238, 80, 10, 2), INK, 0);
      const lid = poly([150, 240, 242, 240, 234, 214, 158, 214]);
      inked(g, lid, '#ffdd55', { b: { x: 150, y: 214, w: 92, h: 26 }, ink: INK, line: 3, shade: 0.16, gloss: false });
    } else {
      slab(g, 150, 244, 92, 40, BRASS, { r: 6, line: 3, shade: 0.16 });
      slab(g, 146, 234, 100, 14, '#ffdd55', { r: 5, line: 3, shade: 0.2 });
      for (let i = 0; i < 4; i++) {
        slab(g, 160 + i * 19, 254, 16, 22, CREAM, { r: 3, line: 2.5, shade: 0.2 });
        g.fillStyle = INK;
        g.font = '900 14px "Arial Black", "Trebuchet MS", Verdana, sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(String(wheels(s)[i]), 168 + i * 19, 266);
      }
    }
    drawTelescope(g, s, t);
    // ropes
    const pulledAgo = t - (s.since.pull ?? -99);
    ROPES.forEach((c, i) => {
      const x = 800 + i * 46;
      const sway = Math.sin(t * 1.3 + i) * 2;
      const tug = s.nums.pulled[0] === i ? Math.max(0, 1 - pulledAgo * 2) * 26 : 0;
      rod(g, [x, 30, x, 112], 2, CREAM);
      rod(g, [x, 110, x + sway, 220, x + sway * 2, 320 + tug], 7, ROPE_COLORS[c], INK, true);
      const tx = x + sway * 2;
      inked(g, wobblyRect(tx - 10, 314 + tug, 20, 38, 9), ROPE_COLORS[c], { b: { x: tx - 10, y: 314 + tug, w: 20, h: 38 }, ink: INK, line: 3, shade: 0.2, gloss: true });
      slab(g, tx - 11, 310 + tug, 22, 8, BRASS, { r: 3, line: 2.5, shade: 0 });
    });
    drawPlaque(g);
    // desk lamp
    halo(g, 107, 250, 40, '#fff2a8', 0.22);
    rod(g, [107, 252, 107, 278], 4, BRASS);
    flat(g, ellipsePath(107, 256, 7, 5), '#fff3a0', 2);
    inked(g, poly([90, 256, 124, 256, 116, 236, 98, 236]), '#7bd23a', { b: { x: 90, y: 236, w: 34, h: 20 }, ink: INK, line: 3, shade: 0.2, gloss: true });
  },
  drawCloseup(g, s, t) {
    if (s.view === 'clockwall') {
      closeupPanel(g, '#ffe0b0');
      WALL_HOURS.forEach((h, i) => {
        clock(g, 250 + i * 153, 186, 62, h, { roman: true, line: 5 });
        caption(g, ['FIRST', 'SECOND', 'THIRD', 'FOURTH'][i], 250 + i * 153, 274, 17, ['#ff5fa2', '#4fc3ff', '#ff9f1c', '#7bd23a'][i]);
      });
      caption(g, 'EACH STOPPED AT A DIFFERENT HOUR.', 480, 340, 19);
      return;
    }
    if (s.view === 'boxlock') {
      closeupPanel(g, '#8a6bff');
      slab(g, 220, 56, 520, 268, BRASS, { r: 20, line: 5, shade: 0.1, seed: 5 });
      caption(g, 'ASK THE LITTLE CLOCKS, LEFT TO RIGHT.', 480, 92, 17);
      for (let i = 0; i < 4; i++) {
        const x = 300 + i * 120;
        slab(g, x - 40, 128, 80, 156, '#c0603a', { r: 12, line: 4, shade: 0.16 });
        const drum = wobblyRect(x - 30, 140, 60, 132, 8, 1, i);
        flat(g, drum, CREAM, 3.5);
        g.save();
        g.clip(drum);
        g.fillStyle = shadowOf(CREAM, 0.12);
        g.fillRect(x - 30, 140, 60, 26);
        g.fillRect(x - 30, 246, 60, 26);
        g.restore();
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = shadowOf(CREAM, 0.4);
        g.font = '900 22px "Arial Black", "Trebuchet MS", Verdana, sans-serif';
        g.fillText(String((wheels(s)[i] + 9) % 10), x, 160);
        g.fillText(String((wheels(s)[i] + 1) % 10), x, 254);
        g.fillStyle = INK;
        g.font = '900 50px "Arial Black", "Trebuchet MS", Verdana, sans-serif';
        g.fillText(String(wheels(s)[i]), x, 209);
        flat(g, poly([x - 38, 194, x - 28, 206, x - 38, 218]), '#ff6b3d', 2.5);
      }
      caption(g, s.flags.box ? 'OPEN!' : 'CLICK A WHEEL TO TURN IT', 480, 352, 20, s.flags.box ? '#7bd23a' : '#ffffff');
      return;
    }
    if (s.view !== 'scope') return;
    closeupPanel(g, '#3f8cff');
    g.save();
    g.beginPath();
    g.arc(480, 210, 180, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = '#5b3fc4';
    g.fillRect(300, 30, 360, 360);
    g.fillStyle = '#6a4fd8';
    g.beginPath();
    g.arc(480, 420, 260, 0, Math.PI * 2);
    g.fill();
    twinkles(g, 300, 30, 360, 200, 26, 71, t);
    airship(g, 404 - ((t * 3) % 50), 104, 0.32, t);
    // rooftops of Lowmarsh
    const roofs = poly([300, 390, 300, 320, 340, 298, 380, 320, 410, 292, 470, 292, 470, 400, 530, 400, 530, 300, 570, 282, 610, 310, 660, 300, 660, 390]);
    flat(g, roofs, '#2a1d6e', 4);
    for (const [x, y] of [[330, 330], [356, 344], [420, 312], [440, 332], [585, 306], [630, 332]]) flat(g, wobblyRect(x, y, 10, 13, 2), '#ffe36b', 2.5);
    // the town hall tower, its clock, and the flag that matters
    slab(g, 466, 160, 68, 240, '#ffd08a', { r: 4, line: 4, shade: 0.14 });
    flat(g, poly([458, 164, 500, 128, 542, 164]), '#ff6b3d', 4);
    clock(g, 500, 200, 20, 12, { minute: 58, line: 3 });
    rod(g, [500, 130, 500, 64], 4, '#c9d4e8');
    const flag = new Path2D();
    flag.moveTo(502, 68);
    for (let i = 0; i <= 10; i++) flag.lineTo(502 + i * 6, 68 + Math.sin(t * 5 + i * 0.6) * 3);
    for (let i = 10; i >= 0; i--) flag.lineTo(502 + i * 6, 102 + Math.sin(t * 5 + i * 0.6) * 3);
    flag.closePath();
    inked(g, flag, ROPE_COLORS.green, { b: { x: 502, y: 66, w: 60, h: 38 }, ink: INK, line: 4, shade: 0.12, gloss: false });
    g.restore();
    g.lineWidth = 12;
    g.strokeStyle = INK;
    g.beginPath();
    g.arc(480, 210, 184, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = 7;
    g.strokeStyle = BRASS;
    g.stroke();
  },
};
