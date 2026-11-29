import Link from "next/link";
import { logout } from "@/app/actions/auth";
import { BottomNav, TopNav } from "@/components/nav";
import { requireUser } from "@/lib/auth";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <div className="min-h-dvh pb-20 md:pb-8">
      <header className="sticky top-0 z-20 border-b border-gray-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-12 max-w-5xl items-center gap-4 px-4">
          <Link href="/" className="font-semibold text-brand-700">KJ Leads</Link>
          <TopNav isAdmin={user.role === "ADMIN"} />
          <div className="ml-auto flex items-center gap-2 text-sm text-gray-600">
            <span className="hidden sm:inline">{user.name}</span>
            <form action={logout} className="hidden md:block">
              <button className="btn btn-sm">Log out</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-4">{children}</main>
      <BottomNav />
    </div>
  );
}
