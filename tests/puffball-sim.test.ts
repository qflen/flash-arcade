import assert from 'node:assert/strict';
import test from 'node:test';
import { cpu } from '../games/puffball-pitch/cpu.ts';
import sim, { JUMP, KICK, LEFT, RIGHT, UNIT, type State } from '../games/puffball-pitch/sim/index.ts';

function frame(s: State, left = 0, right = 0) {
  sim.applyInput(s, 0, left);
  sim.applyInput(s, 1, right);
  sim.step(s);
}

function ball(s: State, x: number, y: number, vx = 0, vy = 0) {
  s.ball = { x: x * UNIT, y: y * UNIT, vx: vx * UNIT, vy: vy * UNIT };
}

function goal(s: State, seat: 0 | 1) {
  ball(s, seat ? 96 : 864, 390, seat ? -4 : 4);
  frame(s);
}

test('only legal whole input masks are accepted', () => {
  for (let bits = 0; bits < 65536; bits++) {
    assert.equal(sim.validInput(bits), bits < 16 && (bits & 3) !== 3);
  }
  for (const invalid of [-1, 1.5, NaN, Infinity, 65536, 2 ** 32 + 1]) {
    assert.equal(sim.validInput(invalid), false);
  }
});

test('both players can act on frame one; holding jump cannot jump again', () => {
  const s = sim.init(63);
  const [left, right] = s.players;
  assert.equal(s.hit, -1);
  assert.equal(s.time, 3600);
  frame(s, RIGHT | JUMP | KICK, LEFT | JUMP | KICK);
  assert.ok(left.vx > 0 && right.vx === -left.vx);
  assert.ok(left.vy < 0 && left.vy === right.vy);
  assert.ok(left.kick > 0 && left.kick === right.kick);
  for (let i = 0; i < 55; i++) frame(s, RIGHT | JUMP, LEFT | JUMP);
  assert.ok(left.x < 480 * UNIT && right.x > 480 * UNIT);
  assert.equal(left.y, 394 * UNIT);
  assert.equal(left.kick, 0);
  frame(s);
  frame(s, JUMP);
  assert.ok(left.vy < 0);
});

test('forward drives, neutral shots, lobs, headers and raised volley kicks', () => {
  function shot(direction: number) {
    const s = sim.init(2);
    ball(s, 330, 415, -3);
    frame(s, KICK | direction);
    assert.equal(s.hit, s.tick);
    assert.ok(s.ball.vx > 0 && s.ball.vy < 0);
    return s.ball;
  }
  const drive = shot(RIGHT);
  const medium = shot(0);
  const lob = shot(LEFT);
  assert.ok(drive.vx > medium.vx && medium.vx > lob.vx);
  assert.ok(drive.vy > medium.vy && medium.vy > lob.vy);

  const s = sim.init(1);
  ball(s, 715, 320, 0, 8);
  frame(s);
  assert.equal(s.hit, 1);
  assert.ok(s.ball.vx < 0 && s.ball.vy < 0);
  frame(s, 0, JUMP);
  ball(s, 628, 350);
  frame(s, 0, KICK);
  assert.equal(s.hit, 3);
  assert.ok(s.ball.vx < 0);
});

test('the rail bounces shots; either open net awards one goal and pauses the clock', () => {
  const s = sim.init(42);
  ball(s, 82, 265, 0, 9);
  frame(s);
  assert.ok(s.ball.vx > 0 && s.ball.vy < 0 && s.scorer === -1);
  for (const seat of [0, 1] as const) {
    goal(s, seat);
    assert.equal(s.scorer, seat);
    assert.equal(s.players[seat].score, 1);
    const after = sim.clone(s);
    for (let i = 0; i < after.freeze - 1; i++) frame(s, KICK | LEFT, JUMP);
    assert.equal(s.freeze, 1);
    assert.deepEqual(s.ball, after.ball);
    frame(s);
    assert.equal(s.time, after.time);
    assert.equal(s.scorer, -1);
    assert.equal(s.ball.x, 480 * UNIT);
    assert.ok(s.ball.vx && s.ball.vy < 0);
    frame(s, RIGHT, JUMP);
    assert.ok(s.players[0].vx > 0 && s.players[1].vy < 0);
  }
});

test('first to three or a regulation lead wins; a final-frame equalizer opens sudden death', () => {
  const s = sim.init(0);
  s.players[0].score = 2;
  const timed = sim.clone(s);
  goal(s, 0);
  assert.equal(sim.result(s), 'p1');
  const finished = sim.clone(s);
  sim.step(s);
  assert.deepEqual(s, finished);
  timed.time = 1;
  const tied = sim.clone(timed);
  frame(timed);
  assert.equal(sim.result(timed), 'p1');
  tied.players[1].score = 1;
  goal(tied, 1);
  assert.equal(tied.time, 0);
  assert.equal(sim.result(tied), null);
  while (tied.freeze) frame(tied);
  goal(tied, 1);
  assert.equal(sim.result(tied), 'p2');
  const overtime = sim.init(1);
  overtime.time = 0;
  goal(overtime, 1);
  assert.equal(sim.result(overtime), 'p2');
});

test('an online round opens on a ten second pick window, then runs sixty seconds of play', () => {
  const s = sim.init(0x5eed, { mode: 'quickplay', host: 0 });
  assert.equal(s.pickTime, 600);
  assert.equal(s.locked, 0);
  assert.equal(s.time, 3600);
  sim.select(s, 0, 1);
  sim.select(s, 1, 4);
  assert.deepEqual([s.players[0].captain, s.players[1].captain, s.locked], [0, 2, 3]);
  assert.equal(s.pickTime, 30);
  for (let i = 0; i < 30; i++) frame(s);
  assert.equal(s.pickTime, 0);
  assert.equal(s.tick, 0);
  assert.equal(s.time, 3600);
  for (let i = 0; i < 3600; i++) {
    frame(s);
    assert.equal(s.time + s.tick, 3600);
  }
  assert.equal(s.time, 0);
  assert.equal(s.tick, 3600);
  assert.ok(sim.result(s) === null || s.time === 0);
  while (!sim.result(s) && s.overtime < 1200) frame(s);
  assert.ok(['draw', 'p1', 'p2'].includes(sim.result(s)!));
  assert.ok(s.overtime <= 1200);
});

test('the pick window closes on its own when a seat never chooses', () => {
  const s = sim.init(0x5eed, { mode: 'party', host: 1 });
  for (let i = 0; i < 600; i++) {
    assert.ok(s.pickTime > 0);
    frame(s);
  }
  assert.equal(s.locked, 3);
  assert.equal(s.tick, 0);
  assert.equal(s.time, 3600);
  for (let i = 0; i < 30; i++) frame(s);
  assert.equal(s.pickTime, 0);
  frame(s);
  assert.equal(s.tick, 1);
  assert.equal(s.time + s.tick, 3600);
});

test('midfield pinches pop up, stuck balls relaunch and idle matches are bounded', () => {
  const s = sim.init(11);
  s.players[0].x = 415 * UNIT;
  s.players[1].x = 545 * UNIT;
  ball(s, 480, 420);
  frame(s, KICK, KICK);
  assert.ok(s.ball.vy < 0 && s.ball.x === 480 * UNIT);
  for (let i = 0; i < 4; i++) frame(s);
  assert.ok(s.ball.vy < 0 && s.ball.y < s.players[0].y);
  const idle = sim.init(12);
  ball(idle, 480, 442);
  for (let i = 0; i < 120; i++) frame(idle);
  assert.ok(idle.ball.vx && idle.ball.vy < 0);
  for (let i = 0; i < 5100 && !sim.result(idle); i++) frame(idle);
  assert.ok(sim.result(idle));
  const draw = sim.init(13);
  draw.time = 0;
  draw.overtime = 1199;
  frame(draw);
  assert.equal(sim.result(draw), 'draw');
});

test('snapshots and clones resume in-flight input and reproduce an identical replay', () => {
  const s = sim.init(0xffffffff);
  frame(s, JUMP | KICK, LEFT);
  const base = sim.clone(s);
  const original = structuredClone(base);
  sim.applyInput(s, 0, RIGHT);
  assert.notEqual(sim.hash(s), sim.hash(base));
  const data = sim.encodeSnapshot(s, base);
  const packet = new Uint8Array(data.length + 1);
  packet.set(data, 1);
  const restored = sim.decodeSnapshot(packet.subarray(1), base);
  assert.deepEqual(restored, s);
  assert.throws(() => sim.decodeSnapshot(data.subarray(1)));
  sim.step(s);
  sim.step(restored);
  for (let tick = 0; tick < 600; tick++) {
    const a = cpu(s, 0, 1);
    const b = cpu(s, 1, 2);
    frame(s, a, b);
    frame(restored, a, b);
    assert.equal(sim.hash(restored), sim.hash(s));
    assert.equal(sim.hash(s) >>> 0, sim.hash(s));
    if (tick % 60 === 0) assert.deepEqual(sim.decodeSnapshot(sim.encodeSnapshot(s)), s);
  }
  assert.deepEqual(restored, s);
  assert.deepEqual(base, original);
});

test('seeded CPU matches use legal controls, stay in bounds, and favour the stronger level', () => {
  for (const [easy, hard] of [[0, 1], [1, 2]] as const) {
    let wins = 0;
    for (let seed = 0; seed < 24; seed++) {
      const s = sim.init(Math.imul(seed, 0x9e3779b1));
      const swap = seed % 2;
      while (sim.result(s) === null) {
        const a = cpu(s, 0, swap ? hard : easy);
        const b = cpu(s, 1, swap ? easy : hard);
        assert.ok(sim.validInput(a) && sim.validInput(b));
        frame(s, a, b);
        assert.ok(s.tick <= 5100);
        assert.ok(s.ball.y >= 104 * UNIT && s.ball.y <= 442 * UNIT);
        assert.ok(s.ball.x >= 24 * UNIT && s.ball.x <= 936 * UNIT);
        if (s.tick % 60 === 0) {
          for (const entity of [s.ball, ...s.players]) assert.ok(Object.values(entity).every(Number.isInteger));
        }
      }
      if (sim.result(s) === (swap ? 'p1' : 'p2')) wins++;
    }
    assert.ok(wins > 12);
  }
});
