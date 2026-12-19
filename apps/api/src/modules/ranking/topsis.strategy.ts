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

export class TopsisStrategy implements IRankingStrategy {
  public readonly name = "topsis" as const;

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

    const norms = criteria.map((c) =>
      Math.sqrt(
        properties.reduce((sum, p) => {
          const val = p.values[c.id] ?? 0;
          return sum + val * val;
        }, 0)
      )
    );

    const weightedMatrix = properties.map((p) =>
      criteria.map((c, j) => {
        const raw = p.values[c.id] ?? 0;
        const norm = norms[j] ?? 0;
        const normalized = norm > 0 ? raw / norm : 0;
        return { raw, normalized, weighted: normalized * (weights[j] ?? 0) };
      })
    );

    const idealBest = criteria.map((c, j) => {
      const col = weightedMatrix.map((row) => row[j]?.weighted ?? 0);
      return c.direction === "COST" ? Math.min(...col) : Math.max(...col);
    });

    const idealWorst = criteria.map((c, j) => {
      const col = weightedMatrix.map((row) => row[j]?.weighted ?? 0);
      return c.direction === "COST" ? Math.max(...col) : Math.min(...col);
    });

    const scored = properties.map((p, i) => {
      const row = weightedMatrix[i] ?? [];
      let sumBestSq = 0;
      let sumWorstSq = 0;

      const breakdown: CriterionBreakdown[] = criteria.map((c, j) => {
        const cell = row[j] ?? { raw: 0, normalized: 0, weighted: 0 };
        sumBestSq += (cell.weighted - (idealBest[j] ?? 0)) ** 2;
        sumWorstSq += (cell.weighted - (idealWorst[j] ?? 0)) ** 2;

        return {
          criterionId: c.id,
          criterionName: c.name,
          rawValue: cell.raw,
          normalizedValue: round(cell.normalized, 4),
          weightedScore: round(cell.weighted, 4),
        };
      });

      const dBest = Math.sqrt(sumBestSq);
      const dWorst = Math.sqrt(sumWorstSq);
      const denom = dBest + dWorst;

      let closeness = 0;
      if (criteria.length > 0 && totalWeight > 0) {
        closeness =
          denom > 0 ? dWorst / denom : properties.length === 1 ? 1 : 0.5;
      }

      return {
        propertyId: p.propertyId,
        title: p.title,
        rank: 1,
        score: round(closeness * 100, 2),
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