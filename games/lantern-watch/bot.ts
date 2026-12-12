import { COLS, ROWS, TILE, TOWERS, TOTAL_WAVES, type TowerKind } from './data';
import { STEP, World, pointAt } from './sim';

/**
 * Scripted players used to check balance (tests/lantern-watch.spec.ts and balance.ts).
 * They only use the public World API, exactly like a human would through the UI.
 */
export type Plan = (TowerKind | 'upgrade')[];

export interface BotOptions {
  /** Build/upgrade order; repeated from loopFrom once exhausted. */
  plan: Plan;
  loopFrom?: number;
  upgrades?: boolean;
}

export const STRATEGIES: Record<string, BotOptions> = {
  /** A thoughtful player: mixes towers, slows, upgrades. Should win every map. */
  balanced: {
    plan: [
      'wick', 'wick', 'wick', 'bell', 'kite', 'upgrade', 'firefly', 'upgrade', 'prism', 'kite', 'upgrade', 'upgrade',
      'sunstone', 'bell', 'upgrade', 'upgrade', 'prism', 'upgrade', 'sunstone', 'upgrade', 'upgrade', 'kite', 'upgrade',
      'upgrade',
    ],
    loopFrom: 12,
  },
  /** Only Wick Posts, never upgraded. Should lose every map. */
  wicksOnly: { plan: ['wick'], upgrades: false },
  /** Mixed towers but never upgrades. */
  noUpgrades: { plan: ['wick', 'wick', 'wick', 'bell', 'kite', 'firefly', 'prism', 'kite', 'sunstone', 'bell', 'prism', 'sunstone', 'kite'], loopFrom: 6, upgrades: false },
  /** Only the starter tower, upgraded. Should not get through all three maps. */
  wicksUpgraded: { plan: ['wick', 'upgrade'] },
};

function coverage(world: World, col: number, row: number, range: number): number {
  const cx = (col + 0.5) * TILE;
  const cy = (row + 0.5) * TILE;
  let n = 0;
  for (const lane of world.lanes) {
    for (let d = 0; d < lane.length; d += 10) {
      const p = pointAt(lane, d);
      if ((p.x - cx) ** 2 + (p.y - cy) ** 2 <= range * range) n++;
    }
  }
  return n;
}

const coverageCache = new WeakMap<World, Map<number, number[]>>();

export function bestCell(world: World, kind: TowerKind): [number, number] | null {
  const range = TOWERS[kind].levels[0].range;
  let byRange = coverageCache.get(world);
  if (!byRange) coverageCache.set(world, (byRange = new Map()));
  let scores = byRange.get(range);
  if (!scores) {
    scores = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) scores.push(coverage(world, c, r, range));
    byRange.set(range, scores);
  }
  let best: [number, number] | null = null;
  let bestScore = 0;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (!world.canBuild(c, r)) continue;
      const score = scores[r * COLS + c];
      if (score > bestScore) {
        bestScore = score;
        best = [c, r];
      }
    }
  }
  return best;
}

export class Bot {
  private index = 0;
  constructor(readonly world: World, readonly options: BotOptions) {}

  private next(): TowerKind | 'upgrade' {
    const { plan, loopFrom = 0 } = this.options;
    if (this.index < plan.length) return plan[this.index];
    return plan[loopFrom + ((this.index - plan.length) % (plan.length - loopFrom))];
  }

  /** Spends gold as far as the plan allows. */
  act(): void {
    for (let guard = 0; guard < 20; guard++) {
      const action = this.next();
      if (action === 'upgrade') {
        if (this.options.upgrades === false) {
          this.index++;
          continue;
        }
        const candidates = this.world.towers.filter((t) => this.world.upgradeCost(t) !== null);
        if (!candidates.length) {
          this.index++;
          continue;
        }
        candidates.sort((a, b) => this.world.upgradeCost(a)! - this.world.upgradeCost(b)! || b.kills - a.kills);
        const t = candidates[0];
        if (!this.world.upgrade(t)) return;
      } else {
        const cell = bestCell(this.world, action);
        if (!cell) {
          this.index++;
          continue;
        }
        if (this.world.gold < TOWERS[action].levels[0].cost) return;
        this.world.build(action, cell[0], cell[1]);
      }
      this.index++;
    }
  }
}

export interface RunResult {
  map: number;
  strategy: string;
  won: boolean;
  wave: number;
  lives: number;
  score: number;
  towers: number;
  seconds: number;
  /** Lives left after each wave. */
  history: number[];
}

export function simulate(mapIndex: number, strategy: string): RunResult {
  const world = new World(mapIndex);
  const bot = new Bot(world, STRATEGIES[strategy]);
  let steps = 0;
  const history: number[] = [];
  while (world.phase !== 'won' && world.phase !== 'lost' && steps < 60 * 60 * 60) {
    if (steps % 15 === 0) bot.act();
    if (world.phase === 'build') {
      bot.act();
      world.callWave();
    }
    world.step(STEP);
    for (const e of world.events) if (e.type === 'waveClear') history.push(world.lives);
    world.events.length = 0;
    steps++;
  }
  return {
    map: mapIndex,
    strategy,
    won: world.phase === 'won',
    wave: world.wave,
    lives: world.lives,
    score: world.score,
    towers: world.towers.length,
    seconds: Math.round(steps * STEP),
    history,
  };
}

export { TOTAL_WAVES };
