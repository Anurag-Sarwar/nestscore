import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { ApiError } from "../lib/api";
import type { AuthUser } from "../lib/auth";
import {
  fetchCommuteMatrix,
  type CommuteDestinationHeader,
  type CommuteMatrixData,
} from "../lib/commutes";

interface CommutesPanelProps {
  groupId: string;
}

function isDemoAccount(ownerId: string | null, ownerName: string | null, currentUser: AuthUser | null): boolean {
  if (ownerName?.trim().toLowerCase() === "demo") return true;
  if (ownerId && currentUser?.id === ownerId && currentUser.email.toLowerCase() === "demo@nestscore.app") {
    return true;
  }
  return false;
}

function formatDestinationHeading(
  dest: CommuteDestinationHeader,
  currentUser: AuthUser | null
): { title: string; isCurrentUser: boolean } {
  const isDemo = isDemoAccount(dest.ownerId, dest.ownerName, currentUser);
  const isCurrentUser = Boolean(!isDemo && dest.ownerId && currentUser?.id === dest.ownerId);

  if (isDemo || !dest.ownerName) {
    return { title: dest.label, isCurrentUser: false };
  }

  const firstName = dest.ownerName.trim().split(/\s+/)[0];
  if (!firstName) {
    return { title: dest.label, isCurrentUser };
  }

  // Avoid doubling if a user manually typed their own name into the label (e.g. "Rohan's Gym")
  if (dest.label.toLowerCase().startsWith(firstName.toLowerCase())) {
    return { title: dest.label, isCurrentUser };
  }

  const possessive = firstName.toLowerCase().endsWith("s") ? `${firstName}'` : `${firstName}'s`;
  return { title: `${possessive} ${dest.label}`, isCurrentUser };
}

export function CommutesPanel({ groupId }: CommutesPanelProps) {
  const { user } = useAuth();
  const [data, setData] = useState<CommuteMatrixData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetchCommuteMatrix(groupId)
      .then((res) => { if (active) setData(res); })
      .catch((err) => {
        if (active) setError(err instanceof ApiError ? err.message : "Failed to load commutes.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [groupId, refreshTick]);

  const rows = data?.rows ?? [];
  const destinations = data?.destinations ?? [];
  const stats = data?.cacheStats;
  const isWarm = Boolean(stats && stats.totalPairs > 0 && stats.cacheHits === stats.totalPairs);

  return (
    <section className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-slate-900">Roommate Commute Matrix</h3>
          <p className="text-xs text-slate-500">Travel times cached in Upstash Redis (24h TTL).</p>
        </div>
        <div className="flex items-center gap-2">
          {stats && (
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${
              isWarm ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
            }`}>
              Redis: {stats.cacheHits}/{stats.totalPairs} hits ({stats.cacheMisses} misses)
            </span>
          )}
          <button
            type="button"
            disabled={loading}
            onClick={() => setRefreshTick((n) => n + 1)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
          >
            {loading ? "Checking..." : "Refresh Matrix"}
          </button>
        </div>
      </div>

      {error && <p className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-sm text-rose-700">{error}</p>}

      {loading && !data ? (
        <p className="text-sm text-slate-500 animate-pulse">Calculating commute times...</p>
      ) : rows.length === 0 || destinations.length === 0 ? (
        <p className="text-sm text-slate-600">Add properties and roommate destinations to see commutes.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="py-2.5 pr-4">Flat</th>
                {destinations.map((d) => {
                  const { title, isCurrentUser } = formatDestinationHeading(d, user);
                  return (
                    <th key={d.destinationId} className="py-2.5 px-3">
                      {title}{" "}
                      <span className="font-normal text-slate-400">({d.mode})</span>
                      {isCurrentUser && (
                        <span className="ml-1.5 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-600">
                          You
                        </span>
                      )}
                    </th>
                  );
                })}
                <th className="py-2.5 pl-3 text-right">Avg</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((row) => (
                <tr key={row.propertyId}>
                  <td className="py-3 pr-4 font-semibold text-slate-900">{row.title}</td>
                  {destinations.map((dest) => {
                    const leg = row.commutes.find((c) => c.destinationId === dest.destinationId);
                    return (
                      <td key={dest.destinationId} className="py-3 px-3 text-slate-700">
                        {leg ? `${Math.round(leg.durationMin)} min · ${leg.distanceKm.toFixed(1)} km` : "—"}
                      </td>
                    );
                  })}
                  <td className="py-3 pl-3 text-right font-bold text-indigo-600">
                    {row.averageDurationMin != null ? `${Math.round(row.averageDurationMin)} min` : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}