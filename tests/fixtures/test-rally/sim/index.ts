import type { Sim } from '../../../../net/protocol/game.ts';
import { hash, rules, type Table } from '../../table.ts';

export default { ...rules, mode: 'rollback', hash } satisfies Sim<Table>;
