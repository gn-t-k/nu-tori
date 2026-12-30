import { describe, expect, test } from "vitest";
import { splitCalendarDayRange } from "./index";

describe("期間を区切る", () => {
  test("週は月曜から日曜で区切り、両端は期間に収めること", () => {
    expect(
      splitCalendarDayRange({ firstDay: "2026-09-05", lastDay: "2026-09-15" }, "week"),
    ).toEqual([
      { firstDay: "2026-09-05", lastDay: "2026-09-06" },
      { firstDay: "2026-09-07", lastDay: "2026-09-13" },
      { firstDay: "2026-09-14", lastDay: "2026-09-15" },
    ]);
  });

  test("月は、年をまたいでも月の終わりで区切ること", () => {
    expect(
      splitCalendarDayRange({ firstDay: "2027-12-31", lastDay: "2028-03-01" }, "month"),
    ).toEqual([
      { firstDay: "2027-12-31", lastDay: "2027-12-31" },
      { firstDay: "2028-01-01", lastDay: "2028-01-31" },
      { firstDay: "2028-02-01", lastDay: "2028-02-29" },
      { firstDay: "2028-03-01", lastDay: "2028-03-01" },
    ]);
  });

  test("日は1日ずつに区切ること", () => {
    expect(splitCalendarDayRange({ firstDay: "2026-09-30", lastDay: "2026-10-01" }, "day")).toEqual(
      [
        { firstDay: "2026-09-30", lastDay: "2026-09-30" },
        { firstDay: "2026-10-01", lastDay: "2026-10-01" },
      ],
    );
  });
});
