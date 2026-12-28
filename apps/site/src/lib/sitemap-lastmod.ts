import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { POLICIES_UPDATED } from "../config/site";
import { readFrontmatter } from "./frontmatter";
import { STATUS_REVIEWED } from "./miami-status";

/**
 * Sitemap <lastmod> per page: the date its main content last changed, not the
 * build time. Pages without a date we can stand behind get none (the sitemap
 * protocol makes lastmod optional, and search engines ignore dates that move
 * on every build).
 */
export interface LastmodContext {
  /** Published article slug -> updated or published date (YYYY-MM-DD). */
  articles: Record<string, string>;
  /** Legal pages' last change (YYYY-MM-DD). */
  policies: string;
}

const POLICY_PAGES = new Set(["/privacy/", "/terms/"]);

export function lastmodFor(url: string, ctx: LastmodContext): string | undefined {
  const path = new URL(url).pathname;
  if (POLICY_PAGES.has(path)) return ctx.policies;
  if (path === "/can-i-run/gta-vi/") return STATUS_REVIEWED;
  const article = path.match(/^\/articles\/([^/]+)\/$/)?.[1];
  return article ? ctx.articles[article] : undefined;
}

const day = (v: unknown) => {
  const d = new Date(String(v));
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString().slice(0, 10);
};

/** Article dates from the published articles folder (drafts never reach the sitemap). */
export function articleDates(dir: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".md"))) {
    const fm = readFrontmatter(readFileSync(join(dir, f), "utf8"));
    if (!fm || fm.data.draft === "true") continue;
    const date = day(fm.data.updated) ?? day(fm.data.published);
    if (date) out[f.replace(/\.md$/, "")] = date;
  }
  return out;
}

export function loadLastmodContext(articlesDir: string): LastmodContext {
  return { articles: articleDates(articlesDir), policies: POLICIES_UPDATED };
}
