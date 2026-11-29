import { asc } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { EditUserForm, NewUserForm } from "./user-forms";

export default async function UsersPage() {
  await requireAdmin();
  const [users, settings] = await Promise.all([
    getDb()
      .select({
        id: schema.users.id, name: schema.users.name, email: schema.users.email, role: schema.users.role,
        employeeName: schema.users.employeeName, active: schema.users.active,
      })
      .from(schema.users)
      .orderBy(asc(schema.users.name)),
    getSettings(),
  ]);
  return (
    <div className="space-y-4">
      <h1 className="text-lg font-semibold">Users</h1>
      <div className="card divide-y divide-gray-100">
        {users.map((u) => <EditUserForm key={u.id} u={u} employees={settings.employees} />)}
      </div>
      <NewUserForm employees={settings.employees} />
    </div>
  );
}
