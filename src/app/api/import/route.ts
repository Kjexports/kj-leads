import { getCurrentUser } from "@/lib/auth";
import { importBackup } from "@/lib/import-backup";

export const maxDuration = 300;

// Admin uploads the staff CRM backup. The browser gzips the file first so
// large backups fit under Vercel's request size limit.
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") return Response.json({ error: "Admins only." }, { status: 403 });
  if (!req.body) return Response.json({ error: "No file." }, { status: 400 });

  const dryRun = new URL(req.url).searchParams.get("dryRun") === "1";
  let text: string;
  try {
    const stream =
      req.headers.get("x-kj-gzip") === "1"
        ? req.body.pipeThrough(new DecompressionStream("gzip"))
        : req.body;
    text = await new Response(stream).text();
  } catch {
    return Response.json({ error: "Could not read the uploaded file." }, { status: 400 });
  }

  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return Response.json({ error: "That file is not valid JSON." }, { status: 400 });
  }

  try {
    const report = await importBackup(data, { dryRun });
    return Response.json({ report });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Import failed." }, { status: 400 });
  }
}
