import type { UpcomingAllowance } from "../meal-feedback-request";
import type { MealSlot } from "../../../meal/domain/meal-slot";
import { computeUsualKcal } from "./compute-usual-kcal";
import type { FeedbackSituation } from "./feedback-situation";

export const judgeUpcomingAllowance = ({
  dayTotal,
  guide,
  pastMealsNewestFirst,
  upcomingSlots,
  unrecordedSlots,
}: Pick<FeedbackSituation, "dayTotal" | "guide" | "pastMealsNewestFirst"> & {
  upcomingSlots: readonly MealSlot[] | undefined;
  unrecordedSlots: readonly MealSlot[];
}): UpcomingAllowance | undefined => {
  if (
    dayTotal === undefined ||
    guide === undefined ||
    upcomingSlots === undefined ||
    upcomingSlots.length === 0
  ) {
    return undefined;
  }
  const usualKcal = upcomingSlots.reduce(
    (sum, slot) => sum + computeUsualKcal({ slot, pastMealsNewestFirst, guide }),
    0,
  );
  const ratio = (guide.energyKcal - dayTotal.energyKcal) / usualKcal;
  if (ratio < lessThanUsualBelow) {
    return "less_than_usual";
  }
  if (unrecordedSlots.length > 0) {
    return "unknown";
  }
  return ratio < amplyEnoughFrom ? "as_usual" : "amply_enough";
};

export const lessThanUsualBelow = 0.8;
const amplyEnoughFrom = 1.5;
