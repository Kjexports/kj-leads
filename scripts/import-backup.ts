import "./env";
import { readFile } from "node:fs/promises";
import { need } from "./env";
import { closeDb } from "../src/db";
import { importBackup } from "../src/lib/import-backup";

// npm run import:backup -- data/kj-crm-backup-2026-11-29.json [--dry-run]
// Prints counts and old ids only, never names, numbers or emails.

async function main() {
  need("DATABASE_URL");
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const file = args.find((a) => !a.startsWith("--"));
  if (!file) {
    console.error("Usage: npm run import:backup -- data/<backup>.json [--dry-run]");
    process.exit(1);
  }
  let data: unknown;
  try {
    data = JSON.parse(await readFile(file, "utf8"));
  } catch {
    console.error("Could not read that file as JSON.");
    process.exit(1);
  }
  const r = await importBackup(data, { dryRun });
  console.log(dryRun ? "DRY RUN: nothing was saved.\n" : "Import finished.\n");
  console.log(
    `Clients:    ${r.clients.inFile} in file | ${r.clients.created} new | ${r.clients.mergedDuplicates} duplicates merged | ` +
      `${r.clients.updatedExisting} already here | ${r.clients.demoSkipped} demo skipped | ${r.clients.flaggedForReview} need review`,
  );
  console.log(
    `Activities: ${r.activities.inFile} in file | ${r.activities.created} new | ${r.activities.alreadyImported} already imported | ` +
      `${r.activities.demoSkipped} demo skipped | ${r.activities.missingClient} unknown client`,
  );
  console.log(
    `Follow-ups: ${r.followups.inFile} in file | ${r.followups.created} new | ${r.followups.alreadyImported} already imported | ` +
      `${r.followups.demoSkipped} demo skipped | ${r.followups.missingClient} unknown client | ${r.followups.noDueDate} no due date`,
  );
  if (r.promises.inFile) console.log(`Promises:   ${r.promises.inFile} in file | ${r.promises.created} new`);
  if (r.settingsUpdated.length) console.log(`Settings updated: ${r.settingsUpdated.join(", ")}`);
  if (r.warnings.length) {
    console.log(`\n${r.warnings.length} warnings:`);
    for (const w of r.warnings) console.log(" - " + w);
  }
}

main()
  .then(() => closeDb())
  .catch(async (e) => {
    console.error("Import failed:", e instanceof Error ? e.message : "unknown error");
    await closeDb();
    process.exit(1);
  });
