import { describe, expect, test } from "vitest";
import { summarizeWeightHistory } from "./index";

describe("体重の移り変わりをまとめる", () => {
  test("期間の前の記録も使った傾向で、始めと終わりと、区切りの終わりの値を返すこと", () => {
    expect(
      summarizeWeightHistory(dailyWeights, {
        days: { firstDay: "2026-08-31", lastDay: "2026-09-02" },
        by: "month",
      }),
    ).toMatchObject({
      measuredDayCount: 2,
      change: {
        from: { calendarDay: "2026-08-31", trendKg: expect.closeTo(70.1) },
        to: { calendarDay: "2026-09-02", trendKg: expect.closeTo(69.981) },
      },
      groups: [
        {
          span: { firstDay: "2026-08-31", lastDay: "2026-08-31" },
          measuredDayCount: 1,
          lastTrendKg: expect.closeTo(70.1),
        },
        {
          span: { firstDay: "2026-09-01", lastDay: "2026-09-02" },
          measuredDayCount: 1,
          lastTrendKg: expect.closeTo(69.981),
        },
      ],
    });
  });

  test("期間の中で量った値の、いちばん軽い日と重い日を返すこと", () => {
    expect(
      summarizeWeightHistory(dailyWeights, {
        days: { firstDay: "2026-08-30", lastDay: "2026-09-30" },
        by: "week",
      }),
    ).toMatchObject({
      lightest: { calendarDay: "2026-09-02", weightKg: 69 },
      heaviest: { calendarDay: "2026-08-31", weightKg: 71 },
    });
  });

  test("期間に記録が無ければ、値を返さないこと", () => {
    expect(
      summarizeWeightHistory(dailyWeights, {
        days: { firstDay: "2025-01-01", lastDay: "2025-01-31" },
        by: "month",
      }),
    ).toEqual({
      measuredDayCount: 0,
      change: undefined,
      lightest: undefined,
      heaviest: undefined,
      groups: [
        {
          span: { firstDay: "2025-01-01", lastDay: "2025-01-31" },
          measuredDayCount: 0,
          lastTrendKg: undefined,
        },
      ],
    });
  });
});

const dailyWeights = [
  { calendarDay: "2026-08-30", weightKg: 70 },
  { calendarDay: "2026-08-31", weightKg: 71 },
  { calendarDay: "2026-09-02", weightKg: 69 },
  { calendarDay: "2026-10-01", weightKg: 60 },
];
