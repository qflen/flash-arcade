import assert from 'node:assert/strict';
import test from 'node:test';
import { endedAsRestart } from '../net/client/index.ts';
import { Timeline } from '../net/client/timeline.ts';
import { Op, Reader, Writer } from '../net/protocol/wire.ts';
import type { Seat, Sim } from '../net/protocol/game.ts';
import { allowed, regionOf } from '../server/region.ts';
import { Round } from '../server/round.ts';
import { parseTicket, sign, signingKey, verify } from '../server/tickets.ts';
import grid from './fixtures/test-grid/sim/index.ts';
import rally from './fixtures/test-rally/sim/index.ts';
import type { Table } from './fixtures/table.ts';

test('binary primitives are bounded, canonical and little endian', () => {
  const values = [0, 127, 128, 16383, 16384, 2 ** 31, 2 ** 32 - 1];
  const out = new Writer(100);
  for (const value of values) out.uint(value);
  const data = out.position(512, 960).text('é').u16(258).finish();
  const input = new Reader(data);
  assert.equal(input.op, 100);
  assert.deepEqual(values.map(() => input.uint()), values);
  assert.ok(Math.abs(input.position(960) - 512) < 0.01);
  assert.equal(input.text(), 'é');
  assert.throws(() => input.end());
  assert.deepEqual(input.rest(), Uint8Array.of(2, 1));
  input.end();
  for (const bytes of [[128], [128, 0], [255, 255, 255, 255, 16]]) {
    assert.throws(() => new Reader(Uint8Array.of(1, ...bytes)).uint());
  }
  assert.throws(() => out.uint(2 ** 32));
  assert.throws(() => out.u16(-1));
});

test('game tickets bind each seat to the issuing shard and match', async () => {
  const key = await signingKey();
  const token = await sign(key, 'sam:2', crypto.randomUUID(), 1);
  const ticket = parseTicket(token)!;
  assert.equal(ticket.region, 'sam');
  assert.equal(ticket.seat, 1);
  assert.ok(await verify(key, ticket));
  assert.equal(await verify(await signingKey(), ticket), false);
  assert.equal(await verify(key, { ...ticket, data: ticket.data.slice(0, -1) + '0' }), false);
  assert.equal(parseTicket(''), null);
});

test('regional routing and development-only local origins', () => {
  assert.equal(regionOf({ continent: 'NA', longitude: '-120' }), 'wnam');
  assert.equal(regionOf({ continent: 'NA', longitude: '-80' }), 'enam');
  assert.equal(regionOf({ continent: 'SA' }), 'sam');
  assert.equal(regionOf({ continent: 'EU' }), 'weur');
  assert.equal(regionOf({ continent: 'OC' }), 'apac');
  const site = 'https://staging.example';
  assert.ok(allowed(site, site, false));
  assert.ok(allowed('https://qflen.github.io', site, false));
  assert.ok(allowed('http://localhost:5173', site, true));
  assert.equal(allowed('http://localhost:5173', site, false), false);
  assert.equal(allowed('https://other.example', site, true), false);
});

function fixture(sim: Sim<Table>) {
  const packets: Uint8Array[][] = [[], []];
  const commands: Uint8Array[] = [];
  const round = new Round(sim, 1, { mode: 'party', host: 0 }, (seat, data) => packets[seat].push(data));
  const take = (seat: Seat = 0) => new Reader(packets[seat].shift()!);
  round.sync(0);
  const client = new Timeline(sim, take(), packet => commands.push(packet.finish()), 0);
  return {
    client, round, packets, commands, take,
    step(n: number) { for (let i = 0; i < n; i++) round.step(); },
    command(op: number, ...values: number[]) {
      const message = new Writer(op).uint(1);
      for (const value of values) message.uint(value);
      return round.receive(0, new Reader(message.finish()));
    },
  };
}

test('authoritative input reconciliation replays unacked frames, deltas use the acknowledged base', () => {
  const { client, step, take, commands, round } = fixture(grid);
  client.tick(51, 1);
  assert.equal(client.sample(51).left, 185);
  step(3);
  client.receive(take(), 51);
  assert.equal(client.sample(51).left, 185);
  for (const message of commands) round.receive(0, new Reader(message));
  client.tick(101, 1);
  step(3);
  const snapshot = take();
  assert.equal(snapshot.op, Op.Snapshot);
  assert.equal(snapshot.uint(), 6);
  assert.equal(snapshot.uint(), 3);
  assert.equal(client.sample(101).left, 170);
  assert.equal(commands.length, 2);
});

test('rollback waits two frames, corrects late input and requests recovery beyond eight frames', () => {
  const { client, commands } = fixture(rally);
  client.tick(17, 1);
  assert.equal(client.sample(17).left, 200);
  client.tick(34, 1);
  assert.equal(client.sample(34).left, 195);
  client.tick(151, 1);
  const relay = (frame: number) => new Reader(new Writer(Op.Relay).uint(frame).uint(1).uint(2).finish());
  client.receive(relay(2), 151);
  assert.equal(client.sample(151).right, 240);
  assert.equal(commands.length, 1);
  client.tick(401, 1);
  client.receive(relay(10), 401);
  assert.equal(commands[1][0], Op.Sync);
});

test('server confirms only elapsed inputs and repairs a divergent hash', () => {
  const { command, packets, round, step } = fixture(rally);
  command(Op.Input, 2, 1);
  command(Op.Input, 2, 0);
  assert.deepEqual(round.log, [{ frame: 2, seat: 0, bits: 1 }]);
  assert.equal(packets[1][0][0], Op.Relay);
  step(49);
  assert.equal(packets[0].length, 0);
  step(1);
  assert.equal(packets[0][0][0], Op.Confirm);
  const state = rally.init(round.seed);
  for (let frame = 1; frame <= 30; frame++) {
    rally.applyInput(state, 0, frame === 1 ? 0 : 1);
    rally.step(state);
  }
  command(Op.Hash, 30, (rally.hash(state) ^ 1) >>> 0);
  assert.equal(packets[0][1][0], Op.Start);
  step(570);
  assert.ok(round.outcome);
  assert.equal(packets[0].at(-1)![0], Op.Result);
});

test('game-specific bounds, timing and round numbers are checked before inputs enter the log', () => {
  const { command, round } = fixture(rally);
  assert.throws(() => command(Op.Input, 1, 4));
  assert.throws(() => command(Op.Input, 500, 1));
  assert.throws(() => command(Op.Input, 2, 65536));
  assert.throws(() => command(Op.Input, 2, 1, 0));
  assert.throws(() => round.receive(1, new Reader(new Writer(Op.Input).uint(2).uint(1).uint(1).finish())));
  assert.equal(round.log.length, 0);
});

test('maximum-rate rollback retains only unconfirmed inputs and ends at the round limit', () => {
  const { round, command, step } = fixture({ ...rally, result: () => null });
  for (let i = 0; i < 600; i++) {
    command(Op.Input, i + 60, i % 2);
    round.receive(1, new Reader(new Writer(Op.Input).uint(1).uint(i + 60).uint(i % 2).finish()));
    assert.ok(round.log.length <= 160);
    step(1);
  }
  step(80);
  assert.equal(round.log.length, 0);
  step(30 * 60 * 60 + 20 - 680 - 1);
  assert.equal(round.outcome, undefined);
  step(1);
  assert.deepEqual(round.outcome, { result: 'draw' });
});

test('a connection lost after the restart deadline still counts as a restart', () => {
  const lost = { phase: 'error' as const, reason: 'Connection lost' };
  assert.equal(endedAsRestart(lost, 1_000, 2_000), true);
  assert.equal(endedAsRestart(lost, 3_000, 2_000), false);
  assert.equal(endedAsRestart(lost, undefined, 2_000), false);
  assert.equal(endedAsRestart({ phase: 'opponent-left' }, 1_000, 2_000), false);
  assert.equal(endedAsRestart({ phase: 'closed' }, 1_000, 2_000), false);
});
