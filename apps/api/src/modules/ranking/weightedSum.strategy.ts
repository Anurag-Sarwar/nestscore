import type {
  CriterionBreakdown,
  IRankingStrategy,
  PropertyMetricVector,
  RankedProperty,
  RankingCriterion,
} from "./ranking.types";

const round = (value: number, decimals: number): number => {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
};

export class WeightedSumStrategy implements IRankingStrategy {
  public readonly name = "weighted_sum" as const;

  public rank(
    properties: PropertyMetricVector[],
    criteria: RankingCriterion[]
  ): RankedProperty[] {
    if (properties.length === 0) return [];

    const totalWeight = criteria.reduce(
      (sum, c) => sum + Math.max(0, c.weight),
      0
    );
    const weights = criteria.map((c) =>
      totalWeight > 0 ? Math.max(0, c.weight) / totalWeight : 0
    );

    const bounds = criteria.map((c) => {
      const col = properties.map((p) => p.values[c.id] ?? 0);
      return { min: Math.min(...col), max: Math.max(...col) };
    });

    const scored = properties.map((p) => {
      let totalScore = 0;

      const breakdown: CriterionBreakdown[] = criteria.map((c, j) => {
        const raw = p.values[c.id] ?? 0;
        const { min, max } = bounds[j] ?? { min: 0, max: 0 };
        const range = max - min;

        let normalized: number;
        if (range === 0) {
          normalized = properties.length === 1 ? 1 : 0.5;
        } else if (c.direction === "COST") {
          normalized = (max - raw) / range;
        } else {
          normalized = (raw - min) / range;
        }

        const weighted = normalized * (weights[j] ?? 0);
        totalScore += weighted;

        return {
          criterionId: c.id,
          criterionName: c.name,
          rawValue: raw,
          normalizedValue: round(normalized, 4),
          weightedScore: round(weighted, 4),
        };
      });

      return {
        propertyId: p.propertyId,
        title: p.title,
        rank: 1,
        score: round(totalScore * 100, 2),
        strategy: this.name,
        breakdown,
      };
    });

    scored.sort(
      (a, b) => b.score - a.score || a.title.localeCompare(b.title)
    );

    let currentRank = 1;
    return scored.map((item, idx) => {
      if (idx > 0 && item.score < (scored[idx - 1]?.score ?? item.score)) {
        currentRank = idx + 1;
      }
      return { ...item, rank: currentRank };
    });
  }
}