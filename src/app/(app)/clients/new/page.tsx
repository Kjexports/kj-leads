import { ClientForm } from "@/components/client-form";
import { actorName, requireUser } from "@/lib/auth";
import { filterOptions } from "@/lib/client-filters";
import { getSettings } from "@/lib/settings";

export default async function NewClientPage() {
  const user = await requireUser();
  const [settings, opts] = await Promise.all([getSettings(), filterOptions()]);
  return (
    <div className="space-y-3">
      <h1 className="text-lg font-semibold">Add client</h1>
      <ClientForm values={{ handledBy: actorName(user), status: "New" }} settings={settings} countries={opts.countries} />
    </div>
  );
}
