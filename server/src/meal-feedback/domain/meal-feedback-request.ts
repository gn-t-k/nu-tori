import type { MainNutrition } from "./main-nutrition";
import type { MealFeedbackPriority } from "./meal-feedback-priority";
import type { MealSlot } from "./meal-slot";

export type MealFeedbackRequest = {
  meal: TodayMeal;
  earlierMealsToday: readonly TodayMeal[];
  unrecordedSlots: readonly MealSlot[];
  pastMeals: readonly PastMeal[];
  // 今日の食事に栄養の分からないものがあれば undefined
  dayTotal: MainNutrition | undefined;
  guide: MainNutrition | undefined;
  // 食べてから時間がたって記録した食事では、もう済ませているかもしれないので undefined
  upcomingSlots: readonly MealSlot[] | undefined;
  usualDishes: readonly UsualDish[];
  personalNotes: readonly string[];
  // 新しい順
  recentBodies: readonly string[];
  priority: MealFeedbackPriority | undefined;
};

// dishes は、推定できていない食事では undefined
export type TodayMeal = {
  slot: MealSlot;
  dishes: readonly (NamedDish & { nutrition: MainNutrition | undefined })[] | undefined;
};

export type PastMeal = {
  daysAgo: number;
  slot: MealSlot;
  dishes: readonly NamedDish[] | undefined;
};

export type UsualDish = { name: string; nutrition: MainNutrition };

type NamedDish = { name: string; mainIngredients: readonly string[] };
