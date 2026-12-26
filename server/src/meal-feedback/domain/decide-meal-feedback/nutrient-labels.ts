import type { FeedbackNutrient } from "../feedback-nutrient";

export const nutrientLabels: Readonly<Record<FeedbackNutrient, string>> = {
  protein: "たんぱく質",
  fat: "脂質",
  carbohydrate: "炭水化物",
};

export const feedbackNutrients = ["protein", "fat", "carbohydrate"] as const;
