"use client";

import { useState } from "react";
import type { ImportReport } from "@/lib/import-backup";

export function ImportForm() {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState<ImportReport | null>(null);

  async function run(dryRun: boolean) {
    if (!file) return;
    setBusy(true);
    setError("");
    setReport(null);
    try {
      let body: BodyInit = file;
      const headers: Record<string, string> = { "content-type": "application/json" };
      if (typeof CompressionStream !== "undefined") {
        body = await new Response(file.stream().pipeThrough(new CompressionStream("gzip"))).blob();
        headers["x-kj-gzip"] = "1";
      }
      const res = await fetch(`/api/import${dryRun ? "?dryRun=1" : ""}`, { method: "POST", body, headers });
      const json = await res.json().catch(() => ({ error: `Upload failed (${res.status}).` }));
      if (!res.ok || json.error) setError(json.error ?? "Import failed.");
      else setReport(json.report);
    } catch {
      setError("Upload failed. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="card space-y-3 p-4">
        <input
          type="file"
          accept="application/json,.json"
          onChange={(e) => {
            setFile(e.target.files?.[0] ?? null);
            setReport(null);
          }}
          className="block w-full text-sm"
        />
        <div className="flex flex-wrap gap-2">
          <button className="btn" disabled={!file || busy} onClick={() => run(true)}>
            {busy ? "Working…" : "1. Check (no changes)"}
          </button>
          <button className="btn-primary" disabled={!file || busy} onClick={() => run(false)}>
            {busy ? "Working…" : "2. Import"}
          </button>
        </div>
        {error && <p className="text-sm text-red-700">{error}</p>}
      </div>
      {report && <Report r={report} />}
    </div>
  );
}

function Report({ r }: { r: ImportReport }) {
  return (
    <div className="card space-y-2 p-4 text-sm">
      <h2 className="font-semibold">{r.dryRun ? "Check result (nothing was saved)" : "Imported ✓"}</h2>
      <p>
        Clients: {r.clients.inFile} in file, {r.clients.created} new, {r.clients.mergedDuplicates} duplicates merged by
        WhatsApp, {r.clients.updatedExisting} already here (blanks filled), {r.clients.demoSkipped} demo skipped,{" "}
        {r.clients.flaggedForReview} flagged for review.
      </p>
      <p>
        Activities: {r.activities.created} new, {r.activities.alreadyImported} already imported,{" "}
        {r.activities.demoSkipped} demo skipped, {r.activities.missingClient} with unknown client.
      </p>
      <p>
        Follow-ups: {r.followups.created} new, {r.followups.alreadyImported} already imported,{" "}
        {r.followups.demoSkipped} demo skipped, {r.followups.missingClient} with unknown client,{" "}
        {r.followups.noDueDate} without a due date.
      </p>
      {r.promises.inFile > 0 && <p>Promises: {r.promises.created} new, {r.promises.alreadyImported} already imported.</p>}
      {r.settingsUpdated.length > 0 && <p>Settings lists updated: {r.settingsUpdated.join(", ")}.</p>}
      {r.warnings.length > 0 && (
        <details>
          <summary className="cursor-pointer text-amber-800">{r.warnings.length} warnings</summary>
          <ul className="mt-1 list-disc pl-5 text-xs text-gray-600">
            {r.warnings.map((w, i) => <li key={i}>{w}</li>)}
          </ul>
        </details>
      )}
    </div>
  );
}
