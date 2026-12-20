import { useEffect, useState } from "react";
import { ApiError } from "../lib/api";
import type { PropertyItem } from "../lib/groups";
import {
  deletePropertyLease,
  getPropertyLease,
  listPropertyLeases,
  type LeaseDocumentItem,
} from "../lib/leases";
import { LeaseAnalyzeForm } from "./LeaseAnalyzeForm";
import { LeaseScorecard } from "./LeaseScorecard";

interface LeasesPanelProps {
  groupId: string;
  properties: PropertyItem[];
}

export function LeasesPanel({ groupId, properties }: LeasesPanelProps) {
  const defaultFlat = properties.find((p) => p.title.includes("Ballygunge")) ?? properties[0];
  const [propertyId, setPropertyId] = useState(defaultFlat?.id ?? "");
  const [leases, setLeases] = useState<LeaseDocumentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    if (!propertyId) { setLeases([]); setLoading(false); return; }
    let active = true;
    setLoading(true);
    setError(null);
    listPropertyLeases(groupId, propertyId)
      .then((items) =>
        Promise.all(
          items.map((item) =>
            item.clauses ? Promise.resolve(item) : getPropertyLease(groupId, propertyId, item.id)
          )
        )
      )
      .then((detailed) => { if (active) setLeases(detailed); })
      .catch((err) => {
        if (active) setError(err instanceof ApiError ? err.message : "Failed to load leases.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [groupId, propertyId, refreshTick]);

  async function handleDelete(documentId: string) {
    setDeletingId(documentId);
    setError(null);
    try {
      await deletePropertyLease(groupId, propertyId, documentId);
      setLeases((prev) => prev.filter((item) => item.id !== documentId));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to delete lease.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-slate-900">AI Lease Red-Flag Analyzer</h3>
          <p className="text-xs text-slate-500">Gemini analysis + deterministic fallback &amp; RAG chunking.</p>
        </div>
        {properties.length > 0 && (
          <select
            value={propertyId}
            onChange={(e) => setPropertyId(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
          >
            {properties.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
          </select>
        )}
      </div>

      {propertyId && (
        <LeaseAnalyzeForm
          groupId={groupId}
          propertyId={propertyId}
          onAnalyzed={() => setRefreshTick((n) => n + 1)}
        />
      )}

      {error && <p className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-sm text-rose-700">{error}</p>}

      {loading ? (
        <p className="text-sm text-slate-500 animate-pulse">Loading analyzed leases...</p>
      ) : leases.length === 0 ? (
        <p className="text-sm text-slate-600">No leases analyzed for this flat yet. Paste lease text above to run AI review.</p>
      ) : (
        <div className="space-y-4">
          {leases.map((lease) => (
            <LeaseScorecard
              key={lease.id}
              lease={lease}
              deleting={deletingId === lease.id}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}
    </section>
  );
}