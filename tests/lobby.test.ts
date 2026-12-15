import assert from 'node:assert/strict';
import test from 'node:test';
import type { Region } from '../net/protocol/game.ts';
import { Queue, type Player } from '../server/queue.ts';

class Client {
  readyState = 1;
  messages: string[] = [];
  code?: number;
  private attachment!: Player;

  serializeAttachment(value: Player) {
    this.attachment = structuredClone(value);
  }

  deserializeAttachment() {
    return structuredClone(this.attachment);
  }

  send(data: Uint8Array) {
    assert.equal(this.readyState, 1);
    this.messages.push(new TextDecoder().decode(data));
  }

  close(code: number) {
    this.code = code;
    this.readyState = 3;
  }
}

function network(allocate = async (): Promise<[string, string]> => ['first', 'second']) {
  const tasks = new Set<Promise<void>>();
  const queues = new Map<Region, Queue>();
  function area(region: Region) {
    const clients: Client[] = [];
    let alarm: number | undefined;
    const ctx = {
      getWebSockets: () => clients,
      waitUntil(task: Promise<void>) { tasks.add(task); },
      storage: {
        async setAlarm(time: number) { alarm = time; },
        async deleteAlarm() { alarm = undefined; },
      },
    };
    function wake() {
      const queue = new Queue(ctx, allocate, other => ({
        async reserve() { return queues.get(other)?.reserve() ?? null; },
        async settle(token, ticket) { return queues.get(other)!.settle(token, ticket); },
      }));
      queues.set(region, queue);
      return queue;
    }
    wake();
    return {
      get queue() { return queues.get(region)!; },
      wake,
      alarm: () => alarm,
      join() {
        const client = new Client();
        clients.push(client);
        queues.get(region)!.join(client, region, 'pong');
        return client;
      },
    };
  }
  async function drain() {
    while (tasks.size) {
      const batch = Array.from(tasks);
      tasks.clear();
      await Promise.all(batch);
    }
  }
  return { area, drain };
}

test('local pairing claims both sockets before allocation, even with more arrivals', async () => {
  let count = 0;
  const net = network(async () => {
    const id = ++count;
    return [`${id}a`, `${id}b`];
  });
  const us = net.area('enam');
  const players = Array.from({ length: 4 }, () => us.join());
  await net.drain();
  assert.equal(count, 2);
  assert.deepEqual(players.map(ws => ws.messages), [['\x021a'], ['\x021b'], ['\x022a'], ['\x022b']]);
  assert.ok(players.every(ws => ws.code === 1000));
  assert.equal(us.alarm(), undefined);
});

test('a disconnect during allocation returns the survivor to local search', async () => {
  const net = network();
  const us = net.area('wnam');
  const first = us.join();
  us.join().close(1000);
  const last = us.join();
  await net.drain();
  assert.deepEqual(first.messages, ['\x02first']);
  assert.deepEqual(last.messages, ['\x02second']);
});

test('widening requires eight seconds for both players and survives hibernation', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: 0 });
  const net = network();
  const us = net.area('enam');
  const eu = net.area('weur');
  const first = us.join();
  assert.equal(us.alarm(), 8_000);
  t.mock.timers.tick(2_000);
  const second = eu.join();
  t.mock.timers.tick(6_000);
  us.wake().pump();
  await net.drain();
  assert.deepEqual(first.messages, []);
  t.mock.timers.tick(2_000);
  eu.wake().pump();
  await net.drain();
  assert.deepEqual(first.messages, ['\x02second']);
  assert.deepEqual(second.messages, ['\x02first']);
});

test('a simultaneous cross-region probe never double-pairs or loses either player', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: 0 });
  let allocations = 0;
  const net = network(async () => {
    allocations++;
    return ['a', 'b'];
  });
  const west = net.area('wnam');
  const east = net.area('enam');
  const a = west.join();
  const b = east.join();
  t.mock.timers.tick(8_000);
  west.queue.pump();
  east.queue.pump();
  await net.drain();
  t.mock.timers.tick(1_000);
  east.queue.pump();
  await net.drain();
  assert.equal(allocations, 1);
  assert.deepEqual([...a.messages, ...b.messages].sort(), ['\x02a', '\x02b']);
});

test('both regions retry after an unsuccessful first probe', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: 0 });
  const net = network();
  const west = net.area('wnam');
  const east = net.area('enam');
  const a = west.join();
  const b = east.join();
  t.mock.method(west.queue, 'reserve', () => null);
  t.mock.method(east.queue, 'reserve', () => null);
  t.mock.timers.tick(8_000);
  west.queue.pump();
  east.queue.pump();
  await net.drain();
  assert.deepEqual([...a.messages, ...b.messages], []);
  t.mock.timers.tick(22_000);
  west.wake().pump();
  east.wake().pump();
  assert.equal(west.alarm(), 38_000);
  assert.equal(east.alarm(), 38_000);
  t.mock.timers.tick(8_000);
  west.queue.pump();
  await net.drain();
  assert.deepEqual(a.messages, ['\x03', '\x02first']);
  assert.deepEqual(b.messages, ['\x03', '\x02second']);
});

test('disconnecting during a local allocation does not widen a fresh search early', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: 0 });
  const net = network();
  const west = net.area('wnam');
  const east = net.area('enam');
  west.join();
  t.mock.timers.tick(8_000);
  west.queue.pump();
  await net.drain();
  const fresh = east.join();
  east.join().close(1000);
  await net.drain();
  assert.equal(east.alarm(), 16_000);
  assert.deepEqual(fresh.messages, []);
});

test('stale reservations cannot claim an already requeued player', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: 0 });
  const net = network();
  const us = net.area('wnam');
  const first = us.join();
  t.mock.timers.tick(8_000);
  const token = us.queue.reserve();
  assert.ok(token);
  assert.equal(us.queue.reserve(), null);
  const second = us.join();
  assert.deepEqual(first.messages, []);
  t.mock.timers.tick(15_000);
  assert.equal(us.queue.settle(token, 'late'), false);
  us.wake().pump();
  await net.drain();
  assert.deepEqual(first.messages, ['\x02first']);
  assert.deepEqual(second.messages, ['\x02second']);
  assert.equal(us.queue.settle(token, 'again'), false);
});

test('the solo offer is sent once without ending search, followed by a hard timeout', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: 0 });
  const net = network();
  const eu = net.area('weur');
  const client = eu.join();
  t.mock.timers.tick(8_000);
  eu.queue.pump();
  await net.drain();
  assert.equal(eu.alarm(), 30_000);
  t.mock.timers.tick(22_000);
  eu.wake().pump();
  eu.wake().pump();
  assert.deepEqual(client.messages, ['\x03']);
  assert.equal(client.readyState, 1);
  assert.equal(eu.alarm(), 38_000);
  t.mock.timers.tick(270_000);
  eu.wake().pump();
  assert.equal(client.code, 4002);
  assert.equal(eu.alarm(), undefined);
});
