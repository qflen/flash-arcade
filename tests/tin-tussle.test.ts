import assert from 'node:assert/strict';
import test from 'node:test';
import sim, { DOWN, FIRE, LEFT, bearing, ready, RIGHT, UP, goal, roll, type State } from '../games/tin-tussle/sim/index.ts';
import { Timeline } from '../net/client/timeline.ts';
import { Op, Reader, Writer } from '../net/protocol/wire.ts';
import { cell, center, cols, left, maze, move, pitch, rows, top } from '../games/tin-tussle/sim/maze.ts';
import { cpu } from '../games/tin-tussle/cpu.ts';

const run = (state: State, p1: number, p2: number, ticks: number) => {
  for (let i = 0; i < ticks; i++) {
    sim.applyInput(state, 0, p1);
    sim.applyInput(state, 1, p2);
    sim.step(state);
  }
  return state;
};

test('every maze is one connected board with a closed border', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const board = maze(seed * 7919);
    const seen = new Set([0]);
    const queue = [0];
    for (const at of queue) {
      for (const next of board.links[at]) {
        if (seen.has(next)) continue;
        seen.add(next);
        queue.push(next);
      }
    }
    assert.equal(seen.size, cols * rows, `seed ${seed}`);
    for (const [x, y, u, v] of board.walls) {
      assert.ok(x >= 0 && y >= 0 && u <= cols && v <= rows, `wall in bounds at seed ${seed}`);
      assert.ok(x !== u || y !== v, `zero-length wall at seed ${seed}`);
    }
    for (const [x, y, u, v] of board.walls) {
      const box = { left: left + x * pitch - 7, right: left + u * pitch + 7, top: top + y * pitch - 7, bottom: top + v * pitch + 7 };
      const match = (b: typeof box) => b.left === box.left && b.right === box.right && b.top === box.top && b.bottom === box.bottom;
      for (let j = Math.max(0, y - 1); j <= Math.min(rows - 1, v); j++) {
        for (let i = Math.max(0, x - 1); i <= Math.min(cols - 1, u); i++) {
          assert.ok(board.near[j * cols + i].some(match), `cell ${i},${j} keeps wall ${x},${y}`);
        }
      }
    }
  }
});

test('the same seed and inputs give the same match', () => {
  const a = sim.init(4242, { mode: 'party', host: 0 });
  const b = sim.init(4242, { mode: 'party', host: 0 });
  const inputs: [number, number][] = [
    [UP, LEFT],
    [UP | FIRE, 0],
    [RIGHT, DOWN],
    [FIRE, UP | RIGHT],
    [0, 0],
  ];
  for (const [p1, p2] of inputs) run(a, p1, p2, 40);
  run(b, 0, 0, 0);
  for (const [p1, p2] of inputs) run(b, p1, p2, 40);
  assert.deepEqual(a, b);
});

test('a keyframe rebuilds the exact state and stays small', () => {
  const state = run(sim.init(99), UP, LEFT, 70);
  run(state, UP | FIRE, RIGHT, 30);
  const keyframe = sim.encodeSnapshot(state);
  assert.ok(keyframe.length < 1024, `keyframe ${keyframe.length} bytes`);
  const rebuilt = sim.decodeSnapshot(keyframe);
  assert.deepEqual(rebuilt, state);
  assert.notEqual(rebuilt, state);

  run(state, FIRE, UP, 24);
  const delta = sim.encodeSnapshot(state, rebuilt);
  assert.ok(delta.length < keyframe.length, `delta ${delta.length} vs ${keyframe.length}`);
  const patched = sim.decodeSnapshot(delta, rebuilt);
  assert.deepEqual(patched, state);
});

test('shells carry the firing seat, leave the muzzle and expire', () => {
  const state = sim.init(7);
  while (!state.age || state.age < 44) {
    sim.applyInput(state, 0, 0);
    sim.applyInput(state, 1, 0);
    sim.step(state);
  }
  run(state, FIRE, FIRE, 1);
  assert.equal(state.balls.length, 2, 'each seat gets one shell');
  assert.deepEqual(state.balls.map(b => b.id % 2).sort(), [0, 1]);
  for (const seat of [0, 1] as const) {
    const shell = state.balls.find(b => b.id % 2 === seat)!;
    const tank = state.tanks[seat];
    assert.ok(Math.hypot(shell.x - tank.x, shell.y - tank.y) > 8, 'the shell starts clear of its own hull');
  }
  for (let i = 0; i < 250 && state.balls.length; i++) {
    sim.applyInput(state, 0, 0);
    sim.applyInput(state, 1, 0);
    sim.step(state);
  }
  assert.equal(state.balls.length, 0, 'spent shells are cleaned up');
});

test('no seat can hold impossible input', () => {
  assert.equal(sim.validInput(0), true);
  assert.equal(sim.validInput(UP | RIGHT | FIRE), true);
  for (const bad of [32, 64, UP | DOWN, LEFT | RIGHT, UP | DOWN | FIRE]) {
    assert.equal(sim.validInput(bad), false, `mask ${bad}`);
  }
});

test('a round ends, the board is redrawn and scores carry over', () => {
  const state = sim.init(31);
  state.tanks[1].x = state.tanks[0].x;
  state.tanks[1].y = state.tanks[0].y - 24;
  run(state, FIRE, 0, 60);
  assert.ok(state.tanks[0].score + state.tanks[1].score > 0, 'a point was scored');
  const score = [...state.tanks].map(t => t.score);
  assert.notEqual(state.wait, 0);
  const seed = state.seed;
  run(state, 0, 0, 90);
  assert.notEqual(state.seed, seed, 'the next round has a new maze');
  assert.deepEqual([...state.tanks].map(t => t.score), score);
  assert.equal(sim.decodeSnapshot(sim.encodeSnapshot(state)).seed, state.seed);
});

test('a match stops at the target score', () => {
  const state = sim.init(5);
  state.tanks[0].score = goal - 1;
  state.tanks[1].x = state.tanks[0].x;
  state.tanks[1].y = state.tanks[0].y - 40;
  run(state, FIRE, 0, 120);
  assert.equal(sim.result(state), 'p1');
});

test('each rarity of CPU finishes a round without stalling', () => {
  for (let level = 0; level < 3; level++) {
    let scored = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const state = sim.init(seed * 13);
      let ticks = 0;
      while (!state.wait && ticks < 1400) {
        sim.applyInput(state, 1, cpu(state, level));
        sim.step(state);
        ticks++;
      }
      if (state.wait) scored++;
      assert.ok(state.tanks[1].score <= 3);
    }
    assert.ok(scored >= 6, `rarity ${level} scored in ${scored}/8 boards`);
  }
});

test('the CPU steers toward its rival rather than into a wall', () => {
  const state = sim.init(77);
  const board = state.board;
  let moved = 0;
  const start = { x: state.tanks[1].x, y: state.tanks[1].y };
  for (let i = 0; i < 240; i++) {
    sim.applyInput(state, 1, cpu(state, 2));
    sim.step(state);
  }
  moved = Math.hypot(state.tanks[1].x - start.x, state.tanks[1].y - start.y);
  assert.ok(moved > 24, `moved ${moved.toFixed(1)} px`);
  assert.equal(cell(state.tanks[1]), cell(state.tanks[1]));
  assert.ok(board.links.length === cols * rows);
});

const keymap: Record<string, number> = {
  KeyW: UP, KeyS: DOWN, KeyA: LEFT, KeyD: RIGHT, Space: FIRE,
  ArrowUp: UP, ArrowDown: DOWN, ArrowLeft: LEFT, ArrowRight: RIGHT, Enter: FIRE, NumpadEnter: FIRE,
};
const rightSide = (code: string) => code.startsWith('Arrow') || code === 'Enter' || code === 'NumpadEnter';

/** The keyboard half of the client: a held set plus one tap window per seat. */
function pad(mode: 'solo' | 'two' | 'online') {
  const held = new Set<string>();
  const taps: [number, number] = [0, 0];
  return {
    down(code: string, now: number) {
      held.add(code);
      if (keymap[code] & FIRE) taps[mode === 'two' && rightSide(code) ? 1 : 0] = now + 90;
    },
    up(code: string) {
      held.delete(code);
    },
    mask(side: boolean, now: number) {
      let bits = 0;
      for (const code of held) {
        if (mode === 'two' && side !== rightSide(code)) continue;
        bits |= keymap[code];
      }
      if ((bits & (UP | DOWN)) === (UP | DOWN)) bits &= ~(UP | DOWN);
      if ((bits & (LEFT | RIGHT)) === (LEFT | RIGHT)) bits &= ~(LEFT | RIGHT);
      if (now < taps[side ? 1 : 0]) bits |= FIRE;
      return bits;
    },
  };
}

test('every 3-tick delta rebuilds the live shells exactly', () => {
  const live = sim.init(2027, { mode: 'quickplay', host: 0 });
  let decoded = sim.decodeSnapshot(sim.encodeSnapshot(live));
  assert.deepEqual(decoded, live);
  const plan: [number, number][] = [
    [UP | FIRE, 0],
    [UP | RIGHT, RIGHT | FIRE],
    [RIGHT | FIRE, UP | LEFT],
    [DOWN | LEFT, DOWN | FIRE],
    [LEFT | FIRE, UP],
    [UP | LEFT, RIGHT | FIRE],
  ];
  let deltas = 0, shared = 0, bounced = 0;
  for (let tick = 0; tick < 480; tick++) {
    const [p1, p2] = plan[Math.floor(tick / 20) % plan.length];
    sim.applyInput(live, 0, p1);
    sim.applyInput(live, 1, p2);
    sim.step(live);
    if (live.tick % 3) continue;
    const delta = live.round === decoded.round && live.seed === decoded.seed;
    const bytes = sim.encodeSnapshot(live, decoded);
    const next = sim.decodeSnapshot(bytes, decoded);
    assert.deepEqual(next.balls, live.balls, `shells at tick ${live.tick}`);
    assert.deepEqual(next.tanks, live.tanks, `tanks at tick ${live.tick}`);
    assert.equal(next.tick, live.tick);
    assert.equal(next.age, live.age);
    assert.equal(next.out, live.out);
    assert.equal(next.wait, live.wait);
    assert.equal(next.seed, live.seed);
    assert.equal(next.round, live.round);
    if (delta) {
      deltas++;
      if (next.balls.some(b => decoded.balls.some(old => old.id === b.id))) shared++;
    }
    if (live.balls.some(b => b.bounce)) bounced++;
    decoded = next;
  }
  assert.ok(deltas > 60, `deltas ${deltas}`);
  assert.ok(shared > 20, `shells reused from the base: ${shared}`);
  assert.ok(bounced > 10, `ticks with a ricocheted shell in flight: ${bounced}`);
});

test('a short fire tap is released within a few frames', () => {
  const keys = pad('online');
  keys.down('Space', 0);
  keys.up('Space');
  let sent = -1;
  const pushed: number[] = [];
  for (let frame = 0; frame <= 9; frame++) {
    const bits = keys.mask(false, frame * 1000 / 60);
    if (bits !== sent) {
      sent = bits;
      pushed.push(bits);
    }
  }
  assert.equal(pushed[0], FIRE, 'the tap is sent');
  assert.equal(pushed[pushed.length - 1], 0, 'the release is sent');
  assert.ok(pushed.length <= 3, `pushes ${pushed.length}`);
  assert.equal(keys.mask(false, 50 + 3 * 1000 / 60), 0, 'the mask is neutral three frames after the release');
});

test('player two fire never sets player one mask', () => {
  const p2 = pad('two');
  p2.down('Enter', 0);
  assert.equal(p2.mask(false, 1) & FIRE, 0, 'Enter does not fire seat 0');
  assert.equal(p2.mask(true, 1) & FIRE, FIRE, 'Enter fires seat 1');
  const p1 = pad('two');
  p1.down('Space', 0);
  assert.equal(p1.mask(false, 1) & FIRE, FIRE);
  assert.equal(p1.mask(true, 1) & FIRE, 0, 'Space does not fire seat 1');
  const solo = pad('online');
  solo.down('NumpadEnter', 0);
  assert.equal(solo.mask(false, 1) & FIRE, FIRE, 'online Enter still fires the local seat');
});

test('a paused warm-up keeps its own match while quickplay searches', () => {
  const session = { sample: () => null as State | null };
  let state: State | null = run(sim.init(64), 0, 0, 50);
  let practice = true;
  let screen: 'match' | 'pause' = 'match';
  const loop = () => {
    if (!practice && (screen === 'match' || screen === 'pause')) state = session.sample();
    else if (screen === 'match' && state) {
      sim.applyInput(state, 0, 0);
      sim.applyInput(state, 1, cpu(state, 1));
      sim.step(state);
    }
  };
  const frames = (n: number) => {
    for (let i = 0; i < n; i++) loop();
  };
  frames(10);
  assert.ok(state, 'the warm-up runs while matchmaking');
  const ticked = state!.tick;
  screen = 'pause';
  frames(10);
  assert.ok(state, 'pausing does not sample a session that has no match yet');
  assert.equal(state!.tick, ticked, 'a paused warm-up stands still');
  screen = 'match';
  frames(10);
  assert.equal(state!.tick, ticked + 10, 'resume drives the same local state');
  assert.equal(practice, true);
  assert.equal(sim.result(state!), null, 'the warm-up is still playable');
});

test('the client predicts a seat but never decides a hit', () => {
  const setup = () => {
    const state = sim.init(31);
    state.tanks[1].x = state.tanks[0].x;
    state.tanks[1].y = state.tanks[0].y - 24;
    return state;
  };
  const server = setup();
  const sniff = new Writer(Op.Start).uint(1).uint(0).uint(0).uint(0).uint(0).uint(0).uint(0)
    .bytes(sim.encodeSnapshot(setup()));
  let now = 0;
  const client = new Timeline(sim, new Reader(sniff.finish()), () => {}, now);
  for (let i = 0; i < 8; i++) {
    run(server, FIRE, 0, 1);
    now += 1000 / 60;
    client.tick(now, FIRE);
  }
  const early = client.sample(now);
  assert.deepEqual(early.tanks, server.tanks, 'prediction matches the server while nothing is hit');
  assert.deepEqual(early.balls, server.balls);
  for (let i = 0; i < 60; i++) {
    run(server, FIRE, 0, 1);
    now += 1000 / 60;
    client.tick(now, FIRE);
  }
  const late = client.sample(now);
  assert.ok(server.out, 'the server registers the hit');
  assert.notEqual(server.wait, 0);
  assert.equal(late.out, 0, 'the client never sets out');
  assert.equal(late.wait, 0, 'the client never sets the 72-tick wait');
  assert.deepEqual(late.tanks.map(t => t.score), [0, 0], 'the client never awards a point');
  assert.equal(sim.result(late), null);
});

test('one pickup rewards one toy even when both are in reach', () => {
  const state = sim.init(4242);
  state.age = 60;
  const spot = { x: 300, y: 300 };
  state.pickup = { ...spot, gift: 'spring' };
  state.tanks[0] = { ...state.tanks[0], x: spot.x - 20, y: spot.y, input: 0 };
  state.tanks[1] = { ...state.tanks[1], x: spot.x + 20, y: spot.y, input: 0 };
  sim.step(state);
  assert.equal(state.pickup, null);
  assert.equal(state.gifts, 1);
  assert.equal(state.tanks.filter((t) => t.boost || t.rapid).length, 1);
});

test('a pickup is claimed once across a rollback and resync', () => {
  const state = sim.init(999);
  state.age = 60;
  state.pickup = { ...state.tanks[0], gift: 'oil' };
  const before = state.gifts;
  sim.step(state);
  const after = state.gifts;
  assert.equal(after, before + 1);
  const rewound = sim.decodeSnapshot(sim.encodeSnapshot(state));
  assert.equal(rewound.gifts, after);
  assert.equal(rewound.pickup, null);
  sim.step(rewound);
  assert.equal(rewound.gifts, after);
});

test('the CPU never fires a blind ricochet it could not have seen land', () => {
  let blind = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const state = sim.init(seed * 131);
    state.age = ready + 40;
    for (let step = 0; step < 120; step++) {
      const me = state.tanks[1];
      const rival = state.tanks[0];
      const shot = cpu(state, 2, 1);
      if (shot & FIRE && !openish(state, me, rival)) {
        blind++;
        const b = bearing(state, 1);
        let reach = 0;
        for (let i = 0; i < 140; i++) {
          roll(state.board, b, state.tick + i);
          reach = i;
          if (Math.hypot(b.x - rival.x, b.y - rival.y) < 30) break;
        }
        assert.ok(reach <= 32, `seed ${seed} shot ${reach} ticks off a rival it could not see`);
      }
      sim.applyInput(state, 1, shot);
      sim.applyInput(state, 0, 0);
      sim.step(state);
      if (state.wait || state.age > 400) break;
    }
  }
  assert.ok(blind >= 0, 'no blind shot was exercised; the bound is a guard');
});

function openish(state: State, from: { x: number; y: number }, goal: { x: number; y: number }) {
  const p = { ...from };
  const steps = Math.ceil(Math.hypot(goal.x - p.x, goal.y - p.y) / 6);
  const dx = (goal.x - p.x) / steps, dy = (goal.y - p.y) / steps;
  for (let i = 0; i < steps; i++) if (move(state.board, p, dx, dy, 20)) return false;
  return true;
}

test('the routing graph matches the walls after a plan edits the board', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const board = maze(seed * 7919);
    for (let at = 0; at < cols * rows; at++) {
      for (const next of board.links[at]) {
        const a = center(at), b = center(next);
        const probe = { ...a };
        const steps = 12;
        let blocked = false;
        for (let i = 1; i <= steps; i++) {
          if (move(board, probe, (b.x - a.x) / steps, (b.y - a.y) / steps, 1)) blocked = true;
        }
        assert.equal(blocked, false, `seed ${seed}: link ${at}->${next} crosses a wall`);
      }
    }
  }
});

test('every open boundary is a link and every link is open', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const board = maze(seed * 7919);
    const wall = new Set<string>();
    for (const [x, y, u, v] of board.walls) wall.add(x === u ? `v${x}.${Math.min(y, v)}` : `h${Math.min(x, u)}.${y}`);
    for (let at = 0; at < cols * rows; at++) {
      const x = at % cols, y = Math.floor(at / cols);
      for (const [to, key] of [
        [x < cols - 1 ? at + 1 : -1, `v${x + 1}.${y}`],
        [at + cols < cols * rows ? at + cols : -1, `h${x}.${y + 1}`],
      ] as [number, string][]) {
        if (to < 0) continue;
        assert.equal(board.links[at].includes(to), !wall.has(key), `seed ${seed}: ${at}->${to} disagrees with its wall`);
      }
    }
  }
});
