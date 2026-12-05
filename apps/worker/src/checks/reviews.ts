/**
 * Finds hand-review dates in source text and reports the ones that are old.
 * Three forms count:
 *   export const HARDWARE_REVIEWED = "2026-11-15";
 *   a comment or string saying "checked 2026-11-05" or "reviewed 2026-11-03"
 *   article front matter: `checked: 2026-12-04`
 */
export interface ReviewDate {
  file: string;
  line: number;
  /** YYYY-MM-DD; the newest date on the line. */
  date: string;
  /** The line, trimmed and shortened, for the report. */
  text: string;
}

export interface StaleReview extends ReviewDate {
  ageDays: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;
// A review word followed closely by a date ("checked 2026-11-05", `_REVIEWED = "2026-11-15"`,
// "checked: 2026-12-04"), then any further dates in a list ("…, 2026-11-13"). A date further
// along the line belongs to something else, such as a commit or a release. No \b before the
// word: an underscore is a word character, and HARDWARE_REVIEWED must match.
const REVIEW = /(?:^|[^a-z])(?:reviewed|checked|verified)(?![a-z])[^\n]{0,12}?(\d{4}-\d{2}-\d{2}(?:(?:,\s*|\s+and\s+)\d{4}-\d{2}-\d{2})*)/i;
const DATE = /\d{4}-\d{2}-\d{2}/g;

const isRealDate = (d: string) => {
  const t = new Date(`${d}T00:00:00Z`);
  return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === d;
};

/**
 * Lines left out because the page that shows the date has its own, shorter limit and warns
 * visitors itself (see statusIsStale in apps/site/src/lib/miami-status.ts).
 */
const OWN_LIMIT = /\bSTATUS_REVIEWED\b/;

/** Pure: every line that names a review and dates it. A line with several dates counts once, by its newest. */
export function findReviewDates(file: string, text: string): ReviewDate[] {
  const out: ReviewDate[] = [];
  text.split("\n").forEach((raw, i) => {
    if (OWN_LIMIT.test(raw)) return;
    const dates = (raw.match(REVIEW)?.[1]?.match(DATE) ?? []).filter(isRealDate).sort();
    const date = dates[dates.length - 1];
    if (!date) return;
    out.push({ file, line: i + 1, date, text: raw.trim().slice(0, 140) });
  });
  return out;
}

/** Pure: the review dates older than `maxDays` on `today` (YYYY-MM-DD), oldest first. */
export function staleReviews(found: ReviewDate[], today: string, maxDays: number): StaleReview[] {
  const now = new Date(`${today}T00:00:00Z`).getTime();
  return found
    .map((r) => ({ ...r, ageDays: Math.floor((now - new Date(`${r.date}T00:00:00Z`).getTime()) / DAY_MS) }))
    .filter((r) => r.ageDays > maxDays)
    .sort((a, b) => b.ageDays - a.ageDays);
}

export function staleReviewsText(rows: StaleReview[], total: number, maxDays: number): string {
  if (rows.length === 0) return `reviews: ${total} review dates, none older than ${maxDays} days`;
  return [
    `reviews: ${rows.length} of ${total} review dates are older than ${maxDays} days`,
    ...rows.map((r) => `  ${r.file}:${r.line}  ${r.date} (${r.ageDays} days)  ${r.text}`),
  ].join("\n");
}
