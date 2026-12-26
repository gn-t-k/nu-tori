import type { RecordId } from "../../domain/record-id";
import type { FeedbackNutrient } from "./feedback-nutrient";
import type { MainNutrition } from "./main-nutrition";
import type { MealFeedbackTopic } from "./meal-feedback-topic";
import type { MealSuggestionReason } from "./meal-suggestion-reason";

export type MealFeedbackSource = {
  mealId: RecordId;
  meals: readonly MealFeedbackSourceMeal[];
  // 目標が無ければ undefined
  dailyGuide: MainNutrition | undefined;
  // 決めた順に並ぶ
  previousFeedbacks: readonly PreviousMealFeedback[];
  callCountInLastDay: number;
};

export type MealFeedbackSourceMeal = {
  id: RecordId;
  eatenAt: Date;
  sentAt: Date;
  calendarDay: string;
  // HH:mm
  localTime: string;
  // 推定を待っている・推定できなかった・主な栄養に分からない値がある食事は undefined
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
