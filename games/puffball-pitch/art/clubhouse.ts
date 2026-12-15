import { awards, type Records } from '../records';
import { boosts, captains, grounds, legs, levels, type Lineup } from '../content';
import { at, blue, box, dot, G, golden, ink, path, text, white } from './pen';
import { keycap, plate } from './broadcast';
import { captain, portrait } from './captains';
import { boost, can, medal } from './prizes';
import { puffball } from './puffball';

// Everything here draws inside a menu panel that spans roughly x 90..510 and
// y 110..330 on the 600x450 stage.
export class Clubhouse {
  team(team: Lineup, online = false) {
    for (let i = 0; i < captains.length; i++) {
      const x = 118 + i * 118;
      const mirror = i === team.left && i === team.right;
      const side = i === team.left ? 1 : i === team.right ? 2 : 0;
      const f = side === 1 ? 'teal' : side === 2 ? 'red' : 'steel';
      box(x - 55, 118, 110, 96, side ? '#22304a' : '#161d30', ink, 1.4, 3);
      box(x - 53, 120, 106, 1.6, side ? '#7d8fb4' : '#3d4864');
      at(x, 176, 0.44, () => portrait(i), 0);
      plate(x, 206, 96, 17, f);
      text(captains[i].name.toUpperCase(), x, 203, 9.5, side ? white : blue, 88, side ? blue : null, 1, 0.06);
      text(captains[i].skill, x, 219, 7.5, '#c6d3e8', 104);
      if (side) {
        plate(x, 110, 58, 13, f);
        text(mirror ? 'P1+P2' : `P${side}`, x, 107.5, 8, white, 52);
      } else if (online) {
        plate(x + 42, 130, 16, 13, 'steel');
        text(`${i + 1}`, x + 42, 127.5, 8.5, blue);
      }
    }
  }

  cup(r: Records, skipper: number) {
    const finished = r.leg === legs.length;
    if (finished) {
      plate(300, 156, 250, 30, 'blue');
      text('CHAMPION!', 300, 149, 17, golden, 230, blue, 1.6, 0.08);
      captain(skipper, 220, 300, 0.72, 'win', -0.05, 0);
      at(392, 232, 1, () => can(0, 0, 0.86), 0, 1);
      plate(300, 316, 230, 22, 'blue');
      text('The golden watering can is yours', 300, 312, 9, white, 220);
      return;
    }
    text('Beat all three rivals to lift the golden watering can!', 300, 136, 10, white, 400);
    path('M150 178 Q300 150 450 178', null, ink, 7);
    path('M150 178 Q300 150 450 178', null, golden, 4);
    for (let round = 0; round < 3; round++) {
      const x = 150 + 150 * round,
        id = (skipper + round + 1) % 4;
      const cleared = r.leg > round,
        active = r.leg === round;
      dot(x, 182, 42, ink);
      dot(x, 182, 39, G(144, 224, active ? '#fff786' : '#a9e4fa', active ? '#ff9524' : '#487ec2'), white, 2);
      at(x, 186, -0.34, () => portrait(id, cleared), 0.06, 0.34);
      if (cleared) path(`M${x + 30} 156 L${x + 38} 164 L${x + 54} 144 L${x + 59} 150 L${x + 38} 178Z`, '#85de23', ink, 2.4);
      plate(x, 244, 122, 46, active ? 'blue' : 'steel');
      text(`${legs[round]} - ${levels[round]}`, x, 232, 9, active ? white : blue, 112);
      text(captains[id].name.toUpperCase(), x, 248, 13, active ? golden : blue, 110, active ? blue : null, 1.2, 0.07);
      text(grounds[round].name, x, 262, 8.5, active ? white : '#3c5478', 112);
    }
    at(486, 258, 1, () => can(0, 0, 0.38), 0, 1);
  }

  cabinet(r: Records) {
    for (let j = 0; j < 2; j++)
      for (let k = 0; k < 3; k++) {
        const i = j * 3 + k,
          item = awards[i],
          won = item.earned(r),
          x = 160 + k * 140,
          y = 168 + j * 66;
        box(x - 64, y - 26, 128, 54, won ? '#2c3c1e' : '#1a2135', ink, 1.4, 2);
        box(x - 62, y - 24, 124, 1.4, '#5d6d96');
        at(x - 40, y + 1, 0.5, () => medal(i, won), -0.1);
        text(item.name, x + 16, y - 12, 9.5, won ? golden : '#c9c2b8', 76, ink, 1.2);
        text(item.task, x + 16, y + 2, 7.5, white, 78);
        text(won ? 'WON' : '-', x + 16, y + 15, 8, won ? '#98ef56' : '#9aa3b4', 70);
      }
    plate(300, 316, 400, 26, 'blue');
    text(
      `${r.games} played    ${r.wins} won    ${r.goals} goals    ${r.pickups} boosts    ${r.cups} cups`,
      300,
      311,
      10,
      white,
      380,
    );
    text('Completed CPU, Garden Cup and online matches on this device', 300, 330, 7.5, '#d2efff', 400);
  }

  lesson() {
    text('First to 3 goals, or ahead after a minute!', 300, 142, 12, golden, 380, blue, 1.6);
    for (const [i, keys] of [
      ['A   D', 'W', 'S'],
      ['\u2190 \u2192', '\u2191', '\u2193'],
    ].entries()) {
      const y = 186 + i * 38;
      text(`P${i + 1}`, 122, y - 5, 11, i ? '#ffac6a' : '#79ffdc', 40, blue, 1.4);
      keys.forEach((k, j) => {
        const x = 196 + j * 108;
        if (!i) text(['MOVE', 'JUMP', 'KICK'][j], x, y - 18, 8, white);
        keycap(x, y, k, k.length > 1 ? 9 : 11);
      });
    }
    text('Hold forward + kick to drive.', 300, 246, 10, white);
    text('Pull back + kick to lob.', 300, 262, 10, white);
    puffball(452, 268, 15, 0.3);
  }
}

export function tips() {
  const lines = [
    ['Lead at 60 seconds or be first to 3 goals.', white],
    ['Tied? The next goal wins in 20 seconds of extra time.', white],
    ['Jump into the puffball for a header.', golden],
    ['Kick forward to drive, pull back to lob.', golden],
    ['Hit a token with the ball for a boost!', white],
  ] as const;
  lines.forEach(([line, colour], i) => text(line, 300, 138 + i * 20, 10.5, colour, 430));
  for (let i = 1; i <= 3; i++) {
    const x = 300 + (i - 2) * 96;
    boost(x, 268, i, 0.62);
    text(boosts[i], x, 292, 9, white);
  }
}
