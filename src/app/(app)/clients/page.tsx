import { count, desc, sql } from "drizzle-orm";
import Link from "next/link";
import { getDb, schema } from "@/db";
import { DeliveryBadge, StatusBadge } from "@/components/badges";
import { FilterBar } from "@/components/filter-bar";
import { requireUser } from "@/lib/auth";
import { filterOptions, filterWhere, filtersToQuery, readFilters } from "@/lib/client-filters";
import { isoDateIST, relativeDay } from "@/lib/dates";
import { getSettings } from "@/lib/settings";

const PAGE_SIZE = 50;

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function ClientsPage({ searchParams }: { searchParams: SP }) {
  await requireUser();
  const sp = await searchParams;
  const f = readFilters(sp);
  const page = Math.max(1, Number(sp.page) || 1);
  const where = filterWhere(f);
  const db = getDb();
  const c = schema.clients;

  const [list, [{ total }], opts, settings] = await Promise.all([
    db
      .select({
        id: c.id, name: c.name, company: c.company, country: c.country, city: c.city,
        status: c.status, handledBy: c.handledBy, lastActivityAt: c.lastActivityAt,
        deliveryStatus: c.deliveryStatus, stopped: c.stopped, needsReview: c.needsReview,
      })
      .from(c)
      .where(where)
      .orderBy(sql`${c.lastActivityAt} desc nulls last`, desc(c.createdAt))
      .limit(PAGE_SIZE)
      .offset((page - 1) * PAGE_SIZE),
    db.select({ total: count() }).from(c).where(where),
    filterOptions(),
    getSettings(),
  ]);
  const brands = [...new Set([...settings.brands, ...opts.brands])].sort((a, b) => a.localeCompare(b));
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">Clients <span className="text-sm font-normal text-gray-500">({total})</span></h1>
        <div className="flex gap-2">
          <a href={`/api/export/clients${filtersToQuery(f)}`} className="btn btn-sm">Export Excel</a>
          <Link href="/clients/new" className="btn-primary btn-sm">+ Add</Link>
        </div>
      </div>

      <FilterBar
        action="/clients"
        f={f}
        countries={opts.countries}
        brands={brands}
        employees={settings.employees}
        extra={
          <>
            <label className="flex items-center gap-1">
              <input type="checkbox" name="review" value="1" defaultChecked={f.review === "1"} /> Needs review
            </label>
            <label className="flex items-center gap-1">
              <input type="checkbox" name="archived" value="1" defaultChecked={f.archived === "1"} /> Archived
            </label>
          </>
        }
      />

      <ul className="card divide-y divide-gray-100">
        {list.length === 0 && <li className="px-4 py-6 text-center text-sm text-gray-400">No clients match.</li>}
        {list.map((r) => (
          <li key={r.id}>
            <Link href={`/clients/${r.id}`} className="flex items-start gap-3 px-4 py-2.5 active:bg-gray-50">
              <div className="min-w-0 flex-1">
                <div className="font-medium">
                  {r.name || r.company || "(no name)"}
                  {r.needsReview && <span className="chip ml-2 bg-amber-100 text-amber-800">Review</span>}
                </div>
                <div className="truncate text-xs text-gray-500">
                  {[r.name ? r.company : null, [r.city, r.country].filter(Boolean).join(", "), r.handledBy]
                    .filter(Boolean)
                    .join(" · ")}
                </div>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <StatusBadge status={r.status} />
                <DeliveryBadge status={r.deliveryStatus} stopped={r.stopped} />
                {r.lastActivityAt && (
                  <span className="text-[11px] text-gray-400">{relativeDay(isoDateIST(r.lastActivityAt))}</span>
                )}
              </div>
            </Link>
          </li>
        ))}
      </ul>

      {pages > 1 && (
        <div className="flex items-center justify-between text-sm">
          {page > 1 ? (
            <Link className="btn btn-sm" href={`/clients${filtersToQuery(f, { page: String(page - 1) })}`}>← Prev</Link>
          ) : <span />}
          <span className="text-gray-500">Page {page} of {pages}</span>
          {page < pages ? (
            <Link className="btn btn-sm" href={`/clients${filtersToQuery(f, { page: String(page + 1) })}`}>Next →</Link>
          ) : <span />}
        </div>
      )}
    </div>
  );
}
