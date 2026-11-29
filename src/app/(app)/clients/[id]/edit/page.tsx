import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { getDb, schema } from "@/db";
import { ClientForm } from "@/components/client-form";
import { requireUser } from "@/lib/auth";
import { filterOptions } from "@/lib/client-filters";
import { getSettings } from "@/lib/settings";

export default async function EditClientPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [[client], settings, opts] = await Promise.all([
    getDb().select().from(schema.clients).where(eq(schema.clients.id, id)),
    getSettings(),
    filterOptions(),
  ]);
  if (!client) notFound();
  return (
    <div className="space-y-3">
      <h1 className="text-lg font-semibold">Edit {client.name || client.company}</h1>
      <ClientForm values={client} settings={settings} countries={opts.countries} />
    </div>
  );
}
