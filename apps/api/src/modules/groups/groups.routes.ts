import { Router } from "express";
import { requireAuth } from "../../middleware/requireAuth";
import { requireGroupRole } from "../../middleware/requireGroupRole";
import { ForbiddenError, UnauthorizedError } from "../../utils/AppError";
import {
  createGroupSchema,
  joinGroupSchema,
  updateGroupSchema,
} from "./groups.schema";
import {
  createGroup,
  deleteGroup,
  getGroupById,
  joinGroupByInviteCode,
  listUserGroups,
  updateGroup,
} from "./groups.service";
import { updateCriteriaWeightsSchema } from "../properties/scores.schema";
import { updateCriteriaWeights } from "../properties/scores.service";

export const groupsRouter = Router();

groupsRouter.use(requireAuth);

groupsRouter.post("/", async (req, res, next) => {
  try {
    if (!req.user) {
      throw new UnauthorizedError("Authentication required");
    }
    const input = createGroupSchema.parse(req.body);
    const group = await createGroup(req.user.id, input);
    res.status(201).json({ group });
  } catch (err) {
    next(err);
  }
});

groupsRouter.get("/", async (req, res, next) => {
  try {
    if (!req.user) {
      throw new UnauthorizedError("Authentication required");
    }
    const groups = await listUserGroups(req.user.id);
    res.status(200).json({ groups });
  } catch (err) {
    next(err);
  }
});

groupsRouter.post("/join", async (req, res, next) => {
  try {
    if (!req.user) {
      throw new UnauthorizedError("Authentication required");
    }
    const input = joinGroupSchema.parse(req.body);
    const group = await joinGroupByInviteCode(req.user.id, input);
    res.status(200).json({ group });
  } catch (err) {
    next(err);
  }
});

groupsRouter.get("/:groupId", requireGroupRole(), async (req, res, next) => {
  try {
    if (!req.groupMembership) {
      throw new ForbiddenError("Group membership required");
    }
    const group = await getGroupById(req.groupMembership.groupId);
    res.status(200).json({ group });
  } catch (err) {
    next(err);
  }
});

groupsRouter.patch(
  "/:groupId",
  requireGroupRole(["OWNER"]),
  async (req, res, next) => {
    try {
      if (!req.groupMembership) {
        throw new ForbiddenError("Group membership required");
      }
      const input = updateGroupSchema.parse(req.body);
      const group = await updateGroup(req.groupMembership.groupId, input);
      res.status(200).json({ group });
    } catch (err) {
      next(err);
    }
  }
);

groupsRouter.delete(
  "/:groupId",
  requireGroupRole(["OWNER"]),
  async (req, res, next) => {
    try {
      if (!req.groupMembership) {
        throw new ForbiddenError("Group membership required");
      }
      await deleteGroup(req.groupMembership.groupId);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }
);

groupsRouter.patch(
  "/:groupId/criteria/weights",
  requireGroupRole(),
  async (req, res, next) => {
    try {
      if (!req.groupMembership) {
        throw new ForbiddenError("Group membership required");
      }
      const input = updateCriteriaWeightsSchema.parse(req.body);
      const criteria = await updateCriteriaWeights(
        req.groupMembership.groupId,
        input
      );
      res.status(200).json({ criteria });
    } catch (err) {
      next(err);
    }
  }
);