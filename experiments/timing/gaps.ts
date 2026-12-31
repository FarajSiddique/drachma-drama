export interface Summary {
  count: number;
  p50: number;
  p95: number;
  p99: number;
  max: number;
  over50: number;
  over100: number;
  over250: number;
}

/** Counts durations by whole millisecond, so percentiles stay exact however long a run is. */
export class Gaps {
  private readonly counts = new Map<number, number>();

  add(ms: number, times = 1): void {
    const key = Math.max(0, Math.round(ms));
    this.counts.set(key, (this.counts.get(key) ?? 0) + times);
  }

  merge(other: Gaps): void {
    for (const [ms, times] of other.counts) this.add(ms, times);
  }

  summary(): Summary {
    const sorted = [...this.counts].toSorted(([a], [b]) => a - b);
    const total = sorted.reduce((sum, [, times]) => sum + times, 0);
    const percentile = (p: number): number => {
      let seen = 0;
      return sorted.find(([, times]) => (seen += times) >= total * p)?.[0] ?? 0;
    };
    const over = (limit: number): number => sorted.reduce((sum, [ms, times]) => sum + (ms > limit ? times : 0), 0);
    return {
      count: total,
      p50: percentile(0.5),
      p95: percentile(0.95),
      p99: percentile(0.99),
      max: sorted.at(-1)?.[0] ?? 0,
      over50: over(50),
      over100: over(100),
      over250: over(250),
    };
  }
}
