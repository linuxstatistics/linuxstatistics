import { expect, test } from "vitest";
import type { Meta } from "@linux-statistics/shared";
import { parseCheckArgs } from "../src/checks/args.js";
import { checkLink, checkLinks, extractLinks, linksText, siteOf, stateOf } from "../src/checks/links.js";
import { findReviewDates, staleReviews, staleReviewsText } from "../src/checks/reviews.js";
import { overdueSources, overdueSourcesText, SOURCE_MAX_AGE_DAYS } from "../src/checks/sources.js";

const NOW = new Date("2026-12-04T12:00:00Z");
const src = (source: Meta["sources"][number]["source"], lastSuccessAt: string | null): Meta["sources"][number] => ({
  source,
  lastSuccessAt,
  status: lastSuccessAt ? "success" : "never",
});

test("sources: a monthly source three weeks old is fine, a skipped month is overdue", () => {
  const meta: Meta = {
    trackedDistros: 1,
    sources: [
      src("distrowatch", "2026-12-04T03:00:00Z"),
      src("wikipedia", "2026-11-12T17:00:00Z"),
      src("statcounter", "2026-10-02T03:00:00Z"),
      src("github", "2026-11-20T03:00:00Z"),
      src("endoflife", null),
    ],
  };
  const rows = overdueSources(meta, NOW);
  expect(rows.map((r) => r.source)).toEqual(["statcounter", "github", "endoflife"]);
  expect(rows[0]).toMatchObject({ ageDays: 63, maxDays: SOURCE_MAX_AGE_DAYS.statcounter });
  expect(rows[2]).toMatchObject({ ageDays: null, lastSuccessAt: null });
  const text = overdueSourcesText(rows);
  expect(text).toContain("statcounter last succeeded 63 days ago (2026-10-02), limit 36");
  expect(text).toContain("endoflife has never succeeded");
  expect(overdueSourcesText([])).toBe("sources: all within their limits");
});

test("sources: exactly at the limit is not overdue; a bad timestamp is", () => {
  const at = (days: number) => new Date(NOW.getTime() - days * 86_400_000).toISOString();
  const meta: Meta = { trackedDistros: 1, sources: [src("distrowatch", at(3)), src("github", at(11)), src("wikidata", "nonsense")] };
  expect(overdueSources(meta, NOW).map((r) => [r.source, r.ageDays])).toEqual([
    ["github", 11],
    ["wikidata", null],
  ]);
});

test("reviews: finds constants, comments and front matter; skips lines without a marker or a real date", () => {
  const text = [
    'export const HARDWARE_REVIEWED = "2026-11-15";',
    "/** Dates checked 2026-11-05 against the vendor's page. */",
    " * covered. Checked 2026-11-05, 2026-11-13",
    "checked: 2026-12-04",
    'const released = "2026-01-01";',
    "// reviewed weekly, no date here",
    "// checked 2026-13-40",
    'evidence: "checked the mirror copy (commit 1c304ff, 2026-09-01)",',
  ].join("\n");
  const found = findReviewDates("a.ts", text);
  expect(found.map((r) => [r.line, r.date])).toEqual([
    [1, "2026-11-15"],
    [2, "2026-11-05"],
    [3, "2026-11-13"],
    [4, "2026-12-04"],
  ]);
});

test("reviews: only dates older than the limit are stale, oldest first", () => {
  const found = findReviewDates("a.ts", "// checked 2026-08-01\n// checked 2026-09-05\n// reviewed 2026-11-20\n// checked 2026-05-01");
  const rows = staleReviews(found, "2026-12-04", 90);
  expect(rows.map((r) => [r.date, r.ageDays])).toEqual([
    ["2026-05-01", 217],
    ["2026-08-01", 125],
  ]);
  expect(staleReviews(found, "2026-12-04", 90).some((r) => r.date === "2026-09-05")).toBe(false);
  expect(staleReviewsText(rows, found.length, 90)).toContain("2 of 4 review dates are older than 90 days");
  expect(staleReviewsText([], 4, 90)).toBe("reviews: 4 review dates, none older than 90 days");
});

test("links: extracts external page links and leaves out our own, placeholders and templates", () => {
  const text = [
    '{ href: "https://docs.distro.test/install/", name: "Guide" },',
    "See [the page](https://vendor.test/a_b(c)) and (https://vendor.test/end).",
    "const u = `https://api.vendor.test/${slug}`;",
    '"https://linuxstatistics.com/about/" "http://localhost:3001/api" "https://schema.org/FAQPage"',
    '"https://docs.distro.test/install/"',
    'evidence: "repo file: mirrorlist=https://mirror.distro.test/rolling/..., countme=1"',
    " * Portal login link (https://portal.vendor.test/p/login/...): sponsors cancel here.",
    " * See https://comment.vendor.test/notes for background.",
    '"https://mirror.distro.test/$releasever/baseos"',
    "- https://list.vendor.test/item",
    "  > https://quote.vendor.test/said",
  ].join("\n");
  expect(extractLinks(text).sort()).toEqual([
    "https://docs.distro.test/install/",
    "https://list.vendor.test/item",
    "https://quote.vendor.test/said",
    "https://vendor.test/a_b(c)",
    "https://vendor.test/end",
  ]);
});

test("links: only gone pages and dead hosts are broken; refusals and errors are unchecked", async () => {
  expect([200, 301, 404, 410, 403, 429, 500].map(stateOf)).toEqual(["ok", "ok", "broken", "broken", "unchecked", "unchecked", "unchecked"]);
  const answers: Record<string, () => Promise<Response>> = {
    "https://a.test/ok": async () => new Response("", { status: 200 }),
    "https://a.test/gone": async () => new Response("", { status: 404 }),
    "https://b.test/refused": async () => new Response("", { status: 403 }),
    "https://c.test/dead": async () => {
      throw Object.assign(new TypeError("fetch failed"), { cause: { code: "ENOTFOUND" } });
    },
    "https://d.test/slow": async () => {
      throw Object.assign(new Error("timed out"), { name: "TimeoutError" });
    },
  };
  const seen: string[] = [];
  const fake = async (url: string, init?: RequestInit) => {
    seen.push(url);
    expect(new Headers(init?.headers).get("user-agent")).toContain("linux-statistics-bot");
    return answers[url]!();
  };
  const links = new Map(Object.keys(answers).map((u) => [u, ["x.ts"]]));
  const results = await checkLinks(links, { fetch: fake });
  expect(seen.sort()).toEqual(Object.keys(answers).sort());
  expect(Object.fromEntries(results.map((r) => [r.url, [r.state, r.detail]]))).toEqual({
    "https://a.test/ok": ["ok", "200"],
    "https://a.test/gone": ["broken", "404"],
    "https://b.test/refused": ["unchecked", "403"],
    "https://c.test/dead": ["broken", "host not found"],
    "https://d.test/slow": ["unchecked", "timeout"],
  });
  const text = linksText(results);
  expect(text).toContain("5 checked, 2 broken, 0 moved, 2 could not be checked");
  expect(text).toContain("https://a.test/gone  (404)  x.ts");
});

test("links: a redirect to a different page is reported as moved; a slash or www change is not", async () => {
  const to = (finalUrl: string) => async () => {
    const res = new Response("", { status: 200 });
    Object.defineProperty(res, "url", { value: finalUrl });
    return res;
  };
  expect((await checkLink("https://old.test/tutorial", to("https://docs.new.test/tutorial/"))).movedTo).toBe("https://docs.new.test/tutorial/");
  expect((await checkLink("https://same.test/page", to("https://www.same.test/page/"))).movedTo).toBeUndefined();
});

test("links: hosts of one site share a queue, so their links never run at the same time", async () => {
  expect([siteOf("www.vendor.test"), siteOf("docs.vendor.test"), siteOf("vendor.test")]).toEqual(["vendor.test", "vendor.test", "vendor.test"]);
  let active = 0;
  let most = 0;
  const fake = async () => {
    active++;
    most = Math.max(most, active);
    await new Promise((r) => setTimeout(r, 5));
    active--;
    return new Response("", { status: 200 });
  };
  const urls = ["https://www.vendor.test/a", "https://docs.vendor.test/b", "https://vendor.test/c", "https://cdn.vendor.test/d"];
  const results = await checkLinks(new Map(urls.map((u) => [u, ["x.ts"]])), { fetch: fake });
  expect(results).toHaveLength(4);
  expect(most).toBe(1);
});

test("reviews: a date whose page has its own shorter limit is left out", () => {
  expect(findReviewDates("a.ts", 'export const STATUS_REVIEWED = "2026-01-01";\nexport const OTHER_REVIEWED = "2026-01-01";').map((r) => r.line)).toEqual([2]);
});

test("sources: a source with no limit counts as overdue", () => {
  const meta: Meta = { trackedDistros: 1, sources: [src("github", NOW.toISOString())] };
  const rows = overdueSources(meta, new Date(NOW.getTime() + 86_400_000), {} as Parameters<typeof overdueSources>[2] & object);
  expect(rows).toMatchObject([{ source: "github", ageDays: 1, maxDays: 0 }]);
});

test("arguments: kinds repeat or take a comma list; anything unknown is refused", () => {
  expect(parseCheckArgs(["--kind", "sources,links", "--kind", "reviews", "--api", "--max-days", "30"])).toEqual({
    kinds: ["sources", "links", "reviews"],
    api: true,
    maxDays: 30,
  });
  expect(parseCheckArgs(["--kind", "sources"])).toEqual({ kinds: ["sources"], api: false, maxDays: 90 });
  for (const bad of [[], ["--kind"], ["--kind", "nope"], ["--kinds", "links"], ["--kind", "links", "--max-days", "0"], ["--kind", "links", "--max-days"]]) {
    expect(parseCheckArgs(bad)).toHaveProperty("error");
  }
});
