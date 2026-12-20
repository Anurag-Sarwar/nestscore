import { useEffect, useState } from "react";
import { ApiError } from "../lib/api";
import {
  fetchGroupRankings,
  type RankedPropertyItem,
  type RankingStrategy,
} from "../lib/rankings";

interface RankingsPanelProps {
  groupId: string;
}

const STRATEGIES: { id: RankingStrategy; label: string }[] = [
  { id: "topsis", label: "TOPSIS (Ideal Distance)" },
  { id: "weighted_sum", label: "Weighted Sum" },
];

export function RankingsPanel({ groupId }: RankingsPanelProps) {
  const [strategy, setStrategy] = useState<RankingStrategy>("topsis");
  const [rankings, setRankings] = useState<RankedPropertyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetchGroupRankings(groupId, strategy)
      .then((res) => { if (active) setRankings(res.rankings); })
      .catch((err) => {
        if (active) setError(err instanceof ApiError ? err.message : "Failed to load rankings.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [groupId, strategy]);

  return (
    <section className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-slate-900">Objective Flat Rankings</h3>
          <p className="text-xs text-slate-500">Compare flats objectively using group weights &amp; roommate scores.</p>
        </div>
        <div className="inline-flex rounded-lg bg-slate-100 p-1">
          {STRATEGIES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStrategy(s.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                strategy === s.id ? "bg-white text-indigo-600 shadow-sm" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-sm text-rose-700">{error}</p>}

      {loading ? (
        <p className="text-sm text-slate-500 animate-pulse">Computing {strategy.toUpperCase()} scores...</p>
      ) : rankings.length === 0 ? (
        <p className="text-sm text-slate-600">No scores available yet. Rate flats to generate rankings.</p>
      ) : (
        <ol className="space-y-3">
          {rankings.map((item) => {
            const pct = Math.min(100, Math.max(0, item.score));
            return (
              <li key={item.propertyId} className="rounded-xl border border-slate-200 p-4 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className={`shrink-0 flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                      item.rank === 1 ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-700"
                    }`}>
                      #{item.rank}
                    </span>
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 truncate">{item.title}</p>
                      {item.rent != null && (
                        <p className="text-xs text-slate-500">₹{item.rent.toLocaleString("en-IN")}/month</p>
                      )}
                    </div>
                  </div>
                  <span className="shrink-0 text-sm font-extrabold text-indigo-600">{item.score.toFixed(1)} / 100</span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full rounded-full bg-indigo-600 transition-all" style={{ width: `${pct}%` }} />
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}