import { UNIT, type State } from './sim/index';
import { at, blue, box, c, golden, layer, oval, text, W, white } from './art/pen';
import { captain } from './art/captains';
import { puffball, seedTuft } from './art/puffball';
import { venue, weather } from './art/venues';
import { boost } from './art/prizes';
import { boosts, captains, grounds } from './content';
import { pop, streaks, turf } from './art/effects';
import { footer, scoreboard } from './art/broadcast';
import { word } from './art/lettering';

function sprite(id: number, pose: string, seat: number, mirror: boolean) {
  const player = layer(
    160,
    200,
    () => captain(id, 80, id === 1 ? 107 : 103, id === 1 ? 0.59 : 0.64, pose, 0, seat, mirror),
    2,
  );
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
  private players = new Map<number, Record<string, HTMLCanvasElement>>();
  private tokens = [1, 2, 3].map((id) => layer(50, 50, () => boost(25, 25, id)));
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
    venue(state.arena);
    const { tick, ball, players, hit, freeze } = state;
    weather(state.arena, tick, state.wind);
    if (state.pickup && !freeze)
      at(
        state.px / UNIT,
        state.py / UNIT,
        1,
        () => {
          c.drawImage(this.tokens[state.pickup - 1], -25, -25);
        },
        Math.sin(tick / 12) * 0.1,
      );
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
      const mirror = players[0].captain === players[1].captain;
      const key = p.captain * 2 + i + (mirror ? 8 : 0);
      let poses = this.players.get(key);
      if (!poses) {
        poses = {};
        for (const name of ['idle', 'run', 'jump', 'kick', 'win', 'sad'])
          poses[name] = sprite(p.captain, name, i, mirror);
        this.players.set(key, poses);
      }
      if (p.power) {
        const x = i ? 594 : 366;
        c.drawImage(this.tokens[p.power - 1], x - 67, 46, 29, 29);
        text(`${boosts[p.power]} ${Math.ceil(p.remaining / 60)}`, x + 11, 60, 16, golden, 98, blue, 3);
      }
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
        () => c.drawImage(poses[pose], -80, -103),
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
    const scoreKey = `${a}:${b}:${seconds}:${extra}:${seat}:${players[0].captain}:${players[1].captain}`;
    if (!this.score || this.lastScore !== scoreKey) {
      this.lastScore = scoreKey;
      this.score = layer(490, 80, () =>
        at(-235, 0, 1, () =>
          scoreboard(
            a,
            b,
            seconds,
            extra,
            players.map((p) => p.captain),
            seat,
          ),
        ),
      );
    }
    c.drawImage(this.score, 235, 0);
    const me = captains[players[seat ?? 0].captain];
    const location = grounds[state.arena];
    const hint =
      tick < 240
        ? `${location.name}  •  ${location.weather}`
        : tick < 480
          ? me.hint
          : state.pickup
            ? 'Hit the token with the ball for a boost!'
            : 'First to 3 goals or most at full time';
    const keys = `${two}:${practice}:${seat}:${hint}`;
    if (!this.keys || this.lastKeys !== keys) {
      this.lastKeys = keys;
      this.keys = layer(W, 39, () => at(0, -501, 1, () => footer(two, practice, seat ?? 0, hint)));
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
