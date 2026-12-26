import type { FeedbackSituation } from "./feedback-situation";
import type { FeedbackTopicChoice } from "./feedback-topic-choice";
import { formatRelativeDay } from "./format-relative-day";
import { hasRecentSuggestion } from "./has-recent-suggestion";
import { feedbackNutrients, nutrientLabels } from "./nutrient-labels";

export const selectPersistentImbalance = (
  situation: FeedbackSituation,
): FeedbackTopicChoice | undefined => {
  const { dayBalance, fullyRecordedPastDays, isRecordedLate, previousFeedbacks } = situation;
  const days = fullyRecordedPastDays.slice(0, 3);
  if (dayBalance === undefined || isRecordedLate || days.length < 3) {
    return undefined;
  }
  const { guide } = dayBalance;
  const imbalances = feedbackNutrients
    .filter(
      (nutrient) =>
        !previousFeedbacks.some(
          (feedback) =>
            feedback.topic === "persistent_imbalance" &&
            feedback.nutrient === nutrient &&
            feedback.daysAgo < 14,
        ),
    )
    .flatMap((nutrient) => {
      const ratios = days.map(({ total }) => total[nutrient] / guide[nutrient] - 1);
      const size = Math.min(...ratios.map(Math.abs));
      const level = findCommonLevel(ratios);
      return level === undefined ? [] : [{ nutrient, level, size }];
    });
  const [largest] = imbalances.toSorted((a, b) => b.size - a.size);
  if (largest === undefined) {
    return undefined;
  }
  const { nutrient, level } = largest;
  const reason = `${level}_${nutrient}` as const;
  if (hasRecentSuggestion(situation, reason)) {
    return undefined;
  }
  const label = nutrientLabels[nutrient];
  const daysInOrder = days.toReversed();
  return {
    topic: "persistent_imbalance",
    nutrient,
    suggestionReason: reason,
    facts: [
      `記録がそろった直近3日とも、${label}が1日の目安（${guide[nutrient]} g）を${level === "high" ? "上回った" : "下回った"}`,
      ...daysInOrder.map(
        ({ daysAgo, total }) => `${formatRelativeDay(daysAgo)}: ${total[nutrient]} g`,
      ),
      `3日とも、いちばん多く${label}をとったのは ${daysInOrder
        .flatMap(({ meals }) =>
          meals.toSorted((a, b) => b.nutrition[nutrient] - a.nutrition[nutrient]).slice(0, 1),
        )
        .map(({ name }) => name)
        .join("、")}`,
      `例を選ぶ理由: ${label}が${level === "high" ? "少ない" : "多い"}`,
      "次の食事の例: 1つ添える",
    ],
  };
};

const findCommonLevel = (ratios: readonly number[]): "high" | "low" | undefined => {
  if (ratios.every((ratio) => ratio > 0.2)) {
    return "high";
  }
  return ratios.every((ratio) => ratio < -0.2) ? "low" : undefined;
};
