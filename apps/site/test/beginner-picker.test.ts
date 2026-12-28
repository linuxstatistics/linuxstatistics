import { expect, test } from "vitest";
import { decodeAnswers } from "../src/lib/picker-questions";
import { BEGINNER_QUESTIONS, advancedResultsHref, beginnerHint, beginnerOptions, beginnerFlow, beginnerQuery, beginnerRecommendation, parseBeginner, pickerMode, pruneBeginner } from "../src/lib/beginner-picker";

test("uncertain choices are always last and blocked hardware skips irrelevant follow-ups", () => {
  for (const q of BEGINNER_QUESTIONS) expect(["other", "unsure"]).toContain(beginnerOptions(q).at(-1)?.[0]);
  expect(beginnerFlow({ origin: "mac", machine: "apple", purpose: "ai" })).toHaveLength(3);
});

const known = new Set(["mint", "ubuntu", "bazzite", "zorin"]);
const everyday = { origin: "windows", machine: "pc", purpose: "everyday" };
test("legacy share URLs always retain the detailed quiz", () => {
  expect(pickerMode(new URLSearchParams("a=123&v=1"))).toBe("advanced");
  expect(pickerMode(new URLSearchParams("mode=advanced"))).toBe("advanced");
  expect(pickerMode(new URLSearchParams())).toBe("beginner");
});
test("short URL contract rejects malformed values and prunes irrelevant answers", () => {
  expect(parseBeginner(new URLSearchParams("v=1&machine=evil&origin=windows&ram=8"))).toEqual({ origin: "windows" });
  expect(parseBeginner(new URLSearchParams(beginnerQuery(everyday)))).toEqual(everyday);
  expect(pruneBeginner({ ...everyday, gpu: "nvidia", ram: "2" })).toEqual(everyday);
});
test("legacy Chromebook links keep compatibility guidance while new links identify the target PC", () => {
  const legacy = parseBeginner(new URLSearchParams("v=1&origin=chromeos&machine=pc&purpose=everyday"));
  expect(beginnerRecommendation(legacy, known)).toMatchObject({ kind: "compatibility-check", title: "Check your Chromebook first" });
  const current = parseBeginner(new URLSearchParams(beginnerQuery({ ...everyday, origin: "chromeos" })));
  expect(beginnerRecommendation(current, known)).toMatchObject({ kind: "recommendation", slug: "mint" });
});
test("three core questions with only relevant follow-ups", () => {
  expect(beginnerFlow(everyday)).toHaveLength(3);
  expect(beginnerFlow({ ...everyday, purpose: "gaming" }).at(-1)?.id).toBe("gpu");
  expect(beginnerFlow({ ...everyday, purpose: "ai" }).at(-1)?.id).toBe("gpu");
  expect(beginnerFlow({ ...everyday, purpose: "older" }).at(-1)?.id).toBe("ram");
});

test("AI preserves the GPU answer and explains acceleration limits", () => {
  const a = { ...everyday, purpose: "ai", gpu: "amd" };
  expect(parseBeginner(new URLSearchParams(beginnerQuery(a)))).toEqual(a);
  const result = beginnerRecommendation(a, known);
  expect(result.kind).toBe("recommendation");
  if (result.kind === "recommendation") {
    expect(result.slug).toBe("ubuntu");
    expect(result.caveat).toContain("not every AMD card");
  }
});
test("default is editorial, with one lead and at most two alternatives", () => {
  const r = beginnerRecommendation(everyday, known);
  expect(r.kind).toBe("recommendation");
  if (r.kind === "recommendation") { expect(r.slug).toBe("mint"); expect(r.alternatives.length).toBeLessThanOrEqual(2); }
});
test.each(["apple", "arm", "pc32", "win-arm", "chromebook", "unsure"])("hardware %s does not get a generic desktop image", (machine) => {
  expect(beginnerRecommendation({ ...everyday, machine }, known).kind).toBe("compatibility-check");
});
test("Chromebooks, unknown memory and missing catalogue candidates get guidance", () => {
  expect(beginnerRecommendation({ ...everyday, origin: "chromeos" }, known).kind).toBe("recommendation");
  expect(beginnerFlow({ ...everyday, origin: "chromeos", purpose: "gaming" }).at(-1)?.id).toBe("gpu");
  expect(beginnerRecommendation({ ...everyday, purpose: "older", ram: "unsure" }, known).kind).toBe("compatibility-check");
  expect(beginnerRecommendation({ ...everyday, purpose: "older", ram: "1" }, known).kind).toBe("compatibility-check");
  expect(beginnerRecommendation(everyday, new Set()).kind).toBe("compatibility-check");
});

test("the machine tip distinguishes x64 from ARM64 on the target computer", () => {
  const machine = BEGINNER_QUESTIONS.find((q) => q.id === "machine")!;
  expect(beginnerHint(machine)).toMatch(/System type: x64.*ARM64/);
});

test("older NVIDIA and unknown graphics get a check before a gaming download", () => {
  const a = { ...everyday, purpose: "gaming", gpu: "nvidia-old" };
  expect(parseBeginner(new URLSearchParams(beginnerQuery(a)))).toEqual(a);
  const r = beginnerRecommendation(a, known);
  expect(r).toMatchObject({ kind: "compatibility-check", title: "Check your graphics first", href: "https://bazzite.gg/#image-picker" });
  expect(beginnerRecommendation({ ...a, gpu: "unsure" }, known)).toMatchObject({ kind: "compatibility-check", title: "Identify your graphics first" });
});

test("machine options: PCs, then Macs newest first, then boards, then not sure", () => {
  const machine = BEGINNER_QUESTIONS.find((q) => q.id === "machine")!;
  expect(beginnerOptions(machine).map(([v]) => v)).toEqual(["pc", "pc32", "win-arm", "apple", "intel-mac", "chromebook", "arm", "unsure"]);
  const gpu = BEGINNER_QUESTIONS.find((q) => q.id === "gpu")!;
  expect(beginnerOptions(gpu).map(([v]) => v)).toEqual(["nvidia", "nvidia-old", "amd", "intel", "unsure"]);
});

test("GPU names read normally and Intel Mac advice isn't repeated in the caveat", () => {
  const intel = beginnerRecommendation({ ...everyday, purpose: "gaming", gpu: "intel" }, known);
  expect(intel.caveat).toContain("image picker for Intel and");
  expect(intel.caveat).not.toContain("INTEL");
  const mac = beginnerRecommendation({ ...everyday, machine: "intel-mac" }, known);
  expect(mac.kind).toBe("recommendation");
  expect(mac.caveat).not.toMatch(/Intel Mac/);
});

test("compatibility outcomes explain the specific hardware", () => {
  const unsure = beginnerRecommendation({ ...everyday, machine: "unsure" }, known);
  expect(unsure.kind === "compatibility-check" && unsure.title).toBe("Find out which computer you have");
  const old32 = beginnerRecommendation({ ...everyday, machine: "pc32" }, known);
  expect(old32.kind === "compatibility-check" && old32.title).toBe("Check your 32-bit PC first");
  const arm = beginnerRecommendation({ ...everyday, machine: "arm" }, known);
  expect(arm.kind === "compatibility-check" && arm.title).toBe("Use your board's own system");
  const chromebook = beginnerRecommendation({ ...everyday, machine: "chromebook" }, known);
  expect(chromebook.kind === "compatibility-check" && chromebook.title).toBe("Check your Chromebook first");
  const tiny = beginnerRecommendation({ ...everyday, purpose: "older", ram: "1" }, known);
  expect(tiny.kind === "compatibility-check" && tiny.title).toBe("Check memory and hardware requirements");
});

test("advanced links carry the short-quiz answers as a beginner on that computer", () => {
  const href = advancedResultsHref({ origin: "windows", machine: "pc32", purpose: "older", ram: "1" })!;
  const a = decodeAnswers(new URLSearchParams(href.split("?")[1]).get("a"));
  expect(a).toMatchObject({ from: "windows", use: "old-hw", level: "new", device: "pc32", ram: 1 });
  expect(advancedResultsHref({ origin: "windows", machine: "unsure", purpose: "everyday" })).toBeNull();
  expect(advancedResultsHref({ ...everyday, machine: "win-arm" })).toBeNull();
  const gaming = advancedResultsHref({ ...everyday, purpose: "gaming", gpu: "nvidia-old" })!;
  expect(decodeAnswers(new URLSearchParams(gaming.split("?")[1]).get("a"))).toMatchObject({ device: "pc", use: "gaming", gpu: "nvidia-old" });
  // Someone already on Linux isn't assumed to be a beginner.
  expect(decodeAnswers(new URLSearchParams(advancedResultsHref({ origin: "linux", machine: "pc32", purpose: "everyday" })!.split("?")[1]).get("a")).level).toBeUndefined();
});

test("creative work keeps Mint but links to creative distros for a beginner on that computer", () => {
  const r = beginnerRecommendation({ ...everyday, purpose: "work" }, known);
  expect(r.kind === "recommendation" && r.slug).toBe("mint");
  const href = r.kind === "recommendation" ? r.creative! : "";
  expect(decodeAnswers(new URLSearchParams(href.split("?")[1]).get("a"))).toMatchObject({ use: "creative", level: "new", device: "pc" });
  const plain = beginnerRecommendation(everyday, known);
  expect(plain.kind === "recommendation" && plain.creative).toBeFalsy();
});
