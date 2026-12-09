// In-memory sliding-window rate limiter
export function createLimiter({ windowMs, max }) {
  const hits = new Map();

  const recent = (key) => {
    const now = Date.now();
    const list = (hits.get(key) || []).filter((t) => now - t < windowMs);
    hits.set(key, list);
    return list;
  };

  return {
    isLimited: (key) => recent(key).length >= max,
    hit: (key) => recent(key).push(Date.now()),
    reset: (key) => hits.delete(key),
  };
}
