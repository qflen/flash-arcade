export const prices = {
  plan: 5,
  requestsIncluded: 1_000_000,
  requestsPerMillion: 0.15,
  durationIncludedGbSeconds: 400_000,
  durationPerMillionGbSeconds: 12.5,
  gbPerObject: 0.128,
  messagesPerBilledRequest: 20,
  presenceOutputFree: true,
};

export type Rates = { authoritative: number; rollback: number; presence: number };
export const hoursInMonth = 730;
export const matchesPerShard = 100;

export function matchHour(messagesPerSecond: number, players = 2) {
  const requests = messagesPerSecond * 3600 * players / prices.messagesPerBilledRequest;
  const gbSeconds = 3600 * prices.gbPerObject / matchesPerShard;
  const requestCost = requests / 1_000_000 * prices.requestsPerMillion;
  const durationCost = gbSeconds / 1_000_000 * prices.durationPerMillionGbSeconds;
  return { requests, gbSeconds, requestCost, durationCost, total: requestCost + durationCost };
}

export function mixed(rates: Rates, share = 0.5) {
  const a = matchHour(rates.authoritative);
  const r = matchHour(rates.rollback);
  return {
    requests: a.requests * share + r.requests * (1 - share),
    gbSeconds: a.gbSeconds,
    total: a.total * share + r.total * (1 - share),
  };
}

export function shards(matches: number) {
  return matches ? Math.max(1, Math.ceil(matches / matchesPerShard)) : 0;
}

export function monthly(
  matchHours: number, rates: Rates, presenceSockets: number, presenceHours = hoursInMonth,
) {
  const concurrent = matchHours / hoursInMonth;
  const per = mixed(rates);
  const requests = per.requests * matchHours + presenceRequests(presenceSockets, rates, presenceHours);
  const requestCost = Math.max(0, requests - prices.requestsIncluded) / 1_000_000 * prices.requestsPerMillion;
  const shardHours = shards(concurrent) * hoursInMonth + (presenceSockets ? 16 * presenceHours : 0);
  const gbSeconds = shardHours * 3600 * prices.gbPerObject;
  const durationCost = Math.max(0, gbSeconds - prices.durationIncludedGbSeconds) /
    1_000_000 * prices.durationPerMillionGbSeconds;
  return { concurrent, requests, gbSeconds, cost: prices.plan + requestCost + durationCost };
}

function presenceRequests(sockets: number, rates: Rates, presenceHours: number) {
  return sockets * rates.presence * presenceHours * 3600 / prices.messagesPerBilledRequest;
}

export function scenarios(rates: Rates) {
  const dailyMatchHours = (players: number) => players * 20 / 60 / 2;
  return {
    '1k daily': monthly(dailyMatchHours(1000) * 30, rates, 0),
    '10k daily': monthly(dailyMatchHours(10000) * 30, rates, 0),
    '10k concurrent, 4h/day': monthly(5000 * 4 * 30, rates, 3000, 4 * 30),
    '10k concurrent, 24/7': monthly(5000 * 24 * 30, rates, 3000),
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const rates: Rates = { authoritative: 4.138, rollback: 5.871, presence: 0.038 };
  const per = mixed(rates);
  console.log(`per match-hour: ${per.requests.toFixed(0)} requests, ` +
    `${per.gbSeconds.toFixed(2)} GB-s, $${per.total.toFixed(5)}`);
  for (const [name, result] of Object.entries(scenarios(rates))) {
    console.log(`${name}: ${result.concurrent.toFixed(0)} concurrent matches, ` +
      `${(result.requests / 1_000_000).toFixed(2)}M requests, $${result.cost.toFixed(2)}/month`);
  }
}
