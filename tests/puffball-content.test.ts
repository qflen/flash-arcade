import assert from 'node:assert/strict';
import test from 'node:test';
import { cpu } from '../games/puffball-pitch/cpu.ts';
import sim, {
  exhibition,
  JUMP,
  KICK,
  LEFT,
  RIGHT,
  PICKS,
  UNIT,
  type State,
} from '../games/puffball-pitch/sim/index.ts';
import { advance } from '../net/protocol/simulation.ts';

function ball(s: State, x: number, y: number, vx = 0, vy = 0) {
  s.ball = { x: x * UNIT, y: y * UNIT, vx: vx * UNIT, vy: vy * UNIT };
}

test('online draws are seed-only and cover every arena and ordered pair of distinct captains', () => {
  const draws = new Set<string>();
  assert.deepEqual(sim.init(77), exhibition(77, 0, 0, 1));
  for (let seed = 0; seed < 256; seed++) {
    const s = sim.init(seed, { mode: 'party', host: 1 });
    assert.deepEqual(s, sim.init(seed, { mode: 'quickplay', host: 0 }));
    assert.equal(s.pickTime, 600);
    for (let tick = 0; tick < 630; tick++) advance(sim, s, [0, 0]);
    const [left, right] = s.players.map((p) => p.captain);
    assert.notEqual(left, right);
    assert.deepEqual(s, exhibition(seed, s.arena, left, right));
    draws.add(`${s.arena}:${left}:${right}`);
  }
  assert.equal(draws.size, 3 * 4 * 3);
});

test('online picks lock independently, allow all mirror pairs and survive rollback', () => {
  for (const [id, pick] of PICKS.entries()) {
    const s = sim.init(67, { mode: 'party', host: 0 });
    advance(sim, s, [pick, LEFT | JUMP]);
    assert.equal(s.locked, 1);
    assert.equal(s.players[0].captain, id);
    const copy = sim.decodeSnapshot(sim.encodeSnapshot(s));
    for (const state of [s, copy]) {
      advance(sim, state, [PICKS[(id + 1) % 4], pick]);
      assert.equal(state.locked, 3);
      assert.deepEqual(
        state.players.map((p) => p.captain),
        [id, id],
      );
      for (let i = 0; i < 30; i++) advance(sim, state, [0, 0]);
      assert.equal(state.pickTime, 0);
      assert.equal(state.time, 3600);
      advance(sim, state, [LEFT, RIGHT]);
      assert.equal(state.tick, 1);
      assert.deepEqual(
        state.players.map((p) => p.captain),
        [id, id],
      );
    }
    assert.equal(sim.hash(copy), sim.hash(s));
  }
});

test('a partial pick gets all ten seconds; only the undecided seat takes the draw', () => {
  const s = sim.init(11, { mode: 'quickplay', host: 0 });
  const guest = s.players[1].captain;
  for (let i = 0; i < 599; i++) advance(sim, s, [0, 0]);
  assert.equal(s.locked, 0);
  assert.equal(s.pickTime, 1);
  advance(sim, s, [PICKS[guest], 0]);
  assert.deepEqual(
    s.players.map((p) => p.captain),
    [guest, guest],
  );
  for (let i = 0; i < 30; i++) advance(sim, s, [0, PICKS[(guest + 1) % 4]]);
  assert.equal(s.pickTime, 0);
  assert.equal(s.players[1].captain, guest);
  assert.equal(s.time, 3600);
});

test('captain perks follow the player on either side, and only affect their specialty', () => {
  function shot(captain: number, back: boolean, right: boolean) {
    const s = exhibition(0, 0, captain, captain);
    ball(s, right ? 630 : 330, 415);
    const input = KICK | (right === back ? RIGHT : LEFT);
    advance(sim, s, right ? [0, input] : [input, 0]);
    return s.ball;
  }
  for (const right of [false, true]) {
    const drive = shot(0, false, right);
    const lob = shot(1, true, right);
    assert.ok(Math.abs(drive.vx) > Math.abs(shot(2, false, right).vx));
    assert.ok(lob.vy < shot(3, true, right).vy);
    assert.deepEqual(shot(0, true, right), shot(2, true, right));
    assert.deepEqual(shot(1, false, right), shot(3, false, right));
    const s = exhibition(0, 0, right ? 3 : 2, right ? 2 : 3);
    for (let i = 0; i < 10; i++) advance(sim, s, [RIGHT | JUMP, LEFT | JUMP]);
    const sprig = s.players[right ? 1 : 0];
    const morel = s.players[right ? 0 : 1];
    assert.ok(Math.abs(sprig.vx) > Math.abs(morel.vx));
    assert.ok(morel.y < sprig.y);
  }
});

test('rain softens the bounce; only gusts accelerate airborne balls and reverse direction', () => {
  const [sun, rain, gusts] = [0, 1, 2].map((arena) => exhibition(5, arena, 0, 1));
  for (const s of [sun, rain, gusts]) {
    ball(s, 480, 240);
    sim.step(s);
    assert.equal(s.ball.vx, s.wind);
    ball(s, 480, 441, 0, 8);
    sim.step(s);
    assert.equal(s.ball.y, 442 * UNIT);
  }
  assert.equal(sun.wind, 0);
  assert.equal(rain.wind, 0);
  assert.ok(sun.ball.vy < rain.ball.vy && rain.ball.vy < 0);
  const wind = gusts.wind;
  assert.notEqual(wind, 0);
  gusts.time = 3600 - 299;
  ball(gusts, 480, 240);
  sim.step(gusts);
  assert.equal(gusts.wind, -wind);
  assert.equal(gusts.ball.vx, -wind);
});

test('only the last hitter earns the token, and the five-second timer pauses through a goal', () => {
  const s = exhibition(1, 0, 2, 3);
  s.time -= 119;
  sim.step(s);
  const token = s.pickup;
  assert.ok(token >= 1 && token <= 3);
  s.ball = { x: s.px, y: s.py, vx: 0, vy: 0 };
  sim.step(s);
  assert.equal(s.pickup, token);
  ball(s, 330, 415);
  advance(sim, s, [KICK, 0]);
  assert.equal(s.hitter, 0);
  ball(s, 715, 320, 0, 8);
  advance(sim, s, [0, 0]);
  assert.equal(s.hitter, 1);
  s.ball = { x: s.px + 42 * UNIT, y: s.py, vx: 0, vy: 0 };
  sim.step(s);
  assert.equal(s.pickup, 0);
  assert.deepEqual(
    s.players.map((p) => [p.collected, p.power, p.remaining]),
    [
      [0, 0, 0],
      [1, token, 300],
    ],
  );
  ball(s, 864, 390, 4);
  sim.step(s);
  assert.equal(s.freeze, 60);
  for (let i = 0; i < 60; i++) sim.step(s);
  assert.equal(s.hitter, -1);
  const p = s.players[1];
  assert.deepEqual([p.captain, p.collected, p.power, p.remaining], [3, 1, token, 299]);
  for (let i = 0; i < 299; i++) {
    ball(s, 480, 200);
    sim.step(s);
  }
  assert.deepEqual([p.power, p.remaining, p.collected], [0, 0, 1]);
});

test('boot, speed and spring each improve one action; boosted headers stay below the ceiling', () => {
  const [base, boot, speed, spring] = [0, 1, 2, 3].map((power) => {
    const s = exhibition(0, 0, 3, 0);
    s.players[0].power = power;
    s.players[0].remaining = power ? 300 : 0;
    ball(s, 330, 415);
    advance(sim, s, [KICK | RIGHT, 0]);
    for (let i = 0; i < 8; i++) advance(sim, s, [RIGHT | JUMP, 0]);
    return s;
  });
  assert.ok(boot.ball.vx > base.ball.vx);
  assert.ok(speed.players[0].vx > base.players[0].vx);
  assert.ok(spring.players[0].y < base.players[0].y);
  for (let i = 0; i < 19; i++) advance(sim, spring, [0, 0]);
  spring.ball = { x: spring.players[0].x, y: 110 * UNIT, vx: 0, vy: 4 * UNIT };
  sim.step(spring);
  assert.equal(spring.hit, spring.tick);
  assert.equal(spring.ball.y, 104 * UNIT);
});

test('online snapshots replay through token respawns, wind reversals and active powers', () => {
  const s = sim.init(1, { mode: 'party', host: 0 });
  while (s.pickTime) advance(sim, s, [0, 0]);
  let replay = sim.clone(s);
  const spawns: number[] = [];
  while (s.tick < 1200 && !sim.result(s)) {
    const input: [number, number] = [cpu(s, 0, 1), cpu(s, 1, 2)];
    const previous = s.pickup;
    advance(sim, s, input);
    advance(sim, replay, input);
    assert.equal(sim.hash(replay), sim.hash(s));
    if (!previous && s.pickup) spawns.push(3600 - s.time);
    if (s.tick % 30 === 0 || previous !== s.pickup) {
      replay = sim.decodeSnapshot(sim.encodeSnapshot(s));
      assert.deepEqual(replay, s);
    }
  }
  assert.deepEqual(spawns, [120, 600, 1080]);
  assert.ok(s.players.some((p) => p.collected > 0));
});

test('stronger CPUs retain their advantage across all arenas and captain pairings', () => {
  for (const [easy, hard] of [
    [0, 1],
    [1, 2],
  ] as const) {
    for (let arena = 0; arena < 3; arena++) {
      let wins = 0;
      for (let pair = 0; pair < 16; pair++) {
        const left = pair >> 2,
          right = pair & 3;
        if (left === right) continue;
        for (const swap of [false, true]) {
          const s = exhibition(Math.imul(pair, 0x9e3779b1), arena, left, right);
          while (!sim.result(s)) {
            advance(sim, s, [cpu(s, 0, swap ? hard : easy), cpu(s, 1, swap ? easy : hard)]);
            assert.ok(s.tick <= 5100);
            assert.ok(s.ball.x >= 24 * UNIT && s.ball.x <= 936 * UNIT);
            assert.ok(s.ball.y >= 104 * UNIT && s.ball.y <= 442 * UNIT);
          }
          if (sim.result(s) === (swap ? 'p1' : 'p2')) wins++;
        }
      }
      assert.ok(wins > 12);
    }
  }
});
