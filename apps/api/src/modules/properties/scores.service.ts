import { prisma } from "../../config/prisma";
import { BadRequestError, NotFoundError } from "../../utils/AppError";
import type {
  UpdateCriteriaWeightsInput,
  UpsertPropertyScoresInput,
} from "./scores.schema";

async function assertCriteriaBelongToGroup(
  groupId: string,
  criteriaIds: string[]
): Promise<void> {
  const found = await prisma.criteria.findMany({
    where: { groupId, id: { in: criteriaIds } },
    select: { id: true },
  });

  if (found.length !== criteriaIds.length) {
    throw new BadRequestError(
      "One or more criteria IDs do not belong to this search group"
    );
  }
}

export async function updateCriteriaWeights(
  groupId: string,
  input: UpdateCriteriaWeightsInput
) {
  await assertCriteriaBelongToGroup(
    groupId,
    input.weights.map((item) => item.criteriaId)
  );

  await prisma.$transaction(
    input.weights.map((item) =>
      prisma.criteria.update({
        where: { id: item.criteriaId },
        data: { weight: item.weight },
      })
    )
  );

  return prisma.criteria.findMany({
    where: { groupId },
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true, weight: true, updatedAt: true },
  });
}

export async function upsertPropertyScores(
  groupId: string,
  propertyId: string,
  userId: string,
  input: UpsertPropertyScoresInput
) {
  const property = await prisma.property.findFirst({
    where: { id: propertyId, groupId },
    select: { id: true },
  });

  if (!property) {
    throw new NotFoundError("Property not found");
  }

  await assertCriteriaBelongToGroup(
    groupId,
    input.scores.map((item) => item.criteriaId)
  );

  return prisma.$transaction(
    input.scores.map((item) =>
      prisma.propertyScore.upsert({
        where: {
          propertyId_criteriaId_userId: {
            propertyId,
            criteriaId: item.criteriaId,
            userId,
          },
        },
        update: {
          score: item.score,
          ...(item.comment !== undefined ? { comment: item.comment } : {}),
        },
        create: {
          propertyId,
          criteriaId: item.criteriaId,
          userId,
          score: item.score,
          comment: item.comment ?? null,
        },
        select: {
          id: true,
          criteriaId: true,
          score: true,
          comment: true,
          updatedAt: true,
          criteria: { select: { name: true, weight: true } },
        },
      })
    )
  );
}