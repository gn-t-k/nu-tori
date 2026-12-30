import nutrientUnits from "../../../../shared/nutrients.json";
import { adultDietaryReferenceIntakes } from "../../domain/adult-dietary-reference-intakes";
import type {
  NutrientSummary,
  SummarizedNutrientName,
} from "../../meal/domain/summarize-nutrients";
import { formatAmount, formatNumber } from "./format-nutrients";
import { supplementaryNutrientFormats } from "./supplementary-nutrient-formats";

export const renderNutrientSummary = ({
  recordedDayCount,
  averagedDayCount,
  nutrients,
}: NutrientSummary): string =>
  recordedDayCount === 0
    ? "この期間に食事の記録は無い"
    : [
        `食事の記録がある日: ${recordedDayCount}日。${
          averagedDayCount === 0
            ? "1日平均を出せる日が無いので、記録した食事の合計を書く"
            : `1日平均は、そのうち ${averagedDayCount}日の平均で、記録が抜けていそうな日、栄養の分からない食事がある日、今日を入れていない${averagedDayCount < minimumDaysToJudge ? "。日数が少ないので、言い切らない" : ""}`
        }`,
        ...nutrients.map(renderNutrient),
        "国の基準は、厚生労働省「日本人の食事摂取基準（2025年版）」の、18歳以上の1日の量。年齢で幅がある。妊娠中と授乳中の人は別の量になる",
      ].join("\n");

const minimumDaysToJudge = 4;

const renderNutrient = ({
  name,
  averagePerDay,
  recordedTotal,
  unknownEnergyShare,
  topDishes,
}: NutrientSummary["nutrients"][number]): string => {
  const { label, fractionDigits } = supplementaryNutrientFormats[name];
  const { unit } = nutrientUnits[name];
  const unknownPercent = Math.round(unknownEnergyShare * 100);
  return [
    `- ${label}: ${formatAmount(
      averagePerDay ?? recordedTotal,
      averagePerDay === undefined ? "合計 " : "1日平均 ",
      ` ${unit}`,
      fractionDigits,
    )}${unknownPercent === 0 ? "" : `（値の分からない材料が、カロリーの ${unknownPercent}% を占める）`}`,
    renderReferenceIntake(name),
    topDishes.length === 0
      ? "多くとれた料理は分からない"
      : `多くとれた料理は ${topDishes
          .map(
            ({ dishName, timesEaten, amount }) =>
              `${dishName}（${timesEaten}回で ${formatNumber(amount, fractionDigits)} ${unit}）`,
          )
          .join("、")}`,
  ].join("。");
};

const renderReferenceIntake = (name: SummarizedNutrientName): string => {
  const reference = adultDietaryReferenceIntakes[name];
  return reference === undefined
    ? "国の基準とは比べられない"
    : `国の基準（${reference.kind}）は男性 ${reference.male}、女性 ${reference.female}`;
};
