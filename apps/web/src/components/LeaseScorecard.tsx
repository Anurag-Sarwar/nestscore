import type { ClauseSeverity, LeaseDocumentItem } from "../lib/leases";

const SEVERITY_STYLES: Record<ClauseSeverity, string> = {
  HIGH: "bg-rose-100 text-rose-800 border-rose-200",
  MEDIUM: "bg-amber-100 text-amber-800 border-amber-200",
  LOW: "bg-sky-100 text-sky-800 border-sky-200",
};

function riskBadgeStyle(score: number): string {
  if (score >= 65) return "bg-rose-100 text-rose-800";
  if (score >= 35) return "bg-amber-100 text-amber-800";
  return "bg-emerald-100 text-emerald-800";
}

interface LeaseScorecardProps {
  lease: LeaseDocumentItem;
  deleting?: boolean;
  onDelete?: (documentId: string) => void;
}

export function LeaseScorecard({ lease, deleting, onDelete }: LeaseScorecardProps) {
  const score = lease.riskScore ?? 0;
  const clauses = lease.clauses ?? [];
  const chunks = lease.chunks ?? [];

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="font-bold text-slate-900">{lease.fileName}</h4>
          <p className="text-xs text-slate-500">
            Status: {lease.status} · {clauses.length} flagged clauses · {chunks.length} RAG chunks
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`rounded-full px-3 py-1 text-xs font-extrabold ${riskBadgeStyle(score)}`}>
            Risk {score}/100
          </span>
          {onDelete && (
            <button
              type="button"
              disabled={deleting}
              onClick={() => onDelete(lease.id)}
              className="rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
            >
              {deleting ? "Deleting..." : "Delete"}
            </button>
          )}
        </div>
      </div>

      {lease.summary && <p className="text-sm text-slate-700 leading-relaxed">{lease.summary}</p>}

      {clauses.length > 0 && (
        <ul className="space-y-2.5">
          {clauses.map((c) => (
            <li key={c.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${SEVERITY_STYLES[c.severity]}`}>
                  {c.severity}
                </span>
                <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  {c.category}
                </span>
                <span className="text-sm font-semibold text-slate-900">{c.title}</span>
              </div>
              <blockquote className="border-l-2 border-indigo-300 pl-3 text-xs italic text-slate-600">
                "{c.excerpt}"
              </blockquote>
              <p className="text-xs text-slate-700">{c.explanation}</p>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}