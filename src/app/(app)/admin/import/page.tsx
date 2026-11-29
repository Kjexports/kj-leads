import { requireAdmin } from "@/lib/auth";
import { ImportForm } from "./import-form";

export default async function ImportPage() {
  await requireAdmin();
  return (
    <div className="space-y-3">
      <h1 className="text-lg font-semibold">Import staff CRM backup</h1>
      <p className="text-sm text-gray-500">
        Choose the backup JSON ({"{"}clients, activities, followups, settings{"}"}). Demo records are skipped, clients with the
        same WhatsApp number are merged, and importing the same file twice does not create duplicates. Run “Check” first.
      </p>
      <ImportForm />
    </div>
  );
}
