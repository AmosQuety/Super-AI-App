export type WindowDecision = { allowed: true } | { allowed: false; retryAfterMs: number };

export interface WindowLimiter {
  allow(key: string, now?: number): WindowDecision;
  trackedKeys(): number;
}

interface WindowOptions {
  limit: number;
  windowMs: number;
  maxKeys?: number;
}

const DEFAULT_MAX_KEYS = 10_000;

// A fixed window per key: `limit` requests, then refusals until the window ends. For ordinary
// usage limits (a paid or heavy call, per user or per address). It is not for guessing limits,
// which count failures and lock longer (see passwordAttempts.ts). Keys can come from strangers,
// so the table is bounded: expired windows go first, then the oldest key.
export function createWindowLimiter(options: WindowOptions): WindowLimiter {
  const { limit, windowMs, maxKeys = DEFAULT_MAX_KEYS } = options;
  if (!Number.isInteger(limit) || limit < 1) throw new Error(`limit must be a whole number of at least 1, got ${limit}`);
  if (!Number.isFinite(windowMs) || windowMs < 1) throw new Error(`window must be at least 1 ms, got ${windowMs}`);

  const windows = new Map<string, { count: number; endsAt: number }>();

  function makeRoom(now: number): void {
    if (windows.size < maxKeys) return;
    for (const [key, window] of windows) {
      if (now >= window.endsAt) windows.delete(key);
    }
    while (windows.size >= maxKeys) windows.delete(windows.keys().next().value as string);
  }

  return {
    allow(key, now = Date.now()) {
      const current = windows.get(key);
      if (current && now < current.endsAt) {
        if (current.count >= limit) return { allowed: false, retryAfterMs: current.endsAt - now };
        current.count++;
        return { allowed: true };
      }
      windows.delete(key);
      makeRoom(now);
      windows.set(key, { count: 1, endsAt: now + windowMs });
      return { allowed: true };
    },
    trackedKeys: () => windows.size,
  };
}
