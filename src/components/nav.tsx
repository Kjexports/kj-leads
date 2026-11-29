"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Item = { href: string; label: string; icon: string };

const MAIN: Item[] = [
  { href: "/", label: "Today", icon: "☀️" },
  { href: "/clients", label: "Clients", icon: "👥" },
  { href: "/broadcast", label: "Broadcast", icon: "📣" },
  { href: "/templates", label: "Templates", icon: "💬" },
  { href: "/more", label: "More", icon: "☰" },
];

function isActive(path: string, href: string) {
  return href === "/" ? path === "/" : path === href || path.startsWith(href + "/");
}

export function BottomNav() {
  const path = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-gray-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
      <ul className="grid grid-cols-5">
        {MAIN.map((i) => (
          <li key={i.href}>
            <Link
              href={i.href}
              className={`flex flex-col items-center py-2 text-[11px] ${
                isActive(path, i.href) ? "font-semibold text-brand-600" : "text-gray-500"
              }`}
            >
              <span className="text-lg leading-none" aria-hidden>{i.icon}</span>
              {i.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function TopNav({ isAdmin }: { isAdmin: boolean }) {
  const path = usePathname();
  const items: Item[] = [
    ...MAIN.filter((i) => i.href !== "/more"),
    ...(isAdmin
      ? [
          { href: "/admin/import", label: "Import", icon: "" },
          { href: "/admin/users", label: "Users", icon: "" },
          { href: "/admin/settings", label: "Settings", icon: "" },
        ]
      : []),
  ];
  return (
    <nav className="hidden gap-1 md:flex">
      {items.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          className={`rounded-md px-3 py-1.5 text-sm ${
            isActive(path, i.href) ? "bg-brand-50 font-medium text-brand-700" : "text-gray-600 hover:bg-gray-100"
          }`}
        >
          {i.label}
        </Link>
      ))}
    </nav>
  );
}
