import { Router } from "express";
import { requireAuth } from "../../middleware/requireAuth";
import { requireGroupRole } from "../../middleware/requireGroupRole";
import {
  BadRequestError,
  ForbiddenError,
  UnauthorizedError,
} from "../../utils/AppError";
import {
  createPropertySchema,
  listPropertiesQuerySchema,
  updatePropertySchema,
} from "./properties.schema";
import {
  createProperty,
  deleteProperty,
  getPropertyById,
  listProperties,
  updateProperty,
} from "./properties.service";
import { upsertPropertyScoresSchema } from "./scores.schema";
import { upsertPropertyScores } from "./scores.service";

export const propertiesRouter = Router({ mergeParams: true });

propertiesRouter.use(requireAuth);

function readPropertyId(raw: unknown): string {
  if (typeof raw !== "string" || !raw) {
    throw new BadRequestError("Missing route parameter: propertyId");
  }
  return raw;
}

propertiesRouter.post("/", requireGroupRole(), async (req, res, next) => {
  try {
    if (!req.user) throw new UnauthorizedError("Authentication required");
    if (!req.groupMembership) throw new ForbiddenError("Group membership required");

    const input = createPropertySchema.parse(req.body);
    const property = await createProperty(
      req.groupMembership.groupId,
      req.user.id,
      input
    );
    res.status(201).json({ property });
  } catch (err) {
    next(err);
  }
});

propertiesRouter.get("/", requireGroupRole(), async (req, res, next) => {
  try {
    if (!req.groupMembership) throw new ForbiddenError("Group membership required");

    const query = listPropertiesQuerySchema.parse(req.query);
    const result = await listProperties(req.groupMembership.groupId, query);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});

propertiesRouter.get("/:propertyId", requireGroupRole(), async (req, res, next) => {
  try {
    if (!req.groupMembership) throw new ForbiddenError("Group membership required");

    const propertyId = readPropertyId(req.params.propertyId);
    const property = await getPropertyById(req.groupMembership.groupId, propertyId);
    res.status(200).json({ property });
  } catch (err) {
    next(err);
  }
});

propertiesRouter.patch("/:propertyId", requireGroupRole(), async (req, res, next) => {
  try {
    if (!req.groupMembership) throw new ForbiddenError("Group membership required");

    const propertyId = readPropertyId(req.params.propertyId);
    const input = updatePropertySchema.parse(req.body);
    const property = await updateProperty(
      req.groupMembership.groupId,
      propertyId,
      input
    );
    res.status(200).json({ property });
  } catch (err) {
    next(err);
  }
});

propertiesRouter.delete(
  "/:propertyId",
  requireGroupRole(["OWNER"]),
  async (req, res, next) => {
    try {
      if (!req.groupMembership) throw new ForbiddenError("Group membership required");

      const propertyId = readPropertyId(req.params.propertyId);
      await deleteProperty(req.groupMembership.groupId, propertyId);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }
);

propertiesRouter.put(
  "/:propertyId/scores",
  requireGroupRole(),
  async (req, res, next) => {
    try {
      if (!req.user) throw new UnauthorizedError("Authentication required");
      if (!req.groupMembership) {
        throw new ForbiddenError("Group membership required");
      }

      const propertyId = readPropertyId(req.params.propertyId);
      const input = upsertPropertyScoresSchema.parse(req.body);
      const scores = await upsertPropertyScores(
        req.groupMembership.groupId,
        propertyId,
        req.user.id,
        input
      );
      res.status(200).json({ scores });
    } catch (err) {
      next(err);
    }
  }
);