import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/requireAuth";
import { requireGroupRole } from "../../middleware/requireGroupRole";
import { ForbiddenError } from "../../utils/AppError";
import { rankGroupProperties } from "./ranking.service";

const rankingQuerySchema = z.object({
  strategy: z.enum(["topsis", "weighted_sum"]).default("topsis"),
});

export const rankingRouter = Router({ mergeParams: true });

rankingRouter.use(requireAuth);

rankingRouter.get("/", requireGroupRole(), async (req, res, next) => {
  try {
    if (!req.groupMembership) {
      throw new ForbiddenError("Group membership required");
    }

    const query = rankingQuerySchema.parse(req.query);
    const result = await rankGroupProperties(
      req.groupMembership.groupId,
      query.strategy
    );

    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});