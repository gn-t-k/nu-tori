import { computeCalendarDay } from "../../domain/compute-calendar-day";
import { millisecondsPerDay } from "../../domain/milliseconds-per-day";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import type { MealContents } from "../../meal/domain/meal-contents";
import { readMealContents } from "../../meal/domain/read-meal-contents";
import { isSubscriptionExpired } from "../../subscription-status/domain/is-subscription-expired";
import { readSubscriptionStatus } from "../../subscription-status/domain/read-subscription-status";
import { compareEatenOrder } from "../../meal/domain/compare-eaten-order";
import { canShowMealFeedback } from "./can-show-meal-feedback";

const feedbackWindowMs = 60 * 60 * 1000;

// どの要求のあとにもアラームの時刻を出すために読むので、読む量の少ない条件から絞る
export const findMealsAwaitingFeedback = (
  stores: Pick<
    RecordKindStores,
    | "accountSettings"
    | "dish"
    | "dishEstimationStatus"
    | "ingredient"
    | "latestAppVersion"
    | "meal"
    | "mealEstimationStatus"
    | "mealFeedback"
    | "subscriptionStatus"
  >,
  now: Date,
): MealContents[] => {
  const recentMeals = stores.meal.findEatenBetween(
    new Date(now.getTime() - millisecondsPerDay),
    new Date(now.getTime() + millisecondsPerDay),
  );
  const undecided = recentMeals.filter(
    ({ id, eatenAt, eatenAtUtcOffsetSeconds, sentAt }) =>
      now.getTime() - sentAt.getTime() <= feedbackWindowMs &&
      computeCalendarDay(eatenAt, eatenAtUtcOffsetSeconds) ===
        computeCalendarDay(now, eatenAtUtcOffsetSeconds) &&
      !stores.mealFeedback.hasDecision(id),
  );
  if (
    undecided.length === 0 ||
    stores.accountSettings.find()?.showsMealFeedback === false ||
    !canShowMealFeedback(stores.latestAppVersion.find() ?? "")
  ) {
    return [];
  }
  const hasLaterMealAwaitingEstimation = (meal: (typeof recentMeals)[number]) =>
    recentMeals.some(
      (other) =>
        compareEatenOrder(other, meal) > 0 &&
        computeCalendarDay(other.eatenAt, other.eatenAtUtcOffsetSeconds) ===
          computeCalendarDay(meal.eatenAt, meal.eatenAtUtcOffsetSeconds) &&
        readMealContents(stores, other.id)?.estimation === "awaiting",
    );
  const estimated = undecided.flatMap((meal) => {
    const contents = readMealContents(stores, meal.id);
    // プラグインの食事には、相手の AI がその場で話す
    return contents?.estimation === "settled" &&
      contents.meal.entryMethod !== "read_by_plugin" &&
      contents.dishes.length > 0 &&
      !hasLaterMealAwaitingEstimation(meal)
      ? [contents]
      : [];
  });
  if (estimated.length === 0) {
    return [];
  }
  const subscriptionStatus = readSubscriptionStatus(stores.subscriptionStatus);
  return estimated.filter(
    ({ meal }) =>
      !isSubscriptionExpired(subscriptionStatus, {
        countedOn: computeCalendarDay(meal.eatenAt, meal.eatenAtUtcOffsetSeconds),
        at: now,
      }),
  );
};
