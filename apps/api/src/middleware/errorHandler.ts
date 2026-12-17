import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { Prisma } from "../generated/prisma/client";
import { AppError } from "../utils/AppError";
import { logger } from "../utils/logger";

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const requestId = req.requestId ?? "unknown";

  if (err instanceof AppError) {
    res.status(err.status).type("application/problem+json").json({
      type: err.type,
      title: err.title,
      status: err.status,
      detail: err.message,
      requestId,
    });
    return;
  }

  if (err instanceof ZodError) {
    const detail = err.issues
      .map((i) => `${i.path.join(".") || "body"}: ${i.message}`)
      .join("; ");
    res.status(400).type("application/problem+json").json({
      type: "https://nestscore.app/errors/validation",
      title: "Validation Error",
      status: 400,
      detail,
      requestId,
    });
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      res.status(409).type("application/problem+json").json({
        type: "https://nestscore.app/errors/conflict",
        title: "Conflict",
        status: 409,
        detail: "A record with that value already exists.",
        requestId,
      });
      return;
    }

    if (err.code === "P2025") {
      res.status(404).type("application/problem+json").json({
        type: "https://nestscore.app/errors/not-found",
        title: "Not Found",
        status: 404,
        detail: "The requested record was not found.",
        requestId,
      });
      return;
    }

    if (err.code === "P2003") {
      res.status(400).type("application/problem+json").json({
        type: "https://nestscore.app/errors/bad-request",
        title: "Bad Request",
        status: 400,
        detail: "Referenced record does not exist.",
        requestId,
      });
      return;
    }
  }

  logger.error({ err, requestId }, "Unhandled server error");
  res.status(500).type("application/problem+json").json({
    type: "https://nestscore.app/errors/internal",
    title: "Internal Server Error",
    status: 500,
    detail: "An unexpected error occurred.",
    requestId,
  });
}