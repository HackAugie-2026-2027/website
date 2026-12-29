export type RateLimiter = (key: string) => boolean;

/** Fixed-window limiter, in memory. Returns whether the request may go on. */
export function createRateLimiter(options: {
  limit: number;
  windowMs: number;
  now?: () => number;
}): RateLimiter {
  const { limit, windowMs, now = Date.now } = options;
  let counts = new Map<string, number>();
  let windowEnds = 0;

  return (key) => {
    // Starting each window with a new map also keeps memory bounded.
    if (now() >= windowEnds) {
      counts = new Map();
      windowEnds = now() + windowMs;
    }
    const count = (counts.get(key) ?? 0) + 1;
    counts.set(key, count);
    return count <= limit;
  };
}

/**
 * Cloud Run appends the address it saw to X-Forwarded-For. Anything earlier
 * can be forged by the visitor, so count from the end.
 */
export function clientIp(headers: Headers, trustedProxyHops: number): string {
  const addresses = (headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((address) => address.trim())
    .filter(Boolean);
  return addresses.at(-1 - trustedProxyHops) ?? "unknown";
}
