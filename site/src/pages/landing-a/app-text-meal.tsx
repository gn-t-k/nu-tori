import { AppMealCard } from "./app-meal-card";
import type { MealSummary } from "./meal-summary";

export const AppTextMeal = ({
  text,
  meal,
  eatenTime,
}: {
  text: string;
  meal: MealSummary;
  eatenTime: string;
}) => (
  <div class="app-text-meal">
    <p class="app-bubble">{text}</p>
    <AppMealCard entry={{ kind: "text", meal, eatenTime }} />
  </div>
);
