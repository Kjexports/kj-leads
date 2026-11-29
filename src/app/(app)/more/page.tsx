import Link from "next/link";
import { logout } from "@/app/actions/auth";
import { requireUser } from "@/lib/auth";

export default async function MorePage() {
  const user = await requireUser();
  const links = [
    { href: "/clients/new", label: "Add client" },
    { href: "/api/export/clients", label: "Export clients to Excel", download: true },
    ...(user.role === "ADMIN"
      ? [
          { href: "/admin/import", label: "Import backup" },
          { href: "/admin/users", label: "Users" },
          { href: "/admin/settings", label: "Settings (brands, countries, employees)" },
        ]
      : []),
  ];
  return (
    <div className="space-y-4">
      <h1 className="text-lg font-semibold">More</h1>
      <p className="text-sm text-gray-500">
        Signed in as {user.name} ({user.role === "ADMIN" ? "Admin" : "Staff"})
      </p>
      <ul className="card divide-y divide-gray-100">
        {links.map((l) => (
          <li key={l.href}>
            {l.download ? (
              <a href={l.href} className="block px-4 py-3">{l.label}</a>
            ) : (
              <Link href={l.href} className="block px-4 py-3">{l.label}</Link>
            )}
          </li>
        ))}
      </ul>
      <form action={logout}>
        <button className="btn w-full">Log out</button>
      </form>
    </div>
  );
}
