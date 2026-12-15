export class Distribution {
  private counts = new Map<number, number>();
  private samples = 0;

  add(ms: number) {
    const bucket = Math.round(ms);
    this.counts.set(bucket, (this.counts.get(bucket) ?? 0) + 1);
    this.samples++;
  }

  private percentile(fraction: number) {
    let rank = Math.ceil(this.samples * fraction);
    for (const [ms, count] of [...this.counts].sort(([a], [b]) => a - b)) {
      rank -= count;
      if (rank <= 0) return ms;
    }
    return null;
  }

  toJSON() {
    return { samples: this.samples, p50: this.percentile(0.5), p95: this.percentile(0.95) };
  }
}

export class Traffic {
  players = 0;
  upstream = 0;
  downstream = 0;
  private seconds = 0;
  private since = 0;

  change(amount: number, now: number) {
    this.seconds += this.players * (now - this.since) / 1000;
    this.since = now;
    this.players += amount;
  }

  report(now: number) {
    this.change(0, now);
    return {
      players: this.players, playerSeconds: Math.round(this.seconds),
      upstream: this.upstream, downstream: this.downstream,
      upstreamPerPlayerSecond: this.seconds ? Number((this.upstream / this.seconds).toFixed(3)) : null,
    };
  }
}

export function schedule(party: number, quickplay: number, presence: number) {
  const sessions: { at: number; mode: 'party' | 'quickplay' | 'presence'; index: number }[] = [];
  for (const mode of ['party', 'quickplay', 'presence'] as const) {
    const count = mode === 'party' ? party / 2 : mode === 'quickplay' ? quickplay / 2 : presence;
    for (let index = 0; index < count; index++) {
      sessions.push({ at: index / count, mode, index });
    }
  }
  return sessions.sort((a, b) => a.at - b.at);
}
