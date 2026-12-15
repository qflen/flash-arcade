import assert from 'node:assert/strict';
import test from 'node:test';
import { Distribution, schedule, Traffic } from '../tools/loadtest/metrics.ts';

test('load ramp starts whole pairs and spreads every mode across the same interval', () => {
  const queue = schedule(8, 4, 3);
  assert.equal(queue.length, 9);
  assert.deepEqual(queue.filter(task => task.mode === 'party').map(task => task.at), [0, .25, .5, .75]);
  assert.deepEqual(queue.filter(task => task.mode === 'quickplay').map(task => task.at), [0, .5]);
  assert.deepEqual(queue.filter(task => task.mode === 'presence').map(task => task.at), [0, 1 / 3, 2 / 3]);
  assert.ok(queue.every((task, i) => !i || queue[i - 1].at <= task.at));
  assert.deepEqual(schedule(0, 0, 1), [{ at: 0, mode: 'presence', index: 0 }]);
});

test('latency histograms use nearest-rank whole milliseconds and distinguish missing data', () => {
  const latency = new Distribution();
  assert.deepEqual(latency.toJSON(), { samples: 0, p50: null, p95: null });
  latency.add(120);
  for (let i = 0; i < 9; i++) latency.add(16.4);
  for (let i = 0; i < 10; i++) latency.add(7.6);
  assert.deepEqual(latency.toJSON(), { samples: 20, p50: 8, p95: 16 });
});

test('message rates use the integral of live players rather than the requested peak', () => {
  const traffic = new Traffic();
  assert.equal(traffic.report(0).upstreamPerPlayerSecond, null);
  traffic.change(1, 1000);
  traffic.change(1, 2000);
  traffic.change(-1, 4000);
  traffic.upstream = 42;
  assert.deepEqual(traffic.report(5000), {
    players: 1, playerSeconds: 6, upstream: 42, downstream: 0, upstreamPerPlayerSecond: 7,
  });
  assert.equal(traffic.report(5000).playerSeconds, 6);
});
