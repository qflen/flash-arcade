import { at, bevel, c, col, cream, dot, ink, line, path, rect, v } from './art/pen';
import { letters, lettersWidth } from './art/letters';
import { arena, ball as shell, fieldFrame, PAD, pickup as gift, ping, VIEW } from './art/field';
import { drawHud, type Box } from './art/hud';
import { PAINTS, tankTop, type Paint } from './art/toy';
import { angle, bearing, goal, roll, type Ball, type State, type Tank } from './sim/index';

type Fx = { kind: 'ping' | 'hit'; x: number; y: number; age: number };

/** 0 low, 1 medium, 2 high: how many sparks, ghosts and extra passes the frame gets. */
export type Quality = 0 | 1 | 2;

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
  quality: Quality = 2;

  private image(state: State) {
    if (this.seed !== state.seed) {
      this.seed = state.seed;
      this.seen.clear();
    }
    return arena(state.seed, state.board.walls);
  }

  draw(state: State, local: 0 | 1, skins: [Paint, Paint] = [PAINTS.tiger, PAINTS.shark], quality: Quality = 2) {
    this.skins = skins;
    this.quality = quality;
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
        this.shake = quality ? 8 : 0;
        this.hits++;
      }
      this.scored[seat] = state.tanks[seat].score;
    }
    for (const id of [...this.seen.keys()]) if (!state.balls.some((b) => b.id === id)) this.seen.delete(id);

    const wobble = this.shake > 0.4 ? (Math.random() - 0.5) * this.shake : 0;
    const limit = quality === 2 ? 26 : quality === 1 ? 12 : 4;

    // every match frame replaces the whole stage, so nothing from a menu or a pause overlay survives
    rect(0, 0, 640, 480, '#e8d3a2');
    fieldFrame();
    c.save();
    c.beginPath();
    c.rect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
    c.clip();
    c.translate(VIEW.x + wobble, VIEW.y + wobble * 0.6);
    c.scale(VIEW.s, VIEW.s);
    c.translate(-48, -72);
    const wx = 48 - 8 / VIEW.s;
    const wy = 72 - 8 / VIEW.s;
    c.drawImage(image, wx, wy, image.width / VIEW.s, image.height / VIEW.s);
    if (state.age < 96 && !state.wait && quality > 0) this.guide(state, local);
    this.tank(state.tanks[0], 0);
    this.tank(state.tanks[1], 1);
    for (const b of state.balls) shell(b.x, b.y, Math.atan2(b.vy, b.vx), b.id % 2 === 1, quality ? 22 : 14);
    if (state.pickup) {
      const bob = quality ? Math.sin(this.clock / 12) * 3.2 : 0;
      gift(state.pickup.x, state.pickup.y, state.pickup.gift, bob);
      if (quality === 2) {
        c.save();
        c.globalAlpha = 0.45;
        dot(state.pickup.x, state.pickup.y + bob, 24, null, state.pickup.gift === 'oil' ? '#e8ae35' : '#3aa35c', 1.6);
        c.restore();
      }
    }
    if (quality) {
      for (const fx of this.fx.slice(-limit)) {
        const t = fx.age / (fx.kind === 'ping' ? 12 : 26);
        if (fx.kind === 'ping') ping(fx.x, fx.y, 0, 0.5 + t * 0.6);
        else {
          c.save();
          c.globalAlpha = 1 - t;
          dot(fx.x, fx.y, 10 + t * 48, null, cream, 4 * (1 - t));
          dot(fx.x, fx.y, 6 + t * 24, null, '#d93b22', 2);
          c.restore();
        }
      }
    }
    c.restore();

    drawHud(state.round, [state.tanks[0].score, state.tanks[1].score], goal, local, skins);
    if (state.wait > 4) {
      const ending = state.tanks[0].score === goal || state.tanks[1].score === goal;
      const label = ending ? (state.tanks[0].score === goal ? 'TIG TAKES IT' : 'FIN TAKES IT') : state.out === 3 ? 'BOTH OUT' : 'WIPED OUT';
      const width = lettersWidth(label, 18, { track: 6 }) + 44;
      c.save();
      c.globalAlpha = Math.min(1, (state.wait - 4) / 10);
      at(320, 214, 1, -0.012, () => {
        rect(-width / 2, -17, width, 34, '#f9ecc4', 4, ink, 2.4);
        line(`M${-width / 2 + 3} ${-14} H${width / 2 - 3}`, '#ffd98c', 2);
        letters(label, -lettersWidth(label, 18, { track: 6 }) / 2, -11, 18, {
          col: '#c0331c',
          key: null,
          track: 6,
          weight: 700,
          bevel: ['#ffffff90', '#7d1d10'],
        });
      });
      c.restore();
    }
    this.clock++;
    for (const fx of this.fx) fx.age++;
    this.fx = this.fx.filter((f) => f.age < 26);
    this.shake *= 0.84;
  }

  /** True the tick a pickup leaves the floor, so the client can sound it. */
  taken(state: State) {
    const now = state.pickup ? `${state.pickup.x}:${state.pickup.y}` : null;
    const fresh = this.had !== null && now !== this.had && !state.pickup;
    this.had = now;
    return fresh;
  }

  private tank(tank: Tank, seat: 0 | 1) {
    at(tank.x, tank.y, 1.3, tank.dir * angle, () => tankTop(this.skins[seat], seat));
  }

  /** A short ghost of the first ricochet, only while a round winds up. */
  private guide(state: State, local: 0 | 1) {
    const b: Ball = bearing(state, local);
    c.save();
    c.globalAlpha = 0.34;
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

export { col };

/**
 * The strip under the field: what the controls are, who supplied the tin, and
 * the three tin toggles a period game put in reach of your mouse.
 */
export function footer(two: boolean, muted: boolean, quality: Quality): { pause: Box; sound: Box; quality: Box } {
  const top = VIEW.y + VIEW.h + PAD + 6;
  rect(0, top, 640, 480 - top, '#e8d3a2');
  line(`M0 ${top + 1} H640`, '#fff4d0', 1.4);
  line(`M0 ${top} H640`, ink, 1.6);
  const hints = two ? 'P1  WASD + SPACE      P2  ARROWS + ENTER' : 'WASD OR ARROWS  DRIVE      SPACE  FIRE';
  const w = lettersWidth(hints, 8.6, { track: 4 });
  letters(hints, 18, top + 12, 8.6, { col: '#5f5238', key: null, track: 4, weight: 700 });
  const note = 'SPONSORED BY KETTLE & CO. TOYS — TIN SMITHS TO PENNYCOIL WORKS';
  letters(note, 18, top + 27, 6.4, { col: '#8a7448', key: null, track: 4, weight: 700 });
  void w;

  const y = top + 30;
  const box = { w: 20, h: 20 };
  rect(468, y - 10, 148, 20, '#dcc79a', 4, ink, 1.6);
  const buttons: [Box, string][] = [
    [{ x: 486, y, ...box }, 'pause'],
    [{ x: 524, y, ...box }, 'sound'],
    [{ x: 570, y, ...box }, 'quality'],
  ];
  const [pause, sound, grade] = buttons.map(([b]) => b);
  for (const b of [pause, sound, grade]) {
    rect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, v(b.y - b.h / 2, b.y + b.h / 2, '#f2ead0', '#c4bda4'), 3, ink, 1.6);
    bevel(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, 3, '#ffffffb0', '#4a443c66');
  }
  at(pause.x, pause.y, 1, 0, () => path('M-3.4 -4.6 L-3.4 4.6 L4 0Z', ink));
  at(sound.x, sound.y, 1, 0, () => {
    path('M-4.6 -3.8 H-2 L1 -6.6 V6.6 L-2 3.8 H-4.6Z', ink);
    if (muted) line('M-7 -6 L7 6', '#c2261c', 1.8);
    else {
      line('M3 -2.4 Q6 0 3 2.4', ink, 1.4);
      line('M5.4 -4.6 Q9 0 5.4 4.6', ink, 1.2);
    }
  });
  at(grade.x, grade.y, 1, 0, () => {
    for (let i = 0; i < 3; i++) rect(-7 + i * 5, 3 - i * 3.6, 3.4, 3.6 + i * 3.6, i <= quality ? col.deep2 : '#a89f8a', 0);
  });
  return { pause, sound, quality: grade };
}
