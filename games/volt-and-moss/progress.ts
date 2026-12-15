import type { State } from './sim/index.ts';
import { levels } from './sim/levels.ts';
import { count } from './scene.ts';

export interface Best {
  time: number;
  gems: number;
}

const key = 'volt-and-moss:breakers';
export function marks(level: number, best: Best) {
  const def = levels[level];
  const total = def.gems[0].length + def.gems[1].length;
  const limit = def.par * 60;
  return {
    time: best.time <= limit ? 'A' : best.time <= limit * 1.5 ? 'B' : 'C',
    gems: best.gems === total ? 'A' : best.gems * 3 >= total * 2 ? 'B' : 'C',
    total,
  };
}

export function score(s: State) {
  return { time: s.ticks, gems: count(s.heroes[0].gems) + count(s.heroes[1].gems) };
}

export function progress() {
  const best: (Best | null)[] = levels.map(() => null);
  function read() {
    try {
      const data = JSON.parse(localStorage.getItem(key) ?? '[]');
      for (let i = 0; i < levels.length; i++) {
        const b = data?.[i];
        if (Number.isSafeInteger(b?.time) && b.time > 0 && Number.isInteger(b.gems) && b.gems >= 0 &&
          b.gems <= marks(i, b).total) best[i] = b;
      }
    } catch {}
  }
  read();
  return {
    best,
    frontier: () => best.reduce((id, b, i) => b ? Math.min(i + 1, levels.length - 1) : id, 0),
    record(s: State) {
      read();
      const result = score(s), old = best[s.level];
      best[s.level] = old ? { time: Math.min(result.time, old.time), gems: Math.max(result.gems, old.gems) } : result;
      try { localStorage.setItem(key, JSON.stringify(best)); } catch {}
    },
  };
}
