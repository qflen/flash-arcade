import { test } from 'node:test';
import assert from 'node:assert/strict';
import sim, { start, left, right, jump, use, select, ready, next, finish, retry, seats, type State } from '../games/volt-and-moss/sim/index.ts';
import { levels } from '../games/volt-and-moss/sim/levels.ts';

function tick(s: State, a = 0, b = 0) {
  sim.applyInput(s, 0, a);
  sim.applyInput(s, 1, b);
  sim.step(s);
}

function solve(id: number, script: string) {
  const s = start(id);
  let seat: 0 | 1 = 0;
  for (const cmd of script.split(' ')) {
    if (cmd === 'V' || cmd === 'M') {
      seat = cmd === 'V' ? 0 : 1;
      continue;
    }
    const h = s.heroes[seat];
    const isJump = cmd.startsWith('^');
    const wait = cmd.startsWith('+');
    const x = Number(cmd.replace(/^[+^]/, ''));
    const trace = () => `${script.slice(0, script.indexOf(cmd) + cmd.length)}: ${seat} at ${h.x},${h.y}, lift ${s.lift}, box ${s.box}`;
    for (let i = 0; ; i++) {
      if (s.phase === 'clear') break;
      if (i >= 300) assert.fail(`stuck: ${trace()}`);
      let bits = 0;
      if (cmd === '!') {
        if (i > 0) break;
        bits = use;
      } else if (wait) {
        if (i >= x) break;
      } else {
        const dx = x - h.x;
        if (i > 1 && h.grounded && !h.vx && Math.abs(dx) < 4) break;
        const stop = Math.abs(h.vx) ** 2 / (h.grounded ? 2 : 1);
        if (Math.abs(dx) > stop + 1) bits |= dx > 0 ? right : left;
        if (isJump && i < 32) bits |= jump;
      }
      tick(s, seat ? 0 : bits, seat ? bits : 0);
      if (s.death) assert.fail(`death: ${trace()}`);
      if (s.ticks % 17 === 0) assert.deepEqual(sim.decodeSnapshot(sim.encodeSnapshot(s)), s);
    }
  }
  for (let i = 0; i < 20; i++) tick(s);
  assert.equal(s.phase, 'clear', JSON.stringify(s));
  for (const i of seats) assert.equal(s.heroes[i].gems, (1 << levels[id].gems[i].length) - 1);
  assert.ok(s.ticks <= levels[id].par * 60, `missed par: ${s.ticks / 60}`);
}

const solutions = [
  'V 547 ^690 868 M 547 ^690 868',
  'V 264 ^353 ! ^418 575 ^691 737 ^880 M 698 ^607 ! ^542 385 ^269 223 ^82',
  'M 696 ^555 V 310 ^408 +145 M ^655 ! 869 V 359 ^219 92',
  'V 317 ^443 M ^76 ^145 170 78 ^65 ^114 216 +135 V ^640 ! 768 M 310 719 844 ^884 ^758 633 ^804 ^688 681 824 ^884 ^857',
  'V 358 ^479 M 750 872 ^829 674 +132 V ^330 ! 220 ^108 M +78 ^479 +65 ^629 ! 738 ^855',
];

test('every circuit has an input-only, all-gem solo clear under par', async t => {
  assert.equal(solutions.length, levels.length);
  for (const [i, def] of levels.entries()) await t.test(def.name, () => solve(i, solutions[i]));
});

test('server bounds frontiers, accepts only host selection, and requires joint votes', () => {
  for (const bits of [-1, 1.5, left | right, 15, ready + levels.length, select + levels.length, next | retry, 65536]) {
    assert.equal(sim.validInput(bits), false);
  }
  const s = sim.init(0, { mode: 'party', host: 1 });
  tick(s, ready + 2, ready);
  tick(s, select + 1, select + 3);
  assert.equal(s.phase, 'choose');
  tick(s, ready + 4, select + 2);
  assert.equal(s.level, 2);
  tick(s, next, next);
  assert.equal(s.level, 2);
  tick(s, retry);
  assert.ok(s.ticks);
  tick(s, retry, retry);
  assert.equal(s.ticks, 0);
  tick(s, retry, retry);
  assert.equal(s.ticks, 1);
  s.phase = 'clear';
  tick(s, next, finish);
  assert.equal(sim.result(s), null);
  tick(s, next, next);
  assert.equal(s.level, 3);
  s.phase = 'clear';
  tick(s, finish, finish);
  assert.equal(sim.result(s), 'won');
});

test('quickplay chooses the common frontier; only the local hero predicts', () => {
  const s = sim.init(7, { mode: 'quickplay', host: 0 });
  tick(s, ready + 3, ready + 1);
  assert.equal(s.level, 1);
  assert.ok(sim.mode === 'authoritative');
  const a = structuredClone(s);
  tick(s, right, left);
  const b = structuredClone(s);
  tick(s, right, left);
  const f = sim.interpolate(s, a, b, 0.5, 0);
  assert.equal(f.heroes[0].x, s.heroes[0].x);
  assert.equal(f.heroes[1].x, (a.heroes[1].x + b.heroes[1].x) / 2);
  assert.notEqual(f.heroes[1].x, b.heroes[1].x);
});

test('the switch at the lift requires its own operator and a partner on the contact', () => {
  const s = start(3);
  const [volt, moss] = s.heroes;
  Object.assign(volt, { x: 640, y: 157 });
  Object.assign(moss, { x: 640, y: 157 });
  tick(s, use, use);
  assert.equal(s.latch, 0);
  Object.assign(moss, { x: 216, y: 280 });
  tick(s);
  tick(s, 0, use);
  assert.equal(s.latch, 0);
  tick(s, use);
  assert.equal(s.latch, 4);
  const cross = start(1);
  Object.assign(cross.heroes[1], { x: 353, y: 464 });
  tick(cross, 0, use);
  assert.equal(cross.latch, 0);
});

test('a wrong crossing resets both heroes and all pickups, including after a snapshot', () => {
  const s = start();
  s.heroes[0].gems = 3;
  Object.assign(s.heroes[1], { x: 336, y: 290 });
  tick(s);
  assert.equal(s.phase, 'dead');
  const resumed = sim.decodeSnapshot(sim.encodeSnapshot(s));
  for (let i = 0; i < 45; i++) tick(resumed);
  assert.equal(resumed.phase, 'play');
  assert.deepEqual(resumed.heroes, start().heroes);
});
