import { app } from "./app";
import { env } from "./config/env";
import { prisma } from "./config/prisma";
import { redis } from "./config/redis";
import { logger } from "./utils/logger";

const server = app.listen(env.PORT, () => {
  logger.info(
    { port: env.PORT, env: env.NODE_ENV },
    `NestScore API listening on http://localhost:${env.PORT}`
  );
});

function shutdown(signal: string): void {
  logger.info({ signal }, "Shutdown signal received. Closing server...");

  server.close(async (err) => {
    if (err) {
      logger.error({ err }, "Error while closing HTTP server");
      process.exit(1);
    }

    const [dbClose, redisClose] = await Promise.allSettled([
      prisma.$disconnect(),
      redis.quit(),
    ]);

    let hasError = false;
    if (dbClose.status === "rejected") {
      logger.error(
        { err: dbClose.reason },
        "Error while disconnecting database"
      );
      hasError = true;
    }
    if (redisClose.status === "rejected") {
      logger.error({ err: redisClose.reason }, "Error while closing Redis");
      hasError = true;
    }

    if (hasError) {
      process.exit(1);
    }

    logger.info(
      "HTTP server, database, and Redis connections closed cleanly. Exiting."
    );
    process.exit(0);
  });

  setTimeout(() => {
    logger.error("Forced shutdown after 10s timeout");
    process.exit(1);
  }, 10_000).unref();
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));