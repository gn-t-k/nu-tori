import { describe, expect, test } from "vitest";
import testCases from "../../../../shared/meal-slots.test-cases.json";
import { computeMealSlot } from "./meal-slot";

const slotNames = new Map([
  ["breakfast", "朝"],
  ["lunch", "昼"],
  ["dinner", "夜"],
]);

describe("食べた時間帯", () => {
  test.for(testCases)("$time を、端末と同じ時間帯にすること", ({ time, slot }) => {
    expect(computeMealSlot(time)).toBe(slot === null ? "間食" : slotNames.get(slot));
  });
});
