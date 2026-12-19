import { prisma } from "../../config/prisma";
import { RankingStrategyFactory } from "./ranking.factory";
import type {
  PropertyMetricVector,
  RankedProperty,
  RankingCriterion,
  RankingStrategyName,
} from "./ranking.types";

const NEUTRAL_RATING = 3;

function isRentCriterion(name: string): boolean {
  return name.toLowerCase().includes("rent");
}

export interface GroupRankingResult {
  groupId: string;
  strategy: RankingStrategyName;
  criteria: RankingCriterion[];
  rankings: RankedProperty[];
}

export async function rankGroupProperties(
  groupId: string,
  strategyName: RankingStrategyName = "topsis"
): Promise<GroupRankingResult> {
  const [dbCriteria, properties] = await Promise.all([
    prisma.criteria.findMany({
      where: { groupId },
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, weight: true },
    }),
    prisma.property.findMany({
      where: { groupId, status: { not: "REJECTED" } },
      select: {
        id: true,
        title: true,
        rent: true,
        scores: { select: { criteriaId: true, score: true } },
      },
    }),
  ]);

  const criteria: RankingCriterion[] = dbCriteria.map((c) => ({
    id: c.id,
    name: c.name,
    weight: c.weight,
    direction: isRentCriterion(c.name) ? "COST" : "BENEFIT",
  }));

  const vectors: PropertyMetricVector[] = properties.map((prop) => {
    const scoreTotals = new Map<string, { sum: number; count: number }>();

    for (const s of prop.scores) {
      const entry = scoreTotals.get(s.criteriaId) ?? { sum: 0, count: 0 };
      entry.sum += s.score;
      entry.count += 1;
      scoreTotals.set(s.criteriaId, entry);
    }

    const values: Record<string, number> = {};
    for (const c of criteria) {
      if (isRentCriterion(c.name)) {
        values[c.id] = prop.rent;
      } else {
        const stats = scoreTotals.get(c.id);
        values[c.id] = stats ? stats.sum / stats.count : NEUTRAL_RATING;
      }
    }

    return { propertyId: prop.id, title: prop.title, values };
  });

  const strategy = RankingStrategyFactory.getStrategy(strategyName);
  const rankings = strategy.rank(vectors, criteria);

  return { groupId, strategy: strategy.name, criteria, rankings };
}