import { describe, expect, test } from "vitest";
import type { NutrientSummary } from "../../meal/domain/summarize-nutrients";
import { renderNutrientSummary } from "./render-nutrient-summary";

describe("ビタミンやミネラルのまとめの文", () => {
  test("1日平均に、国の基準の量と、多くとれた料理を並べること", () => {
    expect(linesOf({ nutrients: [iron] })).toEqual([
      "食事の記録がある日: 30日。1日平均は、そのうち 26日の平均で、記録が抜けていそうな日、栄養の分からない食事がある日、今日を入れていない",
      "- 鉄: 1日平均 6.8 mg 以上（値の分からない材料が、カロリーの 8% を占める）。国の基準（推奨量）は男性 6.5〜7.5 mg、女性 月経のある人 10.0〜10.5 mg、無い人 5.5〜6.0 mg。多くとれた料理は 納豆ごはん（14回で 25.2 mg）",
      "国の基準は、厚生労働省「日本人の食事摂取基準（2025年版）」の、18歳以上の1日の量。年齢で幅がある。妊娠中と授乳中の人は別の量になる",
    ]);
  });

  test("平均した日が3日までなら、言い切らないと書くこと", () => {
    expect(linesOf({ averagedDayCount: 3 })[0]).toMatch(/。日数が少ないので、言い切らない$/);
  });

  test("平均した日が4日あれば、日数が少ないと書かないこと", () => {
    expect(linesOf({ averagedDayCount: 4 })[0]).not.toContain("日数が少ない");
  });

  test("平均を出せる日が無ければ、合計を書くこと", () => {
    const lines = linesOf({
      averagedDayCount: 0,
      nutrients: [{ ...iron, averagePerDay: undefined }],
    });

    expect(lines[0]).toContain("1日平均を出せる日が無いので、記録した食事の合計を書く");
    expect(lines[1]).toMatch(/^- 鉄: 合計 204 mg 以上/);
  });

  test("どの材料の値も分からなければ、0 でなく不明と書くこと", () => {
    expect(linesOf({ nutrients: [unknownIodine] })[1]).toBe(
      "- ヨウ素: 1日平均 不明（値の分からない材料が、カロリーの 100% を占める）。国の基準（推奨量）は男性 140 µg、女性 140 µg。多くとれた料理は分からない",
    );
  });

  test("基準と量り方の違うナイアシンには、基準を並べないこと", () => {
    expect(linesOf({ nutrients: [{ ...iron, name: "niacin_mg" }] })[1]).toContain(
      "国の基準とは比べられない",
    );
  });

  test("期間に記録が無ければ、それだけを書くこと", () => {
    expect(linesOf({ recordedDayCount: 0 })).toEqual(["この期間に食事の記録は無い"]);
  });
});

const iron: NutrientSummary["nutrients"][number] = {
  name: "iron_mg",
  averagePerDay: { type: "at_least", value: 6.8 },
  recordedTotal: { type: "at_least", value: 204 },
  unknownEnergyShare: 0.08,
  topDishes: [{ dishName: "納豆ごはん", timesEaten: 14, amount: { type: "exactly", value: 25.2 } }],
};

const unknownIodine: NutrientSummary["nutrients"][number] = {
  name: "iodine_ug",
  averagePerDay: { type: "unknown" },
  recordedTotal: { type: "unknown" },
  unknownEnergyShare: 1,
  topDishes: [],
};

const linesOf = (summary: Partial<NutrientSummary>): string[] =>
  renderNutrientSummary({
    recordedDayCount: 30,
    averagedDayCount: 26,
    nutrients: [iron],
    ...summary,
  }).split("\n");
