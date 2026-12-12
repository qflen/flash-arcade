import type { RoomDef, RoomState } from './types';
import { BRASS, CREAM, INK, cached, caption, clock, closeupPanel, door, floorBoards, gear, halo, rng, wall, boards, card } from './art';
import { ball, ellipsePath, flat, inked, poly, rod, shadowOf, slab, starPath, wobblyRect } from './flash-art';

const TARGET_HOUR = 4;
const WALL = '#7ed3b6';
const WOOD = '#d08a46';
const IRON = '#7d8aa3';

let bg: HTMLCanvasElement | null = null;

/** The night outside the window: saturated purple with a flat cartoon moon and rooftops. */
function windowView(g: CanvasRenderingContext2D): void {
  g.fillStyle = '#6a4fd8';
  g.fillRect(362, 62, 196, 148);
  ball(g, 520, 92, 20, 20, CREAM, { line: 3, gloss: false, shade: 0.1 });
  flat(g, ellipsePath(514, 86, 4, 3.5), shadowOf(CREAM, 0.18), 2);
  flat(g, ellipsePath(526, 99, 3, 2.5), shadowOf(CREAM, 0.18), 2);
  const roofs = poly([362, 212, 362, 160, 384, 160, 400, 138, 416, 160, 440, 160, 440, 146, 470, 118, 500, 146, 500, 166, 522, 166, 522, 136, 536, 136, 536, 166, 560, 166, 560, 212]);
  flat(g, roofs, '#3b2a8f', 3);
  for (const [x, y] of [[376, 174], [420, 178], [462, 154], [480, 154], [470, 182], [542, 180]]) flat(g, wobblyRect(x, y, 8, 10, 2), '#ffe36b', 2);
}

function background(): HTMLCanvasElement {
  bg ??= cached(960, 440, (g) => {
    wall(g, 0, 0, 960, 300, WALL, '#74cbad', 60, 26);
    // little brass gear stencils on the wallpaper
    const r = rng(12);
    for (let i = 0; i < 22; i++) gear(g, r() * 960, 40 + r() * 240, 9, 8, r() * 3, '#9be3c9', 0);
    boards(g, 0, 300, 960, 84, WOOD, true, 48, 11);
    slab(g, -10, 292, 980, 14, '#a85a2e', { r: 3, line: 3, shade: 0.25 });
    floorBoards(g, 384, 56, '#b8743a');
    slab(g, -10, 0, 980, 26, '#8a4f2a', { r: 0, line: 4, shade: 0.3 });

    // window
    slab(g, 350, 50, 220, 172, WOOD, { r: 6, line: 4, seed: 3 });
    windowView(g);
    g.lineWidth = 4;
    g.strokeStyle = INK;
    g.strokeRect(362, 62, 196, 148);
    rod(g, [460, 62, 460, 210], 6, WOOD);
    rod(g, [362, 136, 558, 136], 6, WOOD);
    slab(g, 340, 216, 240, 14, '#a85a2e', { r: 4, line: 3, shade: 0.25 });

    // shop-hours board
    g.lineWidth = 3;
    g.strokeStyle = INK;
    g.beginPath();
    g.moveTo(254, 92);
    g.lineTo(290, 64);
    g.lineTo(326, 92);
    g.stroke();
    ball(g, 290, 64, 5, 5, BRASS, { line: 2.5, gloss: false });
    slab(g, 238, 86, 104, 92, WOOD, { r: 6, line: 4, seed: 7, wobble: 1 });
    slab(g, 247, 95, 86, 74, '#3f8a5a', { r: 4, line: 3, seed: 8, shade: 0.08 });
    clock(g, 290, 112, 11, 4, { line: 2.5 });
    g.fillStyle = CREAM;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '900 15px "Arial Black", "Trebuchet MS", Verdana, sans-serif';
    g.fillText('OPEN 9', 290, 137);
    g.fillText('CLOSED 4', 290, 157);

    // shelf of little clocks in bright cases
    slab(g, 594, 150, 186, 12, '#a85a2e', { r: 3, line: 3, shade: 0.25 });
    for (const x of [612, 756]) slab(g, x, 160, 8, 16, '#a85a2e', { r: 2, line: 2.5 });
    const hours = [10, 1, 7, 12, 3];
    const cases = ['#ff5fa2', '#4fc3ff', '#ffcf2e', '#7bd23a'];
    [622, 660, 700, 738].forEach((x, i) => {
      const top = poly([x - 16, 114, x, 102, x + 16, 114]);
      flat(g, top, cases[i], 3);
      slab(g, x - 16, 112, 32, 38, cases[i], { r: 6, line: 3, seed: i, shade: 0.16 });
      clock(g, x, 128, 11, hours[i], { minute: i * 13, line: 2 });
    });
    clock(g, 768, 138, 10, hours[4], { rim: '#c9d4e8', minute: 40, line: 2 });

    // workbench
    for (const x of [334, 590]) slab(g, x, 300, 18, 88, '#a85a2e', { r: 3, line: 3, shade: 0.25 });
    slab(g, 328, 282, 286, 38, '#b8743a', { r: 4, line: 3, shade: 0.22 });
    slab(g, 448, 296, 46, 12, BRASS, { r: 4, line: 3, shade: 0.2 });
    slab(g, 316, 266, 310, 22, '#e0a060', { r: 5, line: 4, shade: 0.3, seed: 5 });
    // vise
    slab(g, 326, 240, 30, 28, IRON, { r: 3, line: 3, shade: 0.2 });
    rod(g, [356, 252, 376, 252], 4, IRON);
    // scattered gears
    gear(g, 474, 258, 11, 8, 0.2, BRASS, 2.5);
    gear(g, 498, 262, 7, 7, 0.6, '#c9d4e8', 2);
    gear(g, 520, 259, 9, 8, 1.1, BRASS, 2.5);
    // master's note
    card(g, 376, 249, 60, 24, -0.08, CREAM, 4);
    g.strokeStyle = '#ff6b3d';
    g.lineWidth = 2;
    g.beginPath();
    for (let i = 0; i < 3; i++) {
      g.moveTo(386, 255 + i * 6);
      g.lineTo(424 - i * 8, 253 + i * 6);
    }
    g.stroke();

    // floor grate over the drain
    const grate = poly([652, 392, 758, 392, 770, 428, 640, 428]);
    flat(g, grate, '#3b2a8f', 0);
    g.save();
    g.clip(grate);
    g.strokeStyle = '#5c46b8';
    g.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.moveTo(640, 400 + i * 9);
      g.lineTo(770, 400 + i * 9);
      g.stroke();
    }
    g.restore();
    for (let i = 1; i < 7; i++) rod(g, [652 + i * 15, 392, 640 + i * 18.5, 428], 4, IRON);
    g.lineWidth = 7;
    g.strokeStyle = INK;
    g.lineJoin = 'round';
    g.stroke(grate);
    g.lineWidth = 4;
    g.strokeStyle = IRON;
    g.stroke(grate);

    // stair door with a big keyhole plate
    door(g, 794, 84, 132, 302, '#c0603a', false, 3);
    slab(g, 814, 234, 22, 44, BRASS, { r: 6, line: 3, shade: 0.2 });
    flat(g, ellipsePath(825, 248, 5, 5), INK, 0);
    flat(g, poly([822, 250, 828, 250, 830, 266, 820, 266]), INK, 0);
    ball(g, 825, 292, 8, 8, BRASS, { line: 3 });

    // grandfather clock body (the face, cuckoo and pendulum are animated on top)
    const hood = new Path2D();
    hood.moveTo(106, 186);
    hood.lineTo(106, 86);
    hood.quadraticCurveTo(170, 40, 234, 86);
    hood.lineTo(234, 186);
    hood.closePath();
    const trunk = wobblyRect(124, 182, 92, 182, 4, 1, 2);
    const plinth = wobblyRect(112, 358, 116, 50, 6, 1, 3);
    for (const [p, b] of [[plinth, { x: 112, y: 358, w: 116, h: 50 }], [trunk, { x: 124, y: 182, w: 92, h: 182 }], [hood, { x: 106, y: 44, w: 128, h: 142 }]] as const) {
      inked(g, p, '#c0603a', { b, ink: INK, line: 4, shade: 0.14, gloss: false });
    }
    slab(g, 100, 178, 140, 12, '#8a3f22', { r: 4, line: 3, shade: 0.2 });
    slab(g, 108, 352, 124, 12, '#8a3f22', { r: 4, line: 3, shade: 0.2 });
    ball(g, 170, 56, 7, 7, BRASS, { line: 3 });
    slab(g, 143, 198, 54, 148, '#3b2a8f', { r: 22, line: 3, shade: 0 });
    g.lineWidth = 3;
    g.strokeStyle = BRASS;
    g.stroke(wobblyRect(147, 202, 46, 140, 19));
  });
  return bg;
}

function drawCuckoo(g: CanvasRenderingContext2D, x: number, y: number, out: number, s: number, t: number): void {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  flat(g, wobblyRect(-10, -9, 20, 18, 3), '#3b2a8f', 2.5);
  if (out > 0) {
    g.save();
    g.translate(out * 12, 0);
    g.rotate(Math.sin(t * 10) * 0.15 * out);
    const bird = ellipsePath(0, 0, 11, 9);
    inked(g, bird, '#ff9f1c', { b: { x: -11, y: -9, w: 22, h: 18 }, ink: INK, line: 2.5, shade: 0.16, gloss: true });
    flat(g, poly([9, -3, 18, 0, 9, 3]), BRASS, 2);
    flat(g, ellipsePath(4, -3, 2.6, 3), '#ffffff', 1.5);
    flat(g, ellipsePath(4.6, -2.6, 1.3, 1.6), INK, 0);
    g.restore();
  }
  inked(g, wobblyRect(-10 - out * 12, -9, 10, 18, 2), '#e0a060', { b: { x: -10 - out * 12, y: -9, w: 10, h: 18 }, ink: INK, line: 2.5, shade: 0.2, gloss: false });
  g.restore();
}

function hourOf(s: RoomState): number {
  return s.nums.hour[0];
}

export const workshop: RoomDef = {
  id: 'workshop',
  name: 'The Workshop',
  intro:
    'Midnight in the town of Lowmarsh. You are Wren Ashby, apprentice to the old clockmaker Odo Thistlewick.\n\n' +
    'His message said to come at once. But the shop is dark, the master is nowhere, and as you stepped inside you heard the street door bolt behind you, from the outside.\n\n' +
    'The only other way is the stair door, up into the tower.',
  outro: 'The iron key turns with a satisfying clunk. A narrow stair spirals up into the dark, and somewhere above you, a clock is ticking.',
  views: {
    main: [
      { id: 'window', x: 352, y: 52, w: 216, h: 168, label: 'Rain-streaked window' },
      { id: 'shelf', x: 598, y: 104, w: 180, h: 58, label: 'Shelf of little clocks' },
      { id: 'board', x: 244, y: 64, w: 92, h: 112, label: 'Shop-hours board' },
      { id: 'clock', x: 106, y: 52, w: 128, h: 358, label: 'Grandfather clock' },
      { id: 'bench', x: 318, y: 244, w: 306, h: 146, label: 'Workbench' },
      { id: 'note', x: 372, y: 246, w: 68, h: 30, label: 'Note from the master' },
      { id: 'spool', x: 552, y: 232, w: 50, h: 40, label: 'Spool of thread', when: (s) => !s.flags.spool },
      { id: 'grate', x: 636, y: 388, w: 138, h: 44, label: 'Floor grate' },
      { id: 'door', x: 794, y: 84, w: 132, h: 302, label: 'Stair door' },
    ],
    clockface: [
      { id: 'hour-down', x: 236, y: 166, w: 96, h: 96, label: 'Turn the hour hand back' },
      { id: 'hour-up', x: 628, y: 166, w: 96, h: 96, label: 'Turn the hour hand forward' },
      { id: 'face', x: 360, y: 92, w: 240, h: 240, label: 'Clock face' },
    ],
  },
  initial: () => ({ flags: {}, nums: { hour: [10] } }),
  interact(a, id, item) {
    const s = a.s;
    switch (id) {
      case 'window':
        if (item) return false;
        a.say('Rain, and iron bars beyond the glass. The street door is bolted from outside. The only way on is up the tower stairs.');
        return true;
      case 'shelf':
        if (item) return false;
        a.say('Little clocks the master is mending, every one stopped at a different time. Only the big one looks like it means something.');
        return true;
      case 'board':
        if (item) return false;
        a.say('The shop-hours board, in the master\'s chalk: "THISTLEWICK, clocks mended. Open at 9 o\'clock, closed at 4."');
        return true;
      case 'note':
        if (item) return false;
        a.solve('note');
        a.say('"Wren, set the old clock to the hour I close up shop and she\'ll hand you what you need. Then go fishing. Yours, O.T."');
        return true;
      case 'bench':
        if (item) return false;
        a.say('Gears, springs, tweezers and a vise. The master\'s workbench, tidy as ever.');
        return true;
      case 'spool':
        a.give('spool');
        a.solve('spool');
        a.say('A spool of strong waxed thread. It could hold a fair bit of weight.');
        return true;
      case 'clock':
        if (item) return false;
        a.goto('clockface');
        a.say(s.flags.cuckoo ? 'The old clock rests at four o\'clock. The cuckoo looks rather pleased with itself.' : 'The glass is open and the hands turn freely. The master\'s note said to set the hour.');
        return true;
      case 'face':
      case 'hour-up':
      case 'hour-down': {
        if (item) return false;
        if (s.flags.cuckoo) {
          a.say('Better leave it at four. The cuckoo has done its job.');
          return true;
        }
        const h = hourOf(s);
        s.nums.hour[0] = id === 'hour-down' ? (h + 10) % 12 + 1 : (h % 12) + 1;
        if (hourOf(s) === TARGET_HOUR) {
          a.solve('cuckoo');
          a.sfx('cuckoo');
          a.give('magnet');
          a.say('Cuckoo! Cuckoo! Cuckoo! Cuckoo! A wooden bird pops out at four o\'clock and drops a horseshoe magnet into your hand.');
        } else {
          a.sfx('tick');
          a.say(`The hour hand clicks round to ${hourOf(s)} o'clock. Nothing happens.`);
        }
        return true;
      }
      case 'grate':
        if (item === 'magnet-string') {
          a.remove('magnet-string');
          a.give('iron-key');
          a.solve('key');
          a.say('You lower the magnet through the bars... clack! Up comes a heavy iron key, dripping.');
          return true;
        }
        if (item === 'magnet') {
          a.say('The magnet would grab it, but my arm isn\'t nearly long enough. If only I could lower it on something.');
          return true;
        }
        if (item === 'spool') {
          a.say('Thread alone won\'t pick anything up. It needs something sticky... or magnetic, on the end.');
          return true;
        }
        if (item) return false;
        a.say(s.flags.key ? 'Just the old drain now. Nothing else glints down there.' : 'A floor grate over the old drain. Something iron glints far below, well out of reach of my fingers.');
        return true;
      case 'door':
        if (item === 'iron-key') {
          a.remove('iron-key');
          a.solve('door');
          a.sfx('unlock');
          a.complete();
          return true;
        }
        if (item) return false;
        a.say('The door to the tower stairs. Locked, with a big old-fashioned keyhole. An iron key, I\'d bet.');
        return true;
    }
    return false;
  },
  hints: [
    { done: (s) => !!s.flags.note || !!s.flags.cuckoo, text: 'Read the master\'s note on the workbench.' },
    { done: (s) => !!s.flags.cuckoo, text: 'The note says to set the grandfather clock to the hour the shop closes. The board by the window says when that is: 4 o\'clock.' },
    { done: (s) => !!s.flags.spool, text: 'Pick up the spool of thread on the right of the workbench.' },
    { done: (s) => !!s.flags.key || s.inv.includes('magnet-string'), text: 'Select the magnet, then click the thread in your inventory to tie them together.' },
    { done: (s) => !!s.flags.key, text: 'Use the magnet on a string on the floor grate to fish out what glints down there.' },
    { done: () => false, text: 'Use the iron key on the stair door.' },
  ],
  draw(g, s, t) {
    g.drawImage(background(), 0, 0);
    // rain on the window
    g.save();
    g.beginPath();
    g.rect(362, 62, 196, 148);
    g.clip();
    g.strokeStyle = '#c9b8ff';
    g.lineWidth = 2;
    g.lineCap = 'round';
    const r = rng(9);
    g.beginPath();
    for (let i = 0; i < 26; i++) {
      const x = 362 + r() * 196;
      const y = 62 + ((r() * 148 + t * (160 + r() * 60)) % 160) - 6;
      g.moveTo(x, y);
      g.lineTo(x - 3, y + 10);
    }
    g.stroke();
    g.restore();
    // grandfather clock face, cuckoo and pendulum
    const out = s.flags.cuckoo ? Math.min(1, (t - (s.since.cuckoo ?? t)) * 3) * (0.8 + 0.2 * Math.sin(t * 3)) : 0;
    drawCuckoo(g, 170, 84, out, 0.9, t);
    clock(g, 170, 134, 36, hourOf(s), { line: 4 });
    const swing = s.flags.cuckoo ? Math.sin(t * 2.6) * 0.22 : 0.04;
    g.save();
    g.translate(170, 208);
    g.rotate(swing);
    rod(g, [0, 0, 0, 100], 4, BRASS);
    ball(g, 0, 112, 15, 15, BRASS, { line: 3 });
    g.restore();
    // spool
    if (!s.flags.spool) {
      g.save();
      g.translate(577, 252);
      g.scale(0.9, 0.9);
      slab(g, -12, -14, 24, 28, '#ff5fa2', { r: 2, line: 3, shade: 0.2 });
      slab(g, -17, -21, 34, 9, '#c98a4b', { r: 4, line: 3 });
      slab(g, -17, 12, 34, 9, '#c98a4b', { r: 4, line: 3 });
      g.restore();
    }
    // glint in the drain
    if (!s.flags.key) {
      const a = Math.max(0, Math.sin(t * 2.2));
      if (a > 0.05) {
        g.save();
        g.translate(712, 414);
        g.rotate(t * 0.8);
        g.scale(a, a);
        flat(g, starPath(0, 0, 9, 0.3, 4, 0), '#ffffff', 2);
        g.restore();
      }
    }
    // hanging lamp
    rod(g, [690, 24, 690, 56], 3, '#8a4f2a');
    halo(g, 690, 74, 44, '#fff2a8', 0.2);
    flat(g, ellipsePath(690, 74, 9, 8), '#fff3a0', 2.5);
    flat(g, poly([672, 58, 708, 58, 700, 74, 680, 74]), '#7bd23a', 3);
  },
  drawCloseup(g, s, t) {
    if (s.view !== 'clockface') return;
    closeupPanel(g, '#7ed3b6');
    const out = s.flags.cuckoo ? Math.min(1, (t - (s.since.cuckoo ?? t)) * 3) : 0;
    const house = poly([438, 92, 480, 44, 522, 92]);
    flat(g, house, '#c0603a', 4);
    drawCuckoo(g, 480, 74, out, 1.8, t);
    clock(g, 480, 212, 118, hourOf(s), { roman: true, line: 6 });
    for (const [x, dir] of [[284, -1], [676, 1]] as const) {
      ball(g, x, 220, 42, 42, shadowOf(BRASS, 0.45), { line: 4, gloss: false, shade: 0 });
      ball(g, x, 214, 42, 42, BRASS, { line: 4, shade: 0.12 });
      const arrow = poly([x + dir * 20, 214, x - dir * 8, 194, x - dir * 8, 206, x - dir * 18, 206, x - dir * 18, 222, x - dir * 8, 222, x - dir * 8, 234]);
      flat(g, arrow, '#ffffff', 4);
    }
    caption(g, 'BACK', 284, 280, 17);
    caption(g, 'FORWARD', 676, 280, 17);
    caption(g, s.flags.cuckoo ? 'FOUR O\'CLOCK. CUCKOO!' : 'SET THE HOUR', 480, 354, 22, s.flags.cuckoo ? BRASS : '#ffffff');
  },
};
