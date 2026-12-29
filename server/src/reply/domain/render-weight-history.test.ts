import { describe, expect, test } from "vitest";
import type { WeightHistory } from "../../weight-trend/domain/summarize-weight-history";
import { renderWeightHistory } from "./render-weight-history";

describe("体重の移り変わりの文", () => {
  test("傾向の始めと終わりと、書いた値どうしの差、軽い日と重い日、区切りごとの値を書くこと", () => {
    expect(renderWeightHistory(history).split("\n")).toEqual([
      "体重の傾向（日ごとの上下をならした値）: 2026/08/01(土) の 72 kg から 2026/09/30(水) の 71 kg。1 kg 減った",
      "量った体重でいちばん軽かったのは 2026/09/29(火) の 70.2 kg、いちばん重かったのは 2026/08/02(日) の 72.8 kg",
      "量った日: 20日",
      "- 2026/08/01(土)〜2026/08/31(月): 終わりの傾向 71.5 kg（量った日 20日）",
      "- 2026/09/01(火)〜2026/09/30(水): 量っていない",
    ]);
  });

  test("量った日が無ければ、それだけを書くこと", () => {
    expect(
      renderWeightHistory({
        measuredDayCount: 0,
        change: undefined,
        lightest: undefined,
        heaviest: undefined,
        groups: [],
      }),
    ).toBe("この期間に体重の記録は無い");
  });
});

const history: WeightHistory = {
  measuredDayCount: 20,
  change: {
    from: { calendarDay: "2026-08-01", trendKg: 72.04 },
    to: { calendarDay: "2026-09-30", trendKg: 70.96 },
  },
  lightest: { calendarDay: "2026-09-29", weightKg: 70.2 },
  heaviest: { calendarDay: "2026-08-02", weightKg: 72.8 },
  groups: [
    {
      span: { firstDay: "2026-08-01", lastDay: "2026-08-31" },
      measuredDayCount: 20,
      lastTrendKg: 71.5,
    },
    {
      span: { firstDay: "2026-09-01", lastDay: "2026-09-30" },
      measuredDayCount: 0,
      lastTrendKg: 71,
    },
  ],
};
