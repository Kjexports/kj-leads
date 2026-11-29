import { asc } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { TemplatesList } from "./templates-list";

export default async function TemplatesPage() {
  const user = await requireUser();
  const templates = await getDb()
    .select()
    .from(schema.templates)
    .orderBy(asc(schema.templates.sortOrder), asc(schema.templates.title));
  return (
    <div className="space-y-3">
      <h1 className="text-lg font-semibold">Templates</h1>
      <TemplatesList
        templates={templates.map(({ id, title, body, category, sortOrder }) => ({ id, title, body, category, sortOrder }))}
        isAdmin={user.role === "ADMIN"}
        me={user.name}
      />
    </div>
  );
}
