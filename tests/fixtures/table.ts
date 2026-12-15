import type { Sim } from '../../net/protocol/game.ts';
import { Reader, Writer } from '../../net/protocol/wire.ts';

export const duration = 600;

function init(seed: number) {
  return { tick: 0, left: 200, right: 200, x: 320, y: 200, dx: seed & 1 ? 6 : -6, dy: -2, gold: 0, red: 0 };
}

export type Table = ReturnType<typeof init>;
const fields = Object.keys(init(0)) as (keyof Table)[];

export const rules: Omit<Sim<Table>, 'mode'> = {
  init,
  validInput: bits => bits === 0 || bits === 1 || bits === 2,
  applyInput(state, seat, bits) {
    const key = seat === 0 ? 'left' : 'right';
    const move = bits === 1 ? -5 : bits === 2 ? 5 : 0;
    state[key] = Math.max(100, Math.min(300, state[key] + move));
  },
  step(s) {
    s.tick++;
    s.x += s.dx;
    s.y += s.dy;
    if (s.y <= 70 || s.y >= 330) s.dy *= -1;
    if (s.x > 68 && s.x < 572) return;

    const left = s.x <= 68;
    s.dx *= -1;
    if (Math.abs(s.y - (left ? s.left : s.right)) <= 42) return;
    if (left) s.red++;
    else s.gold++;
    s.x = 320;
    s.y = 200;
    s.dy = -2;
  },
  result(s) {
    if (s.tick < duration) return null;
    return s.gold === s.red ? 'draw' : s.gold > s.red ? 'p1' : 'p2';
  },
  encodeSnapshot(state, base) {
    let changed = 0;
    fields.forEach((key, i) => {
      if (state[key] !== base?.[key]) changed |= 1 << i;
    });
    const writer = new Writer(base ? 1 : 0).uint(changed);
    fields.forEach((key, i) => {
      if (changed & (1 << i)) writer.u16(state[key] & 0xffff);
    });
    return writer.finish();
  },
  decodeSnapshot(bytes, base) {
    const reader = new Reader(bytes);
    const changed = reader.uint();
    const all = (1 << fields.length) - 1;
    if (reader.op !== (base ? 1 : 0) || changed > all || (!base && changed !== all)) {
      throw new Error('Invalid table snapshot');
    }
    const state = base ? { ...base } : init(0);
    fields.forEach((key, i) => {
      if (changed & (1 << i)) state[key] = (reader.u16() << 16) >> 16;
    });
    reader.end();
    return state;
  },
};

export function hash(state: Table) {
  return fields.reduce((h, key) => Math.imul(h ^ state[key], 16777619), 2166136261) >>> 0;
}
