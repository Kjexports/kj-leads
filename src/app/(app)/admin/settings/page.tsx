import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { SettingsForm } from "./settings-form";

export default async function SettingsPage() {
  await requireAdmin();
  const settings = await getSettings();
  return (
    <div className="space-y-3">
      <h1 className="text-lg font-semibold">Settings</h1>
      <SettingsForm settings={settings} />
    </div>
  );
}
