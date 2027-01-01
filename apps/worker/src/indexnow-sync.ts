import { advanceIndexNowSnapshot, type Database } from "@linux-statistics/db";
import { USER_AGENT, type FetchLike } from "./http.js";
import { submitIndexNow } from "./indexnow.js";
import { MANIFEST_PATH, parseManifest, sitemapFiles, sitemapPages, type Manifest } from "./indexnow-manifest.js";

const BOOTSTRAP_PATHS = [
  "/compare/",
  "/compare/arch-vs-cachyos/",
  "/compare/bazzite-vs-opensuse/",
  "/compare/cachyos-vs-debian/",
  "/compare/cachyos-vs-fedora/",
  "/compare/cachyos-vs-mint/",
  "/compare/cachyos-vs-ubuntu/",
  "/compare/chromeos-vs-zorin/",
  "/compare/debian-vs-mx/",
  "/compare/fedora-vs-mx/",
  "/compare/fedora-vs-zorin/",
  "/compare/freebsd-vs-mint/",
  "/best/nvidia/",
  "/best/ai/",
  "/best/old-laptop/",
  "/desktop-share/",
  "/articles/state-of-linux-distros-november-2026/",
  "/distro/caelaris/",
  "/distro/kibaos/",
  "/distro/pakos/",
];

async function readLiveManifest(site: string, fetcher: FetchLike): Promise<Manifest> {
  const get = async (path: string) => {
    const url = new URL(path, site);
    const res = await fetcher(url.href, {
      redirect: "error",
      headers: { "User-Agent": USER_AGENT, "Cache-Control": "no-cache" },
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) throw new Error(`IndexNow could not read ${url.pathname}: HTTP ${res.status}`);
    return res;
  };

  // A production alias can change between reads. Compare complete sets before sending.
  for (let attempt = 0; attempt < 2; attempt++) {
    const [manifest, index] = await Promise.all([
      get(MANIFEST_PATH).then(async (res) => parseManifest(site, await res.json())),
      get("/sitemap-index.xml").then((res) => res.text()),
    ]);
    const maps = await Promise.all(sitemapFiles(site, index).map(async (url) => (await get(url)).text()));
    const pages = sitemapPages(site, maps);
    if (pages.length === Object.keys(manifest.pages).length && pages.every((url) => Object.hasOwn(manifest.pages, url))) {
      return manifest;
    }
  }
  throw new Error("IndexNow manifest and live sitemap disagree");
}

export function changedManifestUrls(previous: Manifest, current: Manifest): string[] {
  if (previous.version !== current.version) {
    throw new Error("IndexNow fingerprint version changed; an explicit rebaseline is required");
  }
  const changed = Object.keys(current.pages).filter((url) => current.pages[url] !== previous.pages[url]);
  const removed = Object.keys(previous.pages).filter((url) => !Object.hasOwn(current.pages, url));
  return [...changed, ...removed].sort();
}

export async function syncIndexNow(
  db: Database,
  site: string,
  { fetch: fetcher = fetch, bootstrapBaseline, bootstrapPaths = BOOTSTRAP_PATHS }: {
    fetch?: FetchLike;
    bootstrapBaseline: Manifest;
    bootstrapPaths?: readonly string[];
  },
): Promise<{ submitted: number; bootstrapped: boolean }> {
  const origin = new URL(site).origin;
  let submitted = 0;
  let bootstrapped = false;
  await advanceIndexNowSnapshot(db, origin, async (previous) => {
    const current = await readLiveManifest(origin, fetcher);
    if (!previous) {
      bootstrapped = true;
      const baseline = parseManifest(origin, bootstrapBaseline);
      const audited = bootstrapPaths.map((path) => new URL(path, origin).href);
      const changes = changedManifestUrls(baseline, current);
      // Include changes between the release baseline and the first scheduled run.
      submitted = await submitIndexNow(origin, [...new Set([...audited, ...changes])], { fetch: fetcher });
      return current;
    }

    const urls = changedManifestUrls(previous, current);
    if (!urls.length) return;
    submitted = await submitIndexNow(origin, urls, { fetch: fetcher });
    return current;
  });
  return { submitted, bootstrapped };
}
