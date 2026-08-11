import config from '../config.js';

/**
 * Simple fixed-window rate limiter (in-memory).
 * Suitable for single-process deployments.
 */
export function createRateLimiter({ windowMs, max, message = '请求过于频繁，请稍后再试' }) {
  const hits = new Map();

  function prune(now) {
    for (const [key, entry] of hits.entries()) {
      if (now - entry.start >= windowMs) hits.delete(key);
    }
  }

  return function rateLimit(req, res, next) {
    const now = Date.now();
    if (hits.size > 5000) prune(now);

    const key = req.ip || req.socket?.remoteAddress || 'unknown';
    let entry = hits.get(key);

    if (!entry || now - entry.start >= windowMs) {
      entry = { start: now, count: 0 };
      hits.set(key, entry);
    }

    entry.count += 1;

    res.setHeader('X-RateLimit-Limit', String(max));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, max - entry.count)));

    if (entry.count > max) {
      const retryAfterSec = Math.ceil((windowMs - (now - entry.start)) / 1000);
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({ success: false, message });
    }

    return next();
  };
}

export const loginRateLimit = createRateLimiter({
  windowMs: config.rateLimit.loginWindowMs,
  max: config.rateLimit.loginMaxAttempts,
  message: '登录尝试过多，请稍后再试',
});

export const friendApplyRateLimit = createRateLimiter({
  windowMs: config.rateLimit.friendApplyWindowMs,
  max: config.rateLimit.friendApplyMaxAttempts,
  message: '提交过于频繁，请稍后再试',
});