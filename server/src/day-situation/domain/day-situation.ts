import type { Meal } from "../../meal/domain/meal";
import type { MealSlot } from "../../meal/domain/meal-slot";
import type { MainNutrition } from "./main-nutrition";

export type DaySituation = {
  mealsToday: readonly (SituationMeal &
    Pick<Meal, "id" | "eatenAt" | "sentAt"> & { total: MainNutrition | undefined })[];
  recentDaysNewestFirst: readonly RecentDay[];
  unrecordedSlots: readonly MealSlot[];
  dayTotal: MainNutrition | undefined;
  guide: MainNutrition | undefined;
  upcoming: UpcomingMeals;
};

export type RecentDay = {
  daysAgo: number;
  meals: readonly SituationMeal[];
  unrecordedSlots: readonly MealSlot[];
  total: MainNutrition | undefined;
  guide: MainNutrition | undefined;
};

export type SituationMeal = {
  daysAgo: number;
  slot: MealSlot;
  dishes: readonly SituationDish[] | undefined;
};

export type SituationDish = {
  name: string;
  nutrition: MainNutrition | undefined;
  ingredientNames: readonly string[];
};

export type UpcomingMeals = {
  slots: readonly MealSlot[];
  energy: { usualKcal: number; allowance: UpcomingAllowance } | undefined;
  usualDishes: readonly UsualDish[];
};

export type UpcomingAllowance = "less_than_usual" | "as_usual" | "amply_enough" | "unknown";

export type UsualDish = { name: string; nutrition: MainNutrition };
