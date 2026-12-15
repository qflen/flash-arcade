import { awards, type Records } from '../records';
import { boosts, captains, grounds, legs, levels, type Lineup } from '../content';
import { at, blue, box, c, dot, G, golden, H, ink, layer, oval, path, text, W, white } from './pen';
import { bevel } from './broadcast';
import { word } from './lettering';
import { captain, portrait } from './captains';
import { venue, weather } from './venues';
import { boost, can, medal } from './prizes';
import { puffball } from './puffball';

export class Clubhouse {
  private backgrounds = new Map<number, HTMLCanvasElement>();
  backdrop(arena: number) {
    let bg = this.backgrounds.get(arena);
    if (!bg) {
      bg = layer(W, H, () => {
        venue(arena);
        weather(arena, 90, 1);
      });
      this.backgrounds.set(arena, bg);
    }
    c.drawImage(bg, 0, 0);
    box(0, 0, W, H, G(0, H, '#ecfffe42', '#fcffe678', '#1e2a1677'));
  }

  team(team: Lineup, online = false) {
    this.backdrop(team.arena);
    word(online ? 'PICK A CAPTAIN' : 'TEAM SHEET', 480, 46, 44, online ? 550 : 470, 'gold');
    for (let i = 0; i < captains.length; i++) {
      const x = 165 + 210 * i;
      const mirror = i === team.left && i === team.right;
      const side = i === team.left ? 1 : i === team.right ? 2 : 0;
      const f = side === 1 ? 'teal' : side === 2 ? 'red' : 'steel';
      const col = side ? white : blue;
      if (side) {
        bevel(x, 106, 90, 32, f);
        text(mirror ? 'P1 + P2' : `P${side}`, x, 105, 21, white, 70, ink, 2, 0.1);
        path(`M${x - 9} 123 h18 l-9 12Z`, golden, blue, 2);
      } else if (online) {
        bevel(x + 76, 146, 34, 28, 'ice');
        text(`${i + 1}`, x + 76, 146, 19, blue);
      }
      oval(x, 314, 72, 11, '#192c3477');
      captain(i, x, 235, 0.73, 'idle', side === 2 ? 0.09 : -0.08, side ? side - 1 : Number(i > 1));
      bevel(x, 348, 195, 46, f);
      text(captains[i].name.toUpperCase(), x, 339, 20, col, 170, side ? blue : null, 2, 0.07);
      text(captains[i].skill, x, 358, 15, col, 165);
    }
  }

  cup(r: Records, skipper: number) {
    const finished = r.leg === legs.length;
    this.backdrop(finished ? 0 : r.leg);
    word('GARDEN CUP', 480, 50, 50, 500, 'gold');
    if (finished) {
      oval(480, 415, 224, 21, '#2235427a');
      path('M454 277Q488 274 507 238L525 249Q510 291 460 300Z', '#04c5bd', ink, 4);
      path('M486 260L500 272 M493 254L506 266', null, white, 4);
      captain(skipper, 436, 230, 0.99, 'win', -0.06, 0);
      at(581, 228, -1, () => can(0, 0, 1.32), 0, 1);
      path(
        'M508 249 Q493 241 500 230 Q504 218 515 222 Q523 216 530 229 Q535 244 526 249Z',
        '#ffd59c',
        ink,
        4,
      );
      path('M509 225L510 231M517 223L519 230M528 237Q518 232 516 240', null, ink, 2);
      bevel(480, 387, 278, 62, 'blue');
      word('CHAMPION!', 480, 386, 31, 236, 'gold');
      for (const side of [-1, 1])
        for (let i = 0; i < 32; i++)
          at(
            480 + side * (110 + ((i * 97) % 308)),
            88 + ((i * 67) % 254),
            1,
            () => {
              path('M0 0h6l-3 12h-6Z', [golden, '#f04321', white, '#09c7b2'][i % 4], blue, 0.7);
            },
            i * 1.3,
          );
      return;
    }
    bevel(480, 117, 575, 38, 'blue');
    text('Beat all three rivals to lift the golden watering can!', 480, 116, 20, white, 551);
    path('M191 227 Q480 173 770 227', null, ink, 13);
    path('M191 227 Q480 173 770 227', null, golden, 7);
    for (let round = 0; round < 3; round++) {
      const x = 196 + 284 * round,
        id = (skipper + round + 1) % 4;
      const cleared = r.leg > round,
        active = r.leg === round;
      dot(x, 228, 79, ink);
      dot(x, 228, 75, G(158, 301, active ? '#fff786' : '#a9e4fa', active ? '#ff9524' : '#487ec2'), white, 3);
      at(x, 233, -0.58, () => portrait(id, cleared), 0.09, 0.58);
      if (cleared)
        at(
          x + 61,
          227,
          1,
          () => {
            path('M-24 0L-5 13L27 -27L36 -14L-4 34Z', '#85de23', ink, 4);
          },
          -0.1,
        );
      bevel(x, 323, 260, 93, active ? 'blue' : 'ice');
      const f = active ? white : blue;
      text(`${legs[round]}  •  ${levels[round]}`, x, 296, 18, f);
      text(captains[id].name.toUpperCase(), x, 322, 26, active ? golden : blue, 215, null, 1, 0.09);
      text(grounds[round].name, x, 349, 18, f);
    }
    can(878, 97, 0.66);
  }

  cabinet(r: Records) {
    this.backdrop(0);
    box(107, 70, 746, 381, G(75, 451, '#a2552c', '#572d19', '#c77438'), ink, 5, 6);
    for (let j = 0; j < 2; j++) {
      const y = 103 + 135 * j;
      box(123, y, 714, 124, G(y, y + 124, '#160e1e', '#382031', '#704129'), ink, 3);
      for (let k = 0; k < 3; k++) {
        const x = 242 + k * 238,
          i = j * 3 + k,
          item = awards[i],
          won = item.earned(r);
        if (k) box(x - 124, y, 10, 126, '#a95b2b', '#532315', 2);
        at(x - 69, y + 58, 0.86, () => medal(i, won), -0.12);
        text(item.name, x + 38, y + 42, 20, won ? golden : '#e1d3c6', 132, ink, 2);
        text(item.task, x + 38, y + 70, 16, white, 133);
        text(won ? 'WON' : '—', x + 38, y + 95, 14, won ? '#98ef56' : '#d4b080', 122);
      }
      box(116, y + 122, 728, 11, G(y + 122, y + 134, '#f4ba68', '#7a4025'), ink, 1.5);
    }
    word('TROPHY ROOM', 480, 54, 51, 550, 'gold');
    bevel(480, 409, 710, 57, 'blue');
    text(
      `${r.games} played     ${r.wins} won     ${r.goals} goal${r.goals === 1 ? '' : 's'}     ${r.pickups} boost${r.pickups === 1 ? '' : 's'}     ${r.cups} cup${r.cups === 1 ? '' : 's'}`,
      480,
      398,
      22,
      white,
      670,
    );
    text('Completed CPU, Garden Cup and online matches on this device', 480, 423, 15, '#d2efff', 680);
  }

  lesson() {
    this.backdrop(0);
    word('KICK OFF!', 480, 63, 56, 460, 'gold');
    captain(0, 133, 340, 1.16, 'kick', -0.11, 0);
    captain(1, 832, 321, 1.08, 'jump', 0.12, 1);
    puffball(238, 407, 35, 0.4);
    bevel(486, 255, 457, 250, 'blue');
    text('First to 3 goals or ahead after a minute!', 486, 157, 22, golden, 428, blue, 3);
    for (const [i, keys] of [
      ['A   D', 'W', 'S'],
      ['←   →', '↑', '↓'],
    ].entries()) {
      const y = 236 + i * 58;
      text(`P${i + 1}`, 315, y, 20, i ? '#ffac6a' : '#79ffdc', 48, blue, 2);
      keys.forEach((k, j) => {
        const x = 406 + j * 116;
        if (!i) text(['Move', 'Jump', 'Kick'][j], x, 194, 19, white);
        bevel(x, y, 94, 39, 'ice');
        text(k, x, y, 22, blue, 82);
      });
    }
    text('Hold forward + kick to drive.', 486, 337, 19, white);
    text('Pull back + kick to lob.', 486, 360, 19, white);
  }
}

export function tips() {
  text('Lead at 60 seconds or be first to 3 goals.', 476, 153, 20, white, 486);
  text('Tied? Next goal wins in 20 seconds of extra time.', 476, 178, 19, white, 485);
  text('Jump into the puffball for a header.', 476, 211, 21, golden);
  text('Kick forward to drive, pull back to lob.', 476, 237, 20, golden);
  text('Hit a token with the ball for a boost!', 476, 273, 21, white);
  for (let i = 1; i <= 3; i++) {
    const x = 476 + (i - 2) * 154;
    boost(x, 314, i, 1.1);
    text(boosts[i], x, 357, 18, white);
  }
}
