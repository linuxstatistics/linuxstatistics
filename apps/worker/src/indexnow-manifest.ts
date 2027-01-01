import { load } from "cheerio";
import { changedUrls } from "./indexnow.js";

export const MANIFEST_PATH = "/indexnow-manifest.json";
export const MANIFEST_VERSION = 1;

export interface Manifest {
  version: number;
  pages: Record<string, string>;
}

function canonicalUrls(site: string, urls: string[]): string[] {
  const valid = changedUrls(site, urls);
  if (valid.length !== urls.length || valid.some((url, i) => url !== urls[i] || url.includes("?"))) {
    throw new Error("IndexNow manifest and sitemap require unique, canonical URLs without parameters");
  }
  return valid;
}

export function sitemapLocations(site: string, xml: string, root: "sitemapindex" | "urlset"): string[] {
  const $ = load(xml, { xml: true });
  const parent = $.root().children();
  const entry = root === "sitemapindex" ? "sitemap" : "url";
  if (parent.length !== 1 || !parent.is(root)) throw new Error(`Expected a sitemap ${root}`);
  const locations = parent.children(entry).map((_, item) => {
    const loc = $(item).children("loc");
    if (loc.length !== 1) throw new Error("Sitemap entry needs exactly one location");
    return loc.text().trim();
  }).get();
  return canonicalUrls(site, locations);
}

export function sitemapFiles(site: string, xml: string): string[] {
  const files = sitemapLocations(site, xml, "sitemapindex");
  if (files.some((url) => !/^\/sitemap-\d+\.xml$/.test(new URL(url).pathname))) {
    throw new Error("Unexpected child sitemap path");
  }
  return files;
}

export function sitemapPages(site: string, maps: string[]): string[] {
  return canonicalUrls(site, maps.flatMap((xml) => sitemapLocations(site, xml, "urlset"))).sort();
}

export function parseManifest(site: string, input: unknown): Manifest {
  if (!input || typeof input !== "object" || !("version" in input) || input.version !== MANIFEST_VERSION ||
      !("pages" in input) || !input.pages || typeof input.pages !== "object" || Array.isArray(input.pages)) {
    throw new Error("Unsupported or invalid IndexNow manifest");
  }
  const entries = Object.entries(input.pages);
  canonicalUrls(site, entries.map(([url]) => url));
  if (entries.some(([, digest]) => typeof digest !== "string" || !/^[0-9a-f]{64}$/.test(digest))) {
    throw new Error("Invalid IndexNow page fingerprint");
  }
  return { version: MANIFEST_VERSION, pages: Object.fromEntries(entries) };
}
