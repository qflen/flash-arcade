import {
  COLS,
  ENEMIES,
  MAPS,
  ROWS,
  START_LIVES,
  TILE,
  TOTAL_WAVES,
  TOWERS,
  WAVES,
  waveHpScale,
  type EnemyKind,
  type MapDef,
  type Targeting,
  type TowerKind,
} from './data';

export const STEP = 1 / 60;

export interface Point {
  x: number;
  y: number;
}

export interface Lane {
  points: Point[];
  /** Cumulative length at each point. */
  cum: number[];
  length: number;
}

export interface Enemy {
  id: number;
  kind: EnemyKind;
  lane: number;
  dist: number;
  hp: number;
  maxHp: number;
  speed: number;
  armor: number;
  bounty: number;
  slowFactor: number;
  slowTime: number;
  x: number;
  y: number;
  angle: number;
  wobble: number;
  hitFlash: number;
  spawnTimer: number;
  dead: boolean;
}

export interface Tower {
  id: number;
  kind: TowerKind;
  level: number;
  col: number;
  row: number;
  x: number;
  y: number;
  cooldown: number;
  aim: number;
  spent: number;
  targeting: Targeting;
  kills: number;
  flash: number;
}

export interface Shot {
  kind: 'bolt' | 'kite';
  x: number;
  y: number;
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  target: number;
  damage: number;
  splash: number;
  speed: number;
  t: number;
  dur: number;
  pierce: boolean;
  owner: number;
}

export type SimEvent =
  | { type: 'beam'; kind: 'prism' | 'sunstone' | 'firefly'; points: Point[] }
  | { type: 'pulse'; x: number; y: number; r: number }
  | { type: 'splash'; x: number; y: number; r: number }
  | { type: 'hit'; x: number; y: number; color: string }
  | { type: 'kill'; x: number; y: number; kind: EnemyKind; bounty: number }
  | { type: 'leak'; kind: EnemyKind; lives: number }
  | { type: 'fire'; tower: TowerKind }
  | { type: 'spawn'; kind: EnemyKind }
  | { type: 'waveStart'; wave: number }
  | { type: 'waveClear'; wave: number; bonus: number };

export type Phase = 'build' | 'wave' | 'won' | 'lost';

interface PendingSpawn {
  at: number;
  kind: EnemyKind;
  lane: number;
}

export const SELL_RATE = 0.7;
/** Share of an enemy's listed bounty paid on a kill. */
export const BOUNTY_RATE = 0.62;
/** Bosses get a softer share of the per-wave hp curve. */
export const BOSS_HP_RATE = 0.42;

export function buildLanes(map: MapDef): Lane[] {
  return map.lanes.map((cells) => {
    const points = cells.map(([c, r]) => ({ x: (c + 0.5) * TILE, y: (r + 0.5) * TILE }));
    const cum = [0];
    for (let i = 1; i < points.length; i++) {
      cum.push(cum[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
    }
    return { points, cum, length: cum[cum.length - 1] };
  });
}

export function pointAt(lane: Lane, dist: number): { x: number; y: number; angle: number } {
  const d = Math.max(0, Math.min(lane.length, dist));
  let i = 1;
  while (i < lane.cum.length - 1 && lane.cum[i] < d) i++;
  const a = lane.points[i - 1];
  const b = lane.points[i];
  const seg = lane.cum[i] - lane.cum[i - 1] || 1;
  const t = (d - lane.cum[i - 1]) / seg;
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, angle: Math.atan2(b.y - a.y, b.x - a.x) };
}

/** Grid of what occupies each cell: 0 grass, 1 path, 2 water, 3 rock, 4 lantern. */
export function buildGrid(map: MapDef): number[][] {
  const grid = Array.from({ length: ROWS }, () => new Array<number>(COLS).fill(0));
  const mark = (c: number, r: number, v: number) => {
    if (c >= 0 && c < COLS && r >= 0 && r < ROWS) grid[r][c] = v;
  };
  for (const lane of map.lanes) {
    for (let i = 1; i < lane.length; i++) {
      const [c0, r0] = lane[i - 1];
      const [c1, r1] = lane[i];
      const steps = Math.max(Math.abs(c1 - c0), Math.abs(r1 - r0));
      for (let s = 0; s <= steps; s++) {
        mark(c0 + Math.sign(c1 - c0) * s, r0 + Math.sign(r1 - r0) * s, 1);
      }
    }
    const [lc, lr] = lane[lane.length - 1];
    mark(lc, lr, 4);
  }
  for (const [c, r] of map.water) mark(c, r, 2);
  for (const [c, r] of map.rocks) if (grid[r]?.[c] === 0) mark(c, r, 3);
  return grid;
}

export class World {
  readonly map: MapDef;
  readonly lanes: Lane[];
  readonly grid: number[][];
  readonly lantern: Point;
  phase: Phase = 'build';
  wave = 0;
  gold: number;
  lives = START_LIVES;
  score = 0;
  time = 0;
  waveTime = 0;
  enemies: Enemy[] = [];
  towers: Tower[] = [];
  shots: Shot[] = [];
  events: SimEvent[] = [];
  kills = 0;
  leaked = 0;
  private pending: PendingSpawn[] = [];
  private nextId = 1;

  constructor(readonly mapIndex: number) {
    this.map = MAPS[mapIndex];
    this.lanes = buildLanes(this.map);
    this.grid = buildGrid(this.map);
    this.gold = this.map.startGold;
    const end = this.lanes[0].points[this.lanes[0].points.length - 1];
    this.lantern = { x: end.x, y: end.y };
  }

  get spawning(): boolean {
    return this.pending.length > 0;
  }

  canBuild(col: number, row: number): boolean {
    if (col < 0 || row < 0 || col >= COLS || row >= ROWS) return false;
    return this.grid[row][col] === 0 && !this.towerAt(col, row);
  }

  towerAt(col: number, row: number): Tower | undefined {
    return this.towers.find((t) => t.col === col && t.row === row);
  }

  build(kind: TowerKind, col: number, row: number): Tower | null {
    const cost = TOWERS[kind].levels[0].cost;
    if (this.phase === 'won' || this.phase === 'lost') return null;
    if (!this.canBuild(col, row) || this.gold < cost) return null;
    this.gold -= cost;
    const tower: Tower = {
      id: this.nextId++,
      kind,
      level: 0,
      col,
      row,
      x: (col + 0.5) * TILE,
      y: (row + 0.5) * TILE,
      cooldown: 0.2,
      aim: -Math.PI / 2,
      spent: cost,
      targeting: kind === 'sunstone' ? 'strong' : 'first',
      kills: 0,
      flash: 0,
    };
    this.towers.push(tower);
    return tower;
  }

  upgradeCost(tower: Tower): number | null {
    const next = TOWERS[tower.kind].levels[tower.level + 1];
    return next ? next.cost : null;
  }

  upgrade(tower: Tower): boolean {
    const cost = this.upgradeCost(tower);
    if (cost === null || this.gold < cost || this.phase === 'won' || this.phase === 'lost') return false;
    this.gold -= cost;
    tower.level++;
    tower.spent += cost;
    return true;
  }

  sellValue(tower: Tower): number {
    return Math.floor(tower.spent * SELL_RATE);
  }

  sell(tower: Tower): number {
    if (this.phase === 'won' || this.phase === 'lost') return 0;
    const value = this.sellValue(tower);
    this.gold += value;
    this.towers = this.towers.filter((t) => t !== tower);
    return value;
  }

  /** True when the next wave may be called: between waves, or early once the current wave has fully spawned. */
  canCallWave(): boolean {
    if (this.wave >= TOTAL_WAVES) return false;
    return this.phase === 'build' || (this.phase === 'wave' && this.pending.length === 0);
  }

  callWave(): boolean {
    if (!this.canCallWave()) return false;
    if (this.phase === 'wave') {
      const early = 10 + this.wave * 2;
      this.gold += early;
      this.score += early * 5;
    }
    this.wave++;
    this.phase = 'wave';
    this.waveTime = 0;
    const lanes = this.lanes.length;
    let n = 0;
    for (const group of WAVES[this.wave - 1]) {
      for (let i = 0; i < group.count; i++) {
        this.pending.push({ at: group.at + i * group.gap, kind: group.kind, lane: n++ % lanes });
      }
    }
    this.pending.sort((a, b) => a.at - b.at);
    this.waveTime = 0;
    this.events.push({ type: 'waveStart', wave: this.wave });
    return true;
  }

  step(dt: number = STEP): void {
    if (this.phase === 'won' || this.phase === 'lost') return;
    this.time += dt;
    if (this.phase === 'wave') this.waveTime += dt;

    while (this.pending.length && this.pending[0].at <= this.waveTime) {
      const p = this.pending.shift()!;
      this.spawn(p.kind, p.lane, 0, this.wave);
    }

    this.moveEnemies(dt);
    this.runTowers(dt);
    this.moveShots(dt);
    this.enemies = this.enemies.filter((e) => !e.dead);

    if (this.lives <= 0) {
      this.lives = 0;
      this.phase = 'lost';
      return;
    }
    if (this.phase === 'wave' && this.pending.length === 0 && this.enemies.length === 0) {
      const bonus = 15 + this.wave * 3;
      this.gold += bonus;
      this.score += bonus * 5;
      this.events.push({ type: 'waveClear', wave: this.wave, bonus });
      if (this.wave >= TOTAL_WAVES) {
        this.phase = 'won';
        this.score += this.lives * 250;
      } else {
        this.phase = 'build';
      }
    }
  }

  spawn(kind: EnemyKind, lane: number, dist: number, wave: number): Enemy {
    const def = ENEMIES[kind];
    const hp = Math.round(def.hp * waveHpScale(wave) * this.map.hpScale * (def.boss ? BOSS_HP_RATE : 1));
    const pos = pointAt(this.lanes[lane], dist);
    const enemy: Enemy = {
      id: this.nextId++,
      kind,
      lane,
      dist,
      hp,
      maxHp: hp,
      speed: def.speed,
      armor: def.armor,
      bounty: def.bounty,
      slowFactor: 1,
      slowTime: 0,
      x: pos.x,
      y: pos.y,
      angle: pos.angle,
      wobble: (this.nextId * 1.37) % (Math.PI * 2),
      hitFlash: 0,
      spawnTimer: 0,
      dead: false,
    };
    this.enemies.push(enemy);
    this.events.push({ type: 'spawn', kind });
    return enemy;
  }

  private moveEnemies(dt: number): void {
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (e.slowTime > 0) {
        e.slowTime -= dt;
        if (e.slowTime <= 0) e.slowFactor = 1;
      }
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.wobble += dt * (e.kind === 'skitter' || e.kind === 'droplet' ? 14 : 6);
      e.dist += e.speed * e.slowFactor * dt;
      const lane = this.lanes[e.lane];
      const pos = pointAt(lane, e.dist);
      e.x = pos.x;
      e.y = pos.y;
      e.angle = pos.angle;
      if (e.kind === 'matron') {
        e.spawnTimer += dt;
        if (e.spawnTimer >= 4.5) {
          e.spawnTimer = 0;
          for (const off of [-14, 14]) this.spawn('smudge', e.lane, Math.max(0, e.dist + off), this.wave);
        }
      }
      if (e.dist >= lane.length) {
        e.dead = true;
        const lives = ENEMIES[e.kind].lives;
        this.lives -= lives;
        this.leaked += lives;
        this.events.push({ type: 'leak', kind: e.kind, lives });
      }
    }
  }

  private remaining(e: Enemy): number {
    return this.lanes[e.lane].length - e.dist;
  }

  private pickTarget(t: Tower, range: number, hitsAir: boolean): Enemy | null {
    let best: Enemy | null = null;
    let bestScore = Infinity;
    const r2 = range * range;
    for (const e of this.enemies) {
      if (e.dead || e.dist < 2) continue;
      if (!hitsAir && ENEMIES[e.kind].flying) continue;
      const dx = e.x - t.x;
      const dy = e.y - t.y;
      if (dx * dx + dy * dy > r2) continue;
      const score =
        t.targeting === 'first' ? this.remaining(e) : t.targeting === 'last' ? -this.remaining(e) : -e.hp;
      if (score < bestScore) {
        bestScore = score;
        best = e;
      }
    }
    return best;
  }

  damage(e: Enemy, amount: number, pierce: boolean, source: Tower | null): void {
    if (e.dead) return;
    const dealt = pierce ? amount : Math.max(amount * 0.25, amount - e.armor);
    e.hp -= dealt;
    e.hitFlash = 0.08;
    if (e.hp <= 0) {
      e.dead = true;
      const bounty = Math.max(1, Math.round(e.bounty * BOUNTY_RATE * (1 + 0.03 * (this.wave - 1))));
      this.gold += bounty;
      this.score += bounty * 10;
      this.kills++;
      if (source) source.kills++;
      this.events.push({ type: 'kill', x: e.x, y: e.y, kind: e.kind, bounty });
      if (e.kind === 'blotch') {
        for (const off of [-8, 8]) {
          this.spawn('droplet', e.lane, Math.max(0, e.dist + off), this.wave);
        }
      }
    }
  }

  private runTowers(dt: number): void {
    for (const t of this.towers) {
      const def = TOWERS[t.kind];
      const lv = def.levels[t.level];
      t.cooldown -= dt;
      t.flash = Math.max(0, t.flash - dt);
      if (t.cooldown > 0) continue;

      if (t.kind === 'bell') {
        let any = false;
        const r2 = lv.range * lv.range;
        for (const e of this.enemies) {
          if (e.dead) continue;
          const dx = e.x - t.x;
          const dy = e.y - t.y;
          if (dx * dx + dy * dy > r2) continue;
          any = true;
          const factor = 1 - lv.slow!;
          if (ENEMIES[e.kind].boss) {
            e.slowFactor = Math.min(e.slowFactor, 1 - lv.slow! * 0.5);
          } else {
            e.slowFactor = Math.min(e.slowFactor, factor);
          }
          e.slowTime = 1.6;
          this.damage(e, lv.damage, true, t);
        }
        if (any) {
          t.cooldown = lv.cooldown;
          t.flash = 0.25;
          this.events.push({ type: 'pulse', x: t.x, y: t.y, r: lv.range });
          this.events.push({ type: 'fire', tower: t.kind });
        }
        continue;
      }

      const target = this.pickTarget(t, lv.range, def.hitsAir);
      if (!target) continue;
      t.aim = Math.atan2(target.y - t.y, target.x - t.x);
      t.cooldown = lv.cooldown;
      t.flash = 0.12;
      this.events.push({ type: 'fire', tower: t.kind });

      switch (t.kind) {
        case 'wick':
          this.shots.push({
            kind: 'bolt', x: t.x, y: t.y - 10, sx: t.x, sy: t.y - 10, tx: target.x, ty: target.y,
            target: target.id, damage: lv.damage, splash: 0, speed: 460, t: 0, dur: 0, pierce: false, owner: t.id,
          });
          break;
        case 'firefly':
          this.events.push({ type: 'beam', kind: 'firefly', points: [{ x: t.x, y: t.y - 6 }, { x: target.x, y: target.y }] });
          this.damage(target, lv.damage, false, t);
          break;
        case 'kite': {
          const lead = pointAt(this.lanes[target.lane], target.dist + target.speed * target.slowFactor * 0.85);
          this.shots.push({
            kind: 'kite', x: t.x, y: t.y, sx: t.x, sy: t.y, tx: lead.x, ty: lead.y,
            target: target.id, damage: lv.damage, splash: lv.splash!, speed: 0, t: 0, dur: 0.85, pierce: false, owner: t.id,
          });
          break;
        }
        case 'prism': {
          const points: Point[] = [{ x: t.x, y: t.y - 14 }];
          const hit = new Set<number>();
          let cur: Enemy | null = target;
          for (let i = 0; i < lv.chains! && cur; i++) {
            hit.add(cur.id);
            points.push({ x: cur.x, y: cur.y });
            const from: Enemy = cur;
            this.damage(from, lv.damage * (i === 0 ? 1 : 0.8), true, t);
            cur = null;
            let bd = 75 * 75;
            for (const e of this.enemies) {
              if (e.dead || hit.has(e.id)) continue;
              const d = (e.x - from.x) ** 2 + (e.y - from.y) ** 2;
              if (d < bd) {
                bd = d;
                cur = e;
              }
            }
          }
          this.events.push({ type: 'beam', kind: 'prism', points });
          break;
        }
        case 'sunstone':
          this.events.push({ type: 'beam', kind: 'sunstone', points: [{ x: t.x, y: t.y - 22 }, { x: target.x, y: target.y }] });
          this.damage(target, lv.damage, true, t);
          break;
      }
    }
  }

  private towerById(id: number): Tower | null {
    return this.towers.find((t) => t.id === id) ?? null;
  }

  private moveShots(dt: number): void {
    const keep: Shot[] = [];
    for (const s of this.shots) {
      if (s.kind === 'bolt') {
        const target = this.enemies.find((e) => e.id === s.target && !e.dead);
        if (target) {
          s.tx = target.x;
          s.ty = target.y;
        }
        const dx = s.tx - s.x;
        const dy = s.ty - s.y;
        const d = Math.hypot(dx, dy);
        const move = s.speed * dt;
        if (d <= move + 4) {
          if (target) {
            this.damage(target, s.damage, s.pierce, this.towerById(s.owner));
            this.events.push({ type: 'hit', x: s.tx, y: s.ty, color: '#ffd77a' });
          }
          continue;
        }
        s.x += (dx / d) * move;
        s.y += (dy / d) * move;
        keep.push(s);
      } else {
        s.t += dt;
        const k = Math.min(1, s.t / s.dur);
        s.x = s.sx + (s.tx - s.sx) * k;
        s.y = s.sy + (s.ty - s.sy) * k;
        if (k >= 1) {
          const r2 = s.splash * s.splash;
          const owner = this.towerById(s.owner);
          for (const e of this.enemies) {
            if (e.dead || ENEMIES[e.kind].flying) continue;
            const ddx = e.x - s.tx;
            const ddy = e.y - s.ty;
            const d2 = ddx * ddx + ddy * ddy;
            if (d2 > r2) continue;
            const falloff = 1 - 0.4 * Math.sqrt(d2) / s.splash;
            this.damage(e, s.damage * falloff, false, owner);
          }
          this.events.push({ type: 'splash', x: s.tx, y: s.ty, r: s.splash });
          continue;
        }
        keep.push(s);
      }
    }
    this.shots = keep;
  }

  stars(): number {
    if (this.phase !== 'won') return 0;
    return this.lives >= 18 ? 3 : this.lives >= 10 ? 2 : 1;
  }
}
