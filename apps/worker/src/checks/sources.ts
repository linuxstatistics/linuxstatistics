import type { Meta, SourceFreshness } from "@linux-statistics/shared";

type Source = SourceFreshness["source"];

/**
 * Most days a source may go without a successful run before it counts as
 * overdue: its schedule in ingest.yml plus room for late or skipped starts.
 */
export const SOURCE_MAX_AGE_DAYS: Record<Source, number> = {
  distrowatch: 3,
  github: 10,
  endoflife: 10,
  wikidata: 10,
  descriptions: 10,
  statcounter: 36,
  wikipedia: 36,
};

export interface OverdueSource {
  source: Source;
  lastSuccessAt: string | null;
  /** Whole days since the last success; null when it never succeeded. */
  ageDays: number | null;
  maxDays: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Pure: the sources whose last successful run is older than their limit, or that never ran. */
export function overdueSources(
  meta: Meta,
  now: Date,
  limits: Record<Source, number> = SOURCE_MAX_AGE_DAYS,
): OverdueSource[] {
  const out: OverdueSource[] = [];
  for (const s of meta.sources) {
    // A source without a limit counts as overdue at once, so a new source can't go unwatched.
    const maxDays = limits[s.source] ?? 0;
    const last = s.lastSuccessAt ? new Date(s.lastSuccessAt).getTime() : NaN;
    if (Number.isNaN(last)) {
      out.push({ source: s.source, lastSuccessAt: null, ageDays: null, maxDays });
      continue;
    }
    const ageDays = Math.floor((now.getTime() - last) / DAY_MS);
    if (ageDays > maxDays) out.push({ source: s.source, lastSuccessAt: s.lastSuccessAt, ageDays, maxDays });
  }
  return out;
}

export function overdueSourcesText(rows: OverdueSource[]): string {
  if (rows.length === 0) return "sources: all within their limits";
  return rows
    .map((r) =>
      r.ageDays == null
        ? `sources: ${r.source} has never succeeded`
        : `sources: ${r.source} last succeeded ${r.ageDays} days ago (${r.lastSuccessAt!.slice(0, 10)}), limit ${r.maxDays}`,
    )
    .join("\n");
}
