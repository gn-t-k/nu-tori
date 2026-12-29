import { describe, expect, test } from "vitest";
import type { IntakeSummary } from "../../meal/domain/summarize-intake";
import { renderIntakeSummary } from "./render-intake-summary";

describe("食べた量のまとめの文", () => {
  test("平均と日の数と、1日の目安との差を書くこと", () => {
    expect(linesOf({ whole, groups: [] })[0]).toBe(
      "期間全体: 1日平均 2000 kcal、P 80 g、F 60 g、C 250 g（10日の平均。食事の記録がある日は 12日）。1日の目安と比べて 150 kcal 多い、P 20 g 少ない、F ほぼ同じ、C 10 g 多い",
    );
  });

  test("区切りの平均が少ない日数から出ていたら、言い切らないと書くこと", () => {
    expect(linesOf({ whole, groups: [{ span: "weekend", ...fewDays }] })[1]).toBe(
      "- 土日: 1日平均 2000 kcal、P 80 g、F 60 g、C 250 g（3日の平均。食事の記録がある日は 3日）。日数が少ないので、言い切らない",
    );
  });

  test("1日ずつの区切りには、日数が少ないと書かないこと", () => {
    expect(
      linesOf({
        whole,
        groups: [{ span: { firstDay: "2026-09-01", lastDay: "2026-09-01" }, ...fewDays }],
      })[1],
    ).toMatch(/^- 2026\/09\/01\(火\): 1日平均 .*3日）$/);
  });

  test("平均を出せない区切りと、記録の無い区切りを書き分けること", () => {
    expect(
      linesOf({
        whole,
        groups: [
          { span: { firstDay: "2026-08-01", lastDay: "2026-08-31" }, ...noAverage },
          {
            span: { firstDay: "2026-09-01", lastDay: "2026-09-30" },
            ...noAverage,
            recordedDayCount: 0,
          },
        ],
      }).slice(1, 3),
    ).toEqual([
      "- 2026/08/01(土)〜2026/08/31(月): 平均を出せる日が無い（食事の記録がある日は 2日）",
      "- 2026/09/01(火)〜2026/09/30(水): 食事の記録なし",
    ]);
  });

  test("期間に記録が無ければ、それだけを書くこと", () => {
    expect(
      renderIntakeSummary({
        whole: { ...noAverage, recordedDayCount: 0 },
        groups: [{ span: "weekday", ...noAverage, recordedDayCount: 0 }],
      }),
    ).toBe("この期間に食事の記録は無い");
  });
});

const whole: IntakeSummary["whole"] = {
  recordedDayCount: 12,
  averagedDayCount: 10,
  average: { energyKcal: 1999.6, proteinG: 80.4, fatG: 60, carbohydrateG: 250 },
  differenceFromGuide: { energyKcal: 149.6, proteinG: -20, fatG: 0.4, carbohydrateG: 10 },
};
const fewDays: IntakeSummary["whole"] = {
  ...whole,
  recordedDayCount: 3,
  averagedDayCount: 3,
  differenceFromGuide: undefined,
};
const noAverage: IntakeSummary["whole"] = {
  recordedDayCount: 2,
  averagedDayCount: 0,
  average: undefined,
  differenceFromGuide: undefined,
};
const linesOf = (summary: IntakeSummary): string[] => renderIntakeSummary(summary).split("\n");
