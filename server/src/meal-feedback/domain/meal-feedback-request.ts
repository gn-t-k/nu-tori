import type {
  DaySituation,
  MainNutrition,
  SituationDish,
  SituationMeal,
} from "../../day-situation/domain";
import type { GoalDirection } from "../../goal/domain/goal-direction";

export type MealFeedbackRequest = Pick<
  DaySituation,
  "recentDaysNewestFirst" | "unrecordedSlots" | "dayTotal" | "guide"
> & {
  goalDirection: GoalDirection | undefined;
  restResumesOn: string | undefined;
  meal: TodayMeal & { total: MainNutrition | undefined };
  earlierMealsToday: readonly TodayMeal[];
  energyOverGuide: EnergyOverGuide | undefined;
  upcoming: DaySituation["upcoming"] | undefined;
  personalNotes: readonly string[];
  previousFeedbacksNewestFirst: readonly { daysAgo: number; body: string }[];
};

export type TodayMeal = Pick<SituationMeal, "slot"> & {
  dishes:
    | readonly (Pick<SituationDish, "name" | "nutrition"> & {
        mainIngredients: readonly string[];
      })[]
    | undefined;
};

export type EnergyOverGuide = {
  isOverToday: boolean;
  dayCount: number;
  consecutiveDayCount: number;
};
