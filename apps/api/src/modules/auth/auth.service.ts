import { env } from "../../config/env";
import { prisma } from "../../config/prisma";
import {
  ConflictError,
  NotFoundError,
  UnauthorizedError,
} from "../../utils/AppError";
import {
  generateRefreshToken,
  getRefreshTokenExpiresAt,
  hashPassword,
  hashRefreshToken,
  signAccessToken,
  verifyPassword,
} from "../../utils/auth";
import { logger } from "../../utils/logger";
import type { LoginInput, RegisterInput } from "./auth.schema";

const DEMO_USER_EMAIL = "demo@nestscore.app";

const publicUserSelect = {
  id: true,
  email: true,
  name: true,
  avatarUrl: true,
  createdAt: true,
} as const;

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  createdAt: Date;
}

export interface AuthSessionResult {
  user: PublicUser;
  accessToken: string;
  expiresIn: number;
  refreshToken: string;
}

async function createSession(user: PublicUser): Promise<AuthSessionResult> {
  const refreshToken = generateRefreshToken();
  const tokenHash = hashRefreshToken(refreshToken);

  await prisma.refreshToken.create({
    data: {
      tokenHash,
      userId: user.id,
      expiresAt: getRefreshTokenExpiresAt(),
    },
  });

  const accessToken = signAccessToken({
    sub: user.id,
    email: user.email,
  });

  return {
    user,
    accessToken,
    expiresIn: env.JWT_ACCESS_TTL_SECONDS,
    refreshToken,
  };
}

export async function registerUser(
  input: RegisterInput
): Promise<AuthSessionResult> {
  const existing = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });

  if (existing) {
    throw new ConflictError("An account with this email already exists");
  }

  const passwordHash = await hashPassword(input.password);

  const user = await prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      passwordHash,
    },
    select: publicUserSelect,
  });

  return createSession(user);
}

export async function loginUser(
  input: LoginInput
): Promise<AuthSessionResult> {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    select: {
      ...publicUserSelect,
      passwordHash: true,
    },
  });

  if (!user || !user.passwordHash) {
    throw new UnauthorizedError("Invalid email or password");
  }

  const isPasswordValid = await verifyPassword(
    input.password,
    user.passwordHash
  );

  if (!isPasswordValid) {
    throw new UnauthorizedError("Invalid email or password");
  }

  const publicUser: PublicUser = {
    id: user.id,
    email: user.email,
    name: user.name,
    avatarUrl: user.avatarUrl,
    createdAt: user.createdAt,
  };

  return createSession(publicUser);
}

export async function loginDemoUser(): Promise<AuthSessionResult> {
  const demoUser = await prisma.user.findUnique({
    where: { email: DEMO_USER_EMAIL },
    select: publicUserSelect,
  });

  if (!demoUser) {
    throw new NotFoundError(
      "Demo account is not seeded yet. Please run the seed script."
    );
  }

  return createSession(demoUser);
}

export async function refreshSession(
  rawRefreshToken: string
): Promise<AuthSessionResult> {
  const tokenHash = hashRefreshToken(rawRefreshToken);

  const storedToken = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: {
      user: { select: publicUserSelect },
    },
  });

  if (!storedToken) {
    throw new UnauthorizedError("Invalid refresh token");
  }

  if (storedToken.revokedAt !== null) {
    await prisma.refreshToken.updateMany({
      where: { userId: storedToken.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    logger.warn(
      { userId: storedToken.userId },
      "Refresh token reuse detected; revoked all active sessions for user"
    );
    throw new UnauthorizedError("Refresh token has been revoked");
  }

  if (storedToken.expiresAt <= new Date()) {
    throw new UnauthorizedError("Refresh token has expired");
  }

  const newRefreshToken = generateRefreshToken();
  const newTokenHash = hashRefreshToken(newRefreshToken);

  await prisma.$transaction(async (tx) => {
    const revoked = await tx.refreshToken.updateMany({
      where: { id: storedToken.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    if (revoked.count === 0) {
      throw new UnauthorizedError("Refresh token has already been used");
    }

    await tx.refreshToken.create({
      data: {
        tokenHash: newTokenHash,
        userId: storedToken.user.id,
        expiresAt: getRefreshTokenExpiresAt(),
      },
    });
  });

  const accessToken = signAccessToken({
    sub: storedToken.user.id,
    email: storedToken.user.email,
  });

  return {
    user: storedToken.user,
    accessToken,
    expiresIn: env.JWT_ACCESS_TTL_SECONDS,
    refreshToken: newRefreshToken,
  };
}

export async function logoutSession(
  rawRefreshToken: string | undefined
): Promise<void> {
  if (!rawRefreshToken) {
    return;
  }

  const tokenHash = hashRefreshToken(rawRefreshToken);

  await prisma.refreshToken.updateMany({
    where: { tokenHash, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function getCurrentUser(userId: string): Promise<PublicUser> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: publicUserSelect,
  });

  if (!user) {
    throw new NotFoundError("User not found");
  }

  return user;
}