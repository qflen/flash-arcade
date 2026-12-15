import type { Sim } from '../../../../net/protocol/game.ts';
import { rules, type Table } from '../../table.ts';

export default {
  ...rules,
  mode: 'authoritative',
  simHz: 60,
  netHz: 20,
  interpolate(predicted, from, to, alpha, local) {
    const blend = (key: keyof Table) => from[key] + (to[key] - from[key]) * alpha;
    const serve = from.gold !== to.gold || from.red !== to.red;
    return {
      ...to,
      left: local === 0 ? predicted.left : blend('left'),
      right: local === 1 ? predicted.right : blend('right'),
      x: serve ? to.x : blend('x'),
      y: serve ? to.y : blend('y'),
    };
  },
} satisfies Sim<Table>;
