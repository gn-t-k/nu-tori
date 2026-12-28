import type { RecordId } from "../../domain/record-id";
import type { MainNutrition } from "./main-nutrition";
import type { MealFeedbackTopic, RetiredMealFeedbackTopic } from "./meal-feedback-topic";

export type MealFeedbackSource = {
  mealId: RecordId;
  meals: readonly MealFeedbackSourceMeal[];
  dailyGuide: MainNutrition | undefined;
  previousFeedbacks: readonly PreviousMealFeedback[];
  callCountInLastDay: number;
  personalNotes: readonly string[];
};

export type MealFeedbackSourceMeal = {
  id: RecordId;
  eatenAt: Date;
  sentAt: Date;
  calendarDay: string;
  localTime: string;
  dishes: readonly MealFeedbackSourceDish[] | undefined;
};

export type MealFeedbackSourceDish = {
  name: string;
  nutrition: MainNutrition | undefined;
  ingredientNames: readonly string[];
};

export type PreviousMealFeedback = {
  calendarDay: string;
  topic: MealFeedbackTopic | RetiredMealFeedbackTopic;
  body: string;
};
