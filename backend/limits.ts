export function limit(name: string, fallback: number) {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isSafeInteger(value) || value < 1 || value > 100000) throw Error('Invalid limit: ' + name);
  return value;
}
export const deviceLimit = limit('MAX_DEVICES', 100);
export const feedLimit = limit('VAG_REQUESTS_PER_MINUTE', 300);

// Only new upstream calls consume budget, regardless of which client requested them.
export class FeedBudget {
  private calls: number[] = [];
  private running = 0;
  private blockedUntil = 0;
  constructor(max = feedLimit, parallel = 16) {
    this.max = max;
    this.parallel = parallel;
  }
  private readonly max: number;
  private readonly parallel: number;
  take(now = Date.now()) {
    while (this.calls.length && this.calls[0] <= now - 60_000) this.calls.shift();
    if (this.calls.length >= this.max || this.running >= this.parallel) {
      this.blockedUntil = now + 60_000;
      return false;
    }
    this.calls.push(now);
    this.running++;
    return true;
  }
  release() {
    this.running--;
  }
  overloaded() {
    return Date.now() < this.blockedUntil;
  }
}
