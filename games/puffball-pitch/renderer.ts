import { UNIT, type State } from './sim/index';
import { at, blue, box, c, H, layer, oval, PITCH, text, TOP, W, white, FOOT } from './art/pen';
import { captain as captainSprite } from './art/captains';
import { puffball, seedTuft } from './art/puffball';
import { ground, weather } from './art/venues';
import { boost } from './art/prizes';
import { boosts, captains, grounds } from './content';
import { pop, streaks, turf } from './art/effects';
import { footer, plate, scoreboard } from './art/broadcast';
import { word } from './art/lettering';

function sprite(id: number, pose: string, seat: number, mirror: boolean) {
  const player = layer(
    160,
    200,
    () => captainSprite(id, 80, id === 1 ? 107 : 103, id === 1 ? 0.59 : 0.64, pose, 0, seat, mirror),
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
  quality?: number;
  muted?: boolean;
  music?: boolean;
}

// Period sports games drew the heads over the pitch rather than at its scale,
// so a captain reads as the subject at play size.
const HEAD = 1.24;

export class Pitch {
  private players = new Map<number, Record<string, HTMLCanvasElement>>();
  private tokens = [1, 2, 3].map((id) => layer(50, 50, () => boost(25, 25, id)));
  private ball = layer(56, 56, () => puffball(28, 28, 24, 0), 2);
  private trail = layer(140, 60, () => streaks(132, 29, 0.6, 0));
  private flash = layer(90, 90, () => pop(45, 45, 0.59));
  private clipping = layer(105, 48, () => turf(98, 42, 0.59));
  private fluff = layer(26, 28, () => seedTuft(13, 15, 0.59, 0), 2);
  private banner = layer(330, 95, () => word('GOAL!', 165, 44, 62, 270, 'gold'));
  private score?: HTMLCanvasElement;
  private lastScore = '';
  private keys?: HTMLCanvasElement;
  private lastKeys = '';
  private impact = { tick: -1, x: 0, y: 0 };
  quality = 2;
  private stages = new Map<string, HTMLCanvasElement>();

  // Everything the first frame needs, split into one job per frame so the
  // preloader can report honest progress.
  prepare(): (() => void)[] {
    const list: (() => void)[] = [0, 1, 2].flatMap((arena) => [
      () => this.stage(arena, true),
      () => this.stage(arena, false),
    ]);
    for (const captain of [0, 1, 2, 3])
      for (const pose of ['idle', 'run', 'jump', 'kick', 'win', 'sad'])
        list.push(() => this.poses(captain, pose));
    return list;
  }

  // The ground is baked at the size the frame draws it, so a match blits one
  // stage-sized image instead of rescaling a 960x540 arena every tick. Quality
  // zero draws it unsmoothed, so the bake is keyed by that too.
  private stage(arena: number, smooth: boolean) {
    const key = `${arena}:${smooth ? 1 : 0}`;
    let baked = this.stages.get(key);
    if (!baked) {
      baked = layer(W, H, () => {
        c.imageSmoothingEnabled = smooth;
        at(-36, TOP - 40.5, PITCH, () => c.drawImage(ground(arena), 0, 0));
      });
      this.stages.set(key, baked);
    }
    return baked;
  }

  private poses(captain: number, pose: string) {
    for (const seat of [0, 1]) {
      for (const mirror of [false, true]) {
        const key = captain * 2 + seat + (mirror ? 8 : 0) + (this.quality ? 0 : 16);
        let sheet = this.players.get(key);
        if (!sheet) {
          sheet = {};
          this.players.set(key, sheet);
        }
        sheet[pose] ??= this.quality
          ? sprite(captain, pose, seat, mirror)
          : layer(160, 200, () => {
              const id = captain;
              captainSprite(id, 80, seat ? 107 : 103, seat ? 0.59 : 0.64, pose, 0, seat, mirror);
            });
      }
    }
  }

  draw(state: State, { two, practice, seat, quality = 2 }: View) {
    this.quality = quality;
    const { tick, ball, players, hit, freeze } = state;
    c.imageSmoothingEnabled = quality > 0;
    // The pitch is drawn a little larger than the band it sits in: the outer
    // stands and the top of the sky are cropped so the heads and the ball read
    // at Sports-Heads size instead of floating in empty air.
    c.drawImage(this.stage(state.arena, quality > 0), 0, 0);
    at(-36, TOP - 40.5, PITCH, () => {
      weather(state.arena, quality ? tick : 0, state.wind);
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
      if (quality && hit >= 0 && since < 13 && fast && !freeze)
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
        const key = p.captain * 2 + i + (mirror ? 8 : 0) + (quality ? 0 : 16);
        let poses = this.players.get(key);
        if (!poses) {
          poses = {};
          for (const name of ['idle', 'run', 'jump', 'kick', 'win', 'sad'])
            poses[name] = quality ? sprite(p.captain, name, i, mirror) : layer(160, 200, () => captainSprite(p.captain, 80, i ? 107 : 103, i ? 0.59 : 0.64, name, 0, i, mirror));
          this.players.set(key, poses);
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
        if (!poses[pose]) this.poses(p.captain, pose);
        oval(px, 466, 30 + py / 24, 4 + py / 118, '#18482975');
        if (quality > 1 && running && Math.abs(p.vx) > 4 * UNIT)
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
          HEAD,
          () => c.drawImage(poses[pose], -80, -103),
          p.kick ? (i ? 1 : -1) * 0.14 : running ? (p.vx / UNIT) * 0.014 : Math.sin(tick / 16 + i) * 0.026,
        );
      }
      if (quality && hit >= 0 && since < 32) {
        const mark = this.impact;
        if (since < 7) at(mark.x, mark.y, 1 - since * 0.13, () => c.drawImage(this.flash, -45, -45));
        for (let i = 0; i < (quality > 1 ? 5 : 2); i++) {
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
      at(x, y, HEAD * 0.86, () => c.drawImage(this.ball, -28, -28, 56, 56), x / 23 + y / 77);
    });
    c.imageSmoothingEnabled = true;
    const a = players[0].score,
      b = players[1].score,
      extra = !state.time;
    const seconds = Math.max(0, Math.ceil((extra ? 1200 - state.overtime : state.time) / 60));
    const scoreKey = `${a}:${b}:${seconds}:${extra}:${seat}:${players[0].captain}:${players[1].captain}`;
    if (!this.score || this.lastScore !== scoreKey) {
      this.lastScore = scoreKey;
      this.score = layer(W, 58, () =>
        scoreboard(
          a,
          b,
          seconds,
          extra,
          players.map((p) => p.captain),
          seat,
        ),
      );
    }
    c.drawImage(this.score, 0, 0);
    for (const i of [0, 1]) {
      const p = players[i];
      if (!p.power) continue;
      const tag = `${boosts[p.power]} ${Math.ceil(p.remaining / 60)}`;
      const x = i ? W - 66 : 66;
      plate(x, 68, 116, 15, i ? 'red' : 'teal');
      at(0, 0, 1, () => c.drawImage(this.tokens[p.power - 1], x - 50, 62, 12, 12));
      text(tag, x + 6, 65, 9.5, white, 88, blue, 1.2, 0.04);
    }
    const me = captains[players[seat ?? 0].captain];
    const location = grounds[state.arena];
    const hint =
      tick < 240
        ? `${location.name} - ${location.weather}`
        : tick < 480
          ? me.hint
          : state.pickup
            ? 'Hit the token with the ball for a boost!'
            : 'First to 3 goals or most at full time';
    const keys = `${two}:${practice}:${seat}:${hint}`;
    if (!this.keys || this.lastKeys !== keys) {
      this.lastKeys = keys;
      this.keys = layer(W, H - FOOT, () => at(0, -FOOT, 1, () => footer(two, practice, seat ?? 0, hint)), 1);
    }
    c.drawImage(this.keys, 0, FOOT);
    if (freeze) {
      const pop2 = Math.min(1.12, (61 - freeze) * 0.15) - (freeze < 48 ? 0.12 : 0);
      at(W / 2, 176, pop2, () => c.drawImage(this.banner, -165, -48), -0.06);
    }
  }
}
