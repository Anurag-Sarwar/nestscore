import { apiRequest } from "./api";

export type RankingStrategy = "topsis" | "weighted_sum";

export interface RankedPropertyItem {
  propertyId: string;
  rank: number;
  title: string;
  address: string;
  rent: number | null;
  score: number;
}

export interface RankingResponse {
  strategy: string;
  rankings: RankedPropertyItem[];
}

function normalizeRankedItem(raw: Record<string, unknown>, index: number): RankedPropertyItem {
  const prop = (
    raw.property && typeof raw.property === "object" ? raw.property : raw
  ) as Record<string, unknown>;
  const rawScore = Number(raw.score ?? raw.finalScore ?? raw.totalScore ?? 0);
  const scaled = rawScore > 0 && rawScore <= 1 ? rawScore * 100 : rawScore;
  const rentValue = prop.rent ?? raw.rent;

  return {
    propertyId: String(raw.propertyId ?? prop.id ?? index),
    rank: Number(raw.rank ?? index + 1),
    title: String(raw.title ?? raw.propertyTitle ?? prop.title ?? "Untitled Flat"),
    address: String(raw.address ?? prop.address ?? ""),
    rent: rentValue != null ? Number(rentValue) : null,
    score: Number.isFinite(scaled) ? Math.round(scaled * 10) / 10 : 0,
  };
}

export async function fetchGroupRankings(
  groupId: string,
  strategy: RankingStrategy
): Promise<RankingResponse> {
  const params = new URLSearchParams({ strategy });
  const data = await apiRequest<Record<string, unknown>>(
    `/api/v1/groups/${groupId}/rankings?${params.toString()}`
  );
  const rawList = data.rankings ?? data.results ?? data.items ?? data.properties ?? [];
  return {
    strategy: String(data.strategy ?? strategy),
    rankings: Array.isArray(rawList)
      ? (rawList as Record<string, unknown>[]).map(normalizeRankedItem)
      : [],
  };
}