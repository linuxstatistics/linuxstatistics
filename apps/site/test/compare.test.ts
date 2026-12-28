import { expect, test } from "vitest";
import type { DistroListItem } from "@linux-statistics/shared";
import { FEATURED_PAIRS, compareSlug, featuredPairs, parseCompareSlug, publishedPairs } from "../src/lib/compare";

const item = (slug: string, rank: number | null) =>
  ({ slug, rank }) as unknown as DistroListItem;

test("compare slugs are canonical (alphabetical)", () => {
  expect(compareSlug("mint", "debian")).toBe("debian-vs-mint");
  expect(compareSlug("debian", "mint")).toBe("debian-vs-mint");
});

test("parses compare slugs even when keys contain dashes", () => {
  const known = new Set(["arch", "linux-lite", "vs-os", "mint"]);
  expect(parseCompareSlug("arch-vs-linux-lite", known)).toEqual(["arch", "linux-lite"]);
  expect(parseCompareSlug("mint-vs-vs-os", known)).toEqual(["mint", "vs-os"]);
  expect(parseCompareSlug("mint-vs-mint", known)).toBeNull();
  expect(parseCompareSlug("mint-vs-nope", known)).toBeNull();
});

test("published pairs survive ranking changes and still skip untracked distros", () => {
  const items = [item("arch", 2), item("cachyos", 10), item("mint", 1)];
  const pairs = [["arch", "mint"], ["arch", "cachyos"], ["cachyos", "mint"]];
  expect(publishedPairs(items)).toEqual(pairs);
  expect(publishedPairs([item("arch", 2), item("cachyos", 14), item("mint", null), item("new", 1)])).toEqual(pairs);
  expect(publishedPairs([item("arch", 2), item("mint", null)])).toEqual([["arch", "mint"]]);
});

test("featured pairs keep their order, skip untracked distros, and are always prerendered", () => {
  const items = [item("mint", 1), item("ubuntu", 2), item("fedora", 3), item("zorin", 40)];
  expect(featuredPairs(items)).toEqual([["mint", "ubuntu"], ["fedora", "ubuntu"], ["mint", "zorin"], ["fedora", "mint"]]);
  const pre = new Set(publishedPairs(items).map(([a, b]) => compareSlug(a, b)));
  expect(pre.has("mint-vs-zorin")).toBe(true);
  expect(FEATURED_PAIRS.length).toBeLessThanOrEqual(12);
});
