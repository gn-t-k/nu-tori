import type { MainNutrition } from "./main-nutrition";
import type { MealFeedbackPriority } from "./meal-feedback-priority";
import type { MealSlot } from "../../meal/domain/meal-slot";

export type MealFeedbackRequest = {
  meal: TodayMeal;
  earlierMealsToday: readonly TodayMeal[];
  unrecordedSlots: readonly MealSlot[];
  pastMeals: readonly PastMeal[];
  dayTotal: MainNutrition | undefined;
  guide: MainNutrition | undefined;
  upcomingSlots: readonly MealSlot[] | undefined;
  upcomingAllowance: UpcomingAllowance | undefined;
  usualDishes: readonly UsualDish[];
  personalNotes: readonly string[];
  recentBodiesNewestFirst: readonly string[];
  priority: MealFeedbackPriority | undefined;
};

export type UpcomingAllowance = "less_than_usual" | "as_usual" | "amply_enough" | "unknown";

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
