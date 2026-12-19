import type { RequestHandler } from "express";
import { prisma } from "../config/prisma";
import type { GroupRole } from "../generated/prisma/client";
import {
  BadRequestError,
  ForbiddenError,
  UnauthorizedError,
} from "../utils/AppError";

declare global {
  namespace Express {
    interface Request {
      groupMembership?: {
        groupId: string;
        role: GroupRole;
      };
    }
  }
}

export function requireGroupRole(
  allowedRoles: GroupRole[] = [],
  paramName = "groupId"
): RequestHandler {
  return async (req, _res, next) => {
    try {
      if (!req.user) {
        throw new UnauthorizedError("Authentication required");
      }

      const rawGroupId = req.params[paramName];
      const groupId = typeof rawGroupId === "string" ? rawGroupId : "";
      if (!groupId) {
        throw new BadRequestError(`Missing route parameter: ${paramName}`);
      }

      const membership = await prisma.groupMember.findUnique({
        where: {
          groupId_userId: {
            groupId,
            userId: req.user.id,
          },
        },
        select: {
          groupId: true,
          role: true,
        },
      });

      if (!membership) {
        throw new ForbiddenError("You are not a member of this search group");
      }

      if (allowedRoles.length > 0 && !allowedRoles.includes(membership.role)) {
        throw new ForbiddenError(
          "You do not have permission to perform this action in this group"
        );
      }

      req.groupMembership = membership;
      next();
    } catch (err) {
      next(err);
    }
  };
}