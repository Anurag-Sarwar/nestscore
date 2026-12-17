import { randomUUID } from "crypto";
import type { NextFunction, Request, Response } from "express";

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
    }
  }
}

export function requestIdMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const incomingId = req.header("x-request-id");
  const id =
    incomingId && incomingId.trim().length > 0
      ? incomingId.trim()
      : randomUUID();

  req.requestId = id;
  res.setHeader("X-Request-Id", id);
  next();
}