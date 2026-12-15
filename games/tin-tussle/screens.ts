import { at, c, cream, deep, dot, ink, line, paper, path, red, rect, rnd, screen, star, v, wear } from './art/pen';
import { letters, lettersWidth } from './art/letters';
import { backdrop, badge, cloud, crown, dial, drum, lidBox, logo, pressed, reels, sticker, toggle } from './art/lid';
import { PAINTS, tankTop, tinToy, toyBounds } from './art/toy';
import { pickup } from './art/field';
import { owned, shelf, type Profile } from './store';

export type Action =
  | 'play' | 'party' | 'quickplay' | 'cpu' | 'two' | 'how' | 'portal' | 'sound' | 'shop'
  | 'easy' | 'normal' | 'hard' | 'back' | 'copy' | 'cancel' | 'practice'
  | 'pause' | 'resume' | 'restart' | 'forfeit' | 'rematch' | 'home'
  | 'paint0' | 'paint1' | 'paint2' | 'paint3' | 'paint4';

export type Screen = 'splash' | 'title' | 'play' | 'cpu' | 'how' | 'shop' | 'lobby' | 'match' | 'pause' | 'results';
export type Target = { x: number; y: number; w: number; h: number; action: Action; label: string };

export type Choice = { action: Action; xs: number; wide?: boolean; label: string };

const target = (list: Target[], action: Action, x: number, y: number, w: number, h: number, label: string) =>
  list.push({ action, x, y, w, h, label });

function heading(t: string, x: number, y: number, h: number, col = '#8f3325') {
  const track = Math.round(h * 0.42);
  const w = lettersWidth(t, h, { track });
  letters(t, x - w / 2, y, h, { col, key: cream, track, weight: 20, plate: [h * 0.05, h * 0.06, '#254a5e'] });
  return w;
}

function sheet(x: number, y: number, w: number, h: number, a = 0) {
  at(x, y, 1, a, () => {
    rect(-w / 2, -h / 2, w, h, '#f7ecca', 3, ink, 2.4);
    screen(-w / 2, -h / 2, w, h, '#c4a97a44', 4);
    line(`M${-w / 2 + 7} ${-h / 2 + 7} H${w / 2 - 7} M${-w / 2 + 7} ${h / 2 - 7} H${w / 2 - 7}`, '#a8573c', 1.1);
    wear(-w / 2, -h / 2, w, h, 60);
  });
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
  }) {
    this.targets = [];
    this.hot = options.hot;
    this.muted = options.muted;
    switch (screen) {
      case 'splash': this.splash(); break;
      case 'title': this.title(); break;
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

  private plate(action: Action, label: string, x: number, y: number, w: number, h: number, size = 26) {
    pressed(x, y, w, h, label, size, this.hot === null || this.hot === action);
    target(this.targets, action, x, y, w, h, label);
  }

  private link(action: Action, label: string, x: number, y: number, h = 22, col = '#2a3d4e', room = 0) {
    if (room) {
      const wide = lettersWidth(label, h, { track: 8 });
      if (wide > room) h *= room / wide;
    }
    const w = lettersWidth(label, h, { track: 8 }) + 14;
    const hot = this.hot === action;
    letters(label, x - w / 2, y - h / 2, h, { col: hot ? red : col, key: null, track: 8, weight: 700 });
    if (hot) line(`M${x - w / 2 + 2} ${y + h / 2 + 3} H${x + w / 2 - 2}`, red, 2);
    target(this.targets, action, x, y, w, h + 12, label);
  }

  private splash() {
    rect(-20, -20, 1000, 640, '#201d24');
    screen(-20, -20, 1000, 640, '#ffffff10', 4);
    at(480, 268, 1, 0, () => {
      letters('PENNYCOIL', -170, -46, 40, { col: '#f0e2bb', key: null, track: 12, weight: 18 });
      dot(0, 24, 30, null, '#f0e2bb', 3);
      at(0, 24, 1, 0.4, () => {
        letters('7', -7, -18, 34, { col: '#f0e2bb', key: null, track: 0, weight: 20 });
      });
      letters('WORKS', -60, 62, 34, { col: '#f0e2bb', key: null, track: 16, weight: 18 });
      letters('TOY TANKS SINCE 1954', -110, 112, 12, { col: '#b7a98a', key: null, track: 9, weight: 26 });
    });
  }

  private title() {
    lidBox(() => {
      backdrop();
      cloud(389, 391, 1.75);
      cloud(36, 409, 1.14);
      cloud(510, 277, 0.52);
      path('M427 355 L607 306 L581 335Z', '#9c4128');
      at(429, 236, 0.342, -0.13, () => tinToy(PAINTS.shark, true));
      path('M66 510 L270 483 L523 500 L435 522Z', '#64272b9e');
      for (let i = 0; i < 29; i++) {
        const x = rnd(476, 610);
        const y = rnd(353, 502);
        at(x, y, rnd(0.3, 1.4), rnd(-0.4, 0.1), () => path('M0 0 L60 -6 L9 3Z', i % 3 === 0 ? '#692a30' : '#fffce2'));
      }
      at(97, 189, 0.95, 0.095, () => tinToy(PAINTS.tiger));
      for (const [x, y, s] of [
        [363, 213, 16],
        [112, 305, 11],
        [458, 429, 9],
      ])
        star(x, y, s, '#fffdec', null, 1, 0.21, 4, 0.2);
      logo(84, 74, 96, 690);
      badge(156, 494, 1.05);
      sticker(684, 176, 0.78, -0.12);
    });
    sheet(798, 366, 206, 244, -0.012);
    at(798, 276, 1, 0, () => {
      const title2 = 'SELECT';
      const w = lettersWidth(title2, 13, { track: 10 });
      letters(title2, -w / 2, 0, 13, { col: '#7b7261', key: null, track: 10, weight: 700 });
      line(`M${-w / 2} 18 H${w / 2}`, '#b39a6d', 1);
    });
    this.plate('play', 'PLAY', 798, 322, 168, 54, 32);
    this.link('how', 'HOW TO PLAY', 798, 376, 16, '#2a3d4e', 172);
    this.link('portal', 'MORE GAMES', 798, 412, 16, '#2a3d4e', 172);
    this.link('shop', 'TOY SHOP', 798, 448, 14, '#6b6455', 172);
    this.link('sound', this.muted ? 'SOUND OFF' : 'SOUND ON', 798, 480, 13, '#6b6455', 172);
    toggle(892, 546, 26, () => {
      path('M-7 -6 H-3 L2 -10 V10 L-3 6 H-7Z', ink);
      if (this.muted) line('M-11 -10 L11 10', red, 2.6);
      else {
        line('M5 -4 Q10 0 5 4', ink, 1.8);
        line('M8 -7 Q14 0 8 7', ink, 1.6);
      }
    });
  }

  private play() {
    lidBox(() => {
      backdrop();
      at(250, 300, 0.9, -0.06, () => tinToy(PAINTS.tiger));
      at(640, 300, 0.9, 0.06, () => tinToy(PAINTS.shark, true));
    });
    sheet(480, 300, 420, 340, 0.008);
    heading('PLAY', 480, 168, 34);
    line('M320 216 H640', '#b39a6d', 1.2);
    const rows: [Action, string][] = [
      ['party', 'PARTY WITH A FRIEND'],
      ['quickplay', 'FIND A RIVAL NOW'],
      ['cpu', 'PLAY THE CPU'],
      ['two', 'TWO ON ONE KEYBOARD'],
    ];
    rows.forEach(([action, label], i) => {
      const y = 250 + i * 44;
      this.plate(action, label, 480, y, 320, 34, 17);
    });
    this.link('back', 'BACK', 480, 440, 16);
  }

  private cpu(level: number) {
    lidBox(() => {
      backdrop();
      at(480, 300, 1.1, 0.04, () => tinToy(PAINTS.shark, true));
    });
    sheet(480, 300, 380, 260, -0.006);
    heading('CHOOSE YOUR RIVAL', 480, 202, 20);
    const names = ['MILK-TOOTH', 'CHARGER', 'PIT BULL'];
    names.forEach((label, i) => {
      this.plate((['easy', 'normal', 'hard'] as Action[])[i], label, 480, 250 + i * 46, 300, 36, 17);
    });
    if (level >= 0) {
      for (let i = 0; i < 3; i++) star(604, 250 + level * 46, 5, i <= level ? '#c0492f' : '#b9ad93', null, 1);
    }
    this.link('back', 'BACK', 480, 402, 16);
  }

  private how() {
    lidBox(() => {
      backdrop();
    });
    sheet(480, 300, 640, 372, 0.004);
    heading('HOW TO PLAY', 480, 142, 24);
    const rows: [string, string][] = [
      ['WASD', 'STEER, DRIVE AND REVERSE'],
      ['SPACE', 'FIRE A SHELL'],
      ['ARROWS + ENTER', 'PLAYER TWO'],
    ];
    const chip = (label: string) => {
      const wide = lettersWidth(label, 14, { track: 5 });
      return { wide, h: wide > 140 ? (14 * 140) / wide : 14 };
    };
    rows.forEach(([key, text], i) => {
      const y = 194 + i * 32;
      const size = chip(key);
      rect(200, y - 12, 156, 24, '#22394a', 1.4);
      letters(key, 200 + (156 - size.wide) / 2, y - 12 + (24 - size.h) / 2, size.h, { col: cream, key: null, track: 5, weight: 700 });
      letters(text, 372, y - 8, 13, { col: '#3d3a30', key: null, track: 6, weight: 700 });
    });
    line('M200 306 H760', '#b39a6d', 1.1);
    const tips = [
      'ONE HIT AND THE TOY IS OUT.',
      'SHELLS RICOCHET, SO USE THE CORNERS.',
      'FIRST TO THREE ROUNDS TAKES THE MATCH.',
    ];
    tips.forEach((t, i) => letters(t, 200, 320 + i * 25, 12, { col: '#5a523f', key: null, track: 5, weight: 700 }));
    for (const [i, gift] of (['spring', 'oil'] as const).entries()) {
      const x = 214 + i * 238;
      pickup(x, 404, gift, 0);
      const note = gift === 'spring' ? 'SPRING: A TURN FASTER' : 'OIL: A QUICKER TRIGGER';
      letters(note, x + 30, 398, 10.5, { col: '#5a523f', key: null, track: 5, weight: 700 });
    }
    at(704, 206, 0.7, 0.36, () => tankTop(PAINTS.shark, 1));
    this.link('back', 'BACK', 480, 430, 16);
  }

  private lobby(options: Parameters<Menus['paint']>[1]) {
    const { status, elapsed, copied } = options;
    const party = status.phase === 'hosting' || status.phase === 'connecting';
    const searching = status.phase === 'searching' || status.phase === 'still-searching';
    const left = status.phase === 'opponent-left';
    const reconnecting = status.phase === 'reconnecting' || status.phase === 'opponent-disconnected';
    const code = status.link ? (new URL(status.link).searchParams.get('room') ?? 'K7P4MX') : 'K7P4MX';

    lidBox(() => {
      backdrop();
      cloud(150, 430, 1.05);
      if (party) {
        at(148, 206, 0.42, -0.04, () => tinToy(PAINTS.tiger));
        at(762, 250, 1, 0, () => {
          c.save();
          c.setLineDash([7, 6]);
          path('M-46 0 A46 46 0 1 0 46 0 A46 46 0 1 0 -46 0', '#cdbb96', '#8f8a76', 2.2);
          c.restore();
          dot(0, 0, 34, '#c3ae86', '#a8996f', 1.6);
          dot(0, 0, 7, '#e6d9b8', '#a8996f', 1.8);
          const tag = lettersWidth('WAITING', 9, { track: 8 });
          letters('WAITING', -tag / 2, 54, 9, { col: '#8b8271', key: null, track: 8, weight: 700 });
        });
      }
      if (left) {
        at(852, 262, 0.52, 0.42, () => {
          path('M-46 -8 L46 -8 L52 0 L46 8 L-46 8 L-52 0Z', '#f0e7c6', '#2a4a3a', 2.4);
          for (let i = 0; i < 3; i++) rect(-30 + i * 22, -6, 8, 12, '#2a4a3a', 1.4);
        });
        line('M796 306 Q812 268 852 250 M828 274 L842 262 M902 292 Q922 274 938 276', deep, 2.4);
      } else if (!party && !searching) {
        at(810, 486, 0.42, 0.05, () => tinToy(PAINTS.shark, true));
      }
    });

    rect(44, 132, 872, 58, '#f3e7c4', 2, ink, 2.2);
    screen(44, 132, 872, 58, '#c2a87744', 4);
    line('M50 186 H910', '#a8573c', 1.2);
    heading(party ? 'PARTY' : searching ? 'QUICKPLAY' : left ? 'RIVAL GONE' : reconnecting ? 'HOLD ON' : 'RESULT', 452, 146, 26);
    badge(852, 161, 0.68);

    if (party) {
      const label = 'ROOM CODE';
      letters(label, 480 - lettersWidth(label, 12, { track: 14 }) / 2, 198, 12, {
        col: deep,
        key: null,
        track: 14,
        weight: 700,
      });
      reels(code, 250, 40);
    } else if (searching) {
      dial(`${String(Math.floor(elapsed / 60)).padStart(1, '0')}:${String(elapsed % 60).padStart(2, '0')}`);
    } else {
      letters(left ? 'MATCH ENDED' : 'FINAL SCORE', 480 - lettersWidth(left ? 'MATCH ENDED' : 'FINAL SCORE', 14, { track: 9 }) / 2, 194, 14, {
        col: deep,
        key: null,
        track: 9,
        weight: 24,
      });
      reels(`${options.scores[0]}-${options.scores[1]}`, 268, 36);
    }

    sheet(480, 440, 770, 120, 0.003);
    const say = (t: string, y: number, size = 16) => {
      c.font = `bold ${size}px Verdana, Geneva, sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = '#3d3a30';
      c.fillText(t, 480, y);
    };
    if (party) {
      say('Waiting for a friend to wind you up…', 400, 15);
      c.font = 'bold 12px Verdana, Geneva, sans-serif';
      c.fillStyle = '#4a4438';
      const link = status.link ?? 'https://qflen.github.io/flash-arcade/games/tin-tussle/?room=K7P4MX';
      link.replace('/flash-arcade/games/tin-tussle/?room=', '/flash-arcade/games/\ntin-tussle/?room=')
        .split('\n')
        .forEach((row, i) => c.fillText(row, 432, 426 + i * 18));
      this.plate('copy', copied ? 'COPIED!' : 'COPY LINK', 742, 452, 176, 44, 18);
      this.link('home', 'LEAVE PARTY', 480, 530, 13, '#3f3a2e');
      return;
    }
    if (searching) {
      say(elapsed > 29 ? 'Still looking. Want a warm-up?' : 'Searching for a rival in your region…', 368, 15);
      this.plate('practice', 'PLAY THE CPU', 330, 408, 246, 44, 18);
      this.plate('cancel', 'STOP SEARCH', 626, 408, 190, 44, 16);
      return;
    }
    if (left) {
      say('Your rival upped and left. The score stands.', 366, 15);
      this.plate('quickplay', 'FIND ANOTHER', 330, 408, 236, 44, 17);
      this.plate('cpu', 'PLAY THE CPU', 646, 408, 216, 44, 17);
      this.link('home', 'MAIN MENU', 480, 442, 15, '#3f3a2e');
      return;
    }
    if (reconnecting) {
      say('Winding the other toy back up…', 366, 15);
      return;
    }
    say(
      status.voted
        ? 'Waiting for your rival to agree…'
        : `${status.result === 'forfeit' ? 'Your rival forfeited.' : 'Good tussle.'} Rematch?`,
      366,
      15,
    );
    if (status.voted) drum('…', 480, 412, 46, 40);
    else this.plate('rematch', 'REMATCH', 480, 412, 250, 46, 20);
    this.link('home', 'MAIN MENU', 480, 462, 15, '#5d5747');
  }


  private shop(options: Parameters<Menus['paint']>[1]) {
    lidBox(() => {
      backdrop();
      cloud(150, 452, 1.05);
      cloud(812, 400, 0.86);
    });
    sheet(480, 300, 780, 372, 0.002);
    heading('TOY SHOP', 480, 142, 24);
    const record = options.profile;
    const summary = record.played
      ? `${record.wins} WON  ${record.losses} LOST  ${record.played} PLAYED`
      : 'NO MATCHES YET. WIND ONE UP.';
    letters(summary, 480 - lettersWidth(summary, 10, { track: 8 }) / 2, 178, 10, { col: '#6a6250', key: null, track: 8, weight: 700 });

    for (const [i, row] of shelf.entries()) {
      const x = 168 + i * 156;
      const mine = row.skin === record.skin;
      const have = owned(record, row);
      rect(x - 62, 200, 124, 130, mine ? '#e8d7ac' : have ? '#efe3c2' : '#e2dbc6', 3, mine ? '#8f3325' : '#c2b48d', mine ? 2 : 1.2);
      const paint = have ? PAINTS[row.skin] : PAINTS.tin;
      const flip = row.skin === 'shark' || row.skin === 'moss';
      const box = toyBounds(paint, flip);
      const fit = Math.min((124 - 24) / box.w, (130 - 24) / box.h);
      at(x - (box.x + box.w / 2) * fit, 265 - (box.y + box.h / 2) * fit, fit, 0, () => tinToy(paint, flip));
      if (!have) {
        c.save();
        c.globalAlpha = 0.5;
        rect(x - 62, 200, 124, 130, '#8c8878', 3);
        c.restore();
      }
      rect(x - 62, 330, 124, 5, '#c2ab7c', 1);
      letters(row.name, x - lettersWidth(row.name, 12, { track: 9 }) / 2, 340, 12, { col: have ? '#3d3a30' : '#7d7767', key: null, track: 9, weight: 700 });
      const note = row.note;
      const noteSize = Math.min(7.4, (100 * 7.4) / Math.max(100, lettersWidth(note, 7.4, { track: 6 })));
      letters(note, x - lettersWidth(note, noteSize, { track: 6 }) / 2, 356, noteSize, { col: '#7a7260', key: null, track: 6, weight: 700 });
      if (mine) {
        const tag = lettersWidth('MINE', 8, { track: 7 }) + 8;
        rect(x - tag / 2, 372, tag, 12, '#8f3325', 1.4);
        letters('MINE', x - tag / 2 + 4, 373.4, 8, { col: cream, key: null, track: 7, weight: 700 });
      } else if (have) {
        const tag = lettersWidth('OWNED', 8, { track: 7 }) + 8;
        rect(x - tag / 2, 372, tag, 12, '#2a4a3a', 1.4);
        letters('OWNED', x - tag / 2 + 4, 373.4, 8, { col: cream, key: null, track: 7, weight: 700 });
      } else {
        at(x + 42, 212, 0.9, 0, () => {
          rect(-9, -2, 18, 14, v(-2, 12, '#f4e9c9', '#c9bf9d'), 2, ink, 1.6);
          path('M-5.5 -2 V-6 A5.5 5.5 0 0 1 5.5 -6 V-2', null, ink, 2);
          dot(0, 5, 1.8, ink);
        });
        const tag = lettersWidth('LOCKED', 8, { track: 6 }) + 8;
        rect(x - tag / 2, 372, tag, 12, '#6f6a5b', 1.4);
        letters('LOCKED', x - tag / 2 + 4, 373.4, 8, { col: cream, key: null, track: 6, weight: 700 });
        const need = row.need;
        const size = Math.min(7, (110 * 7) / Math.max(110, lettersWidth(need, 7, { track: 5 })));
        letters(need, x - lettersWidth(need, size, { track: 5 }) / 2, 390, size, { col: '#7d7767', key: null, track: 5, weight: 700 });
      }
      target(this.targets, (['paint0', 'paint1', 'paint2', 'paint3', 'paint4'] as Action[])[i], x, 265, 124, 130, row.name);
    }
    line('M196 400 H764', '#b39a6d', 1.1);
    this.plate('back', 'BACK', 480, 438, 200, 38, 16);
  }

  private pause(online: boolean) {
    rect(-20, -20, 1000, 640, '#12100eaa');
    sheet(480, 300, 340, online ? 268 : 292, 0.006);
    heading('PAUSED', 480, 202, 26);
    this.plate('resume', 'CARRY ON', 480, 268, 244, 46, 20);
    if (online) {
      this.plate('forfeit', 'FORFEIT THE MATCH', 480, 326, 244, 34, 14);
      this.link('home', 'LEAVE MATCH', 480, 386, 16, '#5d5747');
    } else {
      this.plate('restart', 'RESTART ROUND', 480, 326, 244, 36, 15);
      this.link('home', 'MAIN MENU', 480, 390, 16, '#5d5747');
    }
  }

  private results(options: Parameters<Menus['paint']>[1]) {
    const won = options.scores[0] > options.scores[1];
    lidBox(() => {
      backdrop();
      at(300, 250, 0.8, -0.05, () => tinToy(PAINTS.tiger));
      at(660, 250, 0.8, 0.05, () => tinToy(PAINTS.shark, true));
      if (won) crown(300, 190, 0.9, 0.25);
    });
    sheet(480, 342, 400, 244, 0);
    heading(won ? 'TIG TAKES IT' : 'FIN TAKES IT', 480, 248, 24, won ? '#8f3325' : '#1d4a60');
    reels(`${options.scores[0]}-${options.scores[1]}`, 318, 40);
    this.plate('rematch', 'PLAY AGAIN', 480, 390, 240, 44, 20);
    this.link('home', 'MAIN MENU', 480, 436, 15, '#5d5747');
  }

}

export { paper };
