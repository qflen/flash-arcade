/**
 * Pure, deterministic simulation for Volt & Moss. No DOM access: the same code
 * runs in the browser and in the Node-side level solver (tests/volt-and-moss.spec.ts).
 */

export const TILE = 32;
export const COLS = 30;
export const ROWS = 18;
export const STEP = 1 / 60;

export const PHYS = {
  gravity: 2100,
  jumpVelocity: 600,
  maxFall: 820,
  runSpeed: 225,
  pushSpeed: 110,
  groundAccel: 3200,
  groundFriction: 3600,
  airAccel: 2300,
  airFriction: 900,
  coyote: 0.1,
  jumpBuffer: 0.12,
  apexThreshold: 70,
  apexGravity: 0.55,
  jumpCut: 0.45,
} as const;

export type Who = 'volt' | 'moss';
export const HEROES: readonly Who[] = ['volt', 'moss'];

export interface PadInput {
  left: boolean;
  right: boolean;
  jump: boolean;
  jumpPressed: boolean;
  usePressed: boolean;
}

export const IDLE: PadInput = { left: false, right: false, jump: false, jumpPressed: false, usePressed: false };

export type ObjDef =
  | { t: 'lever'; x: number; y: number; ch: number }
  | { t: 'plate'; x: number; y: number; ch: number }
  | { t: 'door'; x: number; y: number; h: number; ch: number | number[]; invert?: boolean }
  | { t: 'platform'; x: number; y: number; w: number; tx: number; ty: number; ch?: number; speed?: number };

export interface LevelDef {
  name: string;
  /** One line shown when the level starts, teaching its new idea. */
  hint: string;
  /** Seconds for the third star. */
  par: number;
  /** ROWS strings of COLS characters, see the legend in levels.ts. */
  map: string[];
  objects?: ObjDef[];
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Body extends Rect {
  vx: number;
  vy: number;
  grounded: boolean;
  /** What the body stands on (platform, crate or door), for carrying. */
  ground: Solid | null;
}

export interface Player extends Body {
  kind: 'player';
  who: Who;
  alive: boolean;
  coyote: number;
  buffer: number;
  jumping: boolean;
  facing: 1 | -1;
  pushing: boolean;
  atExit: boolean;
  gems: number;
  airTime: number;
  runTime: number;
  /** Horizontal speed inherited from a moving platform, kept while airborne. */
  carry: number;
}

export interface Crate extends Body {
  kind: 'crate';
  id: number;
}

export interface Platform extends Rect {
  kind: 'platform';
  ax: number;
  ay: number;
  bx: number;
  by: number;
  ch: number | null;
  speed: number;
  /** 0 at A, 1 at B. */
  pos: number;
  dir: 1 | -1;
  pause: number;
  moving: boolean;
  /** Velocity of the last move, px/s. */
  vx: number;
  vy: number;
}

export interface Door extends Rect {
  kind: 'door';
  fullH: number;
  ch: number[];
  invert: boolean;
  open: number;
  wasOpen: boolean;
}

export interface Lever {
  x: number;
  y: number;
  ch: number;
  on: boolean;
  flip: number;
}

export interface Plate {
  x: number;
  y: number;
  ch: number;
  down: boolean;
}

export interface Gem {
  x: number;
  y: number;
  who: Who;
  taken: boolean;
}

export interface Exit extends Rect {
  who: Who;
}

export type Solid = Platform | Crate | Door;

export type Cause = 'electric' | 'thorns' | 'tar' | 'fall';

export type WorldEvent =
  | { type: 'jump'; who: Who; x: number; y: number }
  | { type: 'land'; who: Who; x: number; y: number; speed: number }
  | { type: 'gem'; who: Who; x: number; y: number; count: number }
  | { type: 'die'; who: Who; x: number; y: number; cause: Cause }
  | { type: 'lever'; x: number; y: number; on: boolean }
  | { type: 'plate'; x: number; y: number; down: boolean }
  | { type: 'door'; x: number; y: number; open: boolean }
  | { type: 'exit'; who: Who; on: boolean }
  | { type: 'push'; x: number; y: number }
  | { type: 'thud'; x: number; y: number }
  | { type: 'clear' };

export type Status = 'playing' | 'dead' | 'cleared';

export const SOLID_TILES = new Set(['#', 'E', 'T', 'X']);
const HAZARD_KILLS: Record<string, Who[]> = {
  E: ['moss'],
  T: ['volt'],
  X: ['volt', 'moss'],
};
const CAUSE: Record<string, Cause> = { E: 'electric', T: 'thorns', X: 'tar' };

export const PLAYER_W = 22;
export const PLAYER_H = 28;
export const CRATE_SIZE = 30;
export const PLATFORM_H = 14;
const EXIT_HOLD = 0.35;

export function overlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export class World {
  readonly def: LevelDef;
  readonly tiles: string[][];
  readonly players: Record<Who, Player>;
  readonly crates: Crate[] = [];
  readonly platforms: Platform[] = [];
  readonly doors: Door[] = [];
  readonly levers: Lever[] = [];
  readonly plates: Plate[] = [];
  readonly gems: Gem[] = [];
  readonly exits: Record<Who, Exit>;
  readonly channels = new Map<number, boolean>();
  events: WorldEvent[] = [];
  status: Status = 'playing';
  time = 0;
  ticks = 0;
  exitHold = 0;
  deadWho: Who | null = null;

  constructor(def: LevelDef) {
    this.def = def;
    if (def.map.length !== ROWS) throw new Error(def.name + ': expected ' + ROWS + ' rows, got ' + def.map.length);
    const spawns: Partial<Record<Who, { x: number; y: number }>> = {};
    const exits: Partial<Record<Who, Exit>> = {};
    this.tiles = def.map.map((row, y) => {
      if (row.length !== COLS) throw new Error(def.name + ': row ' + y + ' has ' + row.length + ' columns');
      return [...row].map((c, x) => {
        const cx = x * TILE + TILE / 2;
        const bottom = (y + 1) * TILE;
        switch (c) {
          case '1':
          case '2':
            spawns[c === '1' ? 'volt' : 'moss'] = { x: cx - PLAYER_W / 2, y: bottom - PLAYER_H };
            return '.';
          case 'v':
          case 'm':
            this.gems.push({ x: cx, y: y * TILE + TILE / 2, who: c === 'v' ? 'volt' : 'moss', taken: false });
            return '.';
          case 'V':
          case 'M':
            exits[c === 'V' ? 'volt' : 'moss'] = { x: x * TILE, y: bottom - TILE * 2, w: TILE, h: TILE * 2, who: c === 'V' ? 'volt' : 'moss' };
            return '.';
          case 'C':
            this.crates.push({
              kind: 'crate', id: this.crates.length,
              x: cx - CRATE_SIZE / 2, y: bottom - CRATE_SIZE, w: CRATE_SIZE, h: CRATE_SIZE,
              vx: 0, vy: 0, grounded: false, ground: null,
            });
            return '.';
          case '#':
          case 'E':
          case 'T':
          case 'X':
          case '-':
          case '.':
            return c;
          default:
            throw new Error(def.name + ': unknown tile "' + c + '" at ' + x + ',' + y);
        }
      });
    });
    if (!spawns.volt || !spawns.moss || !exits.volt || !exits.moss) throw new Error(def.name + ': needs spawns 1, 2 and exits V, M');
    const mk = (who: Who): Player => ({
      kind: 'player', who, x: spawns[who]!.x, y: spawns[who]!.y, w: PLAYER_W, h: PLAYER_H,
      vx: 0, vy: 0, grounded: true, ground: null, alive: true, coyote: 0, buffer: 0, jumping: false,
      facing: who === 'volt' ? 1 : -1, pushing: false, atExit: false, gems: 0, airTime: 0, runTime: 0, carry: 0,
    });
    this.players = { volt: mk('volt'), moss: mk('moss') };
    this.exits = exits as Record<Who, Exit>;

    for (const o of def.objects ?? []) {
      if (o.t === 'lever') this.levers.push({ x: o.x, y: o.y, ch: o.ch, on: false, flip: 0 });
      else if (o.t === 'plate') this.plates.push({ x: o.x, y: o.y, ch: o.ch, down: false });
      else if (o.t === 'door') {
        this.doors.push({
          kind: 'door', x: o.x * TILE, y: o.y * TILE, w: TILE, h: o.h * TILE, fullH: o.h * TILE,
          ch: Array.isArray(o.ch) ? o.ch : [o.ch], invert: !!o.invert, open: 0, wasOpen: false,
        });
      } else {
        this.platforms.push({
          kind: 'platform', x: o.x * TILE, y: o.y * TILE, w: o.w * TILE, h: PLATFORM_H,
          ax: o.x * TILE, ay: o.y * TILE, bx: o.tx * TILE, by: o.ty * TILE,
          ch: o.ch ?? null, speed: o.speed ?? 70, pos: 0, dir: 1, pause: o.ch === undefined ? 1.2 : 0, moving: false, vx: 0, vy: 0,
        });
      }
    }
    this.updateChannels();
    for (const d of this.doors) {
      d.open = this.doorWantsOpen(d) ? 1 : 0;
      d.wasOpen = d.open === 1;
      d.h = d.fullH * (1 - d.open);
    }
    // Settle crates onto whatever is under them.
    for (const c of this.crates) this.updateCrate(c);
    this.events = [];
  }

  get gemTotal(): number {
    return this.gems.length;
  }

  get gemsTaken(): number {
    return this.gems.filter((g) => g.taken).length;
  }

  tileAt(tx: number, ty: number): string {
    if (tx < 0 || tx >= COLS || ty >= ROWS) return '#';
    if (ty < 0) return '.';
    return this.tiles[ty][tx];
  }

  step(inputs: Record<Who, PadInput>): void {
    this.events = [];
    if (this.status !== 'playing') return;
    this.ticks++;
    this.time += STEP;

    this.updateChannels();
    for (const lv of this.levers) lv.flip = Math.max(0, lv.flip - STEP * 4);
    this.updateDoors();
    for (const p of this.platforms) this.updatePlatform(p);
    for (const who of HEROES) this.updatePlayer(this.players[who], inputs[who]);
    for (const c of this.crates) this.updateCrate(c);
    for (const who of HEROES) this.checkPlayer(this.players[who]);
    this.updatePlates();
    this.checkExit();
  }

  // ---- logic ----

  private updateChannels(): void {
    this.channels.clear();
    for (const lv of this.levers) if (lv.on) this.channels.set(lv.ch, true);
    for (const pl of this.plates) if (pl.down) this.channels.set(pl.ch, true);
  }

  isActive(ch: number): boolean {
    return this.channels.get(ch) === true;
  }

  private doorWantsOpen(d: Door): boolean {
    const all = d.ch.every((c) => this.isActive(c));
    return d.invert ? !all : all;
  }

  private updateDoors(): void {
    for (const d of this.doors) {
      const want = this.doorWantsOpen(d);
      if (want !== d.wasOpen) {
        d.wasOpen = want;
        this.events.push({ type: 'door', x: d.x + d.w / 2, y: d.y + d.fullH / 2, open: want });
      }
      const target = want ? 1 : 0;
      if (d.open === target) continue;
      const next = want ? Math.min(1, d.open + STEP * 3) : Math.max(0, d.open - STEP * 3);
      const nextH = d.fullH * (1 - next);
      if (!want) {
        const probe = { x: d.x, y: d.y, w: d.w, h: nextH };
        if (this.bodies().some((b) => overlap(probe, b))) continue;
      }
      d.open = next;
      d.h = nextH;
    }
  }

  private updatePlates(): void {
    for (const pl of this.plates) {
      const zone = { x: pl.x * TILE + 3, y: (pl.y + 1) * TILE - 8, w: TILE - 6, h: 8 };
      const down = this.bodies().some((b) => b.grounded && overlap(zone, b));
      if (down !== pl.down) {
        pl.down = down;
        this.events.push({ type: 'plate', x: pl.x * TILE + TILE / 2, y: (pl.y + 1) * TILE, down });
      }
    }
  }

  private bodies(): Body[] {
    const list: Body[] = [...this.crates];
    for (const who of HEROES) if (this.players[who].alive) list.push(this.players[who]);
    return list;
  }

  // ---- platforms ----

  private updatePlatform(p: Platform): void {
    const len = Math.hypot(p.bx - p.ax, p.by - p.ay) || 1;
    const dp = (p.speed * STEP) / len;
    let target: number;
    if (p.ch === null) {
      if (p.pause > 0) {
        p.pause -= STEP;
        p.moving = false;
        p.vx = p.vy = 0;
        return;
      }
      target = p.pos + p.dir * dp;
      if (target >= 1) {
        target = 1;
        p.dir = -1;
        p.pause = 0.7;
      } else if (target <= 0) {
        target = 0;
        p.dir = 1;
        p.pause = 0.7;
      }
    } else {
      const goal = this.isActive(p.ch) ? 1 : 0;
      if (p.pos === goal) {
        p.moving = false;
        p.vx = p.vy = 0;
        return;
      }
      target = goal > p.pos ? Math.min(goal, p.pos + dp) : Math.max(goal, p.pos - dp);
    }
    const nx = p.ax + (p.bx - p.ax) * target;
    const ny = p.ay + (p.by - p.ay) * target;
    const dx = nx - p.x;
    const dy = ny - p.y;
    if (this.tryShift(p, dx, dy)) {
      p.pos = target;
      p.moving = true;
      p.vx = dx / STEP;
      p.vy = dy / STEP;
    } else {
      p.moving = false;
      p.vx = p.vy = 0;
      if (p.ch === null) {
        p.dir = p.dir === 1 ? -1 : 1;
        p.pause = 0.3;
      }
    }
  }

  /** Everything standing on `s`, recursively (crates stacked on a platform, heroes on crates). */
  private stackOn(s: Solid, out: Set<Body>): void {
    for (const b of this.bodies()) {
      if (b.grounded && b.ground === s && !out.has(b)) {
        out.add(b);
        if ((b as Crate).kind === 'crate') this.stackOn(b as Crate, out);
      }
    }
  }

  /** Moves a platform with everything riding on it, or refuses if anything would be squashed. */
  private tryShift(p: Platform, dx: number, dy: number): boolean {
    const riders = new Set<Body>();
    this.stackOn(p, riders);
    const moved = { x: p.x + dx, y: p.y + dy, w: p.w, h: p.h };
    for (const b of this.bodies()) {
      if (!riders.has(b) && overlap(moved, b)) return false;
    }
    const ignore = new Set<object>([p, ...riders]);
    for (const b of riders) {
      const r = { x: b.x + dx, y: b.y + dy, w: b.w, h: b.h };
      if (this.rectHitsTiles(r)) return false;
      if (this.solids().some((s) => !ignore.has(s) && overlap(r, s))) return false;
      if ((b as Crate).kind === 'crate') {
        for (const who of HEROES) {
          const h = this.players[who];
          if (h.alive && !ignore.has(h) && overlap(r, h)) return false;
        }
      }
    }
    p.x += dx;
    p.y += dy;
    for (const b of riders) {
      b.x += dx;
      b.y += dy;
    }
    return true;
  }

  // ---- collision ----

  private solids(): Solid[] {
    const list: Solid[] = [...this.platforms, ...this.crates];
    for (const d of this.doors) if (d.h > 0.5) list.push(d);
    return list;
  }

  rectHitsTiles(r: Rect): boolean {
    const x0 = Math.floor(r.x / TILE);
    const x1 = Math.floor((r.x + r.w - 0.001) / TILE);
    const y0 = Math.floor(r.y / TILE);
    const y1 = Math.floor((r.y + r.h - 0.001) / TILE);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (SOLID_TILES.has(this.tileAt(tx, ty))) return true;
    return false;
  }

  /** Moves a body horizontally; returns true if blocked. Heroes shove crates. */
  private moveX(b: Body, dx: number, pushed = false): boolean {
    if (dx === 0) return false;
    b.x += dx;
    let blocked = false;
    const y0 = Math.floor(b.y / TILE);
    const y1 = Math.floor((b.y + b.h - 0.001) / TILE);
    if (dx > 0) {
      const tx = Math.floor((b.x + b.w - 0.001) / TILE);
      for (let ty = y0; ty <= y1; ty++) {
        if (SOLID_TILES.has(this.tileAt(tx, ty))) {
          b.x = tx * TILE - b.w;
          blocked = true;
          break;
        }
      }
    } else {
      const tx = Math.floor(b.x / TILE);
      for (let ty = y0; ty <= y1; ty++) {
        if (SOLID_TILES.has(this.tileAt(tx, ty))) {
          b.x = (tx + 1) * TILE;
          blocked = true;
          break;
        }
      }
    }
    const isPlayer = (b as Player).kind === 'player';
    for (const s of this.solids()) {
      if (s === b || !overlap(b, s)) continue;
      if (s.kind === 'crate' && isPlayer && !pushed && b.ground !== s) {
        const need = dx > 0 ? b.x + b.w - s.x : b.x - (s.x + s.w);
        const before = s.x;
        if (this.canPushCrate(s)) this.moveX(s, need, true);
        if (s.x !== before) {
          (b as Player).pushing = true;
          if (this.ticks % 12 === 0) this.events.push({ type: 'push', x: s.x + s.w / 2, y: s.y + s.h });
        }
        if (!overlap(b, s)) continue;
      }
      if (dx > 0) b.x = s.x - b.w;
      else b.x = s.x + s.w;
      blocked = true;
    }
    if (!isPlayer) {
      for (const who of HEROES) {
        const h = this.players[who];
        if (!h.alive || !overlap(b, h) || h.ground === b) continue;
        // Only heroes ahead of the crate block it; the one pushing from behind never does.
        if (dx > 0 ? h.x + h.w / 2 < b.x + b.w / 2 : h.x + h.w / 2 > b.x + b.w / 2) continue;
        if (dx > 0) b.x = Math.min(b.x, h.x - b.w);
        else b.x = Math.max(b.x, h.x + h.w);
        blocked = true;
      }
    }
    if (blocked) b.vx = 0;
    return blocked;
  }

  private canPushCrate(c: Crate): boolean {
    // A crate with another crate on top is too heavy to shove.
    return !this.crates.some((o) => o !== c && o.grounded && o.ground === c);
  }

  /** Moves a body vertically; lands it and records what it stands on. */
  private moveY(b: Body, dy: number): void {
    b.grounded = false;
    b.ground = null;
    if (dy === 0) return;
    const prevBottom = b.y + b.h;
    b.y += dy;
    const x0 = Math.floor(b.x / TILE);
    const x1 = Math.floor((b.x + b.w - 0.001) / TILE);
    if (dy > 0) {
      const ty = Math.floor((b.y + b.h - 0.001) / TILE);
      for (let tx = x0; tx <= x1; tx++) {
        const t = this.tileAt(tx, ty);
        if (SOLID_TILES.has(t) || (t === '-' && prevBottom <= ty * TILE + 0.01)) {
          b.y = ty * TILE - b.h;
          b.vy = 0;
          b.grounded = true;
          break;
        }
      }
    } else {
      const ty = Math.floor(b.y / TILE);
      for (let tx = x0; tx <= x1; tx++) {
        if (SOLID_TILES.has(this.tileAt(tx, ty))) {
          b.y = (ty + 1) * TILE;
          b.vy = 0;
          break;
        }
      }
    }
    const isCrate = (b as Crate).kind === 'crate';
    const others: (Solid | Player)[] = this.solids();
    if (isCrate && dy > 0) for (const who of HEROES) if (this.players[who].alive) others.push(this.players[who]);
    for (const s of others) {
      if (s === b || !overlap(b, s)) continue;
      if (dy > 0) {
        // Only land on things whose top we were above last step.
        if (prevBottom > s.y + 6) continue;
        b.y = s.y - b.h;
        b.vy = 0;
        b.grounded = true;
        b.ground = s.kind === 'player' ? null : s;
      } else {
        if (b.y - dy < s.y + s.h - 6) continue;
        b.y = s.y + s.h;
        b.vy = 0;
      }
    }
  }

  // ---- heroes ----

  private updatePlayer(p: Player, input: PadInput): void {
    if (!p.alive) return;
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (dir !== 0) p.facing = dir as 1 | -1;
    const max = p.pushing ? PHYS.pushSpeed : PHYS.runSpeed;
    p.pushing = false;
    const target = dir * max;
    const accel = p.grounded ? (dir ? PHYS.groundAccel : PHYS.groundFriction) : dir ? PHYS.airAccel : PHYS.airFriction;
    if (p.vx < target) p.vx = Math.min(target, p.vx + accel * STEP);
    else if (p.vx > target) p.vx = Math.max(target, p.vx - accel * STEP);

    if (p.grounded) {
      p.coyote = PHYS.coyote;
      p.carry = p.ground?.kind === 'platform' ? p.ground.vx : 0;
    } else p.coyote -= STEP;
    if (input.jumpPressed) p.buffer = PHYS.jumpBuffer;
    else p.buffer -= STEP;

    if (p.buffer > 0 && p.coyote > 0) {
      p.vy = -PHYS.jumpVelocity;
      p.coyote = 0;
      p.buffer = 0;
      p.jumping = true;
      p.grounded = false;
      p.ground = null;
      this.events.push({ type: 'jump', who: p.who, x: p.x + p.w / 2, y: p.y + p.h });
    }
    if (p.jumping && !input.jump && p.vy < 0) {
      p.vy *= PHYS.jumpCut;
      p.jumping = false;
    }
    if (p.vy >= 0) p.jumping = false;

    const apex = Math.abs(p.vy) < PHYS.apexThreshold && input.jump && !p.grounded;
    p.vy = Math.min(PHYS.maxFall, p.vy + PHYS.gravity * (apex ? PHYS.apexGravity : 1) * STEP);

    const wasGrounded = p.grounded;
    const fallSpeed = p.vy;
    const airborne = !p.grounded;
    const sx = p.x;
    const sy = p.y;
    const vx = p.vx;
    const dx = (p.vx + (airborne || p.vy < 0 ? p.carry : 0)) * STEP;
    if (this.moveX(p, dx)) {
      p.carry = 0;
      // Step up tiny lips (a crate sitting a hair low in a slot) instead of snagging on them.
      const up = { x: sx + dx, y: sy - 4, w: p.w, h: p.h };
      if (wasGrounded && !p.pushing && !this.rectHitsTiles(up) && !this.solids().some((s) => overlap(up, s))) {
        p.x = up.x;
        p.y = up.y;
        p.vx = vx;
      }
    }
    this.moveY(p, p.vy * STEP);
    if (p.grounded) p.carry = 0;
    if (p.grounded && !wasGrounded) {
      this.events.push({ type: 'land', who: p.who, x: p.x + p.w / 2, y: p.y + p.h, speed: fallSpeed });
    }
    if (p.grounded) {
      p.airTime = 0;
      p.runTime = dir ? p.runTime + STEP : 0;
    } else p.airTime += STEP;

    if (input.usePressed) {
      for (const lv of this.levers) {
        const zone = { x: lv.x * TILE - 6, y: lv.y * TILE, w: TILE + 12, h: TILE };
        if (overlap(p, zone)) {
          lv.on = !lv.on;
          lv.flip = 1;
          this.events.push({ type: 'lever', x: lv.x * TILE + TILE / 2, y: lv.y * TILE + TILE / 2, on: lv.on });
          break;
        }
      }
    }
  }

  private updateCrate(c: Crate): void {
    c.vy = Math.min(PHYS.maxFall, c.vy + PHYS.gravity * STEP);
    const was = c.grounded;
    const speed = c.vy;
    this.moveY(c, c.vy * STEP);
    if (c.grounded && !was && speed > 300) this.events.push({ type: 'thud', x: c.x + c.w / 2, y: c.y + c.h });
    if (c.y > ROWS * TILE + 64) {
      c.y = ROWS * TILE + 64;
      c.vy = 0;
    }
  }

  private checkPlayer(p: Player): void {
    if (!p.alive) return;
    if (p.grounded && !p.ground) {
      const ty = Math.floor((p.y + p.h + 1) / TILE);
      const x0 = Math.floor((p.x + 8) / TILE);
      const x1 = Math.floor((p.x + p.w - 8) / TILE);
      for (let tx = x0; tx <= x1; tx++) {
        const t = this.tileAt(tx, ty);
        if (HAZARD_KILLS[t]?.includes(p.who)) {
          this.kill(p, CAUSE[t]);
          return;
        }
      }
    }
    if (p.y > ROWS * TILE) {
      this.kill(p, 'fall');
      return;
    }
    for (const g of this.gems) {
      if (g.taken || g.who !== p.who) continue;
      const nx = Math.max(p.x, Math.min(g.x, p.x + p.w));
      const ny = Math.max(p.y, Math.min(g.y, p.y + p.h));
      if ((nx - g.x) ** 2 + (ny - g.y) ** 2 < 12 * 12) {
        g.taken = true;
        p.gems++;
        this.events.push({ type: 'gem', who: p.who, x: g.x, y: g.y, count: this.gemsTaken });
      }
    }
    const ex = this.exits[p.who];
    const cx = p.x + p.w / 2;
    const at = p.grounded && Math.abs(cx - (ex.x + ex.w / 2)) < 12 && p.y + p.h > ex.y && p.y < ex.y + ex.h;
    if (at !== p.atExit) {
      p.atExit = at;
      this.events.push({ type: 'exit', who: p.who, on: at });
    }
  }

  private kill(p: Player, cause: Cause): void {
    p.alive = false;
    this.status = 'dead';
    this.deadWho = p.who;
    this.events.push({ type: 'die', who: p.who, x: p.x + p.w / 2, y: p.y + p.h / 2, cause });
  }

  private checkExit(): void {
    if (this.status !== 'playing') return;
    if (this.players.volt.atExit && this.players.moss.atExit) {
      this.exitHold += STEP;
      if (this.exitHold >= EXIT_HOLD) {
        this.status = 'cleared';
        this.events.push({ type: 'clear' });
      }
    } else this.exitHold = 0;
  }
}

/** Stars: one for clearing, one for every gem, one for beating par. */
export function starsFor(def: LevelDef, time: number, gemsTaken: number, gemTotal: number): number {
  return 1 + (gemsTaken >= gemTotal ? 1 : 0) + (time <= def.par ? 1 : 0);
}
