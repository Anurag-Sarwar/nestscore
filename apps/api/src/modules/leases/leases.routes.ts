import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/requireAuth";
import { requireGroupRole } from "../../middleware/requireGroupRole";
import { ForbiddenError } from "../../utils/AppError";
import { analyzeLeaseTextSchema } from "./lease.schema";
import {
  analyzeAndSavePropertyLease,
  deletePropertyLease,
  getPropertyLeaseById,
  listPropertyLeases,
} from "./leases.service";

const propertyIdParamSchema = z.object({
  propertyId: z.string().uuid("Invalid property ID"),
});

const leaseDocumentParamSchema = z.object({
  propertyId: z.string().uuid("Invalid property ID"),
  documentId: z.string().uuid("Invalid document ID"),
});

export const leasesRouter = Router({ mergeParams: true });

leasesRouter.use(requireAuth);

leasesRouter.get("/", requireGroupRole(), async (req, res, next) => {
  try {
    if (!req.groupMembership) {
      throw new ForbiddenError("Group membership required");
    }

    const { propertyId } = propertyIdParamSchema.parse(req.params);
    const leases = await listPropertyLeases(
      req.groupMembership.groupId,
      propertyId
    );

    res.status(200).json({ leases });
  } catch (err) {
    next(err);
  }
});

leasesRouter.post("/analyze", requireGroupRole(), async (req, res, next) => {
  try {
    if (!req.user || !req.groupMembership) {
      throw new ForbiddenError("Group membership required");
    }

    const { propertyId } = propertyIdParamSchema.parse(req.params);
    const input = analyzeLeaseTextSchema.parse(req.body);

    const result = await analyzeAndSavePropertyLease(
      req.groupMembership.groupId,
      propertyId,
      req.user.id,
      input
    );

    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

leasesRouter.get("/:documentId", requireGroupRole(), async (req, res, next) => {
  try {
    if (!req.groupMembership) {
      throw new ForbiddenError("Group membership required");
    }

    const { propertyId, documentId } = leaseDocumentParamSchema.parse(
      req.params
    );
    const document = await getPropertyLeaseById(
      req.groupMembership.groupId,
      propertyId,
      documentId
    );

    res.status(200).json({ document });
  } catch (err) {
    next(err);
  }
});

leasesRouter.delete(
  "/:documentId",
  requireGroupRole(),
  async (req, res, next) => {
    try {
      if (!req.user || !req.groupMembership) {
        throw new ForbiddenError("Group membership required");
      }

      const { propertyId, documentId } = leaseDocumentParamSchema.parse(
        req.params
      );
      await deletePropertyLease(
        req.groupMembership.groupId,
        propertyId,
        documentId,
        req.user.id,
        req.groupMembership.role
      );

      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }
);