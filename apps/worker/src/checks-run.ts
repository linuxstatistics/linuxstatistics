import { appendFileSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { getMeta, openDb } from "@linux-statistics/db";
import type { Meta } from "@linux-statistics/shared";
import { parseCheckArgs } from "./checks/args.js";
import { checkLinks, extractLinks, linksText } from "./checks/links.js";
import { findReviewDates, staleReviews, staleReviewsText, type ReviewDate } from "./checks/reviews.js";
import { overdueSources, overdueSourcesText } from "./checks/sources.js";

const USAGE = `Usage: checks --kind sources|reviews|links [--kind ...] [--api] [--max-days N]
  sources   every ingest source has succeeded within its limit. Reads the
            database (DATABASE_URL, else local PGlite), or the API with --api
            (API_URL, default http://localhost:3001).
  reviews   hand-review dates in the site's source ("checked 2026-11-05",
            *_REVIEWED constants, article front matter) are not older than
            --max-days (default 90).
  links     external links in the site's source still exist. One polite GET
            each; refusals and timeouts are listed but do not fail the check.
  Exit 1 when a check finds something; 2 on a usage error.`;

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const SCAN_DIRS = ["apps/site/src", "packages/shared/src"];
const SCAN_EXT = /\.(ts|tsx|astro|md|mjs)$/;

function sourceFiles(): { file: string; text: string }[] {
  const out: { file: string; text: string }[] = [];
  const walk = (dir: string) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (SCAN_EXT.test(e.name)) out.push({ file: relative(ROOT, p), text: readFileSync(p, "utf8") });
    }
  };
  for (const d of SCAN_DIRS) walk(join(ROOT, d));
  return out;
}

async function readMeta(useApi: boolean): Promise<Meta> {
  if (useApi) {
    const api = (process.env.API_URL ?? "http://localhost:3001").replace(/\/$/, "");
    const res = await fetch(`${api}/api/meta`);
    if (!res.ok) throw new Error(`GET /api/meta -> ${res.status} (API_URL=${api})`);
    return (await res.json()) as Meta;
  }
  const { db, close } = await openDb({ max: 1 });
  try {
    return await getMeta(db);
  } finally {
    await close();
  }
}

async function main(): Promise<number> {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    console.log(USAGE);
    return 0;
  }
  const parsed = parseCheckArgs(args);
  if ("error" in parsed) {
    console.error(`${parsed.error}\n${USAGE}`);
    return 2;
  }
  const kinds = new Set(parsed.kinds);
  const { maxDays } = parsed;

  const report: string[] = [];
  let failed = false;

  if (kinds.has("sources")) {
    const rows = overdueSources(await readMeta(parsed.api), new Date());
    report.push(overdueSourcesText(rows));
    failed ||= rows.length > 0;
  }

  if (kinds.has("reviews") || kinds.has("links")) {
    const files = sourceFiles();
    if (kinds.has("reviews")) {
      const found: ReviewDate[] = files.flatMap((f) => findReviewDates(f.file, f.text));
      const rows = staleReviews(found, new Date().toISOString().slice(0, 10), maxDays);
      report.push(staleReviewsText(rows, found.length, maxDays));
      failed ||= rows.length > 0;
    }
    if (kinds.has("links")) {
      const links = new Map<string, string[]>();
      for (const f of files) for (const u of extractLinks(f.text)) links.set(u, [...(links.get(u) ?? []), f.file]);
      const results = await checkLinks(links);
      report.push(linksText(results));
      failed ||= results.some((r) => r.state === "broken");
    }
  }

  const text = report.join("\n\n");
  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `\`\`\`\n${text}\n\`\`\`\n`);
  return failed ? 1 : 0;
}

main().then(
  (code) => process.exit(code),
  (err) => {
    console.error(err);
    process.exit(2);
  },
);
