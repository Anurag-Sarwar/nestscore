import { z } from "zod";

function hasUniqueCriteriaIds(items: { criteriaId: string }[]): boolean {
  const uniqueIds = new Set(items.map((item) => item.criteriaId));
  return uniqueIds.size === items.length;
}

export const updateCriteriaWeightsSchema = z.object({
  weights: z
    .array(
      z.object({
        criteriaId: z.uuid("Invalid criteria ID"),
        weight: z
          .number()
          .int("Weight must be a whole number")
          .min(1, "Weight must be at least 1")
          .max(5, "Weight must be at most 5"),
      })
    )
    .min(1, "Provide at least one criterion weight")
    .max(20, "Cannot update more than 20 criteria at once")
    .refine(hasUniqueCriteriaIds, {
      message: "Duplicate criteriaId values are not allowed",
    }),
});

export const upsertPropertyScoresSchema = z.object({
  scores: z
    .array(
      z.object({
        criteriaId: z.uuid("Invalid criteria ID"),
        score: z
          .number()
          .int("Score must be a whole number")
          .min(1, "Score must be between 1 and 5")
          .max(5, "Score must be between 1 and 5"),
        comment: z.string().trim().max(500).nullable().optional(),
      })
    )
    .min(1, "Provide at least one score")
    .max(20, "Cannot submit more than 20 scores at once")
    .refine(hasUniqueCriteriaIds, {
      message: "Duplicate criteriaId values are not allowed",
    }),
});

export type UpdateCriteriaWeightsInput = z.infer<
  typeof updateCriteriaWeightsSchema
>;
export type UpsertPropertyScoresInput = z.infer<
  typeof upsertPropertyScoresSchema
>;