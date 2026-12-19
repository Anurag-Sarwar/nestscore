import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/requireAuth";
import { requireGroupRole } from "../../middleware/requireGroupRole";
import { ForbiddenError } from "../../utils/AppError";
import { createDestinationSchema } from "./commutes.schema";
import {
  createDestination,
  deleteDestination,
  getGroupCommuteMatrix,
  listDestinations,
} from "./commutes.service";

const destinationIdParamSchema = z.object({
  destinationId: z.string().uuid("Invalid destination ID"),
});

export const commutesRouter = Router({ mergeParams: true });

commutesRouter.use(requireAuth);

commutesRouter.get("/", requireGroupRole(), async (req, res, next) => {
  try {
    if (!req.groupMembership) {
      throw new ForbiddenError("Group membership required");
    }

    const destinations = await listDestinations(req.groupMembership.groupId);
    res.status(200).json({ destinations });
  } catch (err) {
    next(err);
  }
});

commutesRouter.post("/", requireGroupRole(), async (req, res, next) => {
  try {
    if (!req.user || !req.groupMembership) {
      throw new ForbiddenError("Group membership required");
    }

    const input = createDestinationSchema.parse(req.body);
    const destination = await createDestination(
      req.groupMembership.groupId,
      req.user.id,
      input
    );

    res.status(201).json({ destination });
  } catch (err) {
    next(err);
  }
});

commutesRouter.get("/matrix", requireGroupRole(), async (req, res, next) => {
  try {
    if (!req.groupMembership) {
      throw new ForbiddenError("Group membership required");
    }

    const result = await getGroupCommuteMatrix(req.groupMembership.groupId);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});

commutesRouter.delete(
  "/:destinationId",
  requireGroupRole(),
  async (req, res, next) => {
    try {
      if (!req.user || !req.groupMembership) {
        throw new ForbiddenError("Group membership required");
      }

      const { destinationId } = destinationIdParamSchema.parse(req.params);
      await deleteDestination(
        req.groupMembership.groupId,
        destinationId,
        req.user.id,
        req.groupMembership.role
      );

      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }
);