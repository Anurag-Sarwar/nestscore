import type { PropertyItem, PropertyStatus } from "../lib/groups";

const STATUS_STYLES: Record<PropertyStatus, string> = {
  SHORTLISTED: "bg-sky-100 text-sky-800",
  VISITED: "bg-indigo-100 text-indigo-800",
  APPLIED: "bg-amber-100 text-amber-800",
  SIGNED: "bg-emerald-100 text-emerald-800",
  REJECTED: "bg-rose-100 text-rose-800",
};

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

interface PropertyCardProps {
  property: PropertyItem;
}

export function PropertyCard({ property }: PropertyCardProps) {
  return (
    <article className="rounded-xl bg-white border border-slate-200 p-5 shadow-sm hover:border-indigo-300 transition-colors space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900">{property.title}</h3>
          <p className="text-xs text-slate-500 mt-0.5">{property.address}</p>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLES[property.status]}`}>
          {property.status}
        </span>
      </div>

      <p className="text-xl font-extrabold text-indigo-600">
        {inr.format(property.rent)}
        <span className="text-xs font-medium text-slate-500"> /month</span>
      </p>

      <div className="flex flex-wrap gap-2 text-xs text-slate-600">
        {property.bedrooms != null && <span className="rounded-md bg-slate-100 px-2 py-1">{property.bedrooms} BHK</span>}
        {property.areaSqft != null && <span className="rounded-md bg-slate-100 px-2 py-1">{property.areaSqft} sq ft</span>}
        {property.deposit != null && <span className="rounded-md bg-slate-100 px-2 py-1">Deposit {inr.format(property.deposit)}</span>}
      </div>

      {property.notes && <p className="text-xs text-slate-600 line-clamp-2">{property.notes}</p>}
    </article>
  );
}