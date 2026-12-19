import { BadRequestError } from "../../utils/AppError";
import type { IRankingStrategy, RankingStrategyName } from "./ranking.types";
import { TopsisStrategy } from "./topsis.strategy";
import { WeightedSumStrategy } from "./weightedSum.strategy";

export class RankingStrategyFactory {
  private static readonly strategies: Record<
    RankingStrategyName,
    IRankingStrategy
  > = {
    topsis: new TopsisStrategy(),
    weighted_sum: new WeightedSumStrategy(),
  };

  public static getStrategy(
    name: RankingStrategyName = "topsis"
  ): IRankingStrategy {
    const strategy = this.strategies[name];
    if (!strategy) {
      throw new BadRequestError(`Unsupported ranking strategy: ${String(name)}`);
    }
    return strategy;
  }
}