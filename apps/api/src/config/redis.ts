import Redis from "ioredis";
import { logger } from "../utils/logger";
import { env } from "./env";

export const redis = new Redis(env.REDIS_URL, {
  maxRetriesPerRequest: 3,
  retryStrategy(times) {
    return Math.min(times * 100, 3000);
  },
});

redis.on("ready", () => {
  logger.info("Redis connection ready");
});

redis.on("error", (err) => {
  logger.error({ err }, "Redis client error");
});