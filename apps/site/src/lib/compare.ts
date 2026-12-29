import type { DistroListItem } from "@linux-statistics/shared";

/** Canonical compare slug: the two keys in alphabetical order. */
export function compareSlug(a: string, b: string): string {
  const [x, y] = [a, b].sort();
  return `${x}-vs-${y}`;
}

/** Split "a-vs-b" back into its two keys; null if it isn't a compare slug. */
export function parseCompareSlug(slug: string, known: ReadonlySet<string>): [string, string] | null {
  // Keys can contain "-", so try every "-vs-" split and keep the one where both sides exist.
  let i = slug.indexOf("-vs-");
  while (i !== -1) {
    const a = slug.slice(0, i);
    const b = slug.slice(i + 4);
    if (known.has(a) && known.has(b) && a !== b) return [a, b];
    i = slug.indexOf("-vs-", i + 1);
  }
  return null;
}

/**
 * The comparisons beginners actually ask about, in display order. Listed on
 * /compare/ and always prerendered; pairs whose distros aren't tracked are skipped.
 */
export const FEATURED_PAIRS: readonly [string, string][] = [
  ["mint", "ubuntu"],
  ["fedora", "ubuntu"],
  ["mint", "popos"],
  ["debian", "ubuntu"],
  ["mint", "zorin"],
  ["fedora", "mint"],
  ["kubuntu", "ubuntu"],
  ["arch", "manjaro"],
  ["bazzite", "popos"],
  ["fedora", "opensuse"],
  ["cachyos", "mint"],
  ["arch", "ubuntu"],
];

/** Featured pairs whose two distros are tracked, in display order (use compareSlug for the URL). */
export function featuredPairs(items: Pick<DistroListItem, "slug">[]): [string, string][] {
  const known = new Set(items.map((d) => d.slug));
  return FEATURED_PAIRS.filter(([a, b]) => known.has(a) && known.has(b)).map(([a, b]) => [a, b]);
}

// Freeze the pairs already in the sitemap, and retain older pairs found in Search Console.
// Ranks can change on every build; they must not decide whether a published URL exists.
const PUBLISHED_GROUP = ["arch", "bazzite", "chromeos", "debian", "fedora", "mint", "nixos", "omarchy", "popos", "ubuntu"];
const RESTORED_PAIRS: readonly [string, string][] = [
  ["arch", "cachyos"],
  ["bazzite", "opensuse"],
  ["cachyos", "debian"],
  ["cachyos", "fedora"],
  ["cachyos", "ubuntu"],
  ["chromeos", "zorin"],
  ["debian", "mx"],
  ["fedora", "mx"],
  ["fedora", "zorin"],
  ["freebsd", "mint"],
];

export function publishedPairs(items: Pick<DistroListItem, "slug">[]): [string, string][] {
  const known = new Set(items.map((d) => d.slug));
  const pairs = new Map<string, [string, string]>();
  const add = (a: string, b: string) => {
    if (!known.has(a) || !known.has(b)) return;
    pairs.set(compareSlug(a, b), a < b ? [a, b] : [b, a]);
  };
  for (const [a, b] of FEATURED_PAIRS) add(a, b);
  for (const [i, a] of PUBLISHED_GROUP.entries()) {
    for (const b of PUBLISHED_GROUP.slice(i + 1)) add(a, b);
  }
  for (const [a, b] of RESTORED_PAIRS) add(a, b);
  return [...pairs.values()];
}
