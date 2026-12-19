import type { RequestHandler } from "express";
import { redis } from "../config/redis";
import { TooManyRequestsError } from "../utils/AppError";
import { logger } from "../utils/logger";

interface RateLimitOptions {
  keyPrefix: string;
  windowSeconds: number;
  maxRequests: number;
}

export function createRateLimiter({
  keyPrefix,
  windowSeconds,
  maxRequests,
}: RateLimitOptions): RequestHandler {
  return async (req, res, next) => {
    const clientIp = req.ip ?? req.socket.remoteAddress ?? "unknown";
    const redisKey = `ratelimit:${keyPrefix}:${clientIp}`;

    try {
      const count = await redis.incr(redisKey);
      let ttlSeconds = windowSeconds;

      if (count === 1) {
        await redis.expire(redisKey, windowSeconds);
      } else {
        ttlSeconds = await redis.ttl(redisKey);
        if (ttlSeconds < 0) {
          await redis.expire(redisKey, windowSeconds);
          ttlSeconds = windowSeconds;
        }
      }

      const remaining = Math.max(0, maxRequests - count);
      res.setHeader("X-RateLimit-Limit", String(maxRequests));
      res.setHeader("X-RateLimit-Remaining", String(remaining));
      res.setHeader("X-RateLimit-Reset", String(ttlSeconds));

      if (count > maxRequests) {
        res.setHeader("Retry-After", String(ttlSeconds));
        next(
          new TooManyRequestsError(
            `Too many requests. Try again in ${ttlSeconds} seconds.`
          )
        );
        return;
      }

      next();
    } catch (err) {
      logger.error({ err, redisKey }, "Rate limiter Redis error; failing open");
      next();
    }
  };
}