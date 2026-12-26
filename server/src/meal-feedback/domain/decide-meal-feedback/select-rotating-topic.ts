import type { MainNutrition } from "../main-nutrition";
import type { FeedbackMeal, FeedbackSituation } from "./feedback-situation";
import type { FeedbackTopicChoice } from "./feedback-topic-choice";
import { formatRelativeDay } from "./format-relative-day";
import { feedbackNutrients, nutrientLabels } from "./nutrient-labels";

// 前と違う話題のうち、しばらく出していないものを選ぶ。ほかに無ければ、同じ話題は2回まで続ける
export const selectRotatingTopic = (
  situation: FeedbackSituation,
): FeedbackTopicChoice | undefined => {
  const candidates = [
    describeRemainingEnergy(situation),
    comparePreviousMeal(situation),
    breakDownEnergy(situation.meal),
  ].filter((candidate) => candidate !== undefined);
  const previousTopics = situation.previousFeedbacks.map(({ topic }) => topic);
  const lastTopic = previousTopics.at(-1);
  const [longestUnused] = candidates
    .filter(({ topic }) => topic !== lastTopic)
    .toSorted((a, b) => previousTopics.lastIndexOf(a.topic) - previousTopics.lastIndexOf(b.topic));
  if (longestUnused !== undefined) {
    return longestUnused;
  }
  const isRepeated = lastTopic !== undefined && previousTopics.at(-2) === lastTopic;
  return isRepeated ? undefined : candidates[0];
};

const describeRemainingEnergy = ({
  meal,
  todayMeals,
  pastMeals,
  dayBalance,
  isRecordedLate,
}: FeedbackSituation): FeedbackTopicChoice | undefined => {
  if (dayBalance === undefined || isRecordedLate || (meal.slot !== "朝" && meal.slot !== "昼")) {
    return undefined;
  }
  const guideKcal = dayBalance.guide.energyKcal;
  const remainingKcal = guideKcal - dayBalance.total.energyKcal;
  if (remainingKcal < 200) {
    return undefined;
  }
  const [reference] = [...pastMeals, ...todayMeals]
    .toReversed()
    .filter(({ nutrition }) => nutrition.energyKcal >= 300 && nutrition.energyKcal <= remainingKcal)
    .toSorted((a, b) => Number(b.slot === "夜") - Number(a.slot === "夜"));
  const isMissingBreakfast = meal.slot === "昼" && !todayMeals.some(({ slot }) => slot === "朝");
  return {
    topic: "remaining_energy",
    nutrient: undefined,
    suggestionReason: undefined,
    facts: [
      `1日の目安 ${guideKcal} kcal のうち、残りは ${remainingKcal} kcal`,
      `このあとの食事: ${meal.slot === "朝" ? "昼と夜" : "夜"}`,
      ...(reference === undefined
        ? []
        : [
            `大きさの見当: ${formatWhenEaten(reference, todayMeals)}食べた${reference.name}は ${reference.nutrition.energyKcal} kcal`,
          ]),
      ...(isMissingBreakfast
        ? ["今日の朝の記録は無い。残りは記録した分だけで計算した値なので「記録した分では」と添える"]
        : []),
      "次の食事の例: 添えない",
    ],
  };
};

const formatWhenEaten = (meal: FeedbackMeal, todayMeals: readonly FeedbackMeal[]): string => {
  if (meal.daysAgo > 0) {
    return `${formatRelativeDay(meal.daysAgo)}の${meal.slot}に`;
  }
  return meal === todayMeals.at(-1) ? "いま" : "今日";
};

const comparePreviousMeal = ({
  meal,
  pastMeals,
  dayBalance,
}: FeedbackSituation): FeedbackTopicChoice | undefined => {
  const previous =
    pastMeals.findLast(({ dishKey }) => dishKey === meal.dishKey) ??
    pastMeals.findLast(({ slot }) => slot === meal.slot);
  if (previous === undefined) {
    return undefined;
  }
  const scale = dayBalance?.guide ?? nutrientReferenceValues;
  const differenceOf = (key: keyof MainNutrition) =>
    Math.abs(meal.nutrition[key] - previous.nutrition[key]);
  const [nutrient] = feedbackNutrients
    .filter((candidate) => differenceOf(candidate) >= 5)
    .toSorted((a, b) => differenceOf(b) / scale[b] - differenceOf(a) / scale[a]);
  if (nutrient === undefined) {
    return undefined;
  }
  const formatDifference = (key: keyof MainNutrition, unit: string): string => {
    const current = meal.nutrition[key];
    const before = previous.nutrition[key];
    const comparison =
      current === before
        ? "同じ"
        : `いまのほうが ${differenceOf(key)} ${unit} ${current > before ? "多い" : "少ない"}`;
    return `${current} ${unit} と ${before} ${unit}。${comparison}`;
  };
  return {
    topic: "previous_meal_comparison",
    nutrient,
    suggestionReason: undefined,
    facts: [
      `いまの食事: ${meal.name}`,
      `比べる食事: ${formatRelativeDay(previous.daysAgo)}の${previous.slot}の${previous.name}`,
      `カロリー: ${formatDifference("energyKcal", "kcal")}`,
      `いちばん違うのは${nutrientLabels[nutrient]}: ${formatDifference(nutrient, "g")}`,
      "次の食事の例: 添えない",
    ],
  };
};

// 1日の目安が無いときに、栄養素ごとの差の大きさをそろえて比べる物差し。食品表示基準の栄養素等表示基準値
const nutrientReferenceValues: MainNutrition = {
  energyKcal: 2200,
  protein: 81,
  fat: 62,
  carbohydrate: 320,
};

const breakDownEnergy = ({
  name,
  nutrition,
  dishes,
}: FeedbackMeal): FeedbackTopicChoice | undefined => {
  const parts = dishes.length > 1 ? dishes : (dishes[0]?.ingredients ?? []);
  const [first, second] = parts.toSorted((a, b) => b.energyKcal - a.energyKcal);
  if (first === undefined || second === undefined) {
    return undefined;
  }
  const shareOf = (energyKcal: number) => energyKcal / nutrition.energyKcal;
  if (shareOf(first.energyKcal) < 0.5 && shareOf(first.energyKcal + second.energyKcal) < 0.75) {
    return undefined;
  }
  return {
    topic: "energy_breakdown",
    nutrient: undefined,
    suggestionReason: undefined,
    facts: [
      `いまの食事: ${name}、${nutrition.energyKcal} kcal`,
      ...[first, second].map(
        (part) =>
          `${part.name}: ${Math.round(part.energyKcal)} kcal（この食事の約${Math.round(shareOf(part.energyKcal) * 100)}%）`,
      ),
      "次の食事の例: 添えない",
    ],
  };
};
