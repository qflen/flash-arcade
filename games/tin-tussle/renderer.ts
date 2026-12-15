import { at, c, cream, deep, dot, ink, rect, screen } from './art/pen';
import { letters, lettersWidth } from './art/letters';
import { arena, ball as shell, pickup as gift, ping } from './art/field';
import { drawHud, type HudTargets } from './art/hud';
import { PAINTS, tankTop, type Paint } from './art/toy';
import { angle, bearing, goal, roll, type Ball, type State, type Tank } from './sim/index';

type Fx = { kind: 'ping' | 'hit'; x: number; y: number; age: number };

export class Field {
  private fx: Fx[] = [];
  private seen = new Map<number, number>();
  private scored: [number, number] = [0, 0];
  private seed = -1;
  private shake = 0;
  private clock = 0;
  pings = 0;
  hits = 0;
  private had: string | null = null;
  private skins: [Paint, Paint] = [PAINTS.tiger, PAINTS.shark];

  private image(state: State) {
    if (this.seed !== state.seed) {
      this.seed = state.seed;
      this.seen.clear();
    }
    return arena(state.seed, state.board.walls);
  }

  draw(state: State, local: 0 | 1, muted: boolean, skins: [Paint, Paint] = [PAINTS.tiger, PAINTS.shark]): HudTargets {
    this.skins = skins;
    const image = this.image(state);
    for (const b of state.balls) {
      const was = this.seen.get(b.id);
      if (was !== undefined && was !== b.bounce && b.bounce) {
        this.fx.push({ kind: 'ping', x: b.x, y: b.y, age: 0 });
        this.pings++;
      }
      this.seen.set(b.id, b.bounce);
    }
    for (const seat of [0, 1] as const) {
      if (state.tanks[seat].score > this.scored[seat]) {
        const fallen = state.balls.find((b) => b.id % 2 !== seat) ?? state.tanks[seat];
        this.fx.push({ kind: 'hit', x: fallen.x, y: fallen.y, age: 0 });
        this.shake = 9;
        this.hits++;
      }
      this.scored[seat] = state.tanks[seat].score;
    }
    for (const id of [...this.seen.keys()]) if (!state.balls.some((b) => b.id === id)) this.seen.delete(id);

    const wobble = this.shake > 0.4 ? (Math.random() - 0.5) * this.shake : 0;
    c.save();
    c.translate(wobble, wobble * 0.6);
    c.drawImage(image, 0, 0);
    if (state.age < 96 && !state.wait) this.guide(state, local);
    this.tank(state.tanks[0], 0);
    this.tank(state.tanks[1], 1);
    for (const b of state.balls) shell(b.x, b.y, Math.atan2(b.vy, b.vx), b.id % 2 === 1);
    if (state.pickup) {
      const bob = Math.sin(this.clock / 12) * 3.2;
      gift(state.pickup.x, state.pickup.y, state.pickup.gift, bob);
      c.save();
      c.globalAlpha = 0.4 + Math.sin(this.clock / 9) * 0.12;
      dot(state.pickup.x, state.pickup.y + bob, 24, null, state.pickup.gift === 'oil' ? '#c9a24a' : '#3d9a61', 1.6);
      c.restore();
    }
    for (const fx of this.fx) {
      const t = fx.age / (fx.kind === 'ping' ? 12 : 26);
      if (fx.kind === 'ping') ping(fx.x, fx.y, 0, 0.5 + t * 0.6);
      else {
        c.save();
        c.globalAlpha = 1 - t;
        dot(fx.x, fx.y, 12 + t * 52, null, cream, 4 * (1 - t));
        dot(fx.x, fx.y, 7 + t * 26, null, '#c23a29', 2);
        c.restore();
      }
    }
    c.restore();

    const hud = drawHud(state.round, [state.tanks[0].score, state.tanks[1].score], goal, local, muted, skins);
    if (state.wait > 4) {
      const ending = state.tanks[0].score === goal || state.tanks[1].score === goal;
      const label = ending ? (state.tanks[0].score === goal ? 'TIG TAKES IT' : 'FIN TAKES IT') : state.out === 3 ? 'BOTH OUT' : 'WIPED OUT';
      const width = lettersWidth(label, 22, { track: 8 }) + 56;
      c.save();
      c.globalAlpha = Math.min(1, (state.wait - 4) / 10);
      at(480, 300, 1, -0.015, () => {
        rect(-width / 2, -24, width, 48, '#f7eccb', 3, ink, 2.6);
        screen(-width / 2, -24, width, 48, '#c4a97a3a', 4);
        letters(label, -lettersWidth(label, 22, { track: 8 }) / 2, -8, 22, { col: deep, key: cream, track: 8, weight: 22 });
      });
      c.restore();
    }
    this.clock++;
    for (const fx of this.fx) fx.age++;
    this.fx = this.fx.filter((f) => f.age < 26);
    this.shake *= 0.84;
    return hud;
  }

  /** True the tick a pickup leaves the floor, so the client can sound it. */
  taken(state: State) {
    const now = state.pickup ? `${state.pickup.x}:${state.pickup.y}` : null;
    const fresh = this.had !== null && now !== this.had && !state.pickup;
    this.had = now;
    return fresh;
  }

  private tank(tank: Tank, seat: 0 | 1) {
    at(tank.x, tank.y, 1, tank.dir * angle, () => tankTop(this.skins[seat], seat));
  }

  /** A short ghost of the shell's first ricochet, only while a round winds up. */
  private guide(state: State, local: 0 | 1) {
    const b: Ball = bearing(state, local);
    c.save();
    c.globalAlpha = 0.32;
    let n = 0;
    for (let ticks = 1; ticks <= 40; ticks++) {
      roll(state.board, b, ticks);
      if (b.x < 40 || b.x > 920 || b.y < 60 || b.y > 590) break;
      if (ticks % 4) continue;
      dot(b.x, b.y, Math.max(1.2, 2.6 - n * 0.06), cream);
      if (++n > 7) break;
    }
    c.restore();
  }
}
