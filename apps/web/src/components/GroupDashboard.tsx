import { useEffect, useMemo, useState } from "react";
import { ApiError } from "../lib/api";
import {
  listGroupProperties,
  listMyGroups,
  type PropertyItem,
  type SearchGroupSummary,
} from "../lib/groups";
import { CommutesPanel } from "./CommutesPanel";
import { LeasesPanel } from "./LeasesPanel";
import { PropertyCard } from "./PropertyCard";
import { PropertyFilters, type StatusFilter } from "./PropertyFilters";
import { RankingsPanel } from "./RankingsPanel";

type WorkspaceTab = "shortlist" | "rankings" | "commutes" | "leases";

export function GroupDashboard() {
  const [groups, setGroups] = useState<SearchGroupSummary[]>([]);
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("shortlist");
  const [properties, setProperties] = useState<PropertyItem[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    listMyGroups()
      .then((list) => {
        if (!active) return;
        setGroups(list);
        setActiveGroupId(list[0]?.id ?? null);
        if (list.length === 0) setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : "Failed to load groups.");
        setLoading(false);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!activeGroupId) return;
    let active = true;
    setLoading(true);
    setError(null);
    setSearch("");
    setStatus("ALL");
    listGroupProperties(activeGroupId)
      .then((items) => { if (active) setProperties(items); })
      .catch((err) => {
        if (active) setError(err instanceof ApiError ? err.message : "Failed to load flats.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [activeGroupId]);

  const filteredProperties = useMemo(() => {
    const q = search.trim().toLowerCase();
    return properties.filter((flat) => {
      const matchesStatus = status === "ALL" || flat.status === status;
      const haystack = `${flat.title} ${flat.address} ${flat.notes ?? ""}`.toLowerCase();
      return matchesStatus && (!q || haystack.includes(q));
    });
  }, [properties, search, status]);

  const activeGroup = groups.find((g) => g.id === activeGroupId) ?? null;

  const tabs: { id: WorkspaceTab; label: string }[] = [
    { id: "shortlist", label: `Shortlist (${properties.length})` },
    { id: "rankings", label: "Rankings" },
    { id: "commutes", label: "Commutes" },
    { id: "leases", label: "AI Leases" },
  ];

  if (error) {
    return <p className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-700">{error}</p>;
  }

  return (
    <div className="space-y-6">
      {activeGroup && (
        <section className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900">{activeGroup.name}</h2>
              <p className="text-xs text-slate-500 mt-1">
                Invite Code: <span className="font-mono font-semibold text-slate-700">{activeGroup.inviteCode}</span>
                {activeGroup.maxBudget != null && ` · Budget ₹${activeGroup.maxBudget.toLocaleString("en-IN")}`}
              </p>
            </div>
            {groups.length > 1 && (
              <select
                value={activeGroup.id}
                onChange={(e) => setActiveGroupId(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
              >
                {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            )}
          </div>

          <nav className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-colors cursor-pointer ${
                  activeTab === tab.id
                    ? "bg-indigo-600 text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>
        </section>
      )}

      {activeTab === "rankings" && activeGroup ? (
        <RankingsPanel groupId={activeGroup.id} />
      ) : activeTab === "commutes" && activeGroup ? (
        <CommutesPanel groupId={activeGroup.id} />
      ) : activeTab === "leases" && activeGroup ? (
        <LeasesPanel key={activeGroup.id} groupId={activeGroup.id} properties={properties} />
      ) : (
        <>
          {!loading && properties.length > 0 && (
            <PropertyFilters
              search={search}
              status={status}
              visibleCount={filteredProperties.length}
              totalCount={properties.length}
              onSearchChange={setSearch}
              onStatusChange={setStatus}
            />
          )}

          {loading ? (
            <p className="text-sm text-slate-500 animate-pulse">Loading shortlisted flats...</p>
          ) : filteredProperties.length === 0 ? (
            <p className="rounded-xl bg-white border border-slate-200 p-6 text-sm text-slate-600">
              {properties.length === 0 ? "No flats shortlisted in this group yet." : "No flats match your current filters."}
            </p>
          ) : (
            <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredProperties.map((flat) => <PropertyCard key={flat.id} property={flat} />)}
            </section>
          )}
        </>
      )}
    </div>
  );
}