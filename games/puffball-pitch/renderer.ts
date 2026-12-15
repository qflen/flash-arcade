import { UNIT, type State } from './sim/index';
import { at, box, c, H, layer, oval, W, white } from './art/pen';
import { captain } from './art/captains';
import { puffball, seedTuft } from './art/puffball';
import { garden, goal, grass } from './art/stadium';
import { pop, streaks, turf } from './art/effects';
import { footer, scoreboard } from './art/broadcast';
import { word } from './art/lettering';

function sprite(id: number, pose: string) {
  const player = layer(160, 200, () => captain(id, 80, id ? 107 : 103, id ? 0.59 : 0.64, pose), 2);
  return layer(160, 200, () => {
    for (let j = 0; j < 10; j++)
      c.drawImage(player, 1.5 * Math.cos(j * 0.628), 1.5 * Math.sin(j * 0.628), 160, 200);
    c.globalCompositeOperation = 'source-in';
    box(0, 0, 160, 200, white);
    c.globalCompositeOperation = 'source-over';
    c.drawImage(player, 0, 0, 160, 200);
  });
}

export interface View {
  two: boolean;
  practice: boolean;
  seat?: number;
}

export class Pitch {
  private field = layer(W, H, () => {
    garden();
    grass();
    goal(0);
    goal(1);
  });
  private players = [0, 1].map((i) => ({
    idle: sprite(i, 'idle'),
    run: sprite(i, 'run'),
    jump: sprite(i, 'jump'),
    kick: sprite(i, 'kick'),
    win: sprite(i, 'win'),
    sad: sprite(i, 'sad'),
  }));
  private ball = layer(56, 56, () => puffball(28, 28, 24, 0), 2);
  private trail = layer(140, 60, () => streaks(132, 29, 0.6, 0));
  private flash = layer(90, 90, () => pop(45, 45, 0.59));
  private clipping = layer(105, 48, () => turf(98, 42, 0.59));
  private fluff = layer(26, 28, () => seedTuft(13, 15, 0.59, 0), 2);
  private banner = layer(330, 95, () => word('GOAL!', 165, 44, 65, 285, 'gold'));
  private score?: HTMLCanvasElement;
  private lastScore = '';
  private keys?: HTMLCanvasElement;
  private lastKeys = '';
  private impact = { tick: -1, x: 0, y: 0 };

  draw(state: State, { two, practice, seat }: View) {
    c.drawImage(this.field, 0, 0);
    const { tick, ball, players, hit, freeze } = state;
    const x = ball.x / UNIT,
      y = ball.y / UNIT;
    const since = tick - hit;
    const fast = Math.abs(ball.vx) + Math.abs(ball.vy) > 10 * UNIT;
    if (hit < 0) this.impact.tick = -1;
    if (hit >= 0 && this.impact.tick !== hit)
      this.impact = { tick: hit, x: x - (ball.vx * since) / UNIT, y: y - (ball.vy * since) / UNIT };
    oval(x, 465, 9 + y / 60, 3, '#18482972');
    if (hit >= 0 && since < 13 && fast && !freeze)
      at(
        x,
        y,
        Math.min(1, (since + 1) * 0.16),
        () => {
          c.globalAlpha = Math.min(1, (13 - since) / 6);
          c.drawImage(this.trail, -132, -29);
        },
        Math.atan2(ball.vy, ball.vx),
      );
    for (const i of [0, 1]) {
      const p = players[i];
      const px = p.x / UNIT,
        py = p.y / UNIT;
      const air = py < 394,
        running = !!p.vx && !air;
      const pose = freeze
        ? state.scorer === i
          ? 'win'
          : 'sad'
        : p.kick
          ? 'kick'
          : air
            ? 'jump'
            : running && tick % 12 < 6
              ? 'run'
              : 'idle';
      oval(px, 466, 30 + py / 24, 4 + py / 118, '#18482975');
      if (running && Math.abs(p.vx) > 4 * UNIT)
        at(px, 461, Math.sign(p.vx), () => c.drawImage(this.clipping, -98, -42), 0, 1);
      const bounce =
        freeze && state.scorer === i
          ? 18 * Math.abs(Math.sin(tick / 7))
          : running
            ? Math.abs(Math.sin(tick * 0.52)) * 4
            : 0;
      at(
        px,
        py - bounce,
        1,
        () => c.drawImage(this.players[i][pose], -80, -103),
        p.kick ? (i ? 1 : -1) * 0.14 : running ? (p.vx / UNIT) * 0.014 : Math.sin(tick / 16 + i) * 0.026,
      );
    }
    if (hit >= 0 && since < 32) {
      const mark = this.impact;
      if (since < 7) at(mark.x, mark.y, 1 - since * 0.13, () => c.drawImage(this.flash, -45, -45));
      for (let i = 0; i < 5; i++) {
        const a = i * 1.67 + hit,
          dx = since * Math.cos(a) * 3;
        at(
          mark.x + dx,
          mark.y - since * (2 + Math.sin(a) * 2) + since * since * 0.06,
          1,
          () => {
            c.globalAlpha = 1 - since / 32;
            c.drawImage(this.fluff, -13, -15, 26, 28);
          },
          a + since * 0.086,
        );
      }
    }
    at(x, y, 1, () => c.drawImage(this.ball, -28, -28, 56, 56), x / 23 + y / 77);
    const a = players[0].score,
      b = players[1].score,
      extra = !state.time;
    const seconds = Math.max(0, Math.ceil((extra ? 1200 - state.overtime : state.time) / 60));
    const scoreKey = `${a}:${b}:${seconds}:${extra}:${seat}`;
    if (!this.score || this.lastScore !== scoreKey) {
      this.lastScore = scoreKey;
      this.score = layer(490, 80, () => at(-235, 0, 1, () => scoreboard(a, b, seconds, extra, seat)));
    }
    c.drawImage(this.score, 235, 0);
    const keys = `${two}:${practice}:${seat}`;
    if (!this.keys || this.lastKeys !== keys) {
      this.lastKeys = keys;
      this.keys = layer(W, 39, () => at(0, -501, 1, () => footer(two, practice, seat ?? 0)));
    }
    c.drawImage(this.keys, 0, 501);
    if (freeze)
      at(
        480,
        160,
        Math.min(1.12, (61 - freeze) * 0.15) - (freeze < 48 ? 0.12 : 0),
        () => c.drawImage(this.banner, -165, -48),
        -0.07,
      );
  }
}
