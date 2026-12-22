import { expect, test } from "vitest";
import { changedUrls, INDEXNOW_KEY, submitIndexNow } from "../src/indexnow.js";
import type { FetchLike } from "../src/http.js";

const SITE = "https://example.org";

test("takes explicit changed URLs, including removed pages, and deduplicates them", () => {
  expect(changedUrls(SITE, ["https://example.org/ https://example.org/pick/\nhttps://example.org/old/", "https://example.org"]))
    .toEqual(["https://example.org/", "https://example.org/pick/", "https://example.org/old/"]);
});

test("rejects empty input and URLs that are not absolute, same-origin page URLs", () => {
  expect(() => changedUrls(SITE, [" "])).toThrow("Usage");
  for (const invalid of [
    "/pick/",
    "https://other.example/",
    "https://example.org/pick/#heading",
    "https://example.org/#",
    "https://user@example.org/",
    "https:example.org/pick/",
    "https:///example.org/pick/",
    "https://example.org/pick/%GG",
  ]) {
    expect(() => changedUrls(SITE, ["https://example.org/", invalid])).toThrow("requires absolute");
  }
});

test("submits host, key, key location and URLs; fails loudly on a rejected key", async () => {
  const bodies: unknown[] = [];
  const ok: FetchLike = async (_url, init) => {
    bodies.push(JSON.parse(String(init?.body)));
    return new Response(null, { status: 202 });
  };
  expect(await submitIndexNow(SITE, ["https://example.org/"], { fetch: ok })).toBe(1);
  expect(bodies[0]).toEqual({ host: "example.org", key: INDEXNOW_KEY, keyLocation: `https://example.org/${INDEXNOW_KEY}.txt`, urlList: ["https://example.org/"] });
  const rejected: FetchLike = async () => new Response(null, { status: 403 });
  await expect(submitIndexNow(SITE, ["https://example.org/"], { fetch: rejected })).rejects.toThrow("403");
});
