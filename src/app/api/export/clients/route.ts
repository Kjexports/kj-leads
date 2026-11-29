import { asc, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { filterWhere, readFilters } from "@/lib/client-filters";
import { isoDateIST, todayIST } from "@/lib/dates";
import { buildXlsx } from "@/lib/xlsx";

export const maxDuration = 60;

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new Response("Please log in.", { status: 401 });

  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const c = schema.clients;
  const list = await getDb()
    .select({
      client: c,
      nextFollowup: sql<string | null>`(select min(f.due_date)::text from followups f where f.client_id = ${c.id} and f.status = 'open')`,
    })
    .from(c)
    .where(filterWhere(readFilters(sp)))
    .orderBy(asc(c.name));

  const header = [
    "Name", "Company", "Designation", "Country", "City", "WhatsApp", "Phones", "Emails", "Website",
    "Client type", "Brands", "Products", "Target market", "Requirements", "Status", "Handled by",
    "Lead temperature", "Priority", "Source", "Delivery status", "Miss count", "Stopped",
    "Needs review", "Archived", "Next follow-up", "Last activity", "Created", "Notes",
  ];
  const rows = list.map(({ client: r, nextFollowup }) => [
    r.name, r.company, r.designation, r.country, r.city, r.whatsapp, r.phones.join(", "),
    r.emails.join(", "), r.website, r.clientType, r.brands.join(", "), r.productsText, r.targetMarket,
    r.requirements, r.status, r.handledBy, r.leadTemperature, r.priority, r.source, r.deliveryStatus,
    r.missCount, r.stopped, r.needsReview, r.archived, nextFollowup,
    r.lastActivityAt ? isoDateIST(r.lastActivityAt) : null, isoDateIST(r.createdAt), r.notes,
  ]);

  const file = buildXlsx("Clients", [header, ...rows]);
  return new Response(new Uint8Array(file), {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="kj-leads-clients-${todayIST()}.xlsx"`,
      "cache-control": "no-store",
    },
  });
}
