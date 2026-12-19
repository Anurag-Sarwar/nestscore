import { redis } from "../../config/redis";
import { logger } from "../../utils/logger";

export type CommuteMode = "DRIVING" | "WALKING" | "CYCLING";

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface CommuteEstimate {
  distanceKm: number;
  durationMin: number;
  mode: CommuteMode;
  source: "cache" | "ors" | "haversine";
}

interface CachedCommutePayload {
  distanceKm: number;
  durationMin: number;
  mode: CommuteMode;
}

const EARTH_RADIUS_KM = 6371;
const URBAN_DETOUR_FACTOR = 1.3;
const CACHE_TTL_SECONDS = 60 * 60 * 24; // 24 hours

const URBAN_SPEED_KMH: Record<CommuteMode, number> = {
  DRIVING: 22,
  CYCLING: 13,
  WALKING: 4.8,
};

const ORS_PROFILES: Record<CommuteMode, string> = {
  DRIVING: "driving-car",
  WALKING: "foot-walking",
  CYCLING: "cycling-regular",
};

const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;
const round = (value: number, decimals: number): number => {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
};

export function buildCommuteCacheKey(
  origin: Coordinates,
  destination: Coordinates,
  mode: CommuteMode
): string {
  const oLat = origin.latitude.toFixed(4);
  const oLng = origin.longitude.toFixed(4);
  const dLat = destination.latitude.toFixed(4);
  const dLng = destination.longitude.toFixed(4);
  return `commute:v1:${mode}:${oLat},${oLng}:${dLat},${dLng}`;
}

export function calculateHaversineCommute(
  origin: Coordinates,
  destination: Coordinates,
  mode: CommuteMode
): CommuteEstimate {
  const dLat = toRadians(destination.latitude - origin.latitude);
  const dLng = toRadians(destination.longitude - origin.longitude);
  const lat1 = toRadians(origin.latitude);
  const lat2 = toRadians(destination.latitude);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  const roadDistanceKm = round(EARTH_RADIUS_KM * c * URBAN_DETOUR_FACTOR, 2);
  const speedKmh = URBAN_SPEED_KMH[mode];
  const durationMin = Math.max(1, Math.round((roadDistanceKm / speedKmh) * 60));

  return {
    distanceKm: roadDistanceKm,
    durationMin,
    mode,
    source: "haversine",
  };
}

async function fetchOrsCommute(
  origin: Coordinates,
  destination: Coordinates,
  mode: CommuteMode
): Promise<CommuteEstimate | null> {
  const apiKey = process.env.OPENROUTESERVICE_API_KEY;
  const profile = ORS_PROFILES[mode];
  if (!apiKey || !profile) return null;

  try {
    const url = `https://api.openrouteservice.org/v2/directions/${profile}`;
    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        coordinates: [
          [origin.longitude, origin.latitude],
          [destination.longitude, destination.latitude],
        ],
      }),
      signal: AbortSignal.timeout(4000),
    });

    if (!response.ok) return null;

    const data = (await response.json()) as {
      routes?: Array<{ summary?: { distance?: number; duration?: number } }>;
    };
    const summary = data.routes?.[0]?.summary;
    if (
      typeof summary?.distance !== "number" ||
      typeof summary?.duration !== "number"
    ) {
      return null;
    }

    return {
      distanceKm: round(summary.distance / 1000, 2),
      durationMin: Math.max(1, Math.round(summary.duration / 60)),
      mode,
      source: "ors",
    };
  } catch (err) {
    logger.warn({ err, mode }, "OpenRouteService request failed; falling back to Haversine");
    return null;
  }
}

export async function getCommuteEstimate(
  origin: Coordinates,
  destination: Coordinates,
  mode: CommuteMode
): Promise<CommuteEstimate> {
  const cacheKey = buildCommuteCacheKey(origin, destination, mode);

  try {
    const cached = await redis.get(cacheKey);
    if (cached) {
      const parsed = JSON.parse(cached) as CachedCommutePayload;
      return { ...parsed, source: "cache" };
    }
  } catch (err) {
    logger.warn({ err, cacheKey }, "Redis commute cache read failed");
  }

  const fresh =
    (await fetchOrsCommute(origin, destination, mode)) ??
    calculateHaversineCommute(origin, destination, mode);

  try {
    const payload: CachedCommutePayload = {
      distanceKm: fresh.distanceKm,
      durationMin: fresh.durationMin,
      mode: fresh.mode,
    };
    await redis.set(cacheKey, JSON.stringify(payload), "EX", CACHE_TTL_SECONDS);
  } catch (err) {
    logger.warn({ err, cacheKey }, "Redis commute cache write failed");
  }

  return fresh;
}