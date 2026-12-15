import assert from 'node:assert/strict';
import test from 'node:test';
import { hoursInMonth, matchHour, mixed, monthly, prices, scenarios, shards } from '../tools/cost.ts';

const rates = { authoritative: 4.138, rollback: 5.871, presence: 0.038 };

test('one match-hour stays under half a tenth of a cent', () => {
  const per = mixed(rates, 1);
  assert.equal(Math.round(per.requests), 1490);
  assert.ok(per.total < 0.0004, `rollback match-hour ${per.total}`);
  assert.ok(per.total > 0.0002);
  assert.equal(matchHour(2 * rates.authoritative).requestCost, 2 * matchHour(rates.authoritative).requestCost);
});

test('duration follows the shares of an object, not the number of players', () => {
  const shared = matchHour(rates.authoritative);
  assert.equal(shared.gbSeconds, 3600 * prices.gbPerObject / 100);
  assert.deepEqual([shards(0), shards(1), shards(100), shards(101)], [0, 1, 1, 2]);
});

test('acknowledgements are already inside the per-player rate', () => {
  const withAcks = matchHour(rates.authoritative).requests;
  const withoutAcks = matchHour(rates.authoritative - 1).requests;
  assert.equal(Math.round(withAcks - withoutAcks), 360);
});

test('duration is charged in GB-seconds, so an always-on shard costs real money', () => {
  const one = monthly(hoursInMonth * 100, rates, 0);
  assert.equal(Math.round(one.gbSeconds), Math.round(hoursInMonth * 3600 * prices.gbPerObject));
  assert.ok(one.gbSeconds / 1_000_000 * prices.durationPerMillionGbSeconds > 3);
});

test('scenarios rise with load and only the large ones leave included usage', () => {
  const result = scenarios(rates);
  const totals = Object.values(result).map(row => row.cost);
  assert.deepEqual(totals, [...totals].sort((a, b) => a - b));
  assert.ok(result['1k daily'].gbSeconds < prices.durationIncludedGbSeconds);
  assert.ok(result['10k daily'].cost < result['10k concurrent, 4h/day'].cost);
  assert.ok(result['10k concurrent, 24/7'].cost < 1_500);
  assert.equal(monthly(0, rates, 0).cost, prices.plan);
});
