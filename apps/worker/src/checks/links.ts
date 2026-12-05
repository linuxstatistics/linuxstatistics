import { USER_AGENT, type FetchLike } from "../http.js";

/**
 * Checks the external links written in the site's source. Only an answer that
 * says the page is gone (404, 410) or a host that no longer resolves counts as
 * broken. A refusal (401, 403, 429), a server error or a timeout is reported
 * as unchecked: it says nothing about the link, and we never retry or change
 * the User-Agent to get past it.
 */
export type LinkState = "ok" | "broken" | "unchecked";

export interface LinkResult {
  url: string;
  state: LinkState;
  /** HTTP status, or a short reason when there was no answer. */
  detail: string;
  /** Where the link ended up, when that is a different page. */
  movedTo?: string;
  /** Source files that contain the link. */
  files: string[];
}

const URL_RE = /https?:\/\/[^\s"'`<>\]}\\]+/g;

/** Hosts that are ours, are placeholders, or are identifiers and not pages. */
const SKIP_HOSTS = new Set([
  "linuxstatistics.com",
  "www.linuxstatistics.com",
  "linuxrankings.com",
  "localhost",
  "127.0.0.1",
  "example.com",
  "example.org",
  "schema.org",
  "www.w3.org",
]);

/**
 * Addresses the source quotes as evidence of what a system contacts. They are
 * endpoints, not pages, and answer 404 to a plain GET.
 */
const NOT_PAGES = new Set(["https://usage.truenas.com/submit"]);

/**
 * Pure: the external page links in a source file. A link counts when it starts
 * a quoted value, a Markdown link target or an autolink (`"…"`, `(…)`, `<…>`),
 * or stands first on its line.
 * An address in the middle of prose or of a quoted config line ("mirrorlist=…"),
 * one with a variable in it (`${slug}`, `$releasever`) and one cut short with
 * "..." are left out: they are not links a visitor can follow.
 */
export function extractLinks(text: string): string[] {
  const out = new Set<string>();
  for (const m of text.matchAll(URL_RE)) {
    let u = m[0];
    const before = m.index > 0 ? text[m.index - 1]! : "\n";
    const lineStart = text.lastIndexOf("\n", m.index - 1) + 1;
    // First on its line, allowing indentation and a Markdown list or quote marker ("- ", "> ").
    const firstOnLine = /^\s*(?:[-+>]\s*)?$/.test(text.slice(lineStart, m.index));
    if (!"\"'`(<".includes(before) && !firstOnLine) continue;
    if (u.includes("$") || /\.{3}[).,:;]*$/.test(u)) continue;
    // A closing bracket belongs to the link only when the link opened it ("…/Foo_(bar)").
    for (;;) {
      const before = u;
      u = u.replace(/[.,;:!?]+$/, "");
      if (u.endsWith(")") && u.split(")").length > u.split("(").length) u = u.slice(0, -1);
      if (u === before) break;
    }
    let host: string;
    try {
      host = new URL(u).hostname;
    } catch {
      continue;
    }
    if (!host.includes(".") || SKIP_HOSTS.has(host) || NOT_PAGES.has(u)) continue;
    out.add(u);
  }
  return [...out];
}

/** Pure: what a status code says about a link. */
export function stateOf(status: number): LinkState {
  if (status >= 200 && status < 400) return "ok";
  if (status === 404 || status === 410) return "broken";
  return "unchecked";
}

const samePage = (a: string, b: string) => {
  try {
    const x = new URL(a), y = new URL(b);
    const norm = (u: URL) => `${u.hostname.replace(/^www\./, "")}${u.pathname.replace(/\/$/, "")}`;
    return norm(x) === norm(y);
  } catch {
    return true;
  }
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** One GET, no retry. A host that does not resolve is broken; any other failure is unchecked. */
export async function checkLink(url: string, doFetch: FetchLike = fetch, timeoutMs = 20_000): Promise<Omit<LinkResult, "files">> {
  try {
    const res = await doFetch(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "text/html,*/*;q=0.8" },
      redirect: "follow",
      signal: AbortSignal.timeout(timeoutMs),
    });
    await res.body?.cancel().catch(() => {});
    const state = stateOf(res.status);
    const movedTo = state === "ok" && res.url && !samePage(url, res.url) ? res.url : undefined;
    return { url, state, detail: String(res.status), ...(movedTo ? { movedTo } : {}) };
  } catch (err) {
    const cause = (err as { cause?: { code?: string } }).cause?.code ?? "";
    if (cause === "ENOTFOUND") return { url, state: "broken", detail: "host not found" };
    const name = (err as Error).name;
    return { url, state: "unchecked", detail: name === "TimeoutError" ? "timeout" : cause || name || "network error" };
  }
}

/** The site a host belongs to: its last two labels, so www.x.org, docs.x.org and x.org share a queue. */
export const siteOf = (host: string) => host.split(".").slice(-2).join(".");

/**
 * Check every link: sites run side by side (at most `hosts` at once), links on
 * one site run one after another with a pause, so no site sees a burst.
 */
export async function checkLinks(
  links: Map<string, string[]>,
  opts: { fetch?: FetchLike; hosts?: number; delayMs?: number; timeoutMs?: number } = {},
): Promise<LinkResult[]> {
  const byHost = new Map<string, string[]>();
  for (const url of links.keys()) {
    const host = siteOf(new URL(url).hostname);
    byHost.set(host, [...(byHost.get(host) ?? []), url]);
  }
  const queue = [...byHost.values()];
  const results: LinkResult[] = [];
  const delayMs = opts.delayMs ?? (opts.fetch ? 0 : 1000);
  const worker = async () => {
    for (let urls = queue.shift(); urls; urls = queue.shift()) {
      for (const [i, url] of urls.entries()) {
        if (i > 0 && delayMs) await sleep(delayMs);
        const r = await checkLink(url, opts.fetch, opts.timeoutMs);
        results.push({ ...r, files: links.get(url) ?? [] });
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(opts.hosts ?? 8, queue.length) }, worker));
  return results.sort((a, b) => a.url.localeCompare(b.url));
}

export function linksText(results: LinkResult[]): string {
  const broken = results.filter((r) => r.state === "broken");
  const unchecked = results.filter((r) => r.state === "unchecked");
  const moved = results.filter((r) => r.movedTo);
  const row = (r: LinkResult) => `  ${r.url}  (${r.detail})  ${r.files.join(", ")}`;
  const lines = [`links: ${results.length} checked, ${broken.length} broken, ${moved.length} moved, ${unchecked.length} could not be checked`];
  if (broken.length) lines.push("broken:", ...broken.map(row));
  if (moved.length) lines.push("moved (still work):", ...moved.map((r) => `  ${r.url}  ->  ${r.movedTo}  ${r.files.join(", ")}`));
  if (unchecked.length) lines.push("could not be checked (refused, server error or timeout):", ...unchecked.map(row));
  return lines.join("\n");
}
