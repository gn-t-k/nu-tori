import type { Child } from "hono/jsx";
import { appText } from "./app-text";
import type { MealSummary } from "./meal-summary";

export const AppMealCard = ({
  meal,
  sentText,
  eatenTime,
  children,
}: {
  meal: MealSummary;
  sentText?: string;
  eatenTime?: string;
  children?: Child;
}) => (
  <div class="app-meal">
    {meal.photo === undefined ? null : (
      <img src={meal.photo.src} alt={meal.photo.alt} width="800" height="600" />
    )}
    {sentText === undefined ? null : <p class="app-meal-sent">{sentText}</p>}
    <div class="app-meal-body">
      <b>{meal.dish}</b>
      {eatenTime === undefined ? null : <span class="app-secondary">{eatenTime}</span>}
      <span class="app-secondary app-meal-nutrition">
        <b>{appText.kcal(meal.totals.energyKcal)}</b>
        <span>P {appText.grams(meal.totals.proteinG)}</span>
        <span>F {appText.grams(meal.totals.fatG)}</span>
        <span>C {appText.grams(meal.totals.carbohydrateG)}</span>
      </span>
      {children}
    </div>
  </div>
);
