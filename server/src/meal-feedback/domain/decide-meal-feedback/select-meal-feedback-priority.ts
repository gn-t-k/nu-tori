import type { DaySituation, MainNutrition } from "../../../day-situation/domain";
import type { MealSlot } from "../../../meal/domain/meal-slot";
import type { MealFeedbackPriority } from "../meal-feedback-priority";
import type { PreviousMealFeedback } from "../meal-feedback-source";

export const selectMealFeedbackPriority = ({
  situation: { dayTotal, guide, upcoming, recentFullyRecordedDaysNewestFirst },
  meal,
  isRecordedLate,
  previousTopics,
}: {
  situation: DaySituation;
  meal: DaySituation["mealsToday"][number];
  isRecordedLate: boolean;
  previousTopics: readonly (Pick<PreviousMealFeedback, "topic"> & { daysAgo: number })[];
}): MealFeedbackPriority | undefined => {
  if (dayTotal === undefined || guide === undefined) {
    return undefined;
  }
  const [first] = rulesMostImportantFirst
    .filter(
      ({ slot, appliesWhenLate }) =>
        (slot === undefined || slot === meal.slot) && (appliesWhenLate || !isRecordedLate),
    )
    .flatMap(({ detect, restDays }) => {
      const priority = detect({
        meal,
        dayTotal,
        guide,
        upcoming,
        recentFullyRecordedDaysNewestFirst,
      });
      return priority === undefined ||
        previousTopics.some(({ topic, daysAgo }) => topic === priority.type && daysAgo <= restDays)
        ? []
        : [priority];
    });
  return first;
};

type PriorityRule = {
  slot: MealSlot | undefined;
  restDays: number;
  // 食べてから時間がたって記録した食事では、次の食事をもう済ませていることがある
  appliesWhenLate: boolean;
  detect: (numbers: {
    meal: DaySituation["mealsToday"][number];
    dayTotal: MainNutrition;
    guide: MainNutrition;
    upcoming: DaySituation["upcoming"];
    recentFullyRecordedDaysNewestFirst: DaySituation["recentFullyRecordedDaysNewestFirst"];
  }) => MealFeedbackPriority | undefined;
};

const rulesMostImportantFirst: readonly PriorityRule[] = [
  {
    slot: "昼",
    restDays: 0,
    appliesWhenLate: false,
    detect: ({ dayTotal, guide, upcoming: { energy } }) =>
      energy?.allowance === "less_than_usual"
        ? {
            type: "little_energy_left",
            remainingKcal: guide.energyKcal - dayTotal.energyKcal,
            usualDinnerKcal: energy.usualKcal,
          }
        : undefined,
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
    slot: undefined,
    restDays: 3,
    appliesWhenLate: true,
    detect: ({ meal, guide }) => {
      const share = (meal.total?.protein ?? 0) / guide.protein;
      return share >= 0.35
        ? { type: "protein_rich_meal", guideTenths: Math.round(share * 10) }
        : undefined;
    },
  },
  {
    slot: "朝",
    restDays: 3,
    appliesWhenLate: false,
    detect: ({ guide, recentFullyRecordedDaysNewestFirst }) => {
      const days = recentFullyRecordedDaysNewestFirst.slice(0, 3);
      return days.length === 3 && days.every(({ protein }) => protein / guide.protein < 0.8)
        ? { type: "protein_short_for_days", guideProtein: guide.protein }
        : undefined;
    },
  },
];
