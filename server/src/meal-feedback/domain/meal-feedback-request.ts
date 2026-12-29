import type { DaySituation, SituationDish, SituationMeal } from "../../day-situation/domain";
import type { MealFeedbackPriority } from "./meal-feedback-priority";

export type MealFeedbackRequest = Pick<DaySituation, "unrecordedSlots" | "dayTotal" | "guide"> & {
  meal: TodayMeal;
  earlierMealsToday: readonly TodayMeal[];
  pastMeals: readonly PastMeal[];
  upcoming: DaySituation["upcoming"] | undefined;
  personalNotes: readonly string[];
  recentBodiesNewestFirst: readonly string[];
  priority: MealFeedbackPriority | undefined;
};

export type TodayMeal = Pick<SituationMeal, "slot"> & {
  dishes: readonly (NamedDish & Pick<SituationDish, "nutrition">)[] | undefined;
};

export type PastMeal = Pick<SituationMeal, "daysAgo" | "slot"> & {
  dishes: readonly NamedDish[] | undefined;
};

type NamedDish = { name: string; mainIngredients: readonly string[] };
