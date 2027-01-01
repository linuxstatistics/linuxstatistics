import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import { initPgliteDb } from "@linux-statistics/db";
import type { FetchLike } from "../src/http.js";
import { changedManifestUrls, syncIndexNow } from "../src/indexnow-sync.js";
import { MANIFEST_PATH, MANIFEST_VERSION, parseManifest, sitemapFiles, sitemapPages } from "../src/indexnow-manifest.js";
import { pageFingerprint, writeIndexNowManifest } from "../src/indexnow-build.js";

const SITE = "https://example.org";
const HOME = `${SITE}/`;
const GUIDE = `${SITE}/best/nvidia/`;
const ADDED = `${SITE}/compare/`;
const OLD = `${SITE}/old/`;
const A = "a".repeat(64);
const B = "b".repeat(64);
const VERSION = MANIFEST_VERSION;

let database: Awaited<ReturnType<typeof initPgliteDb>>;
beforeAll(async () => { database = await initPgliteDb(); });
afterAll(async () => { await database?.client.close(); });

const manifest = (pages: Record<string, string>) => ({ version: VERSION, pages });
const xml = (root: string, tag: string, urls: string[]) =>
  `<${root} xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((url) => `<${tag}><loc>${url}</loc></${tag}>`).join("")}</${root}>`;

test("submits additions, edits and removals only; refuses a fingerprint version change", () => {
  const before = manifest({ [HOME]: A, [GUIDE]: A, [OLD]: A });
  const after = manifest({ [HOME]: A, [GUIDE]: B, [ADDED]: A });
  expect(changedManifestUrls(before, after)).toEqual([GUIDE, ADDED, OLD].sort());
  expect(changedManifestUrls(after, after)).toEqual([]);
  expect(() => changedManifestUrls(before, { ...after, version: VERSION + 1 })).toThrow("rebaseline");
});

test("rejects an invalid manifest, bad canonical URLs and external child sitemaps", () => {
  for (const input of [
    manifest({}), manifest({ [HOME]: "invalid" }), manifest({ [`${SITE}/path/?a=b`]: A }),
    manifest({ [`${SITE}`]: A }), manifest({ "https://elsewhere.example/": A }),
    { version: 0, pages: { [HOME]: A } },
  ]) {
    expect(() => parseManifest(SITE, input)).toThrow();
  }
  expect(() => sitemapFiles(SITE, xml("sitemapindex", "sitemap", ["https://elsewhere.example/sitemap-0.xml"]))).toThrow();
});

function html(url: string, content: string, title = "A hardware guide", description = "A guide to supported hardware") {
  return `<!doctype html><html><head><title>${title}</title><meta name="description" content="${description}"><link rel="canonical" href="${url}"></head><body><main>${content}</main></body></html>`;
}

test("fingerprints visible edits and source links, but ignores build and live rank churn", () => {
  const compare = `${SITE}/compare/a-vs-b/`;
  const page = (rank: number, build: string, source: string, answer: string) => html(compare, `
    <h1>A vs B</h1>
    <p class="lede" data-indexnow-ignore>A draws more interest (#${rank} vs #50).</p>
    <p>Use ${answer}. <a href="${source}">Source</a></p>
    <table class="compare-table"><tbody>
      <tr><th>Popularity rank (12 months)</th><td>${rank}</td></tr>
      <tr><th>Latest release</th><td>2026.12</td></tr>
    </tbody></table>
    <section class="faq"><details data-indexnow-ignore><summary>Which is more popular?</summary><p>A is #${rank}.</p></details></section>
    <script src="/_astro/${build}.js"></script>`,
    "A vs B", `Compare A and B. A draws more interest (#${rank} vs #50).`);
  const digest = pageFingerprint(compare, page(3, "first", "/source/", "the standard ISO"));
  expect(pageFingerprint(compare, page(8, "second", "/source/", "the  standard ISO"))).toBe(digest);
  expect(pageFingerprint(compare, page(8, "second", "/another-source/", "the standard ISO"))).not.toBe(digest);
  expect(pageFingerprint(compare, page(8, "second", "/source/", "the NVIDIA ISO"))).not.toBe(digest);
  expect(pageFingerprint(compare, page(8, "second", "/source/", "the standard ISO").replace("2026.12", "2027.01"))).not.toBe(digest);
  expect(() => pageFingerprint(compare, html(GUIDE, "<h1>Not the comparison</h1>"))).toThrow("canonical page");
  expect(pageFingerprint(compare, html(compare, "<h1>Comparison</h1>").replace("</head>", '<meta name="robots" content="noindex"></head>'))).toBeNull();
});

test("normalizes home rank metadata and recommendation order without dropping guide text", () => {
  const home = (leader: string, rank: number) => html(HOME,
    `<div class="mast"><h1>${leader} holds #1</h1><p><span data-indexnow-ignore>${leader} is #${rank}.</span>Our methodology.</p></div>
     <section aria-label="Rankings"><p>${leader}</p></section>`,
    `${leader} is #1. Linux distro rankings | LinuxStatistics`,
    `The most popular Linux distros right now: ${leader}. Rankings for ${rank + 500} distributions from an open interest index.`);
  expect(pageFingerprint(HOME, home("Mint", 1))).toBe(pageFingerprint(HOME, home("Arch", 2)));
  const best = (picks: string[], guidance: string) => html(GUIDE, `<h1>NVIDIA</h1><p>${guidance}</p><ol class="best-list">${
    picks.map((name, i) => `<li><h2><span class="best-n">${i + 1}</span><a href="/distro/${name}/">${name}</a></h2></li>`).join("")
  }</ol>`);
  const digest = pageFingerprint(GUIDE, best(["mint", "arch"], "Check the GPU."));
  expect(pageFingerprint(GUIDE, best(["arch", "mint"], "Check the GPU."))).toBe(digest);
  expect(pageFingerprint(GUIDE, best(["arch", "mint"], "Check the exact GPU first."))).not.toBe(digest);
  const desktop = `${SITE}/desktop/gnome-vs-cosmic/`;
  const desktopComparison = (names: string[]) => html(desktop,
    `<h1>GNOME vs COSMIC</h1><ul class="dr-stack">${names.map((name) =>
      `<li><a href="/distro/${name}/">${name}</a></li>`).join("")}</ul>`);
  expect(pageFingerprint(desktop, desktopComparison(["mint", "arch"])))
    .toBe(pageFingerprint(desktop, desktopComparison(["arch", "mint"])));
});

test("keeps the manifest and sitemap aligned when a build-time decision makes a page noindex", () => {
  const dist = mkdtempSync(join(tmpdir(), "indexnow-test-"));
  try {
    const sitemap = join(dist, "sitemap-0.xml");
    mkdirSync(join(dist, "old"));
    writeFileSync(join(dist, "sitemap-index.xml"), xml("sitemapindex", "sitemap", [`${SITE}/sitemap-0.xml`]));
    writeFileSync(sitemap, xml("urlset", "url", [HOME, OLD]));
    writeFileSync(join(dist, "index.html"), html(HOME, "<h1>Home</h1>"));
    writeFileSync(join(dist, "old", "index.html"), html(OLD, "<h1>Old</h1>").replace("</head>", '<meta name="robots" content="noindex"></head>'));

    expect(writeIndexNowManifest(dist, SITE)).toBe(1);
    expect(sitemapPages(SITE, [readFileSync(sitemap, "utf8")])).toEqual([HOME]);
    const output = parseManifest(SITE, JSON.parse(readFileSync(join(dist, MANIFEST_PATH), "utf8")));
    expect(Object.keys(output.pages)).toEqual([HOME]);
  } finally {
    rmSync(dist, { recursive: true, force: true });
  }
});

test("bootstraps the audited subset, retries failed submissions, and preserves state on sitemap mismatch", async () => {
  let pages = { [HOME]: A, [GUIDE]: A, [OLD]: A };
  let sitemapOverride: string[] | undefined;
  let status = 202;
  let sitemapReads = 0;
  const sent: string[][] = [];
  const fetcher: FetchLike = async (url, options) => {
    if (url === `${SITE}${MANIFEST_PATH}`) return Response.json(manifest(pages));
    if (url === `${SITE}/sitemap-index.xml`) return new Response(xml("sitemapindex", "sitemap", [`${SITE}/sitemap-0.xml`]));
    if (url === `${SITE}/sitemap-0.xml`) {
      sitemapReads++;
      return new Response(xml("urlset", "url", sitemapOverride ?? Object.keys(pages)));
    }
    expect(url).toBe("https://api.indexnow.org/indexnow");
    expect(options?.method).toBe("POST");
    sent.push(JSON.parse(String(options?.body)).urlList);
    return new Response(null, { status });
  };
  const releaseBaseline = manifest({ [HOME]: B, [GUIDE]: A, [OLD]: A, [`${SITE}/removed/`]: A });
  const sync = () => syncIndexNow(database.db, SITE, {
    fetch: fetcher,
    bootstrapBaseline: releaseBaseline,
    bootstrapPaths: ["/best/nvidia/"],
  });
  const firstBatch = [GUIDE, HOME, `${SITE}/removed/`];
  expect(await sync()).toEqual({ bootstrapped: true, submitted: 3 });
  expect(sent).toEqual([firstBatch]);
  expect(await sync()).toEqual({ bootstrapped: false, submitted: 0 });
  expect(sent).toHaveLength(1);

  pages = { [HOME]: A, [GUIDE]: B, [ADDED]: A };
  sitemapOverride = [HOME, GUIDE];
  const readsBefore = sitemapReads;
  await expect(sync()).rejects.toThrow("live sitemap disagree");
  expect(sitemapReads - readsBefore).toBe(2);
  expect(sent).toHaveLength(1);

  sitemapOverride = undefined;
  status = 429;
  await expect(sync()).rejects.toThrow("429");
  status = 200;
  expect(await sync()).toEqual({ bootstrapped: false, submitted: 3 });
  const expected = [GUIDE, ADDED, OLD].sort();
  expect(sent).toEqual([firstBatch, expected, expected]);
  expect(await sync()).toEqual({ bootstrapped: false, submitted: 0 });
  expect(sent).toHaveLength(3);
});
