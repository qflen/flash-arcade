import type { RoomDef, RoomState } from './types';
import { BRASS, CREAM, INK, boards, cached, caption, closeupPanel, door, floorBoards, halo, rng, wall } from './art';
import { ball, ellipsePath, eyes, flat, inked, mix, poly, rod, shadowOf, slab, sky, starPath, wobblyRect } from './flash-art';

/** Dial symbols, in the order a dial cycles through them. */
export const SYMBOLS = ['sun', 'moon', 'star'] as const;
const TARGET = [1, 2, 0]; // moon, star, sun
const WALL = '#ff8f7a';
const WOOD = '#c0603a';
const STONE = '#ddd0f0';
const IRON = '#7d8aa3';

let bg: HTMLCanvasElement | null = null;

const ALCOVE = (): Path2D => {
  const p = new Path2D();
  p.moveTo(604, 392);
  p.lineTo(604, 150);
  p.quadraticCurveTo(675, 70, 746, 150);
  p.lineTo(746, 392);
  p.closePath();
  return p;
};

/** Sun (orange, rays, sleepy face), moon (cream crescent) or star (pale blue): never confused at a glance. */
export function drawSymbol(g: CanvasRenderingContext2D, kind: (typeof SYMBOLS)[number], x: number, y: number, r: number, t = 0): void {
  g.save();
  g.translate(x, y);
  const line = Math.max(2, Math.min(4, r * 0.1));
  if (kind === 'sun') {
    g.rotate(t * 0.2);
    flat(g, starPath(0, 0, r, 0.62, 10), '#ff9f1c', line);
    g.rotate(-t * 0.2);
    ball(g, 0, 0, r * 0.56, r * 0.56, BRASS, { line, shade: 0.12, gloss: r > 12 });
    if (r > 16) {
      g.lineWidth = line;
      g.strokeStyle = INK;
      g.lineCap = 'round';
      g.beginPath();
      g.arc(-r * 0.2, -r * 0.06, r * 0.1, 0.2, Math.PI - 0.2);
      g.moveTo(r * 0.3, -r * 0.06);
      g.arc(r * 0.2, -r * 0.06, r * 0.1, 0.2, Math.PI - 0.2);
      g.moveTo(-r * 0.16, r * 0.2);
      g.quadraticCurveTo(0, r * 0.34, r * 0.16, r * 0.2);
      g.stroke();
    }
  } else if (kind === 'moon') {
    const p = new Path2D();
    p.arc(0, 0, r * 0.82, Math.PI * 0.32, Math.PI * 1.68, false);
    p.arc(r * 0.36, -r * 0.08, r * 0.62, Math.PI * 1.45, Math.PI * 0.55, true);
    p.closePath();
    inked(g, p, CREAM, { b: { x: -r * 0.82, y: -r * 0.82, w: r * 1.2, h: r * 1.64 }, ink: INK, line, shade: 0.12, gloss: false });
    if (r > 16) flat(g, ellipsePath(-r * 0.44, -r * 0.05, r * 0.09, r * 0.11), INK, 0);
  } else {
    inked(g, starPath(0, 0, r * 0.95, 0.45), '#9fe4ff', { b: { x: -r, y: -r, w: r * 2, h: r * 2 }, ink: INK, line, shade: 0.12, gloss: r > 12 });
  }
  g.restore();
}

/** Master Odo, painted: white puff of hair, round spectacles, a fat moustache. */
function portrait(g: CanvasRenderingContext2D): void {
  slab(g, 188, 44, 128, 138, BRASS, { r: 6, line: 4, shade: 0.16, seed: 2 });
  slab(g, 200, 56, 104, 114, '#4fc3ff', { r: 3, line: 3, shade: 0 });
  g.save();
  g.beginPath();
  g.rect(200, 56, 104, 114);
  g.clip();
  ball(g, 252, 186, 48, 40, '#8a5cff', { line: 3.5, gloss: false, shade: 0.12 });
  flat(g, poly([238, 150, 252, 168, 266, 150]), '#ffffff', 3);
  for (const [x, y, r] of [[222, 92, 18], [282, 92, 18], [252, 76, 22], [232, 72, 14], [272, 72, 14]]) ball(g, x, y, r, r, '#ffffff', { line: 3.5, gloss: false, shade: 0.12 });
  ball(g, 252, 110, 32, 34, '#ffd0a6', { line: 3.5, gloss: false, shade: 0.12 });
  eyes(g, 252, 104, 8, { lookX: 0.4, lookY: 0.2, ink: INK, line: 2.5 });
  g.lineWidth = 3;
  g.strokeStyle = INK;
  g.beginPath();
  g.arc(244, 106, 11, 0, Math.PI * 2);
  g.moveTo(271, 106);
  g.arc(260, 106, 11, 0, Math.PI * 2);
  g.stroke();
  ball(g, 252, 120, 7, 6, '#ff9a8a', { line: 2.5, gloss: false, shade: 0 });
  const tache = new Path2D();
  tache.moveTo(252, 126);
  tache.quadraticCurveTo(236, 120, 228, 134);
  tache.quadraticCurveTo(242, 134, 252, 130);
  tache.quadraticCurveTo(262, 134, 276, 134);
  tache.quadraticCurveTo(268, 120, 252, 126);
  flat(g, tache, '#ffffff', 2.5);
  g.restore();
  slab(g, 230, 170, 44, 10, BRASS, { r: 2, line: 2.5, shade: 0.2 });
}

function background(): HTMLCanvasElement {
  bg ??= cached(960, 440, (g) => {
    wall(g, 0, 0, 960, 300, WALL, '#f98470', 56, 28);
    g.fillStyle = '#ffd1a0';
    for (let x = 28; x < 960; x += 56) {
      for (let y = 30; y < 290; y += 46) {
        g.beginPath();
        g.arc(x, y + ((x / 56) % 2) * 23, 3.5, 0, Math.PI * 2);
        g.fill();
      }
    }
    boards(g, 0, 300, 960, 84, '#b8683a', true, 52, 21);
    slab(g, -10, 292, 980, 14, '#8a3f22', { r: 3, line: 3, shade: 0.25 });
    floorBoards(g, 384, 56, '#d08a46');
    slab(g, -10, 0, 980, 22, '#8a3f22', { r: 0, line: 4, shade: 0.3 });
    // rug
    const rug = poly([330, 396, 640, 396, 680, 440, 290, 440]);
    inked(g, rug, '#2fb0a0', { b: { x: 290, y: 396, w: 390, h: 44 }, ink: INK, line: 3.5, shade: 0.1, gloss: false });
    g.lineWidth = 4;
    g.strokeStyle = BRASS;
    g.stroke(poly([344, 403, 626, 403, 656, 436, 314, 436]));

    portrait(g);

    // fireplace of big rounded stones
    slab(g, 176, 220, 170, 166, STONE, { r: 6, line: 4, shade: 0.08, seed: 9 });
    const r = rng(31);
    g.save();
    g.beginPath();
    g.rect(176, 220, 170, 166);
    g.clip();
    for (let y = 224; y < 386; y += 22) {
      for (let x = 180 + ((y / 22) % 2) * 16; x < 346; x += 36) {
        flat(g, wobblyRect(x, y, 32, 18, 7, 1.5, x * y), mix(STONE, r() < 0.5 ? '#ffffff' : '#b9a8e0', 0.25), 2.5);
      }
    }
    g.restore();
    slab(g, 166, 208, 190, 18, WOOD, { r: 4, line: 4, shade: 0.25 });
    const mouthP = new Path2D();
    mouthP.moveTo(204, 386);
    mouthP.lineTo(204, 282);
    mouthP.quadraticCurveTo(261, 242, 318, 282);
    mouthP.lineTo(318, 386);
    mouthP.closePath();
    flat(g, mouthP, '#5a2a5e', 4);
    g.save();
    g.clip(mouthP);
    g.fillStyle = '#4a2050';
    g.fillRect(290, 250, 40, 140);
    g.restore();
    // ash heap and a charred log
    const heap = new Path2D();
    heap.moveTo(208, 388);
    heap.quadraticCurveTo(230, 356, 262, 360);
    heap.quadraticCurveTo(296, 356, 314, 388);
    heap.closePath();
    inked(g, heap, '#c9bfd8', { b: { x: 208, y: 356, w: 106, h: 32 }, ink: INK, line: 3, shade: 0.18, gloss: false });
    slab(g, 226, 358, 64, 12, '#6b3a2a', { r: 6, line: 3, shade: 0.2 });
    // fire tool stand
    rod(g, [368, 252, 368, 384], 4, IRON);
    slab(g, 356, 380, 26, 8, IRON, { r: 3, line: 3 });

    // coat stand with the master's coat and hat
    rod(g, [104, 100, 104, 382], 7, '#8a3f22');
    slab(g, 78, 376, 52, 10, '#8a3f22', { r: 4, line: 3 });
    const coat = poly([88, 116, 120, 116, 142, 300, 124, 322, 84, 322, 66, 300]);
    inked(g, coat, '#2fb0a0', { b: { x: 66, y: 116, w: 76, h: 206 }, ink: INK, line: 4, shade: 0.14, gloss: false });
    rod(g, [104, 122, 104, 312], 2, shadowOf('#2fb0a0', 0.3), INK);
    slab(g, 74, 238, 26, 24, shadowOf('#2fb0a0', 0.18), { r: 4, line: 3, shade: 0 });
    for (const y of [150, 190, 230, 270]) ball(g, 112, y, 4, 4, BRASS, { line: 2, gloss: false });
    ball(g, 104, 106, 32, 9, '#8a5cff', { line: 3.5, gloss: false });
    slab(g, 84, 76, 40, 30, '#8a5cff', { r: 6, line: 3.5, shade: 0.14 });
    slab(g, 84, 94, 40, 7, '#ff5fa2', { r: 2, line: 2.5, shade: 0 });

    // bookshelf of bright books
    slab(g, 378, 38, 204, 232, WOOD, { r: 4, line: 4, shade: 0.1, seed: 4 });
    flat(g, wobblyRect(390, 50, 180, 212, 2), '#7a3220', 3);
    const colors = ['#ff5fa2', '#4fc3ff', '#7bd23a', '#ffcf2e', '#8a5cff', '#ff9f1c', '#2fb0a0'];
    for (let row = 0; row < 4; row++) {
      const y = 50 + row * 53;
      slab(g, 386, y + 46, 188, 8, WOOD, { r: 2, line: 3, shade: 0.3 });
      let x = 394;
      while (x < 560) {
        const w = 11 + Math.floor(r() * 8);
        const h = 30 + Math.floor(r() * 12);
        if (x + w > 568) break;
        const lean = r() < 0.12 && x + w + 8 < 560;
        const c = colors[Math.floor(r() * colors.length)];
        g.save();
        if (lean) {
          g.translate(x, y + 46);
          g.rotate(0.18);
          g.translate(-x, -(y + 46));
        }
        slab(g, x, y + 46 - h, w, h, c, { r: 2, line: 2.5, shade: 0.2 });
        g.fillStyle = CREAM;
        g.fillRect(x + 2, y + 46 - h + 6, w - 4, 3);
        g.restore();
        x += w + (lean ? 6 : 1);
      }
    }

    // writing desk
    for (const x of [372, 552]) slab(g, x, 304, 16, 84, WOOD, { r: 3, line: 3, shade: 0.25 });
    slab(g, 380, 286, 180, 38, '#d08a46', { r: 4, line: 3, shade: 0.2 });
    for (const x of [410, 506]) slab(g, x, 300, 24, 8, BRASS, { r: 3, line: 2.5, shade: 0.2 });
    slab(g, 360, 268, 220, 22, '#e0a060', { r: 5, line: 4, shade: 0.3, seed: 5 });
    // ink pot, quill and the half-written letter
    slab(g, 520, 252, 18, 18, '#3b2a8f', { r: 4, line: 3, shade: 0.2 });
    const quill = new Path2D();
    quill.moveTo(530, 256);
    quill.quadraticCurveTo(536, 226, 560, 212);
    quill.quadraticCurveTo(552, 236, 530, 256);
    flat(g, quill, '#ffffff', 2.5);
    g.save();
    g.translate(478, 262);
    g.rotate(0.06);
    flat(g, wobblyRect(-22, -7, 44, 14, 2), CREAM, 2.5);
    g.restore();

    // alcove frame
    g.lineWidth = 14;
    g.strokeStyle = INK;
    g.stroke(ALCOVE());
    g.lineWidth = 8;
    g.strokeStyle = STONE;
    g.stroke(ALCOVE());

    // tower door with iron bands and the lock plate
    door(g, 784, 74, 142, 312, '#a85a2e', true, 6);
    for (const y of [150, 330]) {
      slab(g, 794, y, 122, 12, IRON, { r: 3, line: 3, shade: 0.2 });
      for (let x = 804; x < 916; x += 26) ball(g, x, y + 6, 3.5, 3.5, '#c9d4e8', { line: 2, gloss: false, shade: 0 });
    }
    slab(g, 820, 206, 70, 66, BRASS, { r: 10, line: 4, shade: 0.16 });
    ball(g, 812, 296, 9, 9, '#c9d4e8', { line: 3, gloss: false });
    flat(g, wobblyRect(808, 292, 8, 8, 1), INK, 0);
  });
  return bg;
}

function dials(s: RoomState): number[] {
  return s.nums.dials;
}

export const parlour: RoomDef = {
  id: 'parlour',
  name: 'The Parlour',
  intro:
    'At the top of the stair is the master\'s parlour: books, a cold hearth, a portrait of Odo himself scowling kindly through his spectacles.\n\n' +
    'A heavy door leads on up the tower. It has a lock of three dials, and someone has unscrewed its handle.',
  outro: 'The dials click home, the brass handle turns, and cold night air rushes down the last stairway: up to the master\'s star room.',
  views: {
    main: [
      { id: 'portrait', x: 188, y: 44, w: 128, h: 138, label: 'Portrait of the master' },
      { id: 'bookshelf', x: 378, y: 38, w: 204, h: 220, label: 'Bookshelf' },
      { id: 'fireplace', x: 168, y: 208, w: 186, h: 178, label: 'Fireplace' },
      { id: 'ashes', x: 206, y: 352, w: 112, h: 36, label: 'Ashes in the grate' },
      { id: 'poker', x: 352, y: 238, w: 32, h: 150, label: 'Fire poker', when: (s) => !s.flags.poker },
      { id: 'coat', x: 62, y: 72, w: 84, h: 314, label: 'Coat stand' },
      { id: 'desk', x: 360, y: 266, w: 220, h: 120, label: 'Writing desk' },
      { id: 'candle', x: 432, y: 208, w: 36, h: 62, label: 'Candle stub', when: (s) => !s.flags.candle },
      { id: 'alcove', x: 604, y: 90, w: 142, h: 300, label: (s) => (s.flags.lit ? 'Painted alcove' : 'Dark alcove') },
      { id: 'door', x: 784, y: 74, w: 142, h: 312, label: 'Tower door' },
      { id: 'doorlock', x: 818, y: 204, w: 74, h: 70, label: 'Three-dial lock' },
    ],
    mural: [],
    dials: [0, 1, 2].map((i) => ({ id: `dial${i}`, x: 260 + i * 160, y: 120, w: 120, h: 170, label: `Turn dial ${i + 1}` })),
  },
  initial: () => ({ flags: {}, nums: { dials: [0, 0, 0] } }),
  interact(a, id, item) {
    const s = a.s;
    switch (id) {
      case 'portrait':
        if (item) return false;
        a.say('Master Odo, painted twenty years ago. A brass plate reads: "Time is a riddle. Wind it gently." Very him.');
        return true;
      case 'bookshelf':
        if (item) return false;
        a.say('Horology, astronomy, a well-thumbed book of riddles. Nothing tucked behind them; I checked.');
        return true;
      case 'fireplace':
        if (item) return false;
        a.say('The fire went out hours ago. Odd: the grate is heaped with ashes, as if something were buried in them.');
        return true;
      case 'ashes':
        if (item === 'poker') {
          if (s.flags.handle) {
            a.say('Nothing else in there but soot.');
            return true;
          }
          a.solve('handle');
          a.sfx('scrape');
          a.give('handle');
          a.say('You rake through the ashes with the poker and drag out... a brass door handle! Sooty, but whole.');
          return true;
        }
        if (item) return false;
        a.say(s.flags.handle ? 'Just ashes now.' : 'Something with a brass corner pokes out of the ashes. They\'re still warm underneath; I\'m not digging in with my hands.');
        return true;
      case 'poker':
        a.solve('poker');
        a.give('poker');
        a.say('You take the fire poker. Long, iron, with a hooked tip.');
        return true;
      case 'coat':
        if (item) return false;
        if (!s.flags.matches) {
          a.solve('matches');
          a.give('matches');
          a.say('The master\'s old coat. In the pocket: a box of matches and a toffee wrapper.');
        } else a.say('Just the coat and the toffee wrapper now.');
        return true;
      case 'desk':
        if (item) return false;
        a.say('A letter, half written: "...and if the girl is half as sharp as I think, she\'ll be on the roof by one o\'clock." Hmm.');
        return true;
      case 'candle':
        a.solve('candle');
        a.give('candle');
        a.say('A candle stub in a brass dish. Unlit, of course.');
        return true;
      case 'alcove':
        if (s.flags.lit) {
          if (item) return false;
          a.goto('mural');
          a.say('A painted mural of the sky. Beneath it the master has lettered: "First the moon climbs, then the stars wake, last the sun comes home."');
          return true;
        }
        if (item === 'lit-candle') {
          a.remove('lit-candle');
          a.solve('lit');
          a.sfx('match');
          a.goto('mural');
          a.say('You set the candle in the alcove\'s sconce. The dark wall blooms into a painted sky with words beneath it.');
          return true;
        }
        if (item === 'candle') {
          a.say('An unlit candle won\'t help in there. I need a flame.');
          return true;
        }
        if (item) return false;
        a.say('An alcove, pitch dark. I think there\'s something painted on the wall, but I can\'t make it out without a light.');
        return true;
      case 'doorlock':
        if (item) return false;
        a.goto('dials');
        a.say(s.flags.dials ? 'The dials are set: moon, star, sun. The lock is open.' : 'Three brass dials, each showing a sun, a moon or a star.');
        return true;
      case 'door':
        if (item === 'handle') {
          a.remove('handle');
          a.solve('fitted');
          a.sfx('click');
          if (s.flags.dials) {
            a.sfx('unlock');
            a.complete();
          } else a.say('The handle slides onto the spindle. It turns, but the dial lock still holds the door fast.');
          return true;
        }
        if (item) return false;
        if (s.flags.fitted && s.flags.dials) {
          a.complete();
          return true;
        }
        if (s.flags.dials) a.say('The lock is open, but without a handle I can\'t turn the latch. Just a bare square spindle.');
        else if (s.flags.fitted) a.say('The handle turns, but the three-dial lock still holds.');
        else a.say('The door up the tower. A three-dial lock, and the handle has been taken off, leaving a bare square spindle.');
        return true;
    }
    const m = /^dial(\d)$/.exec(id);
    if (m) {
      if (item) return false;
      if (s.flags.dials) {
        a.say('The lock is already open. Best not to scramble it.');
        return true;
      }
      const i = Number(m[1]);
      dials(s)[i] = (dials(s)[i] + 1) % SYMBOLS.length;
      if (dials(s).every((v, k) => v === TARGET[k])) {
        a.solve('dials');
        a.sfx('unlock');
        a.say(s.flags.fitted ? 'Moon, star, sun. Clunk! The lock opens, and the handle is already in place.' : 'Moon, star, sun. Clunk! Something inside the lock gives way. Now for that missing handle.');
        if (s.flags.fitted) a.complete();
      } else {
        a.sfx('dial');
        a.say(`Dial ${i + 1} now shows the ${SYMBOLS[dials(s)[i]]}.`);
      }
      return true;
    }
    return false;
  },
  hints: [
    { done: (s) => !!s.flags.lit || !!s.flags.dials || s.inv.includes('lit-candle'), text: 'The alcove is too dark to see. You need a lit candle: take the candle from the desk and the matches from the coat on the stand, then combine them.' },
    { done: (s) => !!s.flags.lit || !!s.flags.dials, text: 'Use the lit candle on the dark alcove.' },
    { done: (s) => !!s.flags.dials, text: 'The mural says: moon, then stars, then sun. Set the three dials on the tower door in that order.' },
    { done: (s) => !!s.flags.handle || !!s.flags.fitted, text: 'The door handle is hidden in the fireplace ashes. Use the fire poker on them.' },
    { done: () => false, text: 'Use the brass handle on the tower door.' },
  ],
  draw(g, s, t) {
    g.drawImage(background(), 0, 0);
    // alcove contents
    if (s.flags.lit) {
      g.save();
      g.clip(ALCOVE());
      sky(g, 960, 392, '#6a4fd8', '#ffb38a');
      g.restore();
      drawSymbol(g, 'moon', 650, 150, 20);
      drawSymbol(g, 'star', 700, 198, 11);
      drawSymbol(g, 'star', 640, 222, 9);
      drawSymbol(g, 'star', 692, 246, 8);
      drawSymbol(g, 'sun', 675, 312, 26, t);
      halo(g, 675, 350, 36, '#fff2a8', 0.25);
      slab(g, 660, 372, 30, 7, BRASS, { r: 3, line: 2.5 });
      slab(g, 668, 354, 14, 19, CREAM, { r: 3, line: 2.5, shade: 0.2 });
      const f = Math.sin(t * 13) * 1.5;
      const fl = new Path2D();
      fl.moveTo(675, 336 - f);
      fl.quadraticCurveTo(684, 348, 675, 354);
      fl.quadraticCurveTo(666, 348, 675, 336 - f);
      flat(g, fl, '#ff9f1c', 2.5);
    } else {
      flat(g, ALCOVE(), '#3b2a8f', 0);
      g.save();
      g.clip(ALCOVE());
      g.fillStyle = '#33247c';
      g.beginPath();
      g.ellipse(675, 392, 80, 40, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
      // two shy eyes in the dark: only a cobweb spider, but it reads as "can't see a thing"
      const bl = (t % 4.2) < 0.15 ? 0.9 : 0;
      eyes(g, 690, 214, 5, { blink: bl, ink: INK, line: 1.5, lookX: -0.5 });
    }
    // brass corner peeking from the ashes, and a warm ember
    if (!s.flags.handle) {
      g.save();
      g.translate(274, 362);
      g.rotate(-0.4);
      slab(g, -8, -4, 18, 9, BRASS, { r: 3, line: 2.5, shade: 0.2 });
      g.restore();
      const a = Math.max(0, Math.sin(t * 1.7 + 1));
      if (a > 0.1) flat(g, starPath(284, 356, 7 * a, 0.3, 4, 0), '#ffffff', 2);
      flat(g, ellipsePath(242, 378, 8, 4), Math.sin(t * 3) > 0 ? '#ff6b3d' : '#ff9f1c', 2);
    }
    if (!s.flags.poker) {
      rod(g, [368, 248, 368, 382, 377, 376], 4, IRON);
      slab(g, 361, 236, 15, 14, BRASS, { r: 5, line: 3, shade: 0.2 });
    }
    if (!s.flags.candle) {
      slab(g, 434, 260, 32, 8, BRASS, { r: 3, line: 2.5, shade: 0.2 });
      slab(g, 442, 230, 16, 32, CREAM, { r: 4, line: 3, shade: 0.2 });
      rod(g, [450, 230, 450, 223], 2, INK);
    }
    // the three little dials on the lock plate
    for (let i = 0; i < 3; i++) {
      ball(g, 836 + i * 19, 239, 9, 9, '#3b2a8f', { line: 2.5, gloss: false, shade: 0 });
      drawSymbol(g, SYMBOLS[dials(s)[i]], 836 + i * 19, 239, 7, t);
    }
    if (s.flags.fitted) {
      slab(g, 804, 288, 16, 16, BRASS, { r: 4, line: 2.5 });
      slab(g, 812, 291, 30, 10, '#ffdd55', { r: 5, line: 2.5, shade: 0.25 });
    }
    // the oil lamp on the wall between shelf and alcove
    rod(g, [765, 130, 765, 160], 3, BRASS);
    halo(g, 765, 122, 34, '#fff2a8', 0.2);
    flat(g, ellipsePath(765, 122, 8, 11), '#fff3a0', 2.5);
    slab(g, 756, 130, 18, 10, BRASS, { r: 3, line: 2.5 });
  },
  drawCloseup(g, s, t) {
    if (s.view === 'mural') {
      closeupPanel(g, '#ff8f7a');
      g.save();
      const pane = wobblyRect(190, 44, 580, 250, 14, 1.5, 3);
      g.clip(pane);
      sky(g, 960, 320, '#6a4fd8', '#ffb38a');
      g.restore();
      g.lineWidth = 4;
      g.strokeStyle = INK;
      g.stroke(wobblyRect(190, 44, 580, 250, 14, 1.5, 3));
      g.setLineDash([4, 14]);
      g.lineCap = 'round';
      g.lineWidth = 6;
      g.strokeStyle = CREAM;
      g.beginPath();
      g.moveTo(300, 150);
      g.quadraticCurveTo(480, 110, 650, 220);
      g.stroke();
      g.setLineDash([]);
      drawSymbol(g, 'moon', 290, 106, 46);
      const r = rng(77);
      for (let i = 0; i < 8; i++) drawSymbol(g, 'star', 390 + r() * 200, 120 + r() * 100, 9 + r() * 10);
      drawSymbol(g, 'sun', 680, 236, 50, t);
      for (const [x, n] of [[290, '1'], [490, '2'], [680, '3']] as const) {
        ball(g, x - 52, n === '1' ? 66 : n === '2' ? 74 : 180, 15, 15, CREAM, { line: 3, gloss: false });
        caption(g, n, x - 52, n === '1' ? 67 : n === '2' ? 75 : 181, 17, '#ff6b3d');
      }
      caption(g, 'FIRST THE MOON CLIMBS, THEN THE STARS WAKE,', 480, 322, 17);
      caption(g, 'LAST THE SUN COMES HOME.', 480, 348, 17);
      return;
    }
    if (s.view !== 'dials') return;
    closeupPanel(g, '#7a4fd8');
    slab(g, 220, 56, 520, 266, BRASS, { r: 24, line: 5, shade: 0.1, seed: 4 });
    for (const [x, y] of [[240, 76], [720, 76], [240, 302], [720, 302]]) ball(g, x, y, 7, 7, '#ffe680', { line: 2.5, gloss: false });
    for (let i = 0; i < 3; i++) {
      const x = 320 + i * 160;
      ball(g, x, 192, 68, 68, shadowOf(BRASS, 0.4), { line: 5, gloss: false, shade: 0 });
      ball(g, x, 186, 68, 68, '#ffdd55', { line: 5, shade: 0.1, gloss: false });
      flat(g, ellipsePath(x, 186, 54, 54), '#3b2a8f', 4);
      drawSymbol(g, SYMBOLS[dials(s)[i]], x, 186, 40, t);
      flat(g, poly([x, 114, x - 11, 98, x + 11, 98]), '#ff6b3d', 3);
      caption(g, String(i + 1), x, 284, 20);
    }
    caption(g, s.flags.dials ? 'UNLOCKED!' : 'CLICK A DIAL TO TURN IT', 480, 350, 20, s.flags.dials ? '#7bd23a' : '#ffffff');
  },
};
