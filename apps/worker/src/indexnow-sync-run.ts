import { openDb } from "@linux-statistics/db";
import { syncIndexNow } from "./indexnow-sync.js";
import bootstrapBaseline from "./indexnow-bootstrap.json" with { type: "json" };

async function main(): Promise<void> {
  const site = process.env.SITE_URL ?? "https://linuxstatistics.com";
  const { db, close } = await openDb({ max: 1, migrate: false });
  try {
    const { submitted, bootstrapped } = await syncIndexNow(db, site, { bootstrapBaseline });
    console.log(`IndexNow: ${bootstrapped ? "baseline saved, " : ""}${submitted} URLs submitted`);
  } finally {
    await close();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
