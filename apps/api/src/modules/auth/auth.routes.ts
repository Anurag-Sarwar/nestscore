import { Router } from "express";
import { createRateLimiter } from "../../middleware/rateLimiter";
import { requireAuth } from "../../middleware/requireAuth";
import { UnauthorizedError } from "../../utils/AppError";
import {
  getClearRefreshCookieOptions,
  getRefreshCookieOptions,
  REFRESH_COOKIE_NAME,
} from "../../utils/auth";
import { loginSchema, registerSchema } from "./auth.schema";
import {
  getCurrentUser,
  loginDemoUser,
  loginUser,
  logoutSession,
  refreshSession,
  registerUser,
} from "./auth.service";

export const authRouter = Router();

const authStrictLimiter = createRateLimiter({
  keyPrefix: "auth-strict",
  windowSeconds: 60,
  maxRequests: 5,
});

const authRefreshLimiter = createRateLimiter({
  keyPrefix: "auth-refresh",
  windowSeconds: 60,
  maxRequests: 30,
});

authRouter.post("/register", authStrictLimiter, async (req, res, next) => {
  try {
    const input = registerSchema.parse(req.body);
    const session = await registerUser(input);

    res.cookie(
      REFRESH_COOKIE_NAME,
      session.refreshToken,
      getRefreshCookieOptions()
    );

    res.status(201).json({
      user: session.user,
      accessToken: session.accessToken,
      expiresIn: session.expiresIn,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/login", authStrictLimiter, async (req, res, next) => {
  try {
    const input = loginSchema.parse(req.body);
    const session = await loginUser(input);

    res.cookie(
      REFRESH_COOKIE_NAME,
      session.refreshToken,
      getRefreshCookieOptions()
    );

    res.status(200).json({
      user: session.user,
      accessToken: session.accessToken,
      expiresIn: session.expiresIn,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/demo-login", authStrictLimiter, async (_req, res, next) => {
  try {
    const session = await loginDemoUser();

    res.cookie(
      REFRESH_COOKIE_NAME,
      session.refreshToken,
      getRefreshCookieOptions()
    );

    res.status(200).json({
      user: session.user,
      accessToken: session.accessToken,
      expiresIn: session.expiresIn,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/refresh", authRefreshLimiter, async (req, res, next) => {
  try {
    const rawRefreshToken: unknown = req.cookies?.[REFRESH_COOKIE_NAME];

    if (typeof rawRefreshToken !== "string" || !rawRefreshToken) {
      throw new UnauthorizedError("Missing refresh token cookie");
    }

    const session = await refreshSession(rawRefreshToken);

    res.cookie(
      REFRESH_COOKIE_NAME,
      session.refreshToken,
      getRefreshCookieOptions()
    );

    res.status(200).json({
      user: session.user,
      accessToken: session.accessToken,
      expiresIn: session.expiresIn,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/logout", async (req, res, next) => {
  try {
    const rawRefreshToken: unknown = req.cookies?.[REFRESH_COOKIE_NAME];

    if (typeof rawRefreshToken === "string" && rawRefreshToken) {
      await logoutSession(rawRefreshToken);
    }

    res.clearCookie(REFRESH_COOKIE_NAME, getClearRefreshCookieOptions());
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

authRouter.get("/me", requireAuth, async (req, res, next) => {
  try {
    if (!req.user) {
      throw new UnauthorizedError("Authentication required");
    }

    const user = await getCurrentUser(req.user.id);
    res.status(200).json({ user });
  } catch (err) {
    next(err);
  }
});