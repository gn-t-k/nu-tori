import type { MealSuggestionReason } from "../meal-suggestion-reason";
import type { FeedbackMeal, FeedbackSituation } from "./feedback-situation";
import type { FeedbackTopicChoice } from "./feedback-topic-choice";
import { hasRecentSuggestion } from "./has-recent-suggestion";

export const suggestNextMeal = (situation: FeedbackSituation): FeedbackTopicChoice | undefined => {
  const { meal, todayMeals, pastMeals, dayBalance, isRecordedLate } = situation;
  if (
    dayBalance === undefined ||
    isRecordedLate ||
    meal.slot !== "昼" ||
    !todayMeals.some(({ slot }) => slot === "朝")
  ) {
    return undefined;
  }
  const { guide, total } = dayBalance;
  const remainingKcal = guide.energyKcal - total.energyKcal;
  if (remainingKcal < 250) {
    return undefined;
  }
  const dinner = computeUsualDinner(pastMeals, guide.energyKcal);
  const dinnerLabel = `${dinner.isMeasured ? "いつもの夜" : "夜の1食の見当"}（約 ${dinner.energyKcal} kcal）`;
  const remainingFact = `夜に使えるのは ${remainingKcal} kcal`;
  const suggestions: readonly Suggestion[] = [
    {
      reason: "little_remaining",
      applies: remainingKcal < dinner.energyKcal * 0.8,
      facts: [
        `${remainingFact}。${dinnerLabel}より ${dinner.energyKcal - remainingKcal} kcal 少ない`,
      ],
      exampleReason: "軽めの量",
      suits: () => true,
    },
    {
      reason: "high_fat",
      applies: total.fat >= guide.fat * 0.8,
      facts: [`今日の脂質は昼までで ${total.fat} g。1日の目安は ${guide.fat} g`, remainingFact],
      exampleReason: "脂質が少ない",
      suits: ({ nutrition }) => nutrition.fat <= 12,
    },
    {
      reason: "low_protein",
      applies: total.protein < guide.protein * 0.35,
      facts: [
        `今日のたんぱく質は昼までで ${total.protein} g。1日の目安は ${guide.protein} g`,
        remainingFact,
      ],
      exampleReason: "たんぱく質が多い",
      suits: ({ nutrition }) => nutrition.protein >= 28,
    },
    {
      reason: "much_remaining",
      applies: remainingKcal > dinner.energyKcal * 1.4,
      facts: [
        `${remainingFact}。${dinnerLabel}より ${remainingKcal - dinner.energyKcal} kcal 多い`,
      ],
      exampleReason: "しっかりした量",
      suits: () => true,
    },
  ];
  const suggestion = suggestions.find(
    ({ reason, applies }) => applies && !hasRecentSuggestion(situation, reason),
  );
  if (suggestion === undefined) {
    return undefined;
  }
  const familiarNames = findFamiliarMealNames(situation, remainingKcal, suggestion.suits);
  return {
    topic: "remaining_energy",
    nutrient: undefined,
    suggestionReason: suggestion.reason,
    facts: [
      ...suggestion.facts,
      "このあとの食事: 夜",
      `例を選ぶ理由: ${suggestion.exampleReason}`,
      familiarNames.length > 0
        ? `この人がよく記録する、条件に合う料理: ${familiarNames.join("、")}`
        : "この人の記録に条件に合う料理はまだ無い",
      "次の食事の例: 1つ添える",
    ],
  };
};

type Suggestion = {
  reason: MealSuggestionReason;
  applies: boolean;
  facts: readonly string[];
  exampleReason: string;
  suits: (meal: FeedbackMeal) => boolean;
};

const computeUsualDinner = (
  pastMeals: readonly FeedbackMeal[],
  guideKcal: number,
): { energyKcal: number; isMeasured: boolean } => {
  const dinners = [
    ...Map.groupBy(
      pastMeals.filter(({ slot }) => slot === "夜"),
      ({ daysAgo }) => daysAgo,
    ).values(),
  ]
    .map((meals) => meals.reduce((sum, { nutrition }) => sum + nutrition.energyKcal, 0))
    .toSorted((a, b) => a - b);
  const median = dinners[Math.floor(dinners.length / 2)];
  return dinners.length >= 2 && median !== undefined
    ? { energyKcal: median, isMeasured: true }
    : { energyKcal: Math.round(guideKcal * 0.35), isMeasured: false };
};

const findFamiliarMealNames = (
  { pastMeals, todayMeals, previousFeedbacks }: FeedbackSituation,
  remainingKcal: number,
  suits: (meal: FeedbackMeal) => boolean,
): string[] => {
  const recentSuggestionBodies = previousFeedbacks
    .filter(({ suggestionReason, daysAgo }) => suggestionReason !== undefined && daysAgo <= 3)
    .map(({ body }) => body);
  const names = pastMeals
    .toReversed()
    .filter(
      (meal) =>
        (meal.slot === "昼" || meal.slot === "夜") &&
        meal.dishes.length <= 2 &&
        meal.nutrition.energyKcal >= 300 &&
        meal.nutrition.energyKcal <= remainingKcal &&
        suits(meal) &&
        !todayMeals.some(({ dishKey }) => dishKey === meal.dishKey) &&
        !recentSuggestionBodies.some((body) => body.includes(meal.name)),
    )
    .map(({ name }) => name);
  return [...new Set(names)].slice(0, 3);
};
