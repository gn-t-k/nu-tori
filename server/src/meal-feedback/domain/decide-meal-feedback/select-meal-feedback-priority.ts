import { computeMedian } from "../../../domain/compute-median";
import type { MainNutrition } from "../main-nutrition";
import type { MealFeedbackPriority } from "../meal-feedback-priority";
import type { MealSlot } from "../meal-slot";
import type { FeedbackMeal, FeedbackSituation } from "./feedback-situation";
import { sumMealNutrition } from "./sum-meal-nutrition";

export const selectMealFeedbackPriority = ({
  meal,
  pastMeals,
  dayTotal,
  guide,
  isRecordedLate,
  previousFeedbacks,
}: FeedbackSituation): MealFeedbackPriority | undefined => {
  if (dayTotal === undefined || guide === undefined) {
    return undefined;
  }
  const [first] = priorityRules
    .filter(
      ({ slot, appliesWhenLate }) => slot === meal.slot && (appliesWhenLate || !isRecordedLate),
    )
    .flatMap(({ detect, restDays }) => {
      const priority = detect({ dayTotal, guide, pastMeals });
      return priority === undefined ||
        previousFeedbacks.some(
          ({ topic, daysAgo }) => topic === priority.type && daysAgo <= restDays,
        )
        ? []
        : [priority];
    });
  return first;
};

type PriorityRule = {
  slot: MealSlot;
  // 0 は同じ日に1回だけ
  restDays: number;
  // 食べてから時間がたって記録した食事では、次の食事をもう済ませていることがある
  appliesWhenLate: boolean;
  detect: (numbers: {
    dayTotal: MainNutrition;
    guide: MainNutrition;
    pastMeals: readonly FeedbackMeal[];
  }) => MealFeedbackPriority | undefined;
};

// 上にあるものほど先に伝える
const priorityRules: readonly PriorityRule[] = [
  {
    slot: "昼",
    restDays: 0,
    appliesWhenLate: false,
    detect: ({ dayTotal, guide, pastMeals }) => {
      const remainingKcal = guide.energyKcal - dayTotal.energyKcal;
      const usualDinnerKcal = computeUsualDinnerKcal(pastMeals, guide);
      return remainingKcal / usualDinnerKcal < 0.8
        ? { type: "little_energy_left", remainingKcal, usualDinnerKcal }
        : undefined;
    },
  },
  {
    slot: "夜",
    restDays: 0,
    appliesWhenLate: true,
    detect: ({ dayTotal, guide }) =>
      dayTotal.energyKcal / guide.energyKcal > 1.1
        ? { type: "energy_over_guide", overKcal: dayTotal.energyKcal - guide.energyKcal }
        : undefined,
  },
  {
    slot: "昼",
    restDays: 3,
    appliesWhenLate: false,
    detect: ({ dayTotal, guide }) =>
      dayTotal.fat / guide.fat >= 0.8
        ? { type: "fat_near_guide", fat: dayTotal.fat, guideFat: guide.fat }
        : undefined,
  },
  {
    slot: "朝",
    restDays: 3,
    appliesWhenLate: false,
    detect: ({ guide, pastMeals }) => {
      const days = findFullyRecordedDays(pastMeals).slice(0, 3);
      return days.length === 3 && days.every(({ protein }) => protein / guide.protein < 0.8)
        ? { type: "protein_short_for_days", guideProtein: guide.protein }
        : undefined;
    },
  },
];

const computeUsualDinnerKcal = (
  pastMeals: readonly FeedbackMeal[],
  guide: MainNutrition,
): number => {
  const dinners = sumByDay(pastMeals.filter(({ slot }) => slot === "夜"));
  return Math.round(
    dinners.length < 2
      ? guide.energyKcal * 0.35
      : computeMedian(dinners.map(({ energyKcal }) => energyKcal)),
  );
};

const findFullyRecordedDays = (pastMeals: readonly FeedbackMeal[]): MainNutrition[] => {
  const recentMeals = pastMeals.filter(({ daysAgo }) => daysAgo <= 7);
  return sumByDay(
    recentMeals.filter(({ daysAgo }) =>
      (["朝", "昼", "夜"] as const).every((mainSlot) =>
        recentMeals.some((meal) => meal.daysAgo === daysAgo && meal.slot === mainSlot),
      ),
    ),
  );
};

const sumByDay = (meals: readonly FeedbackMeal[]): MainNutrition[] =>
  [...Map.groupBy(meals, ({ daysAgo }) => daysAgo).values()].flatMap(
    (dayMeals) => sumMealNutrition(dayMeals) ?? [],
  );
