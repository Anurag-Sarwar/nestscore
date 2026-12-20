import { useState, type FormEvent } from "react";
import { ApiError } from "../lib/api";
import { analyzePropertyLease, type LeaseDocumentItem } from "../lib/leases";

const SAMPLE_LEASE =
  "Tenant must pay 6 months security deposit, non-refundable brokerage of 1 month rent, 12-month lock-in period with 15% annual rent escalation, and landlord may enter premises anytime without prior notice.";

interface LeaseAnalyzeFormProps {
  groupId: string;
  propertyId: string;
  onAnalyzed: (lease: LeaseDocumentItem) => void;
}

export function LeaseAnalyzeForm({ groupId, propertyId, onAnalyzed }: LeaseAnalyzeFormProps) {
  const [fileName, setFileName] = useState("rental-agreement.txt");
  const [leaseText, setLeaseText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const created = await analyzePropertyLease(groupId, propertyId, {
        fileName: fileName.trim() || "rental-agreement.txt",
        leaseText: leaseText.trim(),
      });
      setLeaseText("");
      onAnalyzed(created);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to analyze lease.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-bold text-slate-900">Analyze New Lease Text</h4>
        <button
          type="button"
          onClick={() => setLeaseText(SAMPLE_LEASE)}
          className="text-xs font-semibold text-indigo-600 hover:underline cursor-pointer"
        >
          Fill Sample High-Risk Text
        </button>
      </div>
      <input
        value={fileName}
        onChange={(e) => setFileName(e.target.value)}
        placeholder="Document name (e.g. landlord-draft.txt)"
        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        required
      />
      <textarea
        rows={4}
        value={leaseText}
        onChange={(e) => setLeaseText(e.target.value)}
        placeholder="Paste at least 50 characters of rental agreement clauses..."
        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        minLength={50}
        required
      />
      {error && <p className="text-xs font-medium text-rose-700">{error}</p>}
      <button
        type="submit"
        disabled={busy || leaseText.trim().length < 50}
        className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
      >
        {busy ? "Analyzing with AI..." : "Run AI Lease Analysis"}
      </button>
    </form>
  );
}