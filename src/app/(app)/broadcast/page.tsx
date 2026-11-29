import { asc } from "drizzle-orm";
import Link from "next/link";
import { getDb, schema } from "@/db";
import { restartClient, setDelivery } from "@/app/actions/crm";
import { DeliveryBadge } from "@/components/badges";
import { CopyButton } from "@/components/copy-button";
import { FilterBar } from "@/components/filter-bar";
import { SubmitButton } from "@/components/submit-button";
import { requireUser } from "@/lib/auth";
import { filterOptions, filterWhere, readFilters } from "@/lib/client-filters";
import { STOP_AFTER_MISSES } from "@/lib/constants";
import { getSettings } from "@/lib/settings";

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function BroadcastPage({ searchParams }: { searchParams: SP }) {
  await requireUser();
  const f = readFilters(await searchParams);
  if (!f.stopped) f.stopped = "0";
  const c = schema.clients;
  const [list, opts, settings] = await Promise.all([
    getDb()
      .select({
        id: c.id, name: c.name, company: c.company, whatsapp: c.whatsapp, country: c.country,
        deliveryStatus: c.deliveryStatus, missCount: c.missCount, stopped: c.stopped,
      })
      .from(c)
      .where(filterWhere(f))
      .orderBy(asc(c.name))
      .limit(500),
    filterOptions(),
    getSettings(),
  ]);
  const brands = [...new Set([...settings.brands, ...opts.brands])].sort((a, b) => a.localeCompare(b));
  const numbers = list.map((r) => r.whatsapp).filter(Boolean).join("\n");

  return (
    <div className="space-y-3">
      <h1 className="text-lg font-semibold">Broadcast</h1>
      <p className="text-sm text-gray-500">
        After sending a broadcast, mark each client. {STOP_AFTER_MISSES} × Not delivered in a row stops the client automatically.
      </p>
      <FilterBar
        action="/broadcast"
        f={f}
        countries={opts.countries}
        brands={brands}
        employees={settings.employees}
        extra={
          <label className="flex items-center gap-1">
            <input type="checkbox" name="stopped" value="1" defaultChecked={f.stopped === "1"} /> Show stopped only
          </label>
        }
      />
      <div className="flex items-center justify-between text-sm">
        <span className="text-gray-500">{list.length} clients{list.length === 500 ? " (first 500)" : ""}</span>
        {numbers && <CopyButton text={numbers} label="Copy WhatsApp numbers" />}
      </div>
      <ul className="card divide-y divide-gray-100">
        {list.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-2 px-4 py-2.5">
            <div className="min-w-0 flex-1 basis-40">
              <Link href={`/clients/${r.id}`} className="font-medium">{r.name || r.company || "(no name)"}</Link>
              <div className="flex items-center gap-1.5 text-xs text-gray-500">
                {r.whatsapp || "no WhatsApp"}
                <DeliveryBadge status={r.deliveryStatus} stopped={r.stopped} />
                {r.missCount > 0 && !r.stopped && <span>{r.missCount} miss</span>}
              </div>
            </div>
            {r.stopped ? (
              <form action={restartClient}>
                <input type="hidden" name="clientId" value={r.id} />
                <SubmitButton className="btn btn-sm" pendingText="…">Restart</SubmitButton>
              </form>
            ) : (
              <div className="flex gap-1">
                {(["Delivered", "Read", "Not delivered"] as const).map((s) => (
                  <form key={s} action={setDelivery}>
                    <input type="hidden" name="clientId" value={r.id} />
                    <input type="hidden" name="status" value={s} />
                    <SubmitButton
                      pendingText="…"
                      className={`btn-sm ${
                        r.deliveryStatus === s
                          ? s === "Not delivered" ? "btn border-red-600 bg-red-600 text-white" : "btn-primary"
                          : s === "Not delivered" ? "btn-red" : "btn"
                      }`}
                    >
                      {s === "Not delivered" ? "✗ Not" : s === "Read" ? "✓✓ Read" : "✓ Deliv."}
                    </SubmitButton>
                  </form>
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
