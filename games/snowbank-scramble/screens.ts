import type { Status } from '../../net/client/index';
import { A, C, H, I, J, L, O, P, R, S, SNOW_HI, STAGE_H, STAGE_W, T, U, V, W, WOOD, WOOD_DEEP, Y,
  at, box, d, e, g, layer, line, p, r, rng, type Quality } from './art/pen';
import { emblem, gold, ice, measure, text, word } from './art/letters';
import { garden, snow, sprout } from './art/garden';
import { walker } from './art/sprites';
import { letter, mailbird, paid, stamp, star } from './art/post';
import { lock, mapTitle, plotMap, stake } from './art/map';
import { worlds } from './sim/plots';
import { plotNumber, time } from './board';
import { rank, type State } from './sim/index';
import { plots } from './sim/plots';

export type Screen = 'preload'|'splash'|'title'|'online'|'help'|'map'|'waiting'|'lobby'|'play'|'pause'|'results';
export type Mode = 'solo'|'two'|'online'|'practice';
export type Action = 'home'|'online'|'solo'|'two'|'portal'|'help'|'party'|'quickplay'|'copy'|'practice'|
  'pause'|'resume'|'rematch'|'forfeit'|'leave'|'sound'|'music'|'quality'|'map'|'next'|number;
export interface Target { action: Action; label: string; x: number; y: number; w: number; h: number }
export interface View {
  screen: Screen;
  mode: Mode;
  status: Status;
  state: State|null;
  muted: boolean;
  music: boolean;
  quality: Quality;
  load: number;
  intro: number;
  elapsed: number;
  copied: boolean;
  best: number[];
  cursor: number;
  coach: number;
  unlocked: boolean[];
}

const STUDIO = 'THIMBLEPOST';
// The invitation sheet's inner print area, so footers and stamps stay inside the paper.

/** The preloader: the ritual before anything else. The bar shows real asset and sound work. */
function preloader(v: View) {
  r(0, 0, STAGE_W, STAGE_H, T);
  for (let y = 0; y < STAGE_H; y += 8) r(0, y, STAGE_W, 4, '#124a5c');
  for (let i = 0; i < 34; i++) { const x = rng(STAGE_W), y = rng(STAGE_H); r(x, y, 1 + (i % 2), 1, J); }
  snow(40, 358, 120); snow(360, 372, 150); snow(180, 392, 90);
  const cw = measure(STUDIO, 2);
  word(STUDIO, STAGE_W / 2, 140, 2, [C, C, Y, Y, H, H, H], 1, 0, 2);
  const bx = 140, bw = 270, by = 190, bh = 18;
  r(STAGE_W / 2 - cw / 2, 164, cw, 1, A);
  box(bx - 2, by - 2, bw + 4, bh + 4, I, 2);
  r(bx, by, bw, bh, V);
  r(bx, by, bw, 2, D_);
  const fill = Math.round((bw - 4) * Math.min(1, v.load));
  if (fill > 0) {
    r(bx + 2, by + 2, fill, bh - 4, H);
    r(bx + 2, by + 2, fill, 2, Y);
    r(bx + 2, by + bh - 4, fill, 2, O);
    for (let x = 0; x < fill; x += 9) r(bx + 2 + x, by + 2, 1, bh - 4, Y);
  }
  word(`${Math.round(Math.min(1, v.load) * 100)}%`, STAGE_W / 2, 222, 1, C, 1, 1);
  word('LOADING THE ALLOTMENT', STAGE_W / 2, 240, 1, L, 1, 1);
  word('WINTER 2010', STAGE_W / 2, 372, 1, A, 1, 1);
}
const D_ = '#3a1f38';

/** Studio splash: the night post lands on the washing line and prints the mark. */
function studio(t: number) {
  r(0, 0, STAGE_W, STAGE_H, I);
  const drop = Math.min(1, t / 320);
  // The night post flies in and lands on the washing line.
  line(J, 1, 40, 196, 510, 196);
  line(L, 1, 40, 197, 510, 197);
  for (const x of [64, 486]) { r(x - 2, 132, 5, 66, '#3b3a5c'); r(x - 1, 132, 2, 64, '#4f4d72'); }
  mailbird(275, 212 + Math.round((1 - drop) * -96), 'none');
  for (let i = 0; i < 18; i++) {
    const x = (i * 61 + Math.floor(t / 60) * (i % 3 + 1)) % STAGE_W;
    const y = (i * 37 + Math.floor(t / 44) * (i % 4 + 2)) % STAGE_H;
    r(x, y, i % 4 ? 1 : 2, 1, i % 3 ? L : W);
  }
  if (t > 520) {
    const n = Math.min(STUDIO.length, Math.floor((t - 520) / 42));
    text(STUDIO.slice(0, n), 275 - measure(STUDIO, 2) / 2, 268, 2, [C, C, Y, Y, H, H, H], 1, 0, 2);
    if (n >= STUDIO.length) { word('PRESENTS', 275, 296, 1, A, 1, 1); word('A SMALL STUDIO', 275, 312, 1, T, 1, 1); }
  }
}

/** A bevelled plaque: ink outline, flat face, light top edge, dark foot. */
function plate(x: number, y: number, w: number, h: number, label: string, tone: 'play'|'small', focused: boolean, s = 2) {
  const face = tone === 'play' ? P : focused ? H : WOOD;
  r(x, y, w, h, I);
  r(x + 2, y + 2, w - 4, h - 4, face);
  r(x + 2, y + 2, w - 4, 2, tone === 'play' ? S : focused ? Y : '#9b6449');
  r(x + 2, y + h - 5, w - 4, 3, tone === 'play' ? R : WOOD_DEEP);
  r(x + 3, y + 3, w - 6, 1, tone === 'play' ? W : C);
  word(label, x + w / 2, y + Math.round((h - 7 * s) / 2), s,
    tone === 'play' ? [W, W, C, C, C, C, C] : [W, W, W, C, C, C, C], s + 1, 0, s, I);
  if (tone === 'play') for (let i = 0; i < 3; i++) {
    const lx = x + 20 + (i * (w - 40)) / 2;
    e(lx, y + 2, 7, 2, W); e(lx, y, 5, 2, SNOW_HI);
  }
}

function linkText(link: string, y: number) {
  const options = [...link.matchAll(/\/(?!\/)/g)].map(m => m.index! + 1);
  const half = link.length / 2;
  const split = options.sort((a, b) => Math.abs(a - half) - Math.abs(b - half))[0] ?? link.length;
  [link.slice(0, split), link.slice(split)].forEach((str, i) => {
    text(str, 275 - measure(str, 1) / 2, y + 11 * i, 1, I, 0, 1);
  });
}

/** The invitation sheet every online screen is printed on: same paper, different line. */
function sheet(kind: string) {
  garden(true, 258);
  r(0, 0, STAGE_W, STAGE_H, 'rgba(24,20,44,0.42)');
  letter();
  const bird = kind === 'search' ? 'search' : kind === 'left' ? 'left' : kind === 'win' ? 'win' : kind === 'lost' ? 'none' : 'party';
  // The night post delivers the sheet: the bird stands on the bottom rule, out of the print.
  mailbird(158, 292, bird);
  if (kind === 'party') paid(438, 120);
  if (kind === 'left') paid(438, 176);
  if (kind === 'win') for (let i = 0; i < 22; i++) {
    const left = i % 2 === 0;
    const x = left ? rng(58) : 492 + rng(44), y = 60 + rng(300);
    line([P, Y, C][i % 3], 2, x, y, x + rng(6) - 2, y + 3);
  }
  const foot = 'NIGHT POST · WINTER 2010';
  text(foot, Math.round(275 - measure(foot, 1, 2) / 2), 302, 1, '#b08860', 0, 1);
}

export class Screens {
  private poster?: HTMLCanvasElement;
  private sheetCache?: HTMLCanvasElement;
  private variant = '';

  /** Built during the preloader: the title backdrop and the invitation sheet. */
  prepare() {
    this.poster ??= layer(STAGE_W, STAGE_H, () => {
      garden(true, 258);
      for (const x of [24, 96, 416, 496]) snow(x, 340, 74);
      snow(212, 368, 130);
    });
  }
  prepareSheets() {
    if (!this.sheetCache) { this.sheetCache = layer(STAGE_W, STAGE_H, () => sheet('party')); this.variant = 'party'; }
  }

  draw(v: View, focus: number) {
    const targets: Target[] = [];
    function choice(action: Action, label: string, y: number, s = 1, x = 275) {
      const selected = targets.length === Math.max(0, focus);
      const w = word(label, x, y, s, selected ? gold : ice, 1);
      if (selected) sprout(x - w / 2 - 12, y + 3 * s);
      targets.push({ action, label, x, y: y + (7 * s) / 2, w: w + 20, h: s > 1 ? 22 : 16 });
    }
    const title = (str: string, y = 58, bad = false, s = 2) => word(str, 275, y, s, bad ? [C, C, S, S, P, P, P] : gold, s, 0, s);
    const body = (str: string, y: number, color: string = I) => word(str, 275, y, 1, color, 0, 1);
    const line1 = (str: string, y: number, color: string = I) => text(str, 275 - measure(str) / 2, y, 1, color, 0, 1);
    const { screen, mode, status, state: s } = v;
    const phase = status.phase;

    if (screen === 'preload') {
      preloader(v);
    } else if (screen === 'splash') {
      studio(v.intro);
    } else if (screen === 'title' || screen === 'online') {
      this.prepare();
      g.drawImage(this.poster!, 0, 0);
      at(150, 348, () => walker(0, 0, false), false, 1.4);
      at(416, 352, () => walker(0, 0, true), false, 1.4);
      emblem(275);
      if (screen === 'title') {
        plate(178, 136, 194, 44, 'PLAY', 'play', targets.length === Math.max(0, focus), 3);
        targets.push({ action: 'online', label: 'PLAY', x: 275, y: 158, w: 196, h: 46 });
        choice('solo', 'SOLO', 194);
        choice('two', '2 PLAYERS', 212);
        choice('help', 'HOW TO PLAY', 230);
        choice('portal', 'MORE GAMES', 248);
      } else {
        body('PLAY WITH A FRIEND', 150, T);
        choice('party', 'PARTY', 186, 2);
        choice('quickplay', 'QUICKPLAY', 224, 2);
        choice('home', 'BACK', 264);
      }
      this.settings(v, targets, focus);
      this.sponsor();
    } else if (screen === 'play') {
      targets.push({ action: 'pause', label: 'Pause', x: 516, y: 20, w: 46, h: 32 });
    } else if (screen === 'pause') {
      r(0, 0, STAGE_W, STAGE_H, 'rgba(22,23,47,0.72)');
      const px = 148, py = 54, pw = 254, ph = 216;
      r(px, py, pw, ph, I);
      r(px + 2, py + 2, pw - 4, ph - 4, WOOD_DEEP);
      r(px + 4, py + 4, pw - 8, ph - 8, WOOD);
      r(px + 4, py + 4, pw - 8, 3, '#9b6449');
      r(px + 4, py + ph - 7, pw - 8, 3, '#43261d');
      for (const cx of [px + 9, px + pw - 12]) for (const cy of [py + 9, py + ph - 12]) { r(cx - 1, cy - 1, 4, 4, I); d(cx, cy, H); }
      word(mode === 'online' ? 'ROUND IS LIVE' : 'PAUSED', 275, py + 16, 2, gold, 2, 0, 2);
      choice('resume', 'RESUME', py + 56);
      choice('sound', v.muted ? 'SOUND OFF' : 'SOUND ON', py + 78);
      choice('music', v.music ? 'MUSIC ON' : 'MUSIC OFF', py + 96);
      choice('quality', `QUALITY ${v.quality.toUpperCase()}`, py + 114);
      if (mode === 'online') choice('forfeit', 'FORFEIT', py + 138);
      else if (mode !== 'practice') choice('map', 'THE MAP', py + 138);
      choice('leave', mode === 'online' ? 'LEAVE' : 'MAIN MENU', py + ph - 46);
      for (const [row, y] of [['MOVE  WASD OR ARROWS', py + ph - 30], ['SNOW  SPACE OR ENTER', py + ph - 18]] as const) {
        text(row, 275 - measure(row) / 2, y, 1, '#3b2219', 0, 1);
      }
    } else {
      const win = status.result === 'won';
      const left = phase === 'opponent-left';
      const searching = phase === 'searching' || phase === 'still-searching';
      const kind = left ? 'left' : screen === 'results' ? (win ? 'win' : 'lost') : searching ? 'search' : 'party';
      if (!this.sheetCache || this.variant !== kind) {
        this.sheetCache = layer(STAGE_W, STAGE_H, () => sheet(kind));
        this.variant = kind;
      }
      g.drawImage(this.sheetCache, 0, 0);
      if (screen === 'help') {
        title('HOW TO PLAY', 60);
        const groups = [
          ['PURL - WASD AND SPACE', 'RUSK - ARROWS AND ENTER'],
          ['WALK OVER A BULB TO DIG IT UP.', 'FACE OPEN GROUND AND PRESS TO RAISE.', 'FACE SNOW TO BREAK THE WHOLE ROW.'],
          ['CRABS CHASE. BEETLES SMASH BANKS.', 'DIGGERS BURROW BENEATH THE SNOW.'],
          ['CLEAR EVERY WAVE TO CLEAR THE PLOT.', 'KEEP YOUR HEARTS FOR A BETTER GRADE.'],
        ];
        let y = 92;
        for (const group of groups) {
          for (const one of group) { line1(one, y); y += 13; }
          y += 7;
        }
        choice('home', 'BACK', 296);
      } else if (screen === 'map') {
        plotMap(v.cursor, v.unlocked, v.best);
        mapTitle(v.cursor, v.best, plots[v.cursor].world);
        plots.forEach((_, i) => {
          const { x, y } = stake(i);
          targets.push({ action: i, label: `Plot ${i + 1}`, x, y: y + 1, w: 26, h: 26 });
        });
        const spot = v.cursor, open = v.unlocked[spot];
        r(0, 326, STAGE_W, 74, I);
        r(0, 326, STAGE_W, 3, WOOD);
        r(0, 329, STAGE_W, 1, '#9b6449');
        for (let x = 12; x < STAGE_W; x += 22) r(x, 324, 3, 2, H);
        text(`${plotNumber(spot)} ${plots[spot].name.toUpperCase()}`, 14, 338, 2, open ? Y : U, 2, 0, 2);
        const blurb = worlds[plots[spot].world].blurb.toUpperCase();
        text(blurb, 14, 356, 1, open ? J : U, 0, 1);
        if (!open) {
          lock(392, 356);
          text('CLEAR THE PLOT', 410, 346, 1, '#c39a9f', 0, 1);
          text('BEFORE THIS ONE.', 410, 356, 1, '#8d6b74', 0, 1);
        } else {
          text(`PAR ${time(plots[spot].par)}`, 494, 334, 1, C, 1, 1);
          const stars = v.best[spot];
          text('BEST', 462, 356, 1, J, 0, 1);
          for (let k = 0; k < 3; k++) at(494 + k * 15, 360, () => star(0, 0, stars > k), false, 0.55);
        }
        choice('home', 'BACK', 378, 1, 500);
      } else if (screen === 'waiting') {
        title('GET READY', 60);
        body('YOUR PARTNER IS PICKING A PLOT.', 88, T);
        line1('WASD OR ARROWS TO MOVE', 124);
        line1('SPACE OR ENTER FOR SNOW', 138);
        choice('leave', 'LEAVE', 284);
      } else if (phase === 'hosting') {
        title('PARTY', 58);
        body('WAITING FOR YOUR PARTNER...', 80, T);
        const code = new URL(status.link!).searchParams.get('room') ?? '';
        word(code, 275, 96, 4, [T, T, T, T, T, T, T], 0, 0, 3);
        r(196, 128, 158, 1, '#c9a87c');
        line1('SEND THIS LINK TO A FRIEND', 136, T);
        linkText(status.link!, 156);
        plate(200, 188, 150, 26, v.copied ? 'COPIED!' : 'COPY LINK', 'small', targets.length === Math.max(0, focus), 1);
        targets.push({ action: 'copy', label: v.copied ? 'COPIED!' : 'COPY LINK', x: 275, y: 201, w: 154, h: 28 });
        choice('leave', 'LEAVE PARTY', 232);
      } else if (searching) {
        title('QUICKPLAY', 58);
        body('SEARCHING FOR A PARTNER...', 80, T);
        word(time(v.elapsed), 275, 96, 3, [T, T, T, T, T, T, T], 0, 1);
        for (let i = 0; i < 3; i++) {
          const on = (i + v.elapsed) % 3 === 0;
          e(255 + i * 20, 138, 4, 4, on ? O : U);
          e(255 + i * 20, 138, 3, 3, on ? Y : '#c9a87c');
        }
        if (phase === 'still-searching') {
          body('PLAY SOLO WHILE YOU WAIT!', 160);
          body('WE WILL KEEP LOOKING.', 174, T);
          choice('practice', 'PLAY SOLO', 198);
          choice('leave', 'CANCEL', 236);
        } else {
          line1('MOVE WITH WASD OR ARROWS', 164, T);
          line1('SPACE OR ENTER FOR SNOW', 178, T);
          choice('leave', 'CANCEL', 208);
        }
      } else if (left) {
        title('PARTNER LEFT', 58, true);
        body('THE ROUND HAS ENDED.', 84, T);
        word(`PLOT ${plotNumber(s?.level ?? 0)}`, 275, 102, 2, [T, T, T, T, T, T, T], 0, 1);
        body('TRY AGAIN WITH A NEW PARTNER,', 150);
        body('OR PLAY ON YOUR OWN.', 164);
        choice('quickplay', 'FIND PARTNER', 194);
        choice('solo', 'SOLO', 230);
        choice('home', 'MENU', 256);
      } else if (screen === 'results' && s) {
        title(win ? 'PLOT CLEARED!' : status.result === 'forfeit' ? 'FORFEIT' : s.hearts ? 'TIME UP!' : 'CAUGHT!', 58, !win);
        const grade = win ? rank(s) : 0;
        star(232, 116, grade >= 1); star(275, 106, grade >= 2); star(318, 116, grade === 3);
        line1(`PLOT ${plotNumber(s.level)}   TIME ${time(Math.floor(s.tick / 10))}`, 136);
        stamp(grade, 388, 140);
        if (mode === 'online') {
          body(status.voted ? 'WAITING FOR YOUR PARTNER...' : status.opponentVoted ? 'YOUR PARTNER WANTS A REMATCH!' : 'PLAY ANOTHER ROUND?', 168);
          line1('SWAP MOLES FOR THE NEXT ROUND.', 182, T);
          if (!status.voted) choice('rematch', 'REMATCH', 204);
          choice('home', 'MAIN MENU', 244);
        } else {
          body('BONUS STARS FOR FULL HEARTS', 166);
          body(`AND A TIME OF ${time(plots[s.level].par)} OR LESS.`, 180);
          if (win && s.level + 1 < plots.length) choice('next', 'NEXT PLOT', 204);
          else choice('rematch', 'RETRY', 204);
          choice('map', 'THE MAP', 230);
          choice('home', 'MAIN MENU', 256);
        }
      } else {
        title(phase === 'error' ? 'NO CONNECTION' : phase === 'connecting' ? 'CONNECTING' : 'RECONNECTING', 62);
        body(phase === 'error' ? 'CHECK THE ROOM OR TRY AGAIN.' : phase === 'opponent-disconnected' ? 'WAITING FOR YOUR PARTNER...' : 'PLEASE WAIT...', 96, T);
        choice('leave', 'MAIN MENU', 282);
      }
    }
    return targets;
  }

  /** Sound, music and quality: one small line along the bottom, set as the period set them. */
  private settings(v: View, targets: Target[], focus: number) {
    const items: [Action, string][] = [
      ['sound', v.muted ? 'SOUND OFF' : 'SOUND ON'],
      ['music', v.music ? 'MUSIC ON' : 'MUSIC OFF'],
      ['quality', `QUALITY ${v.quality.toUpperCase()}`],
    ];
    const gap = 16, y = 380;
    const total = items.reduce((n, [, label]) => n + measure(label), 0) + gap * (items.length - 1);
    let x = STAGE_W - 14 - total;
    for (const [action, label] of items) {
      const w = measure(label), selected = targets.length === Math.max(0, focus);
      word(label, x + w / 2, y, 1, selected ? gold : ice, 1);
      if (selected) sprout(x - 9, y + 3);
      targets.push({ action, label, x: x + w / 2, y: y + 3, w: w + 16, h: 14 });
      x += w + gap;
    }
  }

  /** A small sponsor slot: a seed merchant, one plank, one leaf. */
  private sponsor() {
    const x = 14, y = 374, w = 126, h = 18;
    r(x, y, w, h, I);
    r(x + 1, y + 1, w - 2, h - 2, WOOD_DEEP);
    r(x + 1, y + 1, w - 2, 1, '#8a5a45');
    p(I, x + 5, y + 9, x + 9, y + 4, x + 14, y + 5, x + 10, y + 10);
    p('#23b8a2', x + 6, y + 9, x + 9, y + 5, x + 13, y + 6, x + 10, y + 10);
    r(x + 8, y + 10, 1, 3, C);
    text('SPROUT & SONS', x + 18, y + 2, 1, C, 0, 0);
    text('SEED CO. EST 1987', x + 18, y + 10, 1, L, 0, 0);
  }
}
