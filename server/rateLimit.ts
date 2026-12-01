/** Tiny sliding-window limiter, per key, kept in memory (a party is one process). */
export function createRateLimiter(limit: number, windowMs = 60_000) {
  const hits = new Map<string, number[]>()
  setInterval(() => {
    const cutoff = Date.now() - windowMs
    for (const [k, list] of hits) {
      const fresh = list.filter((t) => t > cutoff)
      if (fresh.length) hits.set(k, fresh)
      else hits.delete(k)
    }
  }, windowMs).unref()

  return (key: string) => {
    const now = Date.now()
    const list = (hits.get(key) ?? []).filter((t) => t > now - windowMs)
    if (list.length >= limit) return false
    list.push(now)
    hits.set(key, list)
    return true
  }
}
