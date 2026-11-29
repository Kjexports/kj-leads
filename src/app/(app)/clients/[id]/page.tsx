import { and, asc, desc, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb, schema } from "@/db";
import {
  completeFollowup,
  markPromiseSent,
  markReviewed,
  restartClient,
  setDelivery,
  snoozeFollowup,
  toggleArchive,
} from "@/app/actions/crm";
import { ActivityForm } from "@/components/activity-form";
import { DeliveryBadge, StatusBadge } from "@/components/badges";
import { CopyButton } from "@/components/copy-button";
import { QuickLog } from "@/components/quick-log";
import { SubmitButton } from "@/components/submit-button";
import { WaButton } from "@/components/wa-button";
import { actorName, requireUser } from "@/lib/auth";
import { RECEIVED } from "@/lib/constants";
import { formatDay, relativeDay, todayIST } from "@/lib/dates";
import { getSettings } from "@/lib/settings";
import { fillTemplate } from "@/lib/templates";

export default async function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = getDb();
  const [[c], acts, fups, proms, tpls, settings] = await Promise.all([
    db.select().from(schema.clients).where(eq(schema.clients.id, id)),
    db
      .select()
      .from(schema.activities)
      .where(eq(schema.activities.clientId, id))
      .orderBy(desc(schema.activities.date), desc(schema.activities.time), desc(schema.activities.createdAt))
      .limit(200),
    db
      .select()
      .from(schema.followups)
      .where(and(eq(schema.followups.clientId, id), eq(schema.followups.status, "open")))
      .orderBy(asc(schema.followups.dueDate)),
    db
      .select()
      .from(schema.promises)
      .where(and(eq(schema.promises.clientId, id), eq(schema.promises.done, false)))
      .orderBy(asc(schema.promises.dueDate)),
    db.select().from(schema.templates).orderBy(asc(schema.templates.sortOrder), asc(schema.templates.title)),
    getSettings(),
  ]);
  if (!c) notFound();
  const me = actorName(user);
  const today = todayIST();

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="card space-y-2 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h1 className="text-lg font-semibold">{c.name || c.company || "(no name)"}</h1>
            <p className="text-sm text-gray-500">
              {[c.name ? c.company : null, c.designation, [c.city, c.country].filter(Boolean).join(", ")]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
          <Link href={`/clients/${c.id}/edit`} className="btn btn-sm">Edit</Link>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge status={c.status} />
          <DeliveryBadge status={c.deliveryStatus} stopped={c.stopped} />
          {c.handledBy && <span className="chip">{c.handledBy}</span>}
          {c.leadTemperature && <span className="chip">{c.leadTemperature}</span>}
          {c.priority && <span className="chip">Priority: {c.priority}</span>}
          {c.archived && <span className="chip bg-gray-700 text-white">Archived</span>}
        </div>
        <div className="flex flex-wrap gap-2 pt-1">
          <WaButton whatsapp={c.whatsapp} small={false} />
          {c.whatsapp && <a href={`tel:${c.whatsapp}`} className="btn">Call</a>}
          {c.emails[0] && <a href={`mailto:${c.emails[0]}`} className="btn">Email</a>}
        </div>
        {c.needsReview && (
          <form action={markReviewed} className="flex flex-wrap items-center gap-2 rounded-lg bg-amber-50 p-2 text-sm text-amber-900">
            <input type="hidden" name="clientId" value={c.id} />
            Needs review (check the WhatsApp number / possible duplicate).
            <SubmitButton className="btn btn-sm" pendingText="…">Mark reviewed</SubmitButton>
          </form>
        )}
      </div>

      {/* Quick log */}
      <QuickLog clientId={c.id} today={today} />

      {/* Open follow-ups and promises */}
      {(fups.length > 0 || proms.length > 0) && (
        <section className="card divide-y divide-gray-100">
          <h2 className="px-4 py-2 text-sm font-semibold">Open follow-ups</h2>
          {fups.map((f) => (
            <div key={f.id} className="flex flex-wrap items-center gap-2 px-4 py-2 text-sm">
              <span className={`flex-1 ${f.dueDate < today ? "text-red-700" : ""}`}>
                {formatDay(f.dueDate)} ({relativeDay(f.dueDate)}){f.nextAction ? ` · ${f.nextAction}` : ""}
                {f.handledBy ? <span className="text-gray-500"> · {f.handledBy}</span> : null}
              </span>
              <form action={completeFollowup}>
                <input type="hidden" name="id" value={f.id} />
                <SubmitButton className="btn-primary btn-sm" pendingText="…">Done</SubmitButton>
              </form>
              {[1, 3, 7].map((d) => (
                <form key={d} action={snoozeFollowup}>
                  <input type="hidden" name="id" value={f.id} />
                  <input type="hidden" name="days" value={d} />
                  <SubmitButton className="btn btn-sm" pendingText="…">+{d}</SubmitButton>
                </form>
              ))}
            </div>
          ))}
          {proms.map((p) => (
            <div key={p.id} className="flex flex-wrap items-center gap-2 px-4 py-2 text-sm">
              <span className="flex-1">
                <span className="chip mr-1 bg-purple-100 text-purple-800">Promised</span>
                {p.what}
                {p.dueDate ? <span className="text-gray-500"> · by {formatDay(p.dueDate)}</span> : null}
              </span>
              <form action={markPromiseSent}>
                <input type="hidden" name="id" value={p.id} />
                <SubmitButton className="btn-primary btn-sm" pendingText="…">Mark sent</SubmitButton>
              </form>
            </div>
          ))}
        </section>
      )}

      {/* Timeline */}
      <section className="card">
        <h2 className="px-4 py-2 text-sm font-semibold">Timeline</h2>
        {acts.length === 0 && <p className="px-4 pb-3 text-sm text-gray-400">No activity yet.</p>}
        <ol className="space-y-0">
          {acts.map((a) => {
            const inbound = a.direction === RECEIVED;
            return (
              <li key={a.id} className="border-t border-gray-100 px-4 py-2.5">
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-gray-500">
                  <span className={`chip ${inbound ? "bg-green-100 text-green-800" : "bg-blue-100 text-blue-800"}`}>
                    {inbound ? "⬅ Client" : "➡ Us"}
                  </span>
                  <span>{formatDay(a.date)}{a.time ? ` ${a.time}` : ""}</span>
                  <span>· {a.type}</span>
                  <span>· {a.channel}</span>
                  {a.handledBy && <span>· {a.handledBy}</span>}
                  {a.interest && <span className="chip">{a.interest}</span>}
                </div>
                {a.summary && <p className="mt-1 text-sm whitespace-pre-wrap">{a.summary}</p>}
                {a.response && <p className="mt-1 text-sm whitespace-pre-wrap text-gray-700">↳ {a.response}</p>}
                {(a.brands.length > 0 || a.offer) && (
                  <p className="mt-1 text-xs text-gray-500">
                    {a.brands.join(", ")}
                    {a.offer ? ` · ${a.offer} ${a.currency ?? ""} ${a.unit ?? ""}` : ""}
                  </p>
                )}
                {a.notes && <p className="mt-1 text-xs text-gray-500 whitespace-pre-wrap">{a.notes}</p>}
                {a.attachments?.map((f, i) =>
                  f.url ? (
                    <a key={i} href={f.url} target="_blank" rel="noopener noreferrer" className="mr-2 text-xs text-brand-600 underline">
                      {f.label || "attachment"}
                    </a>
                  ) : null,
                )}
              </li>
            );
          })}
        </ol>
      </section>

      <details className="card p-4">
        <summary className="cursor-pointer text-sm font-semibold">Add detailed activity</summary>
        <div className="pt-3">
          <ActivityForm clientId={c.id} today={today} me={me} settings={settings} />
        </div>
      </details>

      {/* Details */}
      <section className="card p-4">
        <h2 className="mb-2 text-sm font-semibold">Details</h2>
        <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-2">
          <D k="WhatsApp" v={c.whatsapp} />
          <D k="Phones" v={c.phones.join(", ")} />
          <D k="Emails" v={c.emails.join(", ")} />
          <D k="Website" v={c.website} />
          <D k="Client type" v={c.clientType} />
          <D k="Brands" v={c.brands.join(", ")} />
          <D k="Products" v={c.productsText} />
          <D k="Target market" v={c.targetMarket} />
          <D k="Requirements" v={c.requirements} />
          <D k="Source" v={c.source} />
          <D k="Notes" v={c.notes} />
          <D k="Added" v={formatDay(c.createdAt.toISOString().slice(0, 10))} />
        </dl>
      </section>

      {/* Broadcast */}
      <section className="card space-y-2 p-4">
        <h2 className="text-sm font-semibold">Broadcast delivery</h2>
        <p className="text-xs text-gray-500">
          Last: {c.deliveryStatus}
          {c.missCount > 0 ? ` · ${c.missCount} not delivered in a row` : ""}
          {c.stopped ? " · stopped (not sent in broadcasts)" : ""}
        </p>
        <div className="flex flex-wrap gap-2">
          {(["Delivered", "Read", "Not delivered"] as const).map((s) => (
            <form key={s} action={setDelivery}>
              <input type="hidden" name="clientId" value={c.id} />
              <input type="hidden" name="status" value={s} />
              <SubmitButton className={s === "Not delivered" ? "btn-red btn-sm" : "btn btn-sm"} pendingText="…">{s}</SubmitButton>
            </form>
          ))}
          {c.stopped && (
            <form action={restartClient}>
              <input type="hidden" name="clientId" value={c.id} />
              <SubmitButton className="btn btn-sm" pendingText="…">Restart broadcasts</SubmitButton>
            </form>
          )}
        </div>
      </section>

      {/* Templates with the name filled in */}
      {tpls.length > 0 && (
        <details className="card p-4">
          <summary className="cursor-pointer text-sm font-semibold">Message templates</summary>
          <ul className="space-y-2 pt-3">
            {tpls.map((t) => {
              const text = fillTemplate(t.body, { name: c.name, me });
              return (
                <li key={t.id} className="rounded-lg border border-gray-200 p-2">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="text-sm font-medium">{t.title}</span>
                    <div className="flex gap-1">
                      <CopyButton text={text} />
                      <WaButton whatsapp={c.whatsapp} text={text} />
                    </div>
                  </div>
                  <p className="text-xs whitespace-pre-wrap text-gray-600">{text}</p>
                </li>
              );
            })}
          </ul>
        </details>
      )}

      <form action={toggleArchive}>
        <input type="hidden" name="clientId" value={c.id} />
        <SubmitButton className="btn btn-sm" pendingText="…">{c.archived ? "Unarchive client" : "Archive client"}</SubmitButton>
      </form>
    </div>
  );
}

function D({ k, v }: { k: string; v: string | null | undefined }) {
  if (!v) return null;
  return (
    <div>
      <dt className="text-xs text-gray-500">{k}</dt>
      <dd className="whitespace-pre-wrap">{v}</dd>
    </div>
  );
}
