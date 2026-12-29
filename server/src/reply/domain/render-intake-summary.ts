import type { IntakeSummary } from "../../meal/domain/summarize-intake";
import { formatDaySpan } from "./format-day-span";

export const renderIntakeSummary = ({ whole, groups }: IntakeSummary): string =>
  whole.recordedDayCount === 0
    ? "この期間に食事の記録は無い"
    : [
        `期間全体: ${renderAverage(whole)}`,
        ...groups.map(
          ({ span, ...average }) =>
            `- ${renderSpan(span)}: ${renderAverage(average)}${isDay(span) || !isFromFewDays(average) ? "" : "。日数が少ないので、言い切らない"}`,
        ),
        "平均は、食事の記録が抜けていない日だけから出している。記録が抜けていそうな日、栄養の分からない食事がある日、今日は入れていない",
      ].join("\n");

const isDay = (span: IntakeSummary["groups"][number]["span"]): boolean =>
  typeof span === "object" && span.firstDay === span.lastDay;

const isFromFewDays = ({
  averagedDayCount,
}: Pick<IntakeSummary["whole"], "averagedDayCount">): boolean =>
  0 < averagedDayCount && averagedDayCount < minimumDaysToCompare;

const minimumDaysToCompare = 4;

const renderSpan = (span: IntakeSummary["groups"][number]["span"]): string =>
  span === "weekday" ? "平日" : span === "weekend" ? "土日" : formatDaySpan(span);

const renderAverage = ({
  recordedDayCount,
  averagedDayCount,
  average,
  differenceFromGuide,
}: IntakeSummary["whole"]): string => {
  if (recordedDayCount === 0) {
    return "食事の記録なし";
  }
  if (average === undefined) {
    return `平均を出せる日が無い（食事の記録がある日は ${recordedDayCount}日）`;
  }
  const amounts = `1日平均 ${renderAmounts(average, (amount) => amount)}（${averagedDayCount}日の平均。食事の記録がある日は ${recordedDayCount}日）`;
  return differenceFromGuide === undefined
    ? amounts
    : `${amounts}。1日の目安と比べて ${renderAmounts(differenceFromGuide, renderDifference)}`;
};

type IntakeAmounts = NonNullable<IntakeSummary["whole"]["average"]>;

const renderAmounts = (
  { energyKcal, proteinG, fatG, carbohydrateG }: IntakeAmounts,
  render: (amount: string, rounded: number) => string,
): string =>
  [
    { label: "", value: energyKcal, unit: "kcal" },
    { label: "P ", value: proteinG, unit: "g" },
    { label: "F ", value: fatG, unit: "g" },
    { label: "C ", value: carbohydrateG, unit: "g" },
  ]
    .map(({ label, value, unit }) => {
      const rounded = Math.round(value);
      return `${label}${render(`${Math.abs(rounded)} ${unit}`, rounded)}`;
    })
    .join("、");

const renderDifference = (amount: string, rounded: number): string =>
  rounded === 0 ? "ほぼ同じ" : `${amount} ${rounded > 0 ? "多い" : "少ない"}`;
