import { Router } from "express";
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
  loginUser,
  logoutSession,
  refreshSession,
  registerUser,
} from "./auth.service";

export const authRouter = Router();

authRouter.post("/register", async (req, res, next) => {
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

authRouter.post("/login", async (req, res, next) => {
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

authRouter.post("/refresh", async (req, res, next) => {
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