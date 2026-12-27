import type { RecordId } from "../../domain/record-id";
import type { FeedbackNutrient } from "./feedback-nutrient";
import type { MainNutrition } from "./main-nutrition";
import type { MealFeedbackTopic } from "./meal-feedback-topic";
import type { MealSuggestionReason } from "./meal-suggestion-reason";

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
  contents: MealFeedbackSourceContents | undefined;
};

export type MealFeedbackSourceContents = {
  nutrition: MainNutrition;
  dishes: readonly (EnergyPart & { ingredients: readonly EnergyPart[] })[];
};

type EnergyPart = { name: string; energyKcal: number };

export type PreviousMealFeedback = {
  calendarDay: string;
  topic: MealFeedbackTopic;
  nutrient: FeedbackNutrient | undefined;
  suggestionReason: MealSuggestionReason | undefined;
  body: string;
};
