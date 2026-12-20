import type { PropertyStatus } from "../lib/groups";

export type StatusFilter = PropertyStatus | "ALL";

const STATUS_OPTIONS: StatusFilter[] = [
  "ALL",
  "SHORTLISTED",
  "VISITED",
  "APPLIED",
  "SIGNED",
  "REJECTED",
];

interface PropertyFiltersProps {
  search: string;
  status: StatusFilter;
  visibleCount: number;
  totalCount: number;
  onSearchChange: (value: string) => void;
  onStatusChange: (value: StatusFilter) => void;
}

export function PropertyFilters({
  search,
  status,
  visibleCount,
  totalCount,
  onSearchChange,
  onStatusChange,
}: PropertyFiltersProps) {
  return (
    <section className="rounded-xl bg-white border border-slate-200 p-4 shadow-sm space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search flats by title, locality, or notes..."
          className="w-full sm:max-w-sm rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        />
        <p className="text-xs font-medium text-slate-500">
          Showing {visibleCount} of {totalCount} flats
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {STATUS_OPTIONS.map((option) => {
          const active = status === option;
          return (
            <button
              key={option}
              type="button"
              onClick={() => onStatusChange(option)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {option}
            </button>
          );
        })}
      </div>
    </section>
  );
}