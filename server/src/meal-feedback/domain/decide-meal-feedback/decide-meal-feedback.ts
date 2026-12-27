import { compareEatenOrder } from "../compare-eaten-order";
import type { MealFeedbackRequest } from "../meal-feedback-request";
import type { MealFeedbackSource } from "../meal-feedback-source";
import { createFeedbackSituation } from "./feedback-situation";
import type { FeedbackTopicChoice } from "./feedback-topic-choice";
import { selectDaySummary } from "./select-day-summary";
import { selectPersistentImbalance } from "./select-persistent-imbalance";
import { selectRotatingTopic } from "./select-rotating-topic";
import { suggestNextMeal } from "./suggest-next-meal";

export type DecidedMealFeedback = {
  request: MealFeedbackRequest;
} & Pick<FeedbackTopicChoice, "nutrient" | "suggestionReason">;

export const decideMealFeedback = (source: MealFeedbackSource): DecidedMealFeedback | undefined => {
  const current = source.meals.find(({ id }) => id === source.mealId);
  if (
    current === undefined ||
    source.callCountInLastDay >= maximumDailyMealFeedbacks ||
    source.meals.some(
      (meal) => meal.calendarDay === current.calendarDay && compareEatenOrder(meal, current) > 0,
    )
  ) {
    return undefined;
  }
  const situation = createFeedbackSituation(source, current);
  if (situation === undefined || situation.meal.nutrition.energyKcal < 100) {
    return undefined;
  }
  const choice =
    suggestNextMeal(situation) ??
    selectPersistentImbalance(situation) ??
    selectDaySummary(situation) ??
    selectRotatingTopic(situation);
  return choice === undefined
    ? undefined
    : {
        request: {
          topic: choice.topic,
          facts: choice.facts,
          recentBodies: source.previousFeedbacks.slice(-3).map(({ body }) => body),
          personalNotes: source.personalNotes,
          dishNames: situation.meal.dishes.map(({ name }) => name),
        },
        nutrient: choice.nutrient,
        suggestionReason: choice.suggestionReason,
      };
};

const maximumDailyMealFeedbacks = 10;
