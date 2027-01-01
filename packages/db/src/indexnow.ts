import { eq, sql } from "drizzle-orm";
import type { Database } from "./client.js";
import { indexNowSnapshots } from "./schema.js";

type Snapshot = { version: number; pages: Record<string, string> };

/** Serialize read/submit/save, including the first run when there is no row to lock. */
export async function advanceIndexNowSnapshot(
  db: Database,
  origin: string,
  advance: (previous: Snapshot | undefined) => Promise<Snapshot | undefined>,
): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.execute(sql`LOCK TABLE ${indexNowSnapshots} IN SHARE ROW EXCLUSIVE MODE`);
    const [previous] = await tx.select({
      version: indexNowSnapshots.version,
      pages: indexNowSnapshots.pages,
    }).from(indexNowSnapshots).where(eq(indexNowSnapshots.origin, origin));

    const next = await advance(previous);
    if (!next) return;
    await tx.insert(indexNowSnapshots).values({ origin, ...next }).onConflictDoUpdate({
      target: indexNowSnapshots.origin,
      set: next,
    });
  });
}
