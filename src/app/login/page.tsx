import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/");
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-4">
      <div className="card p-6">
        <h1 className="mb-1 text-xl font-semibold">KJ Leads</h1>
        <p className="mb-6 text-sm text-gray-500">Sign in to continue</p>
        <LoginForm />
      </div>
    </main>
  );
}
