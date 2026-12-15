import type { Status } from '../../net/client/types';
import { at, blue, box, c, FH, G, golden, H, ink, layer, mint, oval, red, SCALE, text, TOP, W, white } from './art/pen';
import { captain, leaf } from './art/captains';
import { split } from './art/board';
import { garden, grass } from './art/stadium';
import { bar, bigPlay, clock, keyRow, plate, sponsor, tvButton } from './art/broadcast';
import { title } from './art/title';
import { puffball } from './art/puffball';
import { Clubhouse, tips } from './art/clubhouse';
import { captains, grounds, legs, type Lineup } from './content';
import type { Records } from './records';

export type Screen =
  | 'loading'
  | 'pick'
  | 'splash'
  | 'title'
  | 'online'
  | 'difficulty'
  | 'instructions'
  | 'lobby'
  | 'match'
  | 'pause'
  | 'results'
  | 'coach'
  | 'team'
  | 'cup'
  | 'trophies';
export type Mode = 'two' | 'solo' | 'practice' | 'online' | 'cup';
export type Action =
  | 'pick0'
  | 'pick1'
  | 'pick2'
  | 'pick3'
  | 'coach'
  | 'team'
  | 'cycleLeft'
  | 'cycleRight'
  | 'arena'
  | 'trophies'
  | 'cup'
  | 'startLeg'
  | 'newCup'
  | 'online'
  | 'difficulty'
  | 'two'
  | 'instructions'
  | 'portal'
  | 'party'
  | 'quickplay'
  | 'home'
  | 'copy'
  | 'practice'
  | 'pause'
  | 'resume'
  | 'leave'
  | 'rematch'
  | 'forfeit'
  | 'sound'
  | 'music'
  | 'quality'
  | 'easy'
  | 'normal'
  | 'hard';
export type Target = {
  action: Action;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  primary?: boolean;
};
export interface Panel {
  screen: Screen;
  mode: Mode;
  status: Status;
  scores: number[];
  elapsed: number;
  muted: boolean;
  music: boolean;
  quality: number;
  progress: number;
  copied: boolean;
  lineup: Lineup;
  records: Records;
  earned: string[];
  saved: boolean;
  locked: number;
  pickSeconds: number;
}

const qualities = ['LOW', 'MEDIUM', 'HIGH'];

// A period menu strap: dark plate, gold bevelled title, hand-built letters.
function frame(x: number, y: number, w: number, h: number, label?: string) {
  box(x - w / 2 + 2, y - h / 2 + 4, w, h, '#0f152688', null, 0, 3);
  box(x - w / 2, y - h / 2, w, h, G(y - h / 2, y + h / 2, '#20304e', '#141d31'), '#0b0f1b', 1.6, 3);
  box(x - w / 2 + 2, y - h / 2 + 2, w - 4, 1.4, '#5d6d96');
  if (label) {
    plate(x, y - h / 2, Math.min(w - 24, 46 + label.length * 9.4), 25, 'gold');
    text(label, x, y - h / 2 - 1, 14, blue, w - 40, null, 0, 0.07);
  }
}

function lobby(status: Status, elapsed: number, copied: boolean) {
  const { phase, link, reason } = status;
  if (phase === 'hosting' && link) {
    text('Waiting for your friend...', 300, 150, 17, white, 340, blue, 2, 0.04);
    split(new URL(link).searchParams.get('room')!, 300, 196);
    text(copied ? 'Link copied!' : 'Send your friend this link:', 300, 232, 12, golden, 300);
    box(112, 244, 376, 40, G(244, 284, '#c7d6e1', '#fff', '#eff8fd'), ink, 2, 2);
    const cut = link.lastIndexOf('/puffball-pitch/') + 1;
    text(link.slice(0, cut), 300, 258, 10.5, blue, 360);
    text(link.slice(cut), 300, 272, 10.5, blue, 360);
  } else if (phase === 'searching' || phase === 'still-searching') {
    text('Searching for an opponent...', 300, 148, 17, white, 360, blue, 2, 0.04);
    split(clock(elapsed), 300, 198);
    if (phase === 'still-searching') {
      text('Keep searching while you play the CPU.', 300, 246, 12, golden, 320);
      text('Your match starts when a rival joins.', 300, 268, 11, white, 330);
    } else text('Get those boots on!', 300, 250, 12.5, golden);
  } else {
    const message =
      phase === 'error'
        ? status.restarted
          ? 'Server restarted'
          : 'Could not join the match'
        : phase === 'reconnecting'
          ? 'Reconnecting...'
          : phase === 'opponent-disconnected'
            ? 'Waiting for your opponent...'
            : 'Connecting...';
    puffball(300, 176, 30, 0.55);
    text(message, 300, 236, 17, white, 340);
    if (phase === 'error') text(reason || 'Try a new match.', 300, 264, 11, golden, 330);
    if (phase === 'opponent-disconnected') text('Their connection dropped. Hang on!', 300, 264, 11, golden, 330);
  }
}

function endDetails({ mode, status, scores, records, earned }: Panel, names: string[]) {
  const { result, forfeitedBy, seat = 0, phase, voted, opponentVoted } = status;
  const left = phase === 'opponent-left';
  const winner =
    result === 'forfeit' && forfeitedBy !== undefined
      ? 1 - forfeitedBy
      : result === 'p1'
        ? 0
        : result === 'p2'
          ? 1
          : -1;
  const headline = left
    ? 'OPPONENT LEFT'
    : winner < 0
      ? 'DRAW!'
      : mode === 'two'
        ? `${names[winner].toUpperCase()} WINS!`
        : winner === seat
          ? 'YOU WIN!'
          : 'YOU LOSE!';
  const caption = left
    ? 'Match ended'
    : result === 'forfeit'
      ? `${names[forfeitedBy ?? 0]} forfeited`
      : 'Final score';
  const vote = mode === 'online' && opponentVoted && !voted;
  const hint = status.restarted
    ? 'Server restarted'
    : mode === 'cup'
      ? winner === 0
        ? records.leg === legs.length
          ? 'The cup is yours!'
          : 'Through to the next round!'
        : 'Try this round again!'
      : left
        ? 'Your opponent is off the pitch.'
        : voted
          ? 'Waiting for the other player...'
          : vote
            ? `${names[1 - seat]} wants a rematch!`
            : 'Fancy another game?';
  const sub = earned.length
    ? `Trophy: ${earned.join(' + ')}`
    : left || status.restarted
      ? 'Find another player in Quickplay.'
      : mode === 'online'
        ? 'Swap sides for the next match.'
        : 'First to 3 goals or most at full time.';
  return {
    headline,
    winner,
    draw: () => {
      text(caption, 300, 168, 13, white, 320, blue, 1.6, 0.04);
      for (const i of [0, 1]) {
        const x = i ? 402 : 198;
        plate(x, 196, 112, 24, i ? 'red' : 'teal');
        text(names[i].toUpperCase(), x, 192, 12, white, 100, blue, 1.4, 0.06);
        text(String(scores[i]), x, 232, 34, i ? red[0] : mint[0], 60, ink, 3);
      }
      text('-', 300, 208, 26, white, 40, blue, 2);
      text(hint, 300, 268, 15, golden, 360, ink, 1.6);
      text(sub, 300, 288, 11, white, 360);
    },
  };
}

function ident() {
  box(0, 0, W, H, '#101a2e');
  plate(300, 190, 250, 74, 'steel');
  leaf(300, 214, 0.34, 0.62, true);
  text('STUD & SPADE', 300, 208, 24, blue, 220);
  text('G A M E S', 300, 226, 10, '#3c5478');
  text('presents', 300, 300, 12, '#a7b6d0');
}

function hintLine({ lineup }: Panel) {
  const ground = grounds[lineup.arena];
  return `${ground.name} - ${ground.weather}`;
}


export class Screens {
  private club = new Clubhouse();
  private cover?: HTMLCanvasElement;
  private field?: HTMLCanvasElement;

  private backdrop(menu: boolean) {
    this.field ??= layer(W, FH * SCALE, () => {
      at(0, 0, SCALE, () => {
        garden(menu);
        grass();
      });
    });
    c.drawImage(this.field, 0, TOP, W, FH * SCALE);
    if (menu) {
      at(W / 2, 300, SCALE, () => {
        oval(150, 470, 46, 8, '#3f7a3666');
        oval(452, 462, 40, 7, '#3f7a3655');
        captain(0, 176, 470, 1.05, 'kick', -0.16);
        captain(1, 486, 458, 1, 'jump', 0.2);
        at(330, 474, 1, () => puffball(0, 0, 34, -0.2));
      });
    }
  }

  paint(panel: Panel) {
    const { screen, mode, status, elapsed, muted, music, quality, copied, lineup, records } = panel;
    const pair = [lineup.left, lineup.right];
    const names = pair.map((i) => captains[i].name);
    const targets: Target[] = [];
    const add = (action: Action, label: string, x: number, y: number, w = 170, h = 26, primary = false) =>
      targets.push({ action, label, x, y, w, h, primary });
    // The footer toggles sit in the same two rows on every screen, so the frame
    // never jumps when the player changes screen mid-match.
    const chrome = (playing = false) => {
      add('sound', muted ? 'Sound off' : 'Sound on', 376, 436, 26, 26);
      add('music', music ? 'Music off' : 'Music on', 410, 436, 26, 26);
      if (playing) add('pause', mode === 'online' ? 'MENU' : 'PAUSE', 500, 436, 76, 17);
      else {
        add('quality', `QUALITY ${qualities[quality]}`, 470, 436, 80, 17);
        add('portal', 'MORE GAMES', 556, 436, 84, 17);
      }
    };
    const { phase } = status;
    if (screen === 'loading') {
      this.loading(panel.progress);
      return targets;
    }
    if (screen === 'splash') {
      ident();
      return targets;
    }
    if (screen === 'match') {
      chrome(true);
      return targets;
    }
    if (screen !== 'pause') {
      this.backdrop(screen === 'title');
      this.strip(screen, panel, names);
    }
    if (screen === 'title') {
      this.cover ??= layer(W, H, title, 1);
      c.drawImage(this.cover, 0, 0);
      bigPlay(300, 208, 268, 40, 'PLAY');
      add('online', 'PLAY', 300, 208, 268, 40, true);
      add('two', '2 PLAYERS', 190, 256, 162, 28);
      add('difficulty', 'VS CPU', 410, 256, 162, 28);
      add('cup', 'GARDEN CUP', 190, 292, 162, 28);
      add('team', 'TEAM SHEET', 410, 292, 162, 28);
      add('trophies', 'TROPHIES', 190, 328, 162, 28);
      add('coach', 'HOW TO PLAY', 410, 328, 162, 28);
      this.foot('', false, false, 0, false);
      chrome();
    } else if (screen === 'coach') {
      frame(300, 216, 430, 226);
      this.club.lesson();
      add('home', 'GOT IT!', 300, 290, 200, 30, true);
      add('instructions', 'MORE TIPS', 300, 320, 170, 22);
      this.foot('', false, false, 0, false);
      chrome();
    } else if (screen === 'instructions') {
      frame(300, 202, 470, 216);
      tips();
      add('coach', 'CONTROLS', 210, 316, 168, 26);
      add('home', 'MAIN MENU', 396, 316, 168, 26);
      this.foot('', false, false, 0, false);
      chrome();
    } else if (screen === 'pick') {
      const { locked, pickSeconds } = panel;
      const seat = status.seat ?? 0;
      const decided = (locked & (1 << seat)) !== 0;
      frame(300, 212, 500, 244);
      this.club.team({ ...lineup, left: locked & 1 ? lineup.left : -1, right: locked & 2 ? lineup.right : -1 }, true);
      for (const i of [0, 1]) {
        const x = i ? 404 : 196;
        plate(x, 244, 190, 21, i ? 'red' : 'teal');
        const who = i === seat ? 'YOU' : 'RIVAL';
        text(`P${i + 1} ${who}: ${locked & (1 << i) ? names[i] : 'Choosing...'}`, x, 241, 10, white, 180, blue, 1.2, 0.04);
      }
      plate(300, 244, 42, 21, 'ink');
      text(locked === 3 ? 'GO!' : String(pickSeconds), 300, 238, 14, golden, 38);
      const ground = grounds[lineup.arena];
      text(`${ground.name} - ${ground.weather}`, 300, 268, 10, white, 300, ink, 2);
      text(
        locked === 3
          ? 'Kickoff!'
          : decided
            ? 'Locked in! Waiting for your rival...'
            : 'Click a captain or press 1-4. No pick? You get a random captain.',
        300,
        286,
        9.5,
        white,
        430,
        ink,
        2,
      );
      if (!decided)
        for (const [i, id] of (['pick0', 'pick1', 'pick2', 'pick3'] as const).entries()) {
          add(id, `${i + 1} ${captains[i].name}`, 118 + i * 118, 166, 110, 96);
        }
      this.foot('', true, false, seat, true);
      chrome(true);
    } else if (screen === 'team') {
      frame(300, 214, 500, 240);
      this.club.team(lineup);
      const ground = grounds[lineup.arena];
      add('cycleLeft', `P1 ${names[0]} >`, 126, 250, 124, 24);
      add('arena', `${ground.name} - ${ground.weather} >`, 300, 250, 196, 24);
      add('cycleRight', `P2 ${names[1]} >`, 474, 250, 124, 24);
      add('difficulty', 'VS CPU', 208, 288, 168, 27, true);
      add('two', '2 PLAYERS', 392, 288, 168, 27, true);
      add('home', 'MAIN MENU', 300, 320, 150, 20);
      this.foot('', false, false, 0, false);
      chrome();
    } else if (screen === 'cup') {
      const skipper = records.leg ? records.skipper : lineup.left;
      frame(300, 212, 480, 232);
      this.club.cup(records, skipper);
      if (records.leg === legs.length) {
        add('newCup', 'NEW CUP', 200, 348, 160, 30, true);
        add('trophies', 'TROPHIES', 300, 348, 150, 30);
        add('home', 'MAIN MENU', 410, 348, 160, 30);
      } else {
        add('startLeg', records.leg ? 'CONTINUE' : 'PLAY CUP', 300, 314, 190, 30, true);
        if (!records.leg) add('cycleLeft', `You: ${names[0]} >`, 138, 314, 148, 24);
        else text(`You: ${captains[skipper].name}`, 138, 314, 12, white, 150, ink, 2);
        add('home', 'MAIN MENU', 462, 314, 140, 24);
        text(
          panel.saved
            ? 'Win to advance. Retry any loss without losing your place.'
            : 'Storage is off. Progress lasts until you close this page.',
          300,
          342,
          10,
          white,
          430,
          ink,
          2,
        );
      }
      this.foot('', false, false, 0, false);
      chrome();
    } else if (screen === 'trophies') {
      frame(300, 208, 480, 230);
      this.club.cabinet(records);
      add('home', 'MAIN MENU', 300, 360, 170, 26, true);
      if (!panel.saved) text('Session only', 470, 360, 10, golden, 120, ink, 2);
      this.foot('', false, false, 0, false);
      chrome();
    } else if (screen === 'pause') {
      box(0, 0, W, H, '#111a3099');
      frame(300, 236, 320, mode === 'online' ? 190 : 130, mode === 'online' ? 'MATCH LIVE' : 'PAUSED');
      if (mode === 'online') text('The match is still live!', 300, 214, 12, golden, 300);
      add('resume', 'RESUME', 300, 224, 180, 28, true);
      if (mode === 'online') {
        add('forfeit', 'FORFEIT ROUND', 300, 262, 180, 26);
        add('leave', 'LEAVE MATCH', 300, 296, 180, 26);
      } else add('home', mode === 'practice' ? 'CANCEL SEARCH' : 'MAIN MENU', 300, 262, 180, 26);
      this.foot(hintLine(panel), false, false, status.seat ?? 0, true);
      chrome(true);
    } else if (screen === 'results') {
      const result = endDetails(panel, names);
      frame(300, 222, 440, 214);
      text(result.headline, 300, 140, 26, golden, 400, ink, 3, 0.05);
      result.draw();
      if (mode === 'cup') {
        add('cup', records.leg === legs.length ? 'LIFT THE CUP' : 'CUP TABLE', 216, 320, 184, 26, true);
        add('home', 'MAIN MENU', 404, 320, 140, 26);
      } else if (phase === 'opponent-left' || status.restarted) {
        add('quickplay', 'FIND A MATCH', 216, 320, 184, 26, true);
        add('home', 'MAIN MENU', 404, 320, 140, 26);
      } else if (!status.voted) {
        add('rematch', 'REMATCH', 216, 320, 184, 26, true);
        add('home', 'MAIN MENU', 404, 320, 140, 26);
      } else add('home', 'MAIN MENU', 300, 320, 170, 26, true);
      this.foot('', false, false, status.seat ?? 0, false);
      chrome();
    } else if (screen === 'online' || screen === 'difficulty' || screen === 'lobby') {
      const label =
        screen === 'difficulty'
          ? 'VS CPU'
          : screen === 'online'
            ? 'PLAY ONLINE'
            : phase === 'hosting'
              ? 'PARTY MATCH'
              : phase === 'searching' || phase === 'still-searching'
                ? 'QUICKPLAY'
                : 'MATCH ROOM';
      frame(300, 210, 440, 200, label);
      if (screen === 'difficulty') {
        add('easy', 'EASY', 300, 160, 190, 30);
        add('normal', 'NORMAL', 300, 198, 190, 30, true);
        add('hard', 'HARD', 300, 236, 190, 30);
        add('home', 'MAIN MENU', 300, 278, 170, 24);
      } else if (screen === 'online') {
        add('party', 'PARTY', 300, 164, 250, 34, true);
        text('Send a private link to a friend.', 300, 190, 11, white);
        add('quickplay', 'QUICKPLAY', 300, 216, 250, 34, true);
        text('Find a rival in your region.', 300, 242, 11, white);
        add('home', 'MAIN MENU', 300, 282, 170, 24);
      } else {
        lobby(status, elapsed, copied);
        if (phase === 'hosting') {
          add('copy', copied ? 'COPIED!' : 'COPY LINK', 300, 306, 160, 26, true);
          add('home', 'MAIN MENU', 300, 340, 150, 24);
        }
        if (phase === 'searching' || phase === 'still-searching') {
          if (phase === 'still-searching') add('practice', 'PLAY THE CPU', 300, 300, 180, 28, true);
          add('home', 'CANCEL', 300, 340, 150, 24);
        }
        if (phase === 'reconnecting' || phase === 'opponent-disconnected')
          add('home', 'MAIN MENU', 300, 340, 150, 24);
        if (phase === 'error') add('home', 'MAIN MENU', 300, 316, 160, 26, true);
      }
      this.foot('', false, false, status.seat ?? 0, false);
      chrome();
    }
    return targets;
  }

  private strip(screen: Screen, panel: Panel, names: string[]) {
    void panel;
    const label =
      screen === 'title'
        ? 'PUFFBALL PITCH'
        : screen === 'team'
          ? 'TEAM SHEET'
          : screen === 'cup'
            ? 'GARDEN CUP'
            : screen === 'trophies'
              ? 'TROPHIES'
              : screen === 'coach' || screen === 'instructions'
                ? 'HOW TO PLAY'
                : screen === 'pick'
                  ? 'CAPTAIN PICK'
                  : screen === 'lobby' || screen === 'online' || screen === 'difficulty'
                    ? 'PUFFBALL PITCH'
                    : `${names[0].toUpperCase()} V ${names[1].toUpperCase()}`;
    box(0, 0, W, TOP, G(0, TOP, '#20304e', '#141d31'));
    box(0, TOP - 2, W, 2, '#0b0f1b');
    box(0, 0, W, 1.5, '#5d6d96');
    if (screen === 'title' || screen === 'online' || screen === 'difficulty') return;
    plate(Math.max(58, label.length * 4.6 + 22), 22, Math.max(96, label.length * 9.2 + 26), 24, 'gold');
    text(label, Math.max(58, label.length * 4.6 + 22), 19, 12, blue, Math.max(88, label.length * 9.2 + 18), null, 0, 0.07);
  }

  prepare() {
    return () => {
      this.cover ??= layer(W, H, title, 1);
    };
  }

  private loading(progress: number) {
    box(0, 0, W, H, G(0, H, '#16203a', '#0c1120'));
    plate(300, 168, 260, 80, 'steel');
    text('STUD & SPADE', 300, 182, 21, blue, 230);
    text('G A M E S', 300, 200, 9, '#3c5478');
    box(120, 250, 360, 22, '#0b1226', '#5d6d96', 1.4, 2);
    box(123, 253, 354 * Math.max(0.02, Math.min(1, progress)), 16, G(253, 269, '#ffe98a', '#ffc31f', '#c07510'));
    text(`${Math.round(progress * 100)}%`, 300, 286, 13, white, 120, blue, 1.6);
    text('loading the potting shed', 300, 308, 9, '#8fa0bd');
  }

  private foot(hint: string, two: boolean, practice: boolean, seat: number, keys = true) {
    box(0, 396, W, 54, G(396, 450, '#2f5f3a', '#224b2f', '#193c28'));
    box(0, 396, W, 1.5, '#9be08a');
    box(0, 397.5, W, 1, '#12301f');
    if (keys) {
      keyRow(8, 406, practice ? seat : 0, two, two ? 'P1' : 'YOU');
      if (two) keyRow(208, 406, 1, true, 'P2');
    }
    if (hint) text(hint, 300, 410, 10, white, 360, blue, 1.4, 0.04);
    sponsor(150, 432);
  }
}

// Buttons are drawn here rather than in paint() so that focus, hover and the
// pressed state all come from one place and the panel art stays a still.
export function drawTargets(targets: Target[], highlighted: number, muted: boolean, music = true) {
  for (const [index, t] of targets.entries()) {
    const focus = index === highlighted;
    if (t.action.startsWith('pick')) {
      if (focus) box(t.x - t.w / 2, t.y - t.h / 2, t.w, t.h, '#ffec541f', golden, 2.4, 3);
    } else if (t.action === 'sound' || t.action === 'music') {
      tvButton(t.x, t.y, t.action === 'sound' ? (muted ? 'mute' : 'sound') : music ? 'music' : 'mute');
      if (focus) box(t.x - 14, t.y - 14, 28, 28, null, golden, 1.6, 3);
    } else if (t.action === 'pause') {
      plate(t.x, t.y, t.w, t.h, focus ? 'gold' : 'ink');
      text(t.label, t.x, t.y - 2, 9, focus ? blue : white, t.w - 8, null, 0, 0.05);
    } else if (t.action === 'quality' || t.action === 'portal') {
      plate(t.x, t.y, t.w, t.h, t.action === 'portal' ? 'blue' : 'steel', focus);
      text(t.label, t.x, t.y - 2, 8.5, t.action === 'portal' ? white : blue, t.w - 8, null, 0, 0.04);
    } else if (t.primary) bigPlay(t.x, t.y, t.w, t.h, t.label);
    else bar(t.x, t.y, t.w, t.h, t.label, 'teal', focus);
  }
}
