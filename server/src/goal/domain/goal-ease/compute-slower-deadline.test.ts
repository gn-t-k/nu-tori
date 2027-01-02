import { describe, expect, test } from "vitest";
import { addDays } from "../../../domain/add-days";
import { computeSlowerDeadline } from "./compute-slower-deadline";

const startedOn = "2026-10-05";
const lastDayOf = (days: number) => addDays(startedOn, days - 1);
const slowerOf = (remainingDays: number) =>
  computeSlowerDeadline({ startedOn, deadlineOn: lastDayOf(remainingDays) });

describe("ペースをゆるめた期限", () => {
  test("残りが30日なら、2倍の60日にすること", () => {
    expect(slowerOf(30)).toBe(lastDayOf(60));
  });

  test("残りが91日なら、2倍の182日にすること", () => {
    expect(slowerOf(91)).toBe(lastDayOf(182));
  });

  test("2倍にすると182日を超えるなら、182日までにすること", () => {
    expect(slowerOf(92)).toBe(lastDayOf(182));
    expect(slowerOf(181)).toBe(lastDayOf(182));
  });

  test("残りが182日あれば、延ばせないとすること", () => {
    expect(slowerOf(182)).toBeUndefined();
  });
});
