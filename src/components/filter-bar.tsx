import { CLIENT_STATUSES } from "@/lib/constants";
import type { ClientFilters } from "@/lib/client-filters";

export function FilterBar({
  action,
  f,
  countries,
  brands,
  employees,
  extra,
}: {
  action: string;
  f: ClientFilters;
  countries: string[];
  brands: string[];
  employees: string[];
  extra?: React.ReactNode;
}) {
  return (
    <form action={action} className="card space-y-2 p-3">
      <div className="flex gap-2">
        <input name="q" defaultValue={f.q} placeholder="Search name, company, number, email…" className="input" type="search" />
        <button className="btn-primary">Search</button>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Select name="country" value={f.country} label="All countries" options={countries} />
        <Select name="brand" value={f.brand} label="All brands" options={brands} />
        <Select name="status" value={f.status} label="All statuses" options={[...CLIENT_STATUSES]} />
        <Select name="handledBy" value={f.handledBy} label="Anyone" options={employees} extra={[["-", "Unassigned"]]} />
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        {extra}
        <a href={action} className="ml-auto text-xs text-brand-600">Clear filters</a>
      </div>
    </form>
  );
}

function Select({
  name,
  value,
  label,
  options,
  extra = [],
}: {
  name: string;
  value?: string;
  label: string;
  options: string[];
  extra?: [string, string][];
}) {
  return (
    <select name={name} defaultValue={value ?? ""} className="input" aria-label={label}>
      <option value="">{label}</option>
      {extra.map(([v, l]) => (
        <option key={v} value={v}>{l}</option>
      ))}
      {options.map((o) => (
        <option key={o} value={o}>{o}</option>
      ))}
    </select>
  );
}
