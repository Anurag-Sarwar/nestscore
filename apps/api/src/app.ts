import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import pinoHttp from "pino-http";
import { env } from "./config/env";
import { prisma } from "./config/prisma";
import { redis } from "./config/redis";
import { errorHandler } from "./middleware/errorHandler";
import { requestIdMiddleware } from "./middleware/requestId";
import { authRouter } from "./modules/auth/auth.routes";
import { groupsRouter } from "./modules/groups/groups.routes";
import { propertiesRouter } from "./modules/properties/properties.routes";
import { rankingRouter } from "./modules/ranking/ranking.routes";
import { commutesRouter } from "./modules/commutes/commutes.routes";
import { leasesRouter } from "./modules/leases/leases.routes";
import { NotFoundError } from "./utils/AppError";
import { logger } from "./utils/logger";

export const app = express();
app.set("trust proxy", 1);

app.use(requestIdMiddleware);
app.use(
  pinoHttp({
    logger,
    genReqId: (req) => (req as express.Request).requestId ?? "unknown",
  })
);
app.use(helmet());
app.use(cors({ origin: env.CORS_ORIGIN, credentials: true }));
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

app.get("/healthz", (_req, res) => {
  res.status(200).json({ status: "ok", timestamp: new Date().toISOString() });
});

app.get("/readyz", async (_req, res) => {
  const [dbResult, redisResult] = await Promise.allSettled([
    prisma.$queryRaw`SELECT 1`,
    redis.ping(),
  ]);

  if (dbResult.status === "rejected") {
    logger.error(
      { err: dbResult.reason },
      "Readiness check failed: database unreachable"
    );
  }

  if (redisResult.status === "rejected") {
    logger.error(
      { err: redisResult.reason },
      "Readiness check failed: redis unreachable"
    );
  }

  const database = dbResult.status === "fulfilled" ? "up" : "down";
  const redisStatus =
    redisResult.status === "fulfilled" && redisResult.value === "PONG"
      ? "up"
      : "down";
  const isReady = database === "up" && redisStatus === "up";

  res.status(isReady ? 200 : 503).json({
    status: isReady ? "ready" : "not_ready",
    checks: {
      database,
      redis: redisStatus,
    },
    timestamp: new Date().toISOString(),
  });
});

app.use("/api/v1/auth", authRouter);
app.use("/api/v1/groups", groupsRouter);
app.use("/api/v1/groups/:groupId/properties", propertiesRouter);
app.use("/api/v1/groups/:groupId/rankings", rankingRouter);
app.use("/api/v1/groups/:groupId/commutes", commutesRouter);
app.use("/api/v1/groups/:groupId/properties/:propertyId/leases", leasesRouter);

app.use((req, _res, next) => {
  next(new NotFoundError(`Route ${req.method} ${req.originalUrl} not found`));
});

app.use(errorHandler);