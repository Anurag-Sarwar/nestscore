export type CriterionDirection = "BENEFIT" | "COST";

export type RankingStrategyName = "topsis" | "weighted_sum";

export interface RankingCriterion {
  id: string;
  name: string;
  weight: number;
  direction: CriterionDirection;
}

export interface PropertyMetricVector {
  propertyId: string;
  title: string;
  values: Record<string, number>;
}

export interface CriterionBreakdown {
  criterionId: string;
  criterionName: string;
  rawValue: number;
  normalizedValue: number;
  weightedScore: number;
}

export interface RankedProperty {
  propertyId: string;
  title: string;
  rank: number;
  score: number;
  strategy: RankingStrategyName;
  breakdown: CriterionBreakdown[];
}

export interface IRankingStrategy {
  readonly name: RankingStrategyName;
  rank(
    properties: PropertyMetricVector[],
    criteria: RankingCriterion[]
  ): RankedProperty[];
}