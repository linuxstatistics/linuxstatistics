import { expect, test } from "vitest";
import { TELEMETRY, telemetryFor, telemetryLabelFor } from "../src/lib/telemetry";

test("telemetry entries are unique, sourced and plain", () => {
  const keys = TELEMETRY.map((t) => t.key);
  expect(new Set(keys).size).toBe(keys.length);
  for (const t of TELEMETRY) {
    expect(t.source, t.key).toMatch(/^https:\/\//);
    expect(t.detail, t.key).not.toMatch(/\u2014/);
    expect(t.evidence.length, t.key).toBeGreaterThan(10);
    expect(t.scope, t.key).toBeTruthy();
    expect(t.reviewedOn, t.key).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  }
});

test("entries with default reporting describe the controls", () => {
  for (const t of TELEMETRY) {
    if (t.level === "counting" || t.level === "usage") expect(t.turnOff, t.key).toBeTruthy();
    else expect(t.turnOff, t.key).toBeUndefined();
    if (t.turnOff) expect(t.turnOff.length, t.key).toBeLessThanOrEqual(100);
  }
});

test("pending rows are labeled and excluded from reviewed lookups", () => {
  const pending = TELEMETRY.filter((t) => t.pending);
  expect(pending).toHaveLength(25);
  for (const t of pending) {
    expect(telemetryFor(t.key)).toBeNull();
    expect(telemetryLabelFor(t.key)).toBe(`Pending review (${t.scope})`);
  }
  expect(telemetryFor("ubuntu")).toMatchObject({ level: "counting", scope: "Ubuntu Desktop 26.10" });
});
