import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join, relative, isAbsolute } from "node:path";
import { load } from "cheerio";
import { MANIFEST_PATH, MANIFEST_VERSION, sitemapFiles, sitemapPages } from "./indexnow-manifest.js";

const normalized = (value: string) => value.replace(/\s+/g, " ").trim();
const MONTH = / \((?:January|February|March|April|May|June|July|August|September|October|November|December) \d{4}\)(?= \||$)/;
const RANK_ROWS = /^(Popularity rank \(12 months\)|Rank last month|Index)$/;

export function pageFingerprint(url: string, html: string): string | null {
  const $ = load(html);
  const head = $("head");
  const canonical = head.find('link[rel="canonical"]');
  const main = $("main");
  const robots = head.find('meta[name="robots" i], meta[name="bingbot" i]').map((_, meta) => $(meta).attr("content") ?? "").get();
  if (robots.some((value) => /\b(noindex|none)\b/i.test(value))) return null;
  if (canonical.length !== 1 || canonical.attr("href") !== url || main.length !== 1) {
    throw new Error(`IndexNow sitemap URL must resolve to its own canonical page: ${url}`);
  }

  const path = new URL(url).pathname;
  let title = normalized(head.find("title").text());
  let description = normalized(head.find('meta[name="description"]').attr("content") ?? "");
  if (!title || !description) throw new Error(`IndexNow page missing title or description: ${url}`);

  // Ignore shared controls and known live widgets, not dates or numbers in authored copy.
  main.find("script, style, template, svg, [hidden], [data-indexnow-ignore], aside.side, .dstats-pop, .rank-periods, .best-topic-top").remove();
  main.find(".faq:not(:has(details))").remove();
  main.find(".key-facts li").filter((_, item) => $(item).find(".key-fact-source").text() === "Source: LinuxStatistics index").remove();
  main.find(".source-note").each((_, note) => {
    for (const child of $(note).contents()) {
      if (child.type === "text") child.data = child.data.replace(/(views on this site), built \d{4}-\d{2}-\d{2}(?=\.)/, "$1");
    }
  });

  if (path === "/") {
    title = title.replace(/^.* is #1\. /, "").replace("rankings and statistics", "rankings");
    description = description
      .replace(/^The most popular Linux distros right now: .*?\.\s+(?=Rankings for )/, "")
      .replace(/^Rankings for [\d,]+ (?:Linux )?distributions/, "Rankings for Linux distributions");
    main.find(".mast h1, .mast-switchers, section[aria-label='Rankings']").remove();
  } else if (path === "/rising/") {
    title = title.replace(/^(Rising Linux distros), .*?(?= \||$)/, "$1");
    description = description.replace(/^(The Linux distros gaining interest fastest in the last month\.).*/, "$1");
    main.find(".table-scroll:has(.rising-table)").remove();
  } else if (path.startsWith("/compare/") && path !== "/compare/") {
    description = description.replace(/\. [^.]+ draws more interest \(#[^)]*\)\.?$/, ".");
    main.find(".compare-table tbody tr").filter((_, row) => RANK_ROWS.test(normalized($(row).find("th").text()))).remove();
    main.find(".compare-table .th-sub").remove();
  } else if (path.startsWith("/best/") && path !== "/best/") {
    title = title.replace(MONTH, "");
    description = description.replace(/ Top picks: .*$/, "").replace(/ Ranked by our quiz engine, updated monthly\.$/, "");
    main.find(".best-n").remove();
    for (const list of main.find(".best-list")) {
      // The same recommendations in a different interest order are unchanged.
      const items = $(list).children("li").get().sort((a, b) =>
        ($(a).find("h2 a").attr("href") ?? "").localeCompare($(b).find("h2 a").attr("href") ?? ""));
      $(list).append(items);
    }
  } else if (path === "/stats/") {
    main.find(".legal-meta, section[aria-labelledby='rise-h']").remove();
  }

  for (const list of main.find(".desktop-ranked, .desktop-offered, .dr-stack")) {
    const items = $(list).children("li").get().sort((a, b) =>
      ($(a).find("a").attr("href") ?? "").localeCompare($(b).find("a").attr("href") ?? ""));
    $(list).append(items);
  }
  main.find(".dr-rank").remove();

  // Block boundaries separate words in minified HTML; inline tags keep their natural spacing.
  main.find("article, section, div, p, h1, h2, h3, h4, h5, h6, li, dt, dd, tr, td, th, br, summary, pre").before(" ").after(" ");
  const links = main.find("a[href]").map((_, link) => $(link).attr("href")).get();
  const content = [title, description, normalized(main.text()), links];
  return createHash("sha256").update(JSON.stringify(content)).digest("hex");
}

export function writeIndexNowManifest(dist: string, site: string): number {
  const index = readFileSync(join(dist, "sitemap-index.xml"), "utf8");
  const maps = sitemapFiles(site, index).map((url) => {
    const file = join(dist, new URL(url).pathname);
    return { file, xml: readFileSync(file, "utf8") };
  });
  const urls = sitemapPages(site, maps.map(({ xml }) => xml));
  const pages: Record<string, string> = {};
  const noindex = new Set<string>();
  for (const url of urls) {
    const target = join(dist, decodeURIComponent(new URL(url).pathname), "index.html");
    const within = relative(dist, target);
    if (within.startsWith("..") || isAbsolute(within)) throw new Error(`Invalid sitemap page path: ${url}`);
    const digest = pageFingerprint(url, readFileSync(target, "utf8"));
    if (digest === null) noindex.add(url);
    else pages[url] = digest;
  }
  if (!Object.keys(pages).length) throw new Error("No indexable URLs in the sitemap");
  // Some routes decide indexability from build-time data. The rendered robots tag wins.
  if (noindex.size) {
    for (const { file, xml } of maps) {
      const $ = load(xml, { xml: true });
      const excluded = $("urlset > url").filter((_, node) => noindex.has($(node).children("loc").text()));
      if (excluded.length) {
        excluded.remove();
        writeFileSync(file, $.xml());
      }
    }
  }
  writeFileSync(join(dist, MANIFEST_PATH), `${JSON.stringify({ version: MANIFEST_VERSION, pages })}\n`);
  return urls.length - noindex.size;
}
