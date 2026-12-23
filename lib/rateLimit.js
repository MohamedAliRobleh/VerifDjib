// Limiteur en memoire, par instance de fonction serverless (suffisant pour un MVP,
// a remplacer par un store partage - ex: Vercel KV/Upstash - si le trafic grandit).
export function createRateLimiter({ max, windowMs }) {
  const buckets = new Map();

  function check(key) {
    const now = Date.now();
    const entry = buckets.get(key);
    if (!entry || now - entry.windowStart >= windowMs) {
      buckets.set(key, { count: 1, windowStart: now });
      return { allowed: true };
    }
    entry.count += 1;
    return { allowed: entry.count <= max };
  }

  return { check };
}
