import { RankingStrategyFactory } from "../src/modules/ranking/ranking.factory";
import type {
  PropertyMetricVector,
  RankingCriterion,
} from "../src/modules/ranking/ranking.types";
import { BadRequestError } from "../src/utils/AppError";

const criteria: RankingCriterion[] = [
  { id: "rent", name: "Monthly Rent", weight: 5, direction: "COST" },
  { id: "sunlight", name: "Sunlight", weight: 5, direction: "BENEFIT" },
];

describe("Ranking Engine (TOPSIS, Weighted Sum, Factory)", () => {
  it("ranks cheaper, brighter flats higher using TOPSIS (cost vs. benefit)", () => {
    const strategy = RankingStrategyFactory.getStrategy("topsis");
    const flats: PropertyMetricVector[] = [
      { propertyId: "p-bad", title: "Pricey Dim Flat", values: { rent: 35000, sunlight: 1 } },
      { propertyId: "p-best", title: "Budget Sunny Flat", values: { rent: 18000, sunlight: 5 } },
      { propertyId: "p-mid", title: "Balanced Flat", values: { rent: 24000, sunlight: 3 } },
    ];

    const ranked = strategy.rank(flats, criteria);

    expect(ranked.map((r) => r.propertyId)).toEqual(["p-best", "p-mid", "p-bad"]);
    expect(ranked[0]).toMatchObject({ rank: 1, score: 100, strategy: "topsis" });
    expect(ranked[2]).toMatchObject({ rank: 3, score: 0 });
  });

  it("handles empty list and single-property edge cases without NaN", () => {
    const topsis = RankingStrategyFactory.getStrategy("topsis");
    const wsm = RankingStrategyFactory.getStrategy("weighted_sum");
    const single: PropertyMetricVector[] = [
      { propertyId: "p-only", title: "Solo Flat", values: { rent: 20000, sunlight: 4 } },
    ];

    expect(topsis.rank([], criteria)).toEqual([]);
    expect(topsis.rank(single, criteria)[0]).toMatchObject({ rank: 1, score: 100 });
    expect(wsm.rank(single, criteria)[0]).toMatchObject({ rank: 1, score: 100 });
  });

  it("handles tied flats and zero-variance columns fairly (no division by zero)", () => {
    const topsis = RankingStrategyFactory.getStrategy("topsis");
    const tiedFlats: PropertyMetricVector[] = [
      { propertyId: "p-b", title: "Flat B", values: { rent: 22000, sunlight: 4 } },
      { propertyId: "p-a", title: "Flat A", values: { rent: 22000, sunlight: 4 } },
    ];

    const ranked = topsis.rank(tiedFlats, criteria);

    expect(ranked[0]).toMatchObject({ title: "Flat A", rank: 1, score: 50 });
    expect(ranked[1]).toMatchObject({ title: "Flat B", rank: 1, score: 50 });
  });

  it("swaps to WeightedSumStrategy and rejects unsupported strategy names", () => {
    const wsm = RankingStrategyFactory.getStrategy("weighted_sum");
    const flats: PropertyMetricVector[] = [
      { propertyId: "p1", title: "Cheap Bright", values: { rent: 15000, sunlight: 5 } },
      { propertyId: "p2", title: "Expensive Dark", values: { rent: 30000, sunlight: 1 } },
    ];

    const ranked = wsm.rank(flats, criteria);

    expect(ranked[0]).toMatchObject({ propertyId: "p1", rank: 1, score: 100, strategy: "weighted_sum" });
    expect(ranked[1]).toMatchObject({ propertyId: "p2", rank: 2, score: 0 });
    expect(() =>
      RankingStrategyFactory.getStrategy("invalid" as never)
    ).toThrow(BadRequestError);
  });
});