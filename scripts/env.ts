// Loads .env.local for scripts (Node 22+). Values are never printed.
try {
  process.loadEnvFile(".env.local");
} catch {
  // fine: variables may already be set in the shell
}

export function need(name: string): string {
  const v = process.env[name];
  if (!v) {
    console.error(`Missing ${name}. Add it to .env.local (see env.example).`);
    process.exit(1);
  }
  return v;
}
