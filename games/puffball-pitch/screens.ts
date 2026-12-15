import type { Status } from '../../net/client/types';
import { at, blue, box, c, G, golden, H, ink, layer, oval, path, rand, text, W, white } from './art/pen';
import { captain, leaf } from './art/captains';
import { boardPanel, lamps, pot, split } from './art/board';
import { daisy, garden, grass } from './art/stadium';
import { bevel, button, clock, tvButton } from './art/broadcast';
import { title } from './art/title';
import { puffball } from './art/puffball';
import { Clubhouse, tips } from './art/clubhouse';
import { captains, grounds, legs, type Lineup } from './content';
import type { Records } from './records';

export type Screen =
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
  copied: boolean;
  lineup: Lineup;
  records: Records;
  earned: string[];
  saved: boolean;
  locked: number;
  pickSeconds: number;
}

function lobby(status: Status, elapsed: number, copied: boolean) {
  const { phase, link, reason } = status;
  if (phase === 'hosting' && link) {
    text('Waiting for your friend…', 476, 166, 29, white, 476, ink, 3, 0.05);
    split(new URL(link).searchParams.get('room')!, 476, 225);
    text(copied ? 'Link copied!' : 'Send your friend this link:', 476, 284, 21, golden);
    box(234, 306, 484, 53, G(306, 359, '#c7d6e1', '#fff', '#eff8fd'), ink, 3, 3);
    const cut = link.lastIndexOf('/puffball-pitch/') + 1;
    text(link.slice(0, cut), 476, 322, 18, blue, 461);
    text(link.slice(cut), 476, 343, 18, blue, 461);
  } else if (phase === 'searching' || phase === 'still-searching') {
    text('Searching for an opponent…', 476, 166, 29, white, 476, ink, 3, 0.05);
    split(clock(elapsed), 476, 229);
    if (phase === 'still-searching') {
      text('Keep searching while you play the CPU.', 476, 302, 22, golden, 464);
      text('Your match starts when a rival joins.', 476, 335, 19, white, 470);
    } else text('Get those boots on!', 476, 314, 23, golden);
  } else {
    const message =
      phase === 'error'
        ? status.restarted ? 'Server restarted' : 'Could not join the match'
        : phase === 'reconnecting'
          ? 'Reconnecting…'
          : phase === 'opponent-disconnected'
            ? 'Waiting for your opponent…'
            : 'Connecting…';
    puffball(476, 199, 43, 0.55);
    text(message, 476, 292, 29, white, 465);
    if (phase === 'error') text(reason || 'Try a new match.', 476, 337, 20, golden, 460);
    if (phase === 'opponent-disconnected')
      text('Their connection dropped. Hang on!', 476, 337, 20, golden, 460);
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
          ? 'Waiting for the other player…'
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
      text(caption, 476, 163, 28, white, 446, ink, 3, 0.05);
      for (const i of [0, 1]) {
        const x = i ? 645 : 307;
        bevel(x, 228, 140, 39, i ? 'red' : 'teal');
        text(names[i].toUpperCase(), x, 228, 23, white, 113, blue, 2, 0.08);
        split(String(scores[i]), i ? 523 : 429, 229, true);
      }
      box(467, 227, 18, 6, white);
      text(hint, 476, 304, 25, golden, 465, ink, 2);
      text(sub, 476, 338, 20, white);
    },
  };
}

function ident() {
  box(0, 0, W, H, '#152036');
  leaf(475, 242, 0.3, 0.78, true);
  puffball(464, 234, 32, 0.52);
  text('STUD & SPADE', 480, 301, 43, white, 440, ink, 3, 0.1);
  text('G A M E S', 480, 343, 18, golden);
}

export class Screens {
  private club = new Clubhouse();
  private cover?: HTMLCanvasElement;
  private stadium?: HTMLCanvasElement;
  private board?: HTMLCanvasElement;
  private boardKey = '';

  paint(panel: Panel) {
    const { screen, mode, status, elapsed, muted, copied, lineup, records } = panel;
    const pair = [lineup.left, lineup.right];
    const names = pair.map((i) => captains[i].name);
    const targets: Target[] = [];
    const add = (action: Action, label: string, x: number, y: number, w = 254, h = 45, primary = false) =>
      targets.push({ action, label, x, y, w, h, primary });
    const { phase } = status;
    if (screen === 'splash') {
      ident();
      return targets;
    }
    if (screen === 'title') {
      this.cover ??= layer(W, H, title, 2);
      c.drawImage(this.cover, 0, 0, W, H);
      add('online', 'PLAY ONLINE', 777, 89, 278, 44, true);
      add('difficulty', 'VS CPU', 777, 145, 278, 44);
      add('two', '2 PLAYERS', 777, 201, 278, 44);
      add('team', 'TEAM SHEET', 777, 257, 278, 44);
      add('cup', 'GARDEN CUP', 777, 313, 278, 44, true);
      add('trophies', 'TROPHIES', 777, 369, 278, 44);
      add('coach', 'HOW TO PLAY', 777, 425, 278, 44);
      add('portal', 'MORE GAMES', 777, 481, 278, 44);
    } else if (screen === 'coach') {
      this.club.lesson();
      add('home', 'GOT IT!', 474, 426, 240, 47, true);
      add('instructions', 'MORE TIPS', 474, 485, 210, 39);
    } else if (screen === 'pick') {
      const { locked, pickSeconds } = panel;
      const seat = status.seat ?? 0;
      const decided = (locked & (1 << seat)) !== 0;
      this.club.team(
        {
          ...lineup,
          left: locked & 1 ? lineup.left : -1,
          right: locked & 2 ? lineup.right : -1,
        },
        true,
      );
      for (const i of [0, 1]) {
        const x = i ? 701 : 259;
        bevel(x, 414, 326, 48, i ? 'red' : 'teal');
        const who = i === seat ? 'YOU' : 'RIVAL';
        text(
          `P${i + 1}   ${who}: ${locked & (1 << i) ? names[i] : 'Choosing…'}`,
          x,
          414,
          22,
          white,
          301,
          ink,
          2,
          0.06,
        );
      }
      bevel(480, 414, 82, 48, 'blue');
      text(locked === 3 ? 'GO!' : String(pickSeconds), 480, 414, 29, golden, 76, ink, 2);
      const ground = grounds[lineup.arena];
      text(`${ground.name}  •  ${ground.weather}`, 480, 466, 21, white, 600, ink, 4);
      const message =
        locked === 3
          ? 'Kickoff!'
          : decided
            ? 'Locked in! Waiting for your rival…'
            : 'Click a captain or press 1–4. No pick? You get a random captain.';
      text(message, 480, 503, 22, white, 894, ink, 4);
      if (!decided)
        for (const [i, id] of (['pick0', 'pick1', 'pick2', 'pick3'] as const).entries()) {
          add(id, `${i + 1} ${captains[i].name}`, 165 + i * 210, 230, 198, 286);
        }
      add('pause', 'Match menu', 925, 30, 38, 37);
    } else if (screen === 'team') {
      this.club.team(lineup);
      const ground = grounds[lineup.arena];
      add('cycleLeft', `P1: ${names[0]}  ›`, 175, 412, 241);
      add('arena', `${ground.name}  •  ${ground.weather}  ›`, 480, 412, 350);
      add('cycleRight', `P2: ${names[1]}  ›`, 785, 412, 241);
      add('difficulty', 'VS CPU', 175, 479, 241, 46, true);
      add('two', '2 PLAYERS', 785, 479, 241, 46, true);
      add('home', 'MAIN MENU', 480, 479, 211, 40);
    } else if (screen === 'cup') {
      const skipper = records.leg ? records.skipper : lineup.left;
      this.club.cup(records, skipper);
      if (records.leg === legs.length) {
        add('newCup', 'NEW CUP', 230, 470, 224, 50, true);
        add('trophies', 'TROPHIES', 480, 470, 224, 50);
        add('home', 'MAIN MENU', 730, 470, 224, 50);
      } else {
        add('startLeg', records.leg ? 'CONTINUE' : 'PLAY CUP', 478, 429, 258, 50, true);
        if (!records.leg) add('cycleLeft', `You: ${names[0]}  ›`, 185, 429, 238, 44);
        else text(`You: ${captains[skipper].name}`, 185, 429, 26, white, 208, ink, 4);
        add('home', 'MAIN MENU', 773, 429, 224, 44);
        text(
          panel.saved
            ? 'Win to advance. Retry any loss without losing your place.'
            : 'Storage is off. Progress lasts until you close this page.',
          480,
          491,
          20,
          white,
          820,
          ink,
          4,
        );
      }
    } else if (screen === 'trophies') {
      this.club.cabinet(records);
      add('home', 'MAIN MENU', 480, 490, 237, 46, true);
      if (!panel.saved) text('Session only', 734, 486, 19, golden, 228, ink, 3);
    } else if (screen === 'match') {
      add('pause', mode === 'online' ? 'Match menu' : 'Pause', 925, 30, 38, 37);
    } else if (screen === 'pause') {
      box(0, 0, W, H, '#111a3085');
      bevel(480, 263, 425, mode === 'online' ? 288 : 229, 'blue');
      text(
        mode === 'online' ? 'The match is still live!' : 'Half a mo…',
        480,
        190,
        30,
        white,
        376,
        ink,
        2,
        0.11,
      );
      add('resume', 'RESUME', 480, 249);
      if (mode === 'online') {
        add('forfeit', 'FORFEIT ROUND', 480, 307);
        add('leave', 'LEAVE MATCH', 480, 365);
      } else add('home', mode === 'practice' ? 'CANCEL SEARCH' : 'MAIN MENU', 480, 309);
    } else {
      const result = screen === 'results' ? endDetails(panel, names) : null;
      const label =
        result?.headline ??
        (screen === 'difficulty'
          ? 'VS CPU'
          : screen === 'instructions'
            ? 'HOW TO PLAY'
            : screen === 'online'
              ? 'PLAY ONLINE'
              : phase === 'hosting'
                ? 'PARTY MATCH'
                : phase === 'searching' || phase === 'still-searching'
                  ? 'QUICKPLAY'
                  : 'MATCH ROOM');
      const left = phase === 'opponent-left';
      const slot = status.seat ?? 0;
      const key = `${screen}:${label}:${result?.winner}:${left}:${slot}:${pair}`;
      if (key !== this.boardKey) {
        this.stadium ??= layer(W, H, () => {
          garden();
          grass();
          lamps();
          box(0, 170, 960, 335, G(170, 507, '#fdfad400', '#fef5bdaa', '#e7eb7305'));
          for (const i of [0, 1])
            at(
              i ? 960 : 0,
              0,
              i ? -1 : 1,
              () => {
                daisy(31, 524, 0.6, -0.13);
                daisy(69, 549, 0.48, 0.22);
              },
              0,
              1,
            );
        });
        this.boardKey = key;
        this.board = layer(W, H, () => {
          c.drawImage(this.stadium!, 0, 0);
          boardPanel(label);
          for (const i of [0, 1]) {
            if (i !== slot && (screen === 'online' || screen === 'lobby' || left)) {
              at(i ? 0 : W, 0, i ? 1 : -1, () => pot(left), 0, 1);
              continue;
            }
            const win = result?.winner === i;
            const pose = !result || result.winner < 0 ? 'idle' : win ? 'win' : 'sad';
            oval(i ? 841 : 115, 471, 86, 15, '#17542b82');
            captain(
              pair[i],
              i ? 848 : 113,
              win ? 322 : i ? 357 : 352,
              pair[i] === 1 || pair[i] === 2 ? 0.93 : 1.04,
              pose,
              win ? -0.045 : -0.02,
              i,
              pair[0] === pair[1],
            );
          }
          if (result && result.winner >= 0 && !left)
            for (let j = 0; j < 60; j++) {
              const x = rand(W),
                y = rand(280);
              if ((x > 170 && x < 780 && y > 39) || (x > 880 && y < 73)) continue;
              at(
                x,
                y,
                1,
                () =>
                  path('M0 0 L6 -2L3 12L-1 11Z', [golden, '#fb3315', '#fff', '#00bdb2'][j % 4], blue, 0.55),
                rand(6),
              );
            }
        });
      }
      c.drawImage(this.board!, 0, 0);
      if (result) {
        result.draw();
        if (mode === 'cup')
          add('cup', records.leg === legs.length ? 'LIFT THE CUP' : 'CUP TABLE', 476, 431, 265, 50, true);
        else if (left || status.restarted) add('quickplay', 'FIND A MATCH', 476, 431, 265, 50, true);
        else if (!status.voted) add('rematch', 'REMATCH', 476, 431, 265, 50, true);
      } else if (screen === 'instructions') {
        tips();
        add('coach', 'CONTROLS', 476, 431, 237, 43);
      } else if (screen === 'online') {
        add('party', 'PARTY', 476, 195, 290, 47, true);
        text('Send a private link to a friend.', 476, 244, 20, white);
        add('quickplay', 'QUICKPLAY', 476, 311, 290, 47, true);
        text('Take on the next player in line.', 476, 360, 20, white);
        text('You’ll have 10 seconds to pick your captain.', 476, 393, 17, golden, 469);
      } else if (screen === 'difficulty') {
        text('Choose your opponent’s skill', 476, 161, 23, white);
        add('easy', 'EASY', 476, 222);
        add('normal', 'NORMAL', 476, 286, 254, 45, true);
        add('hard', 'HARD', 476, 350);
        add('team', `${names[0]}  •  ${grounds[lineup.arena].name}  ›`, 476, 434, 316, 42);
      } else {
        lobby(status, elapsed, copied);
        if (phase === 'hosting') add('copy', copied ? 'COPIED!' : 'COPY LINK', 476, 432, 254, 49, true);
        if (phase === 'still-searching') add('practice', 'PLAY VS CPU', 476, 432, 264, 49, true);
      }
      add(
        'home',
        screen !== 'lobby' || phase === 'error' ? 'MAIN MENU' : phase === 'hosting' ? 'LEAVE' : 'CANCEL',
        476,
        493,
        213,
        39,
      );
    }
    add('sound', muted ? 'Sound on' : 'Sound off', 877, 30, 38, 37);
    return targets;
  }
}

export function drawTargets(targets: Target[], highlight: number, mode: Mode, muted: boolean) {
  for (const [index, t] of targets.entries()) {
    if (t.action.startsWith('pick')) {
      if (index === highlight) box(t.x - t.w / 2, t.y - t.h / 2, t.w, t.h, '#ffec541f', golden, 4, 4);
    } else if (t.action === 'pause' || t.action === 'sound') {
      tvButton(
        t.x,
        t.y,
        t.action === 'pause' ? (mode === 'online' ? 'menu' : 'pause') : muted ? 'mute' : 'sound',
      );
      if (index === highlight) box(t.x - 20, t.y - 20, 40, 40, null, golden, 2);
    } else button(t.x, t.y, t.w, t.h, t.label, !!t.primary, index === highlight);
  }
}
