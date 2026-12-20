import { apiRequest } from "./api";

export type CommuteMode = "DRIVING" | "WALKING" | "CYCLING";

export interface CommuteLeg {
  destinationId: string;
  label: string;
  mode: CommuteMode;
  durationMin: number;
  distanceKm: number;
  cacheHit: boolean;
}

export interface PropertyCommuteRow {
  propertyId: string;
  title: string;
  averageDurationMin: number | null;
  commutes: CommuteLeg[];
}

export interface CommuteMatrixData {
  rows: PropertyCommuteRow[];
  cacheStats: { totalPairs: number; cacheHits: number; cacheMisses: number };
}

function normalizeLeg(raw: Record<string, unknown>, idx: number): CommuteLeg {
  return {
    destinationId: String(raw.destinationId ?? raw.id ?? idx),
    label: String(raw.destinationLabel ?? raw.label ?? "Destination"),
    mode: (raw.mode as CommuteMode) ?? "DRIVING",
    durationMin: Number(raw.durationMin ?? raw.durationMinutes ?? 0),
    distanceKm: Number(raw.distanceKm ?? 0),
    cacheHit: Boolean(raw.cacheHit ?? raw.cached ?? raw.fromCache ?? false),
  };
}

export async function fetchCommuteMatrix(groupId: string): Promise<CommuteMatrixData> {
  const data = await apiRequest<Record<string, unknown>>(
    `/api/v1/groups/${groupId}/commutes/matrix`
  );
  const rawRows = (data.matrix ?? data.properties ?? data.rows ?? []) as Record<string, unknown>[];
  const stats = (data.cacheStats ?? {}) as Record<string, unknown>;

  return {
    rows: Array.isArray(rawRows)
      ? rawRows.map((row, i) => {
          const legs = (row.commutes ?? row.legs ?? row.destinations ?? []) as Record<string, unknown>[];
          const avg = row.averageDurationMin ?? row.avgDurationMin;
          return {
            propertyId: String(row.propertyId ?? row.id ?? i),
            title: String(row.propertyTitle ?? row.title ?? "Untitled Flat"),
            averageDurationMin: avg != null ? Number(avg) : null,
            commutes: Array.isArray(legs) ? legs.map(normalizeLeg) : [],
          };
        })
      : [],
    cacheStats: {
      totalPairs: Number(stats.totalPairs ?? 0),
      cacheHits: Number(stats.cacheHits ?? 0),
      cacheMisses: Number(stats.cacheMisses ?? 0),
    },
  };
}