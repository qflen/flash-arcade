import type { RoomDef, RoomState } from './types';
import { SERIF, cached, caption, clock, closeupPanel, dust, glow, planks, rng, rr, shade, wallpaper } from './art';

const TARGET_HOUR = 4;

let bg: HTMLCanvasElement | null = null;

function background(): HTMLCanvasElement {
  bg ??= cached(960, 440, (g) => {
    wallpaper(g, 0, 0, 960, 300, '#2c4234', '#345040', 7);
    planks(g, 0, 300, 960, 84, '#4b2f1d', 11, true, 48);
    g.fillStyle = '#26170d';
    g.fillRect(0, 294, 960, 10);
    g.fillRect(0, 380, 960, 6);
    // floor
    const fl = g.createLinearGradient(0, 384, 0, 440);
    fl.addColorStop(0, '#3e2817');
    fl.addColorStop(1, '#5c3c22');
    g.fillStyle = fl;
    g.fillRect(0, 384, 960, 56);
    g.strokeStyle = 'rgba(0,0,0,0.3)';
    g.lineWidth = 1;
    for (const y of [398, 416, 438]) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(960, y);
      g.stroke();
    }
    const r = rng(5);
    for (let i = 0; i < 30; i++) {
      const y = [384, 398, 416][i % 3];
      const x = r() * 960;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (x - 480) * 0.08, y + 16);
      g.stroke();
    }
    // ceiling beam
    g.fillStyle = '#22140b';
    g.fillRect(0, 0, 960, 24);
    g.fillStyle = '#331f12';
    g.fillRect(0, 20, 960, 6);

    // window
    g.fillStyle = '#2a190e';
    g.fillRect(350, 50, 220, 172);
    const sky = g.createLinearGradient(0, 60, 0, 210);
    sky.addColorStop(0, '#0b1630');
    sky.addColorStop(1, '#24395e');
    g.fillStyle = sky;
    g.fillRect(362, 62, 196, 148);
    g.fillStyle = '#0a0f1c';
    g.beginPath();
    g.moveTo(362, 210);
    for (const [x, y] of [[362, 150], [392, 150], [404, 128], [416, 150], [440, 150], [440, 136], [470, 112], [500, 136], [500, 160], [522, 160], [522, 130], [534, 130], [534, 160], [558, 160], [558, 210]]) g.lineTo(x, y);
    g.fill();
    g.fillStyle = '#ffcf6b';
    for (const [x, y] of [[376, 168], [420, 172], [462, 150], [480, 150], [470, 178], [540, 176]]) g.fillRect(x, y, 6, 8);
    g.strokeStyle = '#2a190e';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(460, 62);
    g.lineTo(460, 210);
    g.moveTo(362, 136);
    g.lineTo(558, 136);
    g.stroke();
    g.fillStyle = '#3c2416';
    g.fillRect(342, 218, 236, 12);

    // shop-hours board
    g.strokeStyle = '#6d5236';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(258, 92);
    g.lineTo(290, 66);
    g.lineTo(322, 92);
    g.stroke();
    g.fillStyle = '#b8862f';
    g.beginPath();
    g.arc(290, 66, 3, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#5a3a22';
    rr(g, 246, 88, 88, 86, 5);
    g.fill();
    g.fillStyle = '#1f2a25';
    g.fillRect(253, 95, 74, 72);
    g.fillStyle = '#e8e4d6';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `bold 9px ${SERIF}`;
    g.fillText('THISTLEWICK', 290, 106);
    g.font = `italic 9px ${SERIF}`;
    g.fillText('clocks mended', 290, 119);
    g.font = `11px ${SERIF}`;
    g.fillText('Open  9', 290, 138);
    g.fillText('Closed  4', 290, 155);

    // shelf of little clocks
    g.fillStyle = '#3c2416';
    g.fillRect(596, 150, 180, 10);
    g.fillRect(610, 160, 6, 16);
    g.fillRect(756, 160, 6, 16);
    const hours = [10, 1, 7, 12, 3];
    [622, 660, 700, 738].forEach((x, i) => {
      g.fillStyle = shade('#6b4226', 0.8 + i * 0.1);
      rr(g, x - 15, 112, 30, 38, 6);
      g.fill();
      clock(g, x, 126, 11, hours[i], { rim: '#c9a25a', minute: i * 13 });
    });
    clock(g, 768, 136, 9, hours[4], { rim: '#8c8f95', minute: 40 });

    // workbench
    g.fillStyle = '#5e3b22';
    g.fillRect(336, 318, 16, 72);
    g.fillRect(590, 318, 16, 72);
    g.fillStyle = '#4a2e1b';
    g.fillRect(330, 286, 282, 34);
    g.fillStyle = '#b8862f';
    rr(g, 455, 298, 34, 8, 3);
    g.fill();
    planks(g, 318, 268, 306, 20, '#7a5030', 2, false, 20);
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.fillRect(318, 286, 306, 3);
    // vise
    g.fillStyle = '#4c5258';
    g.fillRect(330, 246, 28, 22);
    g.fillRect(352, 252, 20, 6);
    // scattered gears
    g.fillStyle = '#c9a25a';
    for (const [x, y, rad] of [[470, 262, 7], [488, 264, 5], [512, 263, 6]]) {
      g.beginPath();
      g.arc(x, y, rad, 0, Math.PI * 2);
      g.fill();
    }
    // note on bench
    g.save();
    g.translate(405, 260);
    g.rotate(-0.08);
    g.fillStyle = '#efe2c0';
    g.fillRect(-30, -11, 60, 22);
    g.strokeStyle = '#5b4a3a';
    g.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.moveTo(-24, -5 + i * 6);
      g.lineTo(18 - i * 8, -5 + i * 6);
      g.stroke();
    }
    g.restore();

    // grate
    g.fillStyle = '#100b08';
    g.beginPath();
    g.moveTo(652, 392);
    g.lineTo(758, 392);
    g.lineTo(770, 428);
    g.lineTo(640, 428);
    g.closePath();
    g.fill();
    g.strokeStyle = '#555a5f';
    g.lineWidth = 4;
    g.stroke();
    for (let i = 1; i < 7; i++) {
      g.beginPath();
      g.moveTo(652 + i * 15, 392);
      g.lineTo(640 + i * 18.5, 428);
      g.stroke();
    }

    // stair door
    g.fillStyle = '#26170d';
    g.fillRect(794, 84, 132, 302);
    g.fillStyle = '#6b4226';
    g.fillRect(804, 94, 112, 292);
    for (const [x, y, h] of [[814, 106, 110], [866, 106, 110], [814, 232, 140], [866, 232, 140]]) {
      g.fillStyle = '#5a361f';
      g.fillRect(x, y, 40, h);
      g.strokeStyle = 'rgba(0,0,0,0.35)';
      g.lineWidth = 2;
      g.strokeRect(x + 4, y + 4, 32, h - 8);
    }
    g.fillStyle = '#b8862f';
    rr(g, 816, 236, 18, 40, 4);
    g.fill();
    g.fillStyle = '#120a05';
    g.beginPath();
    g.arc(825, 250, 4, 0, Math.PI * 2);
    g.fill();
    g.fillRect(823, 252, 4, 12);
    g.fillStyle = '#d6b25a';
    g.beginPath();
    g.arc(825, 290, 7, 0, Math.PI * 2);
    g.fill();

    // grandfather clock body
    const body = g.createLinearGradient(112, 0, 228, 0);
    body.addColorStop(0, '#3a1d12');
    body.addColorStop(0.5, '#62301c');
    body.addColorStop(1, '#3a1d12');
    g.fillStyle = body;
    g.beginPath();
    g.moveTo(108, 184);
    g.lineTo(108, 84);
    g.quadraticCurveTo(170, 46, 232, 84);
    g.lineTo(232, 184);
    g.closePath();
    g.fill();
    g.fillRect(126, 184, 88, 178);
    g.fillRect(114, 360, 112, 48);
    g.fillStyle = '#26130b';
    g.fillRect(108, 180, 124, 8);
    g.fillRect(112, 356, 116, 8);
    g.fillStyle = '#c9a25a';
    g.beginPath();
    g.arc(170, 62, 5, 0, Math.PI * 2);
    g.fill();
    // pendulum window
    g.fillStyle = '#120906';
    rr(g, 145, 200, 50, 144, 20);
    g.fill();
    g.strokeStyle = '#c9a25a';
    g.lineWidth = 2;
    g.stroke();
  });
  return bg;
}

function drawCuckoo(g: CanvasRenderingContext2D, x: number, y: number, out: number, s: number): void {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.fillStyle = '#120906';
  g.fillRect(-9, -8, 18, 16);
  g.fillStyle = '#8a5a2b';
  g.fillRect(-9 - out * 12, -8, 9, 16);
  if (out > 0) {
    g.translate(0, 0);
    g.fillStyle = '#d97b3a';
    g.beginPath();
    g.ellipse(out * 10, 0, 10 * out + 2, 6, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#f2c14e';
    g.beginPath();
    g.moveTo(out * 20 + 1, -2);
    g.lineTo(out * 20 + 8, 0);
    g.lineTo(out * 20 + 1, 2);
    g.fill();
    g.fillStyle = '#111';
    g.fillRect(out * 16, -3, 2, 2);
  }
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
    g.strokeStyle = 'rgba(170,200,255,0.35)';
    g.lineWidth = 1;
    const r = rng(9);
    for (let i = 0; i < 40; i++) {
      const x = 362 + r() * 196;
      const y = 62 + ((r() * 148 + t * (180 + r() * 80)) % 160) - 6;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x - 2, y + 9);
      g.stroke();
    }
    g.restore();
    // grandfather clock face, cuckoo and pendulum
    drawCuckoo(g, 170, 84, s.flags.cuckoo ? Math.min(1, (t - (s.since.cuckoo ?? t)) * 3) * (0.8 + 0.2 * Math.sin(t * 3)) : 0, 0.9);
    clock(g, 170, 132, 34, hourOf(s), { rim: '#c9a25a', roman: false });
    const swing = s.flags.cuckoo ? Math.sin(t * 2.6) * 0.22 : 0.04;
    g.save();
    g.translate(170, 206);
    g.rotate(swing);
    g.strokeStyle = '#c9a25a';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, 104);
    g.stroke();
    g.fillStyle = '#d9b250';
    g.beginPath();
    g.arc(0, 112, 14, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.3)';
    g.beginPath();
    g.arc(-4, 108, 5, 0, Math.PI * 2);
    g.fill();
    g.restore();
    // spool
    if (!s.flags.spool) {
      g.save();
      g.translate(577, 252);
      g.scale(0.8, 0.8);
      g.fillStyle = '#e9dcc0';
      g.fillRect(-12, -14, 24, 28);
      g.fillStyle = '#8a5a2b';
      rr(g, -17, -20, 34, 7, 3);
      g.fill();
      rr(g, -17, 13, 34, 7, 3);
      g.fill();
      g.restore();
    }
    // glint in the drain
    if (!s.flags.key) {
      const a = 0.4 + 0.6 * Math.max(0, Math.sin(t * 2.2));
      g.fillStyle = `rgba(220,230,255,${a})`;
      g.save();
      g.translate(712, 414);
      g.rotate(t * 0.8);
      g.fillRect(-5, -0.8, 10, 1.6);
      g.fillRect(-0.8, -5, 1.6, 10);
      g.restore();
    }
    // hanging lamp
    g.strokeStyle = '#2a1d12';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(690, 24);
    g.lineTo(690, 56);
    g.stroke();
    g.fillStyle = '#3d2c1c';
    g.beginPath();
    g.moveTo(676, 56);
    g.lineTo(704, 56);
    g.lineTo(698, 74);
    g.lineTo(682, 74);
    g.closePath();
    g.fill();
    const flick = 0.92 + 0.08 * Math.sin(t * 9) * Math.sin(t * 2.3);
    g.fillStyle = '#ffd27a';
    g.fillRect(684, 66, 12, 8);
    g.globalCompositeOperation = 'lighter';
    glow(g, 690, 90, 320 * flick, '255,190,100', 0.16);
    glow(g, 170, 132, 60, '255,190,100', 0.06);
    g.globalCompositeOperation = 'source-over';
    dust(g, t, 600, 220, 260, 4);
  },
  drawCloseup(g, s, t) {
    if (s.view !== 'clockface') return;
    closeupPanel(g, '#3a1d12');
    const out = s.flags.cuckoo ? Math.min(1, (t - (s.since.cuckoo ?? t)) * 3) : 0;
    g.fillStyle = '#5a2d1a';
    rr(g, 446, 40, 68, 52, 8);
    g.fill();
    drawCuckoo(g, 480, 66, out, 1.8);
    clock(g, 480, 212, 118, hourOf(s), { rim: '#c9a25a', roman: true });
    for (const [x, dir] of [[284, -1], [676, 1]] as const) {
      g.fillStyle = '#4a2a1a';
      g.beginPath();
      g.arc(x, 214, 40, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#c9a25a';
      g.lineWidth = 3;
      g.stroke();
      g.fillStyle = '#f1d38a';
      g.beginPath();
      g.moveTo(x + dir * 16, 214);
      g.lineTo(x - dir * 10, 198);
      g.lineTo(x - dir * 10, 230);
      g.closePath();
      g.fill();
    }
    caption(g, 'back', 284, 274, 14);
    caption(g, 'forward', 676, 274, 14);
    caption(g, s.flags.cuckoo ? 'Four o\'clock. Cuckoo!' : 'Set the hour', 480, 362, 18);
  },
};
