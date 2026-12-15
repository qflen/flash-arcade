import { test } from 'node:test';
import assert from 'node:assert/strict';
import sim, { start, left, right, jump, use, select, ready, next, finish, retry, seats, type State } from '../games/volt-and-moss/sim/index.ts';
import { levels } from '../games/volt-and-moss/sim/levels.ts';
import { tiles } from '../games/volt-and-moss/tiles.ts';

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
    const trace = () => `${cmd}: ${seat} at ${h.x},${h.y}, lift ${s.lift}, box ${s.box}`;
    for (let i = 0; ; i++) {
      if (s.phase === 'clear') break;
      if (i >= 300) assert.fail(`stuck: ${trace()}`);
      let bits = 0;
      if (cmd === 'top' || cmd === 'base') {
        if (s.lift === levels[id].lift![cmd === 'top' ? 2 : 1]) break;
      } else if (cmd === '!') {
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
  'V 285 ^153 ! M 675 ^807 ! ^637 ^707 ^804 878 V ^323 ^253 ^156 80',
  'V 685 ^552 M 215 166 ^121 ^260 280 ! +115 V ^693 ! 734 ^843 870 M 226 ^125 ^242 279',
  'M 252 125 ^162 371 V 710 ^711 ^559 361 ^250 ! 195 ^76 M ^401 598 ^710 ! 764 ^886',
  'V 348 M 728 ^755 723 ^557 527 ! V 565 ^780 ! 854 M 480 ^368 ^223 90',
  'M 802 ^757 ! 634 ^480 V 206 45 ^75 218 M top ^586 ! 630 557 ^390 93 V ^380 base ^480 top ^586 630 ^733 778 ! 868',
  'V 239 ! M 721 ! 605 ^650 ^767 ^866 V 355 ^310 ^193 ^94',
  'M 329 V 707 591 ^583 549 ! M 618 ! ^745 840 V ^391 ^300 263 ^124 87',
  'V ^845 716 M 189 310 ^348 ! 232 ^265 95 V ^579 601 ^646 705 ^806 ! 732 ^674',
  'V 552 M 201 346 ^424 487 ! V ^399 366 201 ! 267 90 M 538 ^635 ^745 840',
  'M 707 ^563 V 288 ^288 136 M top ^654 ! V ^339 363 ^356 ^356 ! M 781 ! ^860 V 214 ^84',
  'V 190 ^265 ! ^405 M 712 ^690 624 ^525 401 ! V 524 ^668 ! ^795 866 M 395 ^281 ^171 80',
  'V 342 M 175 ^303 279 ! V ^251 554 M 206 ^138 ^91 V ^779 786 ^816 ! 728 ^638 706 ^855',
  'V 570 ^438 M 752 ^682 V top ^259 ! 177 M 555 base ^438 V ^220 223 M top ^563 586 ^728 ! 777 ^874 V 153 ! 66',
  'V 172 ^156 ! M 778 ^805 ! 603 ^594 V 357 ^366 ^480 ^630 ! M ^480 ^330 ! 266 ^200 ^282 80 V 679 ^755 ^678 880',
  'M 778 ^837 ! 634 ^485 V 261 58 ^77 233 M top ^601 ! V ^385 base ^485 top ^355 301 ^165 ! 106 M 638 ^795 ! 855 771 ^669 568 V 220 ^297 396',
];

test('every circuit has an input-only, all-gem solo clear under par', async t => {
  assert.equal(levels.length, 20);
  assert.deepEqual(tiles.filter(t => t.params.level).map(t => t.label), levels.map((def, i) => `Level ${i + 1}: ${def.name}`));
  assert.deepEqual(tiles.filter(t => t.params.chapter).map(t => t.params.chapter), ['1', '2', '3', '4']);
  assert.equal(solutions.length, levels.length);
  for (const [i, def] of levels.entries()) await t.test(def.name, () => solve(i, solutions[i]));
});

test('a shuttle that lost power on the return leg restarts when the crate powers it again', () => {
  const s = start(4);
  s.returning = 1;
  s.lift = 400;
  for (let i = 0; i < 60; i++) tick(s);
  assert.equal(s.lift, levels[4].lift![1]);
  s.box = levels[4].plates[0][0];
  for (let i = 0; i < 115; i++) tick(s);
  assert.equal(s.lift, levels[4].lift![2]);
});

test('the final shared circuit reports a win only after both doors hold', () => {
  const s = sim.init(0, { mode: 'party', host: 0 });
  tick(s, ready, ready + 19);
  tick(s, select + 19);
  assert.equal(s.level, 19);
  s.latch = 31;
  for (const i of seats) {
    const [x, y] = levels[19].exits[i];
    Object.assign(s.heroes[i], { x, y });
    for (let n = 0; n < 17; n++) tick(s);
    assert.equal(sim.result(s), null);
  }
  tick(s);
  assert.equal(sim.result(s), 'won');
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

test('riders stay planted on the interpolated lift without moving an airborne or adjacent player', () => {
  assert.ok(sim.mode === 'authoritative');
  const [from, to, predicted] = [400, 392.5, 377.5].map(lift => {
    const s = start(2);
    s.lift = lift;
    Object.assign(s.heroes[1], { x: 555, y: lift });
    return s;
  });
  const ride = sim.interpolate(predicted, from, to, 0.6, 1);
  assert.equal(ride.lift, 395.5);
  assert.equal(ride.heroes[1].y, ride.lift);
  assert.equal(predicted.heroes[1].y, 377.5);
  assert.equal(to.heroes[1].y, 392.5);
  predicted.heroes[1].grounded = 0;
  assert.equal(sim.interpolate(predicted, from, to, 0.6, 1).heroes[1].y, 377.5);
  Object.assign(predicted.heroes[1], { grounded: 1, x: 120 });
  assert.equal(sim.interpolate(predicted, from, to, 0.6, 1).heroes[1].y, 377.5);
  assert.equal(sim.interpolate(predicted, from, to, 0.6, 0).heroes[1].y, ride.lift);
});

test('relay packets preserve signed quarter-pixels and reject truncation or extra data', () => {
  const s = sim.init(0, { mode: 'party', host: 1 });
  s.ticks = 97000;
  Object.assign(s.heroes[1], { vx: -3.5, vy: -0.25, y: 220.75 });
  const bytes = sim.encodeSnapshot(s);
  assert.deepEqual(sim.decodeSnapshot(bytes), s);
  assert.throws(() => sim.decodeSnapshot(bytes.subarray(0, -1)));
  assert.throws(() => sim.decodeSnapshot(Uint8Array.from([...bytes, 0])));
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
