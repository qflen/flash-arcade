import type { RoomDef, RoomState } from './types';
import { SERIF, cached, caption, closeupPanel, dust, glow, planks, rng, rr, shade } from './art';

/** Dial symbols, in the order a dial cycles through them. */
export const SYMBOLS = ['sun', 'moon', 'star'] as const;
const TARGET = [1, 2, 0]; // moon, star, sun

let bg: HTMLCanvasElement | null = null;

export function drawSymbol(g: CanvasRenderingContext2D, kind: (typeof SYMBOLS)[number], x: number, y: number, r: number, t = 0): void {
  g.save();
  g.translate(x, y);
  if (kind === 'sun') {
    g.fillStyle = '#f2b544';
    g.strokeStyle = '#f2b544';
    g.lineWidth = Math.max(1.5, r * 0.12);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + t * 0.2;
      g.beginPath();
      g.moveTo(Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6);
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      g.stroke();
    }
    g.beginPath();
    g.arc(0, 0, r * 0.48, 0, Math.PI * 2);
    g.fill();
  } else if (kind === 'moon') {
    g.fillStyle = '#e8e6d8';
    g.beginPath();
    g.arc(0, 0, r * 0.8, Math.PI * 0.35, Math.PI * 1.65, false);
    g.arc(r * 0.35, -r * 0.08, r * 0.62, Math.PI * 1.5, Math.PI * 0.5, true);
    g.closePath();
    g.fill();
  } else {
    g.fillStyle = '#bfe0ff';
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const rad = i % 2 === 0 ? r * 0.9 : r * 0.38;
      g.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    g.closePath();
    g.fill();
  }
  g.restore();
}

function background(): HTMLCanvasElement {
  bg ??= cached(960, 440, (g) => {
    // striped burgundy wallpaper
    g.fillStyle = '#4a2027';
    g.fillRect(0, 0, 960, 300);
    for (let x = 0; x < 960; x += 34) {
      g.fillStyle = '#56262e';
      g.fillRect(x, 0, 14, 300);
      g.fillStyle = 'rgba(214,170,90,0.12)';
      g.fillRect(x + 16, 0, 2, 300);
    }
    planks(g, 0, 300, 960, 84, '#3f2418', 21, true, 52);
    g.fillStyle = '#22120b';
    g.fillRect(0, 294, 960, 10);
    g.fillRect(0, 380, 960, 6);
    g.fillStyle = '#22140b';
    g.fillRect(0, 0, 960, 22);
    planks(g, 0, 386, 960, 54, '#5a3620', 23, false, 18);
    // rug
    g.fillStyle = '#6e2a2a';
    g.beginPath();
    g.moveTo(330, 396);
    g.lineTo(640, 396);
    g.lineTo(680, 440);
    g.lineTo(290, 440);
    g.closePath();
    g.fill();
    g.strokeStyle = '#d6aa5a';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(342, 402);
    g.lineTo(628, 402);
    g.lineTo(660, 436);
    g.lineTo(310, 436);
    g.closePath();
    g.stroke();

    // portrait of the master
    g.fillStyle = '#b8862f';
    g.fillRect(190, 46, 124, 134);
    g.fillStyle = '#2c3a33';
    g.fillRect(200, 56, 104, 114);
    g.fillStyle = '#3d2a3e';
    g.beginPath();
    g.moveTo(214, 170);
    g.quadraticCurveTo(252, 120, 290, 170);
    g.fill();
    g.fillStyle = '#e8c4a0';
    g.beginPath();
    g.ellipse(252, 104, 22, 27, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#f1efe8';
    g.beginPath();
    g.ellipse(232, 114, 9, 16, 0.2, 0, Math.PI * 2);
    g.ellipse(272, 114, 9, 16, -0.2, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.ellipse(252, 80, 20, 8, 0, Math.PI, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#b8862f';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(243, 102, 6, 0, Math.PI * 2);
    g.moveTo(267, 102);
    g.arc(261, 102, 6, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#9a5a4a';
    g.fillRect(246, 118, 12, 3);
    g.fillStyle = '#d6aa5a';
    g.fillRect(232, 172, 40, 6);

    // fireplace
    g.fillStyle = '#6c6a66';
    g.fillRect(176, 220, 170, 166);
    const r = rng(31);
    for (let y = 220; y < 386; y += 18) {
      for (let x = 176 + ((y / 18) % 2) * 14; x < 346; x += 28) {
        g.fillStyle = shade('#77736d', 0.85 + r() * 0.3);
        g.fillRect(x + 1, y + 1, Math.min(26, 345 - x), 16);
      }
    }
    g.fillStyle = '#3b2418';
    g.fillRect(168, 210, 186, 14);
    g.fillStyle = '#0d0806';
    g.beginPath();
    g.moveTo(204, 386);
    g.lineTo(204, 280);
    g.quadraticCurveTo(261, 244, 318, 280);
    g.lineTo(318, 386);
    g.closePath();
    g.fill();
    g.fillStyle = '#56524d';
    g.beginPath();
    g.ellipse(261, 386, 52, 18, 0, Math.PI, Math.PI * 2);
    g.fill();
    g.fillStyle = '#6f6a63';
    for (let i = 0; i < 18; i++) g.fillRect(218 + r() * 84, 372 + r() * 12, 3, 2);
    // charred log
    g.fillStyle = '#211510';
    rr(g, 224, 362, 70, 12, 6);
    g.fill();
    // fire tool stand
    g.fillStyle = '#2f2f33';
    g.fillRect(366, 250, 4, 136);
    g.fillRect(356, 380, 24, 6);

    // coat stand
    g.fillStyle = '#3a2214';
    g.fillRect(100, 100, 8, 284);
    g.fillRect(78, 378, 52, 8);
    g.fillStyle = '#2a2430';
    g.beginPath();
    g.ellipse(104, 104, 30, 8, 0, 0, Math.PI * 2);
    g.fill();
    g.fillRect(84, 80, 40, 24);
    g.fillStyle = '#7a4a2b';
    g.beginPath();
    g.moveTo(88, 118);
    g.lineTo(120, 118);
    g.lineTo(140, 300);
    g.lineTo(122, 320);
    g.lineTo(86, 320);
    g.lineTo(68, 300);
    g.closePath();
    g.fill();
    g.fillStyle = '#5e3820';
    g.fillRect(102, 120, 4, 196);
    g.fillRect(76, 240, 22, 22);
    g.strokeStyle = '#3d2414';
    g.lineWidth = 2;
    g.strokeRect(76, 240, 22, 22);

    // bookshelf
    g.fillStyle = '#3a2214';
    g.fillRect(380, 40, 200, 230);
    g.fillStyle = '#1e110a';
    g.fillRect(390, 50, 180, 212);
    const colors = ['#7c2b2b', '#2b5a7c', '#2d6b46', '#8a6a2a', '#5a3a6e', '#7a4a2b', '#3d4f5c'];
    for (let row = 0; row < 4; row++) {
      const y = 50 + row * 53;
      g.fillStyle = '#3a2214';
      g.fillRect(390, y + 47, 180, 6);
      let x = 392;
      while (x < 560) {
        const w = 8 + Math.floor(r() * 8);
        const h = 30 + Math.floor(r() * 14);
        if (x + w > 568) break;
        g.fillStyle = colors[Math.floor(r() * colors.length)];
        g.fillRect(x, y + 47 - h, w, h);
        g.fillStyle = 'rgba(230,200,140,0.5)';
        g.fillRect(x + 1, y + 47 - h + 5, w - 2, 2);
        x += w + 1;
      }
    }

    // writing desk
    g.fillStyle = '#5e3b22';
    g.fillRect(372, 300, 16, 86);
    g.fillRect(552, 300, 16, 86);
    g.fillStyle = '#4a2e1b';
    g.fillRect(380, 286, 180, 38);
    g.fillStyle = '#b8862f';
    g.fillRect(410, 302, 24, 5);
    g.fillRect(506, 302, 24, 5);
    planks(g, 360, 270, 220, 18, '#7a5030', 4, false, 18);
    // ink and quill
    g.fillStyle = '#1b1b24';
    rr(g, 520, 254, 18, 16, 3);
    g.fill();
    g.strokeStyle = '#f3ead2';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(530, 256);
    g.quadraticCurveTo(540, 230, 556, 220);
    g.stroke();
    g.fillStyle = '#efe2c0';
    g.save();
    g.translate(478, 264);
    g.rotate(0.06);
    g.fillRect(-20, -6, 40, 12);
    g.restore();

    // alcove arch
    g.fillStyle = '#2a120f';
    g.beginPath();
    g.moveTo(604, 392);
    g.lineTo(604, 150);
    g.quadraticCurveTo(675, 70, 746, 150);
    g.lineTo(746, 392);
    g.closePath();
    g.fill();

    // tower door
    g.fillStyle = '#1e120a';
    g.fillRect(784, 74, 142, 312);
    g.fillStyle = '#4a2c18';
    g.beginPath();
    g.moveTo(794, 386);
    g.lineTo(794, 130);
    g.quadraticCurveTo(855, 64, 916, 130);
    g.lineTo(916, 386);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.35)';
    g.lineWidth = 2;
    for (let x = 816; x < 916; x += 22) {
      g.beginPath();
      g.moveTo(x, 110);
      g.lineTo(x, 386);
      g.stroke();
    }
    g.fillStyle = '#2f2f33';
    for (const y of [150, 330]) {
      g.fillRect(794, y, 122, 10);
      for (let x = 802; x < 916; x += 26) {
        g.fillStyle = '#5b5e63';
        g.beginPath();
        g.arc(x, y + 5, 2.5, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#2f2f33';
      }
    }
    // lock plate
    g.fillStyle = '#9a7a3a';
    rr(g, 822, 208, 66, 62, 8);
    g.fill();
    g.strokeStyle = '#5a4520';
    g.stroke();
    // bare spindle
    g.fillStyle = '#8a7a5a';
    g.beginPath();
    g.arc(812, 296, 8, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#2e2a24';
    g.fillRect(808, 292, 8, 8);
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
      g.beginPath();
      g.moveTo(604, 392);
      g.lineTo(604, 150);
      g.quadraticCurveTo(675, 70, 746, 150);
      g.lineTo(746, 392);
      g.closePath();
      g.clip();
      const sky = g.createLinearGradient(0, 100, 0, 390);
      sky.addColorStop(0, '#1a2550');
      sky.addColorStop(0.55, '#5a4a7a');
      sky.addColorStop(1, '#d98a4a');
      g.fillStyle = sky;
      g.fillRect(604, 90, 142, 302);
      drawSymbol(g, 'moon', 650, 150, 18);
      drawSymbol(g, 'star', 700, 200, 10);
      drawSymbol(g, 'star', 640, 222, 8);
      drawSymbol(g, 'star', 690, 246, 7);
      drawSymbol(g, 'sun', 675, 318, 24, t);
      g.globalCompositeOperation = 'lighter';
      glow(g, 675, 372, 140, '255,180,90', 0.3 + 0.04 * Math.sin(t * 11));
      g.globalCompositeOperation = 'source-over';
      g.restore();
      g.fillStyle = '#b8862f';
      g.fillRect(660, 372, 30, 6);
      g.fillStyle = '#f3ead2';
      g.fillRect(669, 356, 12, 16);
      g.fillStyle = '#ffb33b';
      const f = Math.sin(t * 13) * 1.5;
      g.beginPath();
      g.moveTo(675, 340 - f);
      g.quadraticCurveTo(681, 350, 675, 355);
      g.quadraticCurveTo(669, 350, 675, 340 - f);
      g.fill();
    } else {
      const grad = g.createRadialGradient(675, 260, 10, 675, 260, 150);
      grad.addColorStop(0, '#0a0504');
      grad.addColorStop(1, '#2a120f');
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(610, 392);
      g.lineTo(610, 152);
      g.quadraticCurveTo(675, 80, 740, 152);
      g.lineTo(740, 392);
      g.closePath();
      g.fill();
    }
    // brass corner peeking from the ashes
    if (!s.flags.handle) {
      g.fillStyle = '#c9a03f';
      g.fillRect(270, 370, 10, 4);
      const a = 0.3 + 0.5 * Math.max(0, Math.sin(t * 1.7 + 1));
      g.fillStyle = `rgba(255,230,150,${a})`;
      g.fillRect(276, 368, 2, 2);
    }
    if (!s.flags.poker) {
      g.fillStyle = '#3d3f44';
      g.fillRect(366, 244, 5, 140);
      g.fillStyle = '#b8862f';
      rr(g, 362, 238, 13, 12, 4);
      g.fill();
      g.strokeStyle = '#3d3f44';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(368, 384);
      g.lineTo(376, 378);
      g.stroke();
    }
    if (!s.flags.candle) {
      g.fillStyle = '#b8862f';
      rr(g, 434, 262, 32, 7, 3);
      g.fill();
      g.fillStyle = '#f3ead2';
      rr(g, 442, 230, 16, 32, 3);
      g.fill();
      g.strokeStyle = '#222';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(450, 230);
      g.lineTo(450, 224);
      g.stroke();
    }
    // the three little dials on the lock plate
    for (let i = 0; i < 3; i++) {
      g.fillStyle = '#2a1d12';
      g.beginPath();
      g.arc(836 + i * 19, 239, 8, 0, Math.PI * 2);
      g.fill();
      drawSymbol(g, SYMBOLS[dials(s)[i]], 836 + i * 19, 239, 6, t);
    }
    if (s.flags.fitted) {
      g.fillStyle = '#d9b250';
      rr(g, 806, 290, 12, 12, 3);
      g.fill();
      rr(g, 812, 292, 26, 8, 4);
      g.fill();
    }
    // window-less room: one oil lamp on the desk side and the hearth's faint ember
    g.globalCompositeOperation = 'lighter';
    glow(g, 480, 150, 360, '255,170,90', 0.1 + 0.015 * Math.sin(t * 7));
    if (!s.flags.handle) glow(g, 261, 374, 60, '255,90,40', 0.12 + 0.05 * Math.sin(t * 2));
    g.globalCompositeOperation = 'source-over';
    dust(g, t, 480, 200, 300, 8);
  },
  drawCloseup(g, s, t) {
    if (s.view === 'mural') {
      closeupPanel(g, '#2a1a24');
      const sky = g.createLinearGradient(0, 40, 0, 330);
      sky.addColorStop(0, '#16204a');
      sky.addColorStop(0.5, '#4d3f70');
      sky.addColorStop(1, '#e09a52');
      g.fillStyle = sky;
      rr(g, 190, 44, 580, 280, 12);
      g.fill();
      drawSymbol(g, 'moon', 290, 100, 40);
      const r = rng(77);
      for (let i = 0; i < 9; i++) drawSymbol(g, 'star', 380 + r() * 220, 120 + r() * 90, 6 + r() * 10);
      drawSymbol(g, 'sun', 680, 270, 44, t);
      g.strokeStyle = 'rgba(255,240,200,0.35)';
      g.setLineDash([6, 8]);
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(290, 150);
      g.quadraticCurveTo(480, 120, 660, 230);
      g.stroke();
      g.setLineDash([]);
      g.font = `italic 20px ${SERIF}`;
      g.textAlign = 'center';
      g.fillStyle = '#f3e2b8';
      g.fillText('"First the moon climbs, then the stars wake,', 480, 346);
      g.fillText('last the sun comes home."', 480, 372);
      return;
    }
    if (s.view !== 'dials') return;
    closeupPanel(g, '#3a2a1a');
    g.fillStyle = '#9a7a3a';
    rr(g, 220, 70, 520, 270, 20);
    g.fill();
    g.strokeStyle = '#5a4520';
    g.lineWidth = 4;
    g.stroke();
    for (let i = 0; i < 3; i++) {
      const x = 320 + i * 160;
      g.fillStyle = '#5a4520';
      g.beginPath();
      g.arc(x, 200, 66, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#1e1610';
      g.beginPath();
      g.arc(x, 200, 58, 0, Math.PI * 2);
      g.fill();
      drawSymbol(g, SYMBOLS[dials(s)[i]], x, 200, 40, t);
      g.fillStyle = '#f1d38a';
      g.beginPath();
      g.moveTo(x, 122);
      g.lineTo(x - 8, 110);
      g.lineTo(x + 8, 110);
      g.closePath();
      g.fill();
      caption(g, String(i + 1), x, 292, 16);
    }
    caption(g, s.flags.dials ? 'Unlocked' : 'Click a dial to turn it', 480, 372, 18);
  },
};
