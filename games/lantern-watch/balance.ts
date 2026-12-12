import { MAPS } from './data';
import { STRATEGIES, simulate } from './bot';

/** Prints how each scripted strategy fares on each map: bun games/lantern-watch/balance.ts */
for (const strategy of Object.keys(STRATEGIES)) {
  for (let m = 0; m < MAPS.length; m++) {
    const r = simulate(m, strategy);
    console.log(
      [strategy.padEnd(14), MAPS[m].name.padEnd(16), r.won ? 'WON ' : 'LOST', 'wave', String(r.wave).padStart(2), 'lives', String(r.lives).padStart(2), 'towers', r.towers, 'score', r.score, r.seconds + 's', ' ', r.history.join(',')].join(' '),
    );
  }
}
