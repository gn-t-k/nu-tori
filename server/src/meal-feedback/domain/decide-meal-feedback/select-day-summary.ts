import type { FeedbackSituation } from "./feedback-situation";
import type { FeedbackTopicChoice } from "./feedback-topic-choice";
import { feedbackNutrients, nutrientLabels } from "./nutrient-labels";

export const selectDaySummary = ({
  meal,
  todayMeals,
  dayBalance,
  previousFeedbacks,
}: FeedbackSituation): FeedbackTopicChoice | undefined => {
  const lastSummary = previousFeedbacks.findLast(({ topic }) => topic === "day_summary");
  if (
    dayBalance === undefined ||
    meal.slot !== "夜" ||
    !todayMeals.some(({ slot }) => slot === "朝") ||
    !todayMeals.some(({ slot }) => slot === "昼") ||
    lastSummary?.daysAgo === 0
  ) {
    return undefined;
  }
  const { guide, total } = dayBalance;
  const [nutrient] = feedbackNutrients
    .filter((candidate) => candidate !== lastSummary?.nutrient)
    .toSorted((a, b) => Math.abs(total[b] / guide[b] - 1) - Math.abs(total[a] / guide[a] - 1));
  if (nutrient === undefined) {
    return undefined;
  }
  return {
    topic: "day_summary",
    nutrient,
    suggestionReason: undefined,
    facts: [
      `今日の記録は ${todayMeals.length} 食`,
      `今日の合計は ${total.energyKcal} kcal。${formatDifference(total.energyKcal, guide.energyKcal, "kcal")}（目安 ${guide.energyKcal} kcal）`,
      `${nutrientLabels[nutrient]}は合計 ${total[nutrient]} g。${formatDifference(total[nutrient], guide[nutrient], "g")}（目安 ${guide[nutrient]} g）`,
      "次の食事の例: 添えない",
    ],
  };
};

const formatDifference = (value: number, guide: number, unit: string): string =>
  Math.abs(value / guide - 1) < 0.05
    ? "目安とほぼ同じ"
    : `目安より ${Math.abs(value - guide)} ${unit} ${value > guide ? "多い" : "少ない"}`;
