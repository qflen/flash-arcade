import { at, bevel, c, col, cream, crimp, dot, ink, line, oval, paper, path, rect, red, rnd, screen, screw, shade, star, v, wear, say } from './art/pen';
import { letters, lettersWidth } from './art/letters';
import { badge, backdrop, cloud, crown, dial, drum, gauge, insert, lidBox, pressed, reels, rugBand, signPlate, sticker } from './art/lid';
import { PAINTS, tankTop, tinToy, toyBounds } from './art/toy';
import { pickup } from './art/field';
import { owned, shelf, type Profile } from './store';

export type Action =
  | 'play' | 'party' | 'quickplay' | 'cpu' | 'two' | 'how' | 'portal' | 'sound' | 'shop'
  | 'easy' | 'normal' | 'hard' | 'back' | 'copy' | 'cancel' | 'practice'
  | 'pause' | 'resume' | 'restart' | 'forfeit' | 'rematch' | 'home'
  | 'quality' | 'music'
  | 'paint0' | 'paint1' | 'paint2' | 'paint3' | 'paint4';

export type Screen = 'loading' | 'splash' | 'title' | 'play' | 'cpu' | 'how' | 'shop' | 'lobby' | 'match' | 'pause' | 'results';
export type Target = { x: number; y: number; w: number; h: number; action: Action; label: string };

const AXIS = 320;
const SPONSOR = 'KETTLE & CO. TOYS';

function centred(t: string, h: number, opts: Parameters<typeof letters>[4] = {}) {
  const w = lettersWidth(t, h, opts);
  return w;
}

/** A chunky bevelled display heading, centred on x. */
function heading(t: string, x: number, y: number, h: number, fill = '#e0442a', room = 560) {
  const track = Math.max(4, Math.round(h * 0.3));
  const fit = lettersWidth(t, h, { track });
  const size = fit > room ? (h * room) / fit : h;
  const w = lettersWidth(t, size, { track });
  letters(t, x - w / 2, y, size, {
    col: fill,
    key: cream,
    track,
    weight: 700,
    bevel: ['#ffc79a', '#7d1d10'],
    glow: ['#3d1a2c', 5],
    plate: [1.4, 2, '#254a63'],
  });
  return w;
}

export class Menus {
  targets: Target[] = [];
  private hot: Action | null = null;
  private muted = false;

  paint(screen: Screen, options: {
    status: { phase: string; link?: string; seat?: 0 | 1; result?: string; voted?: boolean; opponentVoted?: boolean };
    elapsed: number;
    muted: boolean;
    copied: boolean;
    scores: [number, number];
    local: 0 | 1;
    hot: Action | null;
    difficulty: number;
    mode: 'solo' | 'two' | 'online';
    profile: Profile;
    quality: 0 | 1 | 2;
    music: boolean;
    loading: number;
  }) {
    this.targets = [];
    this.hot = options.hot;
    this.muted = options.muted;
    switch (screen) {
      case 'loading': this.loading(options.loading); break;
      case 'splash': this.splash(); break;
      case 'title': this.title(options); break;
      case 'play': this.play(); break;
      case 'cpu': this.cpu(options.difficulty); break;
      case 'how': this.how(); break;
      case 'shop': this.shop(options); break;
      case 'lobby': this.lobby(options); break;
      case 'pause': this.pause(options.mode === 'online'); break;
      case 'results': this.results(options); break;
      default: break;
    }
    return this.targets;
  }

  private plate(action: Action, label: string, x: number, y: number, w: number, h: number, size = 20) {
    pressed(x, y, w, h, label, size, this.hot === null || this.hot === action);
    this.targets.push({ action, x, y, w, h, label });
  }

  private link(action: Action, label: string, x: number, y: number, h = 11, colour = '#2f4a5c', room = 0) {
    if (room) {
      const wide = lettersWidth(label, h, { track: 6 });
      if (wide > room) h *= room / wide;
    }
    const w = lettersWidth(label, h, { track: 6 }) + 10;
    const hot = this.hot === action;
    letters(label, x - w / 2, y - h / 2, h, { col: hot ? red : colour, key: null, track: 6, weight: 700 });
    if (hot) line(`M${x - w / 2 + 2} ${y + h / 2 + 2.5} H${x + w / 2 - 2}`, red, 1.6);
    this.targets.push({ action, x, y, w, h: h + 10, label });
  }

  private loading(amount: number) {
    rect(0, 0, 640, 480, '#141019');
    rect(0, 0, 640, 480, null, 0, '#000000', 0);
    for (let i = 0; i < 14; i++) rect(0, 40 + i * 30, 640, 1, '#ffffff08');
    at(AXIS, 196, 1, 0, () => {
      letters('PENNYCOIL', -centred('PENNYCOIL', 26, { track: 10 }) / 2, -40, 26, { col: '#f4e6c0', key: null, track: 10, weight: 18 });
      dot(0, 0, 17, null, '#f4e6c0', 2.4);
      letters('7', -6, -14, 20, { col: '#f4e6c0', key: null, track: 0, weight: 20 });
      letters('WORKS', -centred('WORKS', 21, { track: 14 }) / 2, 26, 21, { col: '#f4e6c0', key: null, track: 14, weight: 18 });
    });
    gauge(150, 286, 340, 16, Math.max(0.02, amount));
    say(`${Math.round(amount * 100)}%`, AXIS, 318, 12, '#e9d9ae');
    say('WINDING THE TOYS', AXIS, 254, 9, '#a89e86', 'bold');
    // the studio's own back-of-box small print
    say('A PENNYCOIL WORKS GAME · LOADING ASSETS AND SOUND', AXIS, 440, 7, '#6b6250');
  }

  private splash() {
    rect(0, 0, 640, 480, '#141019');
    at(AXIS, 226, 1, 0, () => {
      shade(14, 0, 0, '#ffb44b66', () => dot(0, 0, 40, '#2a2130', '#f4e6c0', 2.6));
      letters('7', -12, -30, 44, { col: '#f4e6c0', key: null, track: 0, weight: 20 });
      letters('PENNYCOIL', -centred('PENNYCOIL', 30, { track: 12 }) / 2, 62, 30, {
        col: '#f9d46a',
        key: null,
        track: 12,
        weight: 18,
        bevel: ['#fff3c0', '#7a4a12'],
        glow: ['#c86a1099', 10],
      });
      letters('WORKS', -centred('WORKS', 20, { track: 22 }) / 2, 104, 20, { col: '#f4e6c0', key: null, track: 22, weight: 18 });
      letters('TOY TANKS SINCE 1954', -centred('TOY TANKS SINCE 1954', 8, { track: 8 }) / 2, 142, 8, { col: '#8f8571', key: null, track: 8, weight: 26 });
    });
  }

  private title(options: Parameters<Menus['paint']>[1]) {
    lidBox(() => {
      backdrop(150);
      cloud(520, 116, 0.46);
      rugBand(258, 224);
      at(196, 340, 0.8, -0.03, () => tinToy(PAINTS.tiger));
      signPlate(26, 14, 330, 112, -0.02);
    });
    sticker(330, 96, 0.54, -0.18);
    insert(486, 240, 240, 296, 6, 0.005);
    rect(486 - 76, 116, 152, 18, '#dcc79a', 2, ink, 1.4);
    letters('SELECT', 486 - lettersWidth('SELECT', 9, { track: 12 }) / 2, 120, 9, {
      col: '#4a3c26',
      key: null,
      track: 12,
      weight: 700,
    });
    line(`M${486 - 70} 142 H${486 + 70}`, '#c0a877', 1.2);
    this.plate('play', 'PLAY', 486, 174, 190, 42, 24);
    this.link('how', 'HOW TO PLAY', 486, 212, 11, '#2f4a5c', 190);
    this.link('portal', 'MORE GAMES', 486, 235, 11, '#2f4a5c', 190);
    this.link('shop', 'TOY SHOP', 486, 257, 10, '#6b5f47', 190);
    line(`M${486 - 70} 274 H${486 + 70}`, '#c0a877', 1);
    this.link('sound', this.muted ? 'SOUND: OFF' : 'SOUND: ON', 486, 294, 8.4, '#5a4c33', 200);
    this.link('music', options.music ? 'MUSIC: ON' : 'MUSIC: OFF', 486, 316, 8.4, '#5a4c33', 200);
    this.link('quality', `QUALITY: ${['LOW', 'MEDIUM', 'HIGH'][options.quality]}`, 486, 338, 8.4, '#5a4c33', 200);
    rect(20, 404, 600, 56, '#efdfb2', 3, '#c0a071', 1.4);
    badge(64, 432, 0.56);
    letters(`SPONSORED BY ${SPONSOR}`, 104, 424, 7, { col: '#7d4c24', key: null, track: 5, weight: 700 });
    letters('A PENNYCOIL WORKS GAME · TIN SMITHS SINCE 1954', 104, 438, 6.4, { col: '#8f6b44', key: null, track: 5, weight: 700 });
  }

  private play() {
    lidBox(() => {
      backdrop(150);
      rugBand(240, 232);
      at(126, 336, 0.52, -0.05, () => tinToy(PAINTS.tiger));
      at(528, 326, 0.44, 0.06, () => tinToy(PAINTS.shark, true));
    });
    insert(AXIS, 250, 300, 292, 6, 0.004);
    heading('PLAY', AXIS, 124, 22, '#e0442a', 200);
    line(`M${AXIS - 96} 152 H${AXIS + 96}`, '#c0a877', 1.2);
    const rows: [Action, string][] = [
      ['party', 'PARTY WITH A FRIEND'],
      ['quickplay', 'FIND A RIVAL NOW'],
      ['cpu', 'PLAY THE CPU'],
      ['two', 'TWO ON ONE KEYBOARD'],
    ];
    rows.forEach(([action, label], i) => {
      this.plate(action, label, AXIS, 182 + i * 42, 250, 32, 13);
    });
    this.plate('back', 'BACK', AXIS, 368, 140, 26, 11);
  }

  private cpu(level: number) {
    lidBox(() => {
      backdrop(150);
      rugBand(236, 236);
      at(214, 420, 0.5, 0.03, () => tinToy(PAINTS.shark, true));
      at(452, 428, 0.42, -0.04, () => tinToy(PAINTS.brass, true));
    });
    insert(AXIS, 244, 296, 250, 6, -0.004);
    heading('CHOOSE A RIVAL', AXIS, 140, 15, '#e0442a', 268);
    const names = ['MILK-TOOTH', 'CHARGER', 'PIT BULL'];
    names.forEach((label, i) => {
      this.plate((['easy', 'normal', 'hard'] as Action[])[i], label, AXIS, 186 + i * 42, 236, 30, 13);
    });
    if (level >= 0) {
      for (let i = 0; i < 3; i++) star(376, 182 + level * 42, 4, i <= level ? '#e0442a' : '#b9ad93', ink, 1);
    }
    this.plate('back', 'BACK', AXIS, 336, 130, 26, 11);
  }

  private how() {
    lidBox(() => {
      backdrop(150);
      rugBand(300, 172);
    });
    insert(AXIS, 240, 470, 328, 6, 0.003);
    heading('HOW TO PLAY', AXIS, 106, 18, '#e0442a', 420);
    const rows: [string, string][] = [
      ['WASD', 'DRIVE AND STEER'],
      ['SPACE', 'FIRE A SHELL'],
      ['ARROWS + ENTER', 'PLAYER TWO'],
    ];
    rows.forEach(([key, text], i) => {
      const y = 146 + i * 30;
      const size = Math.min(11, (11 * 120) / Math.max(120, lettersWidth(key, 11, { track: 3 })));
      rect(126, y - 10, 130, 22, col.deep2, 2, ink, 1.6);
      letters(key, 126 + (130 - lettersWidth(key, size, { track: 3 })) / 2, y - 10 + (22 - size) / 2, size, {
        col: cream,
        key: null,
        track: 3,
        weight: 700,
      });
      letters(text, 272, y - 6, 10, { col: '#4a4436', key: null, track: 5, weight: 700 });
    });
    line('M126 240 H514', '#c0a877', 1.2);
    const tips = ['ONE HIT AND THE TOY IS OUT.', 'SHELLS RICOCHET — USE THE CORNERS.', 'FIRST TO THREE ROUNDS TAKES THE MATCH.'];
    tips.forEach((t, i) => letters(t, 126, 252 + i * 20, 9, { col: '#5c5440', key: null, track: 4, weight: 700 }));
    for (const [i, gift] of (['spring', 'oil'] as const).entries()) {
      const x = 140 + i * 210;
      pickup(x, 336, gift, 0);
      const note = gift === 'spring' ? 'SPRING: A TURN FASTER' : 'OIL: A QUICKER TRIGGER';
      letters(note, x + 22, 332, 8.4, { col: '#5c5440', key: null, track: 4, weight: 700 });
    }
    at(486, 296, 0.62, 0.34, () => tankTop(PAINTS.shark, 1));
    this.plate('back', 'BACK', AXIS, 372, 140, 26, 11);
  }

  private shop(options: Parameters<Menus['paint']>[1]) {
    lidBox(() => {
      backdrop(150);
      rugBand(330, 142);
    });
    insert(AXIS, 248, 540, 350, 6, 0.002);
    heading('TOY SHOP', AXIS, 104, 18, '#e0442a', 300);
    const record = options.profile;
    const summary = record.played
      ? `${record.wins} WON · ${record.losses} LOST · ${record.played} PLAYED`
      : 'NO MATCHES YET. WIND ONE UP.';
    letters(summary, AXIS - lettersWidth(summary, 8.4, { track: 6 }) / 2, 132, 8.4, { col: '#8a7d60', key: null, track: 6, weight: 700 });

    for (const [i, row] of shelf.entries()) {
      const x = 92 + i * 114;
      const mine = row.skin === record.skin;
      const have = owned(record, row);
      rect(x - 46, 156, 92, 130, mine ? '#ffe7ab' : have ? '#f6e8c2' : '#e6dcc0', 4, mine ? '#c0331c' : '#bda878', mine ? 2.2 : 1.4);
      if (mine) {
        const tag = lettersWidth('MINE', 7, { track: 6 }) + 8;
        rect(x - tag / 2, 148, tag, 12, '#c0331c', 2, ink, 1.2);
        letters('MINE', x - tag / 2 + 4, 149.4, 7, { col: cream, key: null, track: 6, weight: 700 });
      }
      const paint = have ? PAINTS[row.skin] : PAINTS.tin;
      const flip = row.skin === 'shark';
      const box = toyBounds(paint, flip);
      const fit = Math.min((92 - 14) / box.w, (130 - 14) / box.h);
      at(x - (box.x + box.w / 2) * fit, 224 - (box.y + box.h / 2) * fit, fit, 0, () => tinToy(paint, flip));
      if (!have) {
        c.save();
        c.globalAlpha = 0.55;
        rect(x - 46, 156, 92, 130, '#8c8878', 4);
        c.restore();
        at(x + 28, 170, 0.8, 0, () => {
          rect(-7, -2, 14, 11, '#f4e9c9', 2, ink, 1.6);
          path('M-4.4 -2 V-5 A4.4 4.4 0 0 1 4.4 -5 V-2', null, ink, 1.8);
        });
      }
      letters(row.name, x - lettersWidth(row.name, 9.4, { track: 7 }) / 2, 292, 9.4, { col: have ? '#3d3a30' : '#7d7767', key: null, track: 7, weight: 700 });
      const note = have ? row.note : row.need;
      const size = Math.min(6.6, (80 * 6.6) / Math.max(80, lettersWidth(note, 6.6, { track: 4 })));
      letters(note, x - lettersWidth(note, size, { track: 4 }) / 2, 306, size, { col: '#8a7d60', key: null, track: 4, weight: 700 });
      this.targets.push({ action: (['paint0', 'paint1', 'paint2', 'paint3', 'paint4'] as Action[])[i], x, y: 222, w: 92, h: 130, label: row.name });
    }
    line('M96 334 H544', '#c0a877', 1.2);
    const note = 'YOUR PAINT FOLLOWS YOU INTO PLAY.';
    letters(note, AXIS - lettersWidth(note, 8, { track: 6 }) / 2, 346, 8, { col: '#7a7158', key: null, track: 6, weight: 700 });
    this.plate('back', 'BACK', AXIS, 388, 160, 30, 13);
  }

  private lobby(options: Parameters<Menus['paint']>[1]) {
    const { status, elapsed, copied } = options;
    const party = status.phase === 'hosting' || status.phase === 'connecting';
    const searching = status.phase === 'searching' || status.phase === 'still-searching';
    const left = status.phase === 'opponent-left';
    const reconnecting = status.phase === 'reconnecting' || status.phase === 'opponent-disconnected';
    const code = status.link ? (new URL(status.link).searchParams.get('room') ?? 'K7P4MX') : 'K7P4MX';
    const title = party ? 'PARTY' : searching ? 'QUICKPLAY' : left ? 'RIVAL GONE' : reconnecting ? 'HOLD ON' : 'RESULT';

    lidBox(() => {
      backdrop(120);
      rugBand(330, 142);
      cloud(88, 108, 0.44);
      cloud(560, 120, 0.34);
      if (party) {
        at(112, 404, 0.44, -0.04, () => tinToy(PAINTS.tiger));
        at(566, 408, 0.38, 0.05, () => tinToy(PAINTS.shark, true));
        at(452, 408, 1, 0, () => {
          c.save();
          c.setLineDash([5, 4]);
          path('M-24 0 A24 24 0 1 0 24 0 A24 24 0 1 0 -24 0', '#b9a37a', '#8f8a76', 2);
          c.restore();
          const tag = lettersWidth('RIVAL', 6.6, { track: 7 });
          letters('RIVAL', -tag / 2, 30, 6.6, { col: '#8b8271', key: null, track: 7, weight: 700 });
        });
      } else if (left) {
        at(536, 392, 0.44, 0.42, () => {
          path('M-40 -7 L40 -7 L45 0 L40 7 L-40 7 L-45 0Z', '#f7ecc8', '#2a4a3a', 2.2);
          for (let i = 0; i < 3; i++) rect(-26 + i * 19, -5, 7, 10, '#2a4a3a', 1.2);
        });
        line('M492 418 Q508 396 536 382', col.deep2, 2.2);
      } else {
        at(112, 412, 0.4, -0.04, () => tinToy(PAINTS.tiger));
        at(548, 404, 0.4, 0.05, () => tinToy(PAINTS.shark, true));
      }
    });

    insert(AXIS, 74, 452, 54, 5, 0.002);
    heading(title, AXIS, 56, 18, '#e0442a', 380);
    badge(528, 74, 0.58);

    insert(AXIS, 226, 452, 224, 6, 0);
    if (party) {
      const label = 'ROOM CODE';
      letters(label, AXIS - lettersWidth(label, 9, { track: 12 }) / 2, 140, 9, { col: col.deep, key: null, track: 12, weight: 700 });
      reels(code, 184, 30);
    } else if (searching) {
      at(0, -60, 1, 0, () => dial(`${String(Math.floor(elapsed / 60)).padStart(1, '0')}:${String(elapsed % 60).padStart(2, '0')}`));
    } else {
      const sub = left ? 'MATCH ENDED' : reconnecting ? 'HOLD ON' : 'FINAL SCORE';
      letters(sub, AXIS - lettersWidth(sub, 9.4, { track: 6 }) / 2, 142, 9.4, { col: col.deep, key: null, track: 6, weight: 700 });
      reels(`${options.scores[0]}-${options.scores[1]}`, 186, 30);
    }

    const text = (t: string, y: number, size = 11, colour = '#3d3a30') => say(t, AXIS, y, size, colour);
    if (party) {
      text('Waiting for a friend to wind you up…', 228, 11);
      c.font = 'bold 8.4px Arial, Helvetica, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = '#5a523f';
      const full = status.link ?? 'https://qflen.github.io/flash-arcade/games/tin-tussle/?room=K7P4MX';
      const cut = full.replace('/flash-arcade/games/tin-tussle/?room=', '/flash-arcade/games/\ntin-tussle/?room=');
      cut.split('\n').forEach((row, i) => c.fillText(row, AXIS - 60, 252 + i * 12));
      this.plate('copy', copied ? 'COPIED!' : 'COPY LINK', 480, 258, 118, 28, 10);
      this.link('home', 'LEAVE PARTY', AXIS, 308, 7.6, '#7a7260');
      return;
    }
    if (searching) {
      text(elapsed > 29 ? 'Still looking. Want a warm-up?' : 'Searching for a rival in your region…', 274, 11);
      this.plate('practice', 'PLAY THE CPU', 212, 308, 164, 28, 10);
      this.plate('cancel', 'STOP SEARCH', 430, 308, 148, 28, 9.4);
      return;
    }
    if (left) {
      text('Your rival upped and left. The score stands.', 234, 11);
      this.plate('quickplay', 'FIND ANOTHER', 212, 282, 160, 30, 10);
      this.plate('cpu', 'PLAY THE CPU', 430, 282, 152, 30, 10);
      this.link('home', 'MAIN MENU', AXIS, 314, 9, '#3f3a2e');
      return;
    }
    if (reconnecting) {
      text('Winding the other toy back up…', 256, 11);
      return;
    }
    text(
      status.voted ? 'Waiting for your rival to agree…' : `${status.result === 'forfeit' ? 'Your rival forfeited.' : 'Good tussle.'} Rematch?`,
      244,
      11,
    );
    if (status.voted) drum('…', AXIS, 282, 32, 28);
    else this.plate('rematch', 'REMATCH', AXIS, 282, 178, 32, 13);
    this.link('home', 'MAIN MENU', AXIS, 318, 9, '#5d5747');
  }

  private pause(online: boolean) {
    rect(-4, -4, 648, 488, '#1a121baa');
    insert(AXIS, 246, 260, online ? 214 : 232, 6, 0.006);
    heading('PAUSED', AXIS, 176, 20, '#e0442a', 220);
    this.plate('resume', 'CARRY ON', AXIS, 226, 196, 36, 14);
    if (online) {
      this.plate('forfeit', 'FORFEIT MATCH', AXIS, 272, 196, 28, 10);
      this.link('home', 'LEAVE MATCH', AXIS, 314, 10, '#5d5747');
    } else {
      this.plate('restart', 'RESTART ROUND', AXIS, 272, 196, 30, 11);
      this.link('home', 'MAIN MENU', AXIS, 316, 10, '#5d5747');
    }
  }

  private results(options: Parameters<Menus['paint']>[1]) {
    const won = options.scores[0] > options.scores[1];
    lidBox(() => {
      backdrop(140);
      rugBand(286, 186);
      at(196, 350, 0.6, -0.05, () => tinToy(PAINTS.tiger));
      at(468, 344, 0.5, 0.05, () => tinToy(PAINTS.shark, true));
      if (won) crown(196, 262, 0.6, 0.25);
    });
    insert(AXIS, 250, 288, 236, 6, 0);
    heading(won ? 'YOU WIN' : 'YOU LOSE', AXIS, 146, 18, won ? '#e0442a' : '#2f6a86', 250);
    reels(`${options.scores[0]}-${options.scores[1]}`, 202, 28);
    this.plate('rematch', 'PLAY AGAIN', AXIS, 254, 200, 34, 14);
    this.link('portal', 'MORE GAMES', AXIS, 294, 10, '#2f4a5c');
    this.link('home', 'MAIN MENU', AXIS, 316, 9, '#5d5747');
    const record = options.profile;
    const line2 = record.played ? `${record.wins} WON · ${record.losses} LOST` : 'FIRST MATCH';
    letters(line2, AXIS - lettersWidth(line2, 7.4, { track: 6 }) / 2, 342, 7.4, { col: '#8a7d60', key: null, track: 6, weight: 700 });
  }
}

export { paper };
void [bevel, crimp, dot, oval, rnd, screen, screw, star, v, wear, gauge, cloud, paper, say];
