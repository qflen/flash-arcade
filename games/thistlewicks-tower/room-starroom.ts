import type { RoomDef, RoomState } from './types';
import { SERIF, cached, caption, clock, closeupPanel, glow, planks, rng, rr } from './art';

/** The four little clocks on the wall, left to right; also the puzzle box combination. */
export const WALL_HOURS = [2, 7, 4, 9];
const ROPES = ['red', 'green', 'blue'] as const;
const ROPE_COLORS: Record<(typeof ROPES)[number], string> = { red: '#b83a32', green: '#3f8a4a', blue: '#3a5fa8' };
const RIGHT_ROPE = 'green';

let bg: HTMLCanvasElement | null = null;

function stars(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, n: number, seed: number, t = 0): void {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const tw = 0.5 + 0.5 * Math.sin(t * (1 + r() * 2) + i);
    g.fillStyle = `rgba(255,250,230,${0.35 + 0.65 * tw * r()})`;
    const s = r() < 0.15 ? 2 : 1;
    g.fillRect(x + r() * w, y + r() * h, s, s);
  }
}

function background(): HTMLCanvasElement {
  bg ??= cached(960, 440, (g) => {
    const wall = g.createLinearGradient(0, 0, 0, 300);
    wall.addColorStop(0, '#141c38');
    wall.addColorStop(1, '#25305a');
    g.fillStyle = wall;
    g.fillRect(0, 0, 960, 300);
    // painted constellations on the walls
    const r = rng(41);
    g.strokeStyle = 'rgba(230,210,150,0.22)';
    g.fillStyle = 'rgba(240,220,160,0.55)';
    g.lineWidth = 1;
    for (let c = 0; c < 6; c++) {
      const cx = 40 + c * 160 + r() * 60;
      const cy = 180 + r() * 90;
      let px = cx;
      let py = cy;
      g.beginPath();
      for (let i = 0; i < 4; i++) {
        const nx = px + (r() - 0.3) * 50;
        const ny = py + (r() - 0.5) * 40;
        g.moveTo(px, py);
        g.lineTo(nx, ny);
        g.fillRect(nx - 1.5, ny - 1.5, 3, 3);
        px = nx;
        py = ny;
      }
      g.stroke();
    }
    // vertical ribs of the dome
    g.strokeStyle = 'rgba(0,0,0,0.25)';
    g.lineWidth = 6;
    for (const x of [60, 340, 620, 900]) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 300);
      g.stroke();
    }
    planks(g, 0, 300, 960, 84, '#2c2a40', 51, true, 46);
    g.fillStyle = '#121628';
    g.fillRect(0, 294, 960, 10);
    g.fillRect(0, 380, 960, 6);
    planks(g, 0, 386, 960, 54, '#4a3a2c', 53, false, 18);
    // ceiling with hatch
    g.fillStyle = '#1a1424';
    g.fillRect(0, 0, 960, 40);
    g.fillStyle = '#4a2e1b';
    g.fillRect(410, 4, 140, 34);
    g.strokeStyle = '#2a190e';
    g.lineWidth = 2;
    for (let x = 430; x < 550; x += 22) {
      g.beginPath();
      g.moveTo(x, 4);
      g.lineTo(x, 38);
      g.stroke();
    }
    g.fillStyle = '#5b5e63';
    g.fillRect(410, 14, 140, 5);
    g.fillRect(410, 26, 140, 5);
    // pulleys and cords from the hatch to the wall
    g.fillStyle = '#8c8f95';
    for (const x of [560, 790]) {
      g.beginPath();
      g.arc(x, 28, 7, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = '#c9b48a';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(550, 30);
    g.lineTo(790, 30);
    g.stroke();

    // round window with night sky
    g.fillStyle = '#3a2214';
    g.beginPath();
    g.arc(650, 112, 66, 0, Math.PI * 2);
    g.fill();
    g.save();
    g.beginPath();
    g.arc(650, 112, 56, 0, Math.PI * 2);
    g.clip();
    const sky = g.createLinearGradient(0, 56, 0, 168);
    sky.addColorStop(0, '#050a1c');
    sky.addColorStop(1, '#1b2a55');
    g.fillStyle = sky;
    g.fillRect(590, 50, 120, 120);
    stars(g, 590, 50, 120, 120, 40, 61);
    g.restore();
    g.strokeStyle = '#3a2214';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(594, 112);
    g.lineTo(706, 112);
    g.moveTo(650, 56);
    g.lineTo(650, 168);
    g.stroke();

    // wall clocks board
    g.fillStyle = '#3a2214';
    rr(g, 58, 66, 266, 92, 8);
    g.fill();
    g.fillStyle = '#2a170d';
    rr(g, 64, 72, 254, 80, 6);
    g.fill();
    WALL_HOURS.forEach((h, i) => clock(g, 96 + i * 63, 112, 26, h, { rim: '#c9a25a' }));

    // desk
    g.fillStyle = '#4a2e1b';
    g.fillRect(80, 306, 16, 80);
    g.fillRect(304, 306, 16, 80);
    g.fillRect(90, 296, 220, 30);
    planks(g, 70, 280, 260, 18, '#6a4428', 57, false, 18);
    // star chart on desk
    g.fillStyle = '#d8cba5';
    g.save();
    g.translate(282, 270);
    g.rotate(0.1);
    g.fillRect(-26, -8, 52, 16);
    g.restore();

    // chest of drawers
    g.fillStyle = '#4e301c';
    g.fillRect(616, 248, 130, 138);
    for (let i = 0; i < 3; i++) {
      g.fillStyle = '#5e3a22';
      g.fillRect(624, 256 + i * 42, 114, 36);
      g.fillStyle = '#b8862f';
      g.beginPath();
      g.arc(681, 274 + i * 42, 4, 0, Math.PI * 2);
      g.fill();
    }

    // plaque
    g.fillStyle = '#9a7a3a';
    rr(g, 772, 58, 140, 46, 6);
    g.fill();
    g.fillStyle = '#3a2a14';
    g.font = `italic 11px ${SERIF}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('One cord opens the sky.', 842, 74);
    g.fillText('Mind its colour.  O.T.', 842, 90);
    // cords along the ceiling to the bell ropes
    g.strokeStyle = '#c9b48a';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(790, 30);
    g.lineTo(900, 30);
    g.stroke();
  });
  return bg;
}

function wheels(s: RoomState): number[] {
  return s.nums.box;
}

function drawTelescope(g: CanvasRenderingContext2D, s: RoomState, t: number): void {
  // tripod
  g.strokeStyle = '#3a2214';
  g.lineWidth = 7;
  g.beginPath();
  g.moveTo(500, 250);
  g.lineTo(440, 390);
  g.moveTo(500, 250);
  g.lineTo(560, 390);
  g.moveTo(500, 250);
  g.lineTo(505, 392);
  g.stroke();
  g.save();
  g.translate(500, 240);
  g.rotate(-0.62);
  const grad = g.createLinearGradient(0, -22, 0, 22);
  grad.addColorStop(0, '#e2bd62');
  grad.addColorStop(0.5, '#b8862f');
  grad.addColorStop(1, '#6e4f1a');
  g.fillStyle = grad;
  rr(g, -90, -16, 210, 32, 8);
  g.fill();
  rr(g, 110, -22, 36, 44, 6);
  g.fill();
  g.fillStyle = '#5a3a12';
  g.fillRect(-40, -17, 8, 34);
  g.fillRect(60, -17, 8, 34);
  // eyepiece
  g.fillStyle = '#6e4f1a';
  rr(g, -118, -10, 30, 20, 4);
  g.fill();
  g.fillStyle = s.flags.lens ? '#9fd0ee' : '#120a05';
  g.beginPath();
  g.ellipse(-118, 0, 4, 8, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#1b2a55';
  g.beginPath();
  g.ellipse(146, 0, 5, 18, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();
  if (s.flags.lens) {
    const a = 0.4 + 0.6 * Math.max(0, Math.sin(t * 2));
    g.fillStyle = `rgba(220,240,255,${a})`;
    g.fillRect(398, 307, 3, 3);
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
    stars(g, 594, 56, 112, 112, 14, 62, t);
    g.restore();
    // puzzle box
    g.fillStyle = '#9a7a3a';
    rr(g, 150, 244, 92, 40, 5);
    g.fill();
    g.fillStyle = s.flags.box ? '#2a1d12' : '#b8862f';
    if (s.flags.box) {
      g.fillRect(150, 236, 92, 10);
      g.fillStyle = '#b8862f';
      g.beginPath();
      g.moveTo(150, 238);
      g.lineTo(242, 238);
      g.lineTo(236, 214);
      g.lineTo(156, 214);
      g.closePath();
      g.fill();
    } else {
      rr(g, 146, 236, 100, 12, 4);
      g.fill();
      for (let i = 0; i < 4; i++) {
        g.fillStyle = '#2a1d12';
        g.fillRect(162 + i * 18, 256, 14, 18);
        g.fillStyle = '#f1e4c4';
        g.font = `bold 12px ${SERIF}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(String(wheels(s)[i]), 169 + i * 18, 266);
      }
    }
    drawTelescope(g, s, t);
    // ropes
    const pulledAgo = t - (s.since.pull ?? -99);
    ROPES.forEach((c, i) => {
      const x = 800 + i * 46;
      const sway = Math.sin(t * 1.3 + i) * 2;
      const tug = s.nums.pulled[0] === i ? Math.max(0, 1 - pulledAgo * 2) * 26 : 0;
      g.strokeStyle = '#c9b48a';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x, 30);
      g.lineTo(x, 110);
      g.stroke();
      g.strokeStyle = ROPE_COLORS[c];
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(x, 110);
      g.quadraticCurveTo(x + sway, 220, x + sway * 2, 320 + tug);
      g.stroke();
      g.fillStyle = ROPE_COLORS[c];
      rr(g, x + sway * 2 - 8, 316 + tug, 16, 34, 6);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.25)';
      g.fillRect(x + sway * 2 - 5, 320 + tug, 3, 26);
    });
    // lamp glow
    g.globalCompositeOperation = 'lighter';
    glow(g, 200, 220, 260, '255,190,110', 0.12 + 0.01 * Math.sin(t * 8));
    glow(g, 650, 112, 130, '140,170,255', 0.08);
    g.globalCompositeOperation = 'source-over';
    // desk lamp
    g.fillStyle = '#2a1d12';
    g.fillRect(104, 252, 6, 28);
    g.fillStyle = '#3f6b4a';
    g.beginPath();
    g.moveTo(92, 256);
    g.lineTo(122, 256);
    g.lineTo(114, 240);
    g.lineTo(100, 240);
    g.closePath();
    g.fill();
  },
  drawCloseup(g, s, t) {
    if (s.view === 'clockwall') {
      closeupPanel(g, '#1e2648');
      WALL_HOURS.forEach((h, i) => {
        clock(g, 250 + i * 153, 190, 62, h, { rim: '#c9a25a', roman: true });
        caption(g, ['first', 'second', 'third', 'fourth'][i], 250 + i * 153, 278, 15);
      });
      caption(g, 'Each stopped at a different hour.', 480, 350, 18);
      return;
    }
    if (s.view === 'boxlock') {
      closeupPanel(g, '#3a2a1a');
      g.fillStyle = '#9a7a3a';
      rr(g, 220, 64, 520, 270, 16);
      g.fill();
      g.font = `italic 17px ${SERIF}`;
      g.textAlign = 'center';
      g.fillStyle = '#3a2a14';
      g.fillText('Ask the little clocks, left to right.', 480, 96);
      for (let i = 0; i < 4; i++) {
        const x = 300 + i * 120;
        g.fillStyle = '#2a1d12';
        rr(g, x - 38, 130, 76, 150, 10);
        g.fill();
        const grad = g.createLinearGradient(0, 140, 0, 270);
        grad.addColorStop(0, '#8a8070');
        grad.addColorStop(0.5, '#f1e4c4');
        grad.addColorStop(1, '#8a8070');
        g.fillStyle = grad;
        g.fillRect(x - 30, 140, 60, 130);
        g.fillStyle = 'rgba(42,29,18,0.45)';
        g.font = `bold 22px ${SERIF}`;
        g.textBaseline = 'middle';
        g.fillText(String((wheels(s)[i] + 9) % 10), x, 162);
        g.fillText(String((wheels(s)[i] + 1) % 10), x, 248);
        g.fillStyle = '#2a1d12';
        g.font = `bold 46px ${SERIF}`;
        g.fillText(String(wheels(s)[i]), x, 207);
      }
      caption(g, s.flags.box ? 'Open!' : 'Click a wheel to turn it', 480, 372, 18);
      return;
    }
    if (s.view !== 'scope') return;
    closeupPanel(g, '#0c1024');
    g.save();
    g.beginPath();
    g.arc(480, 210, 180, 0, Math.PI * 2);
    g.clip();
    const sky = g.createLinearGradient(0, 30, 0, 390);
    sky.addColorStop(0, '#040818');
    sky.addColorStop(1, '#2a3a6a');
    g.fillStyle = sky;
    g.fillRect(300, 30, 360, 360);
    stars(g, 300, 30, 360, 220, 90, 71, t);
    // airship drifting
    const ax = 410 - ((t * 3) % 50);
    g.fillStyle = '#c9b48a';
    g.beginPath();
    g.ellipse(ax, 120, 22, 9, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#5a3a22';
    g.fillRect(ax - 6, 131, 12, 5);
    if (Math.sin(t * 4) > 0) glow(g, ax, 138, 12, '255,210,120', 0.9);
    // rooftops
    g.fillStyle = '#0a0e1c';
    g.beginPath();
    g.moveTo(300, 390);
    for (const [x, y] of [[300, 320], [340, 300], [380, 320], [410, 290], [470, 290], [470, 160], [500, 140], [530, 160], [530, 300], [570, 280], [610, 310], [660, 300], [660, 390]]) g.lineTo(x, y);
    g.fill();
    // town hall clock
    clock(g, 500, 196, 16, 12, { rim: '#8c8f95', face: '#e9d9a0', minute: 58 });
    // flagpole and green flag
    g.strokeStyle = '#8c8f95';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(500, 140);
    g.lineTo(500, 70);
    g.stroke();
    g.fillStyle = '#4fbf5f';
    g.beginPath();
    g.moveTo(500, 72);
    for (let i = 0; i <= 10; i++) g.lineTo(500 + i * 5, 72 + Math.sin(t * 5 + i * 0.6) * 3);
    for (let i = 10; i >= 0; i--) g.lineTo(500 + i * 5, 100 + Math.sin(t * 5 + i * 0.6) * 3);
    g.closePath();
    g.fill();
    g.fillStyle = '#ffcf6b';
    for (const [x, y] of [[330, 330], [356, 340], [420, 310], [440, 330], [585, 300], [630, 330]]) g.fillRect(x, y, 6, 8);
    g.restore();
    g.strokeStyle = '#b8862f';
    g.lineWidth = 10;
    g.beginPath();
    g.arc(480, 210, 184, 0, Math.PI * 2);
    g.stroke();
  },
};
