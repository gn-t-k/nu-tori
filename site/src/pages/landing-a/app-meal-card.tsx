import type { Child } from "hono/jsx";
import { match } from "ts-pattern";
import { AppChevron } from "./app-chevron";
import { appText } from "./app-text";
import type { MealSummary, PhotoMealSummary } from "./meal-summary";

export const AppMealCard = ({
  entry,
  children,
}: {
  entry:
    | { kind: "photo"; meal: PhotoMealSummary }
    | { kind: "text"; meal: MealSummary; eatenTime: string };
  children?: Child;
}) => {
  const { meal } = entry;
  return (
    <div class="app-meal">
      {match(entry)
        .with({ kind: "photo" }, ({ meal: { photo } }) => (
          <img src={photo.src} alt={photo.alt} width="800" height="600" loading="lazy" />
        ))
        .with({ kind: "text" }, () => null)
        .exhaustive()}
      <div class="app-meal-body">
        <div class="app-meal-text">
          <span class="app-meal-name">{meal.dish}</span>
          {match(entry)
            .with({ kind: "photo" }, () => null)
            .with({ kind: "text" }, ({ eatenTime }) => (
              <span class="app-meal-time">{eatenTime}</span>
            ))
            .exhaustive()}
          <span class="app-meal-nutrition">
            <b>{appText.kcal(meal.totals.energyKcal)}</b>
            <span>P {appText.grams(meal.totals.proteinG)}</span>
            <span>F {appText.grams(meal.totals.fatG)}</span>
            <span>C {appText.grams(meal.totals.carbohydrateG)}</span>
          </span>
        </div>
        <AppChevron />
      </div>
      {children}
    </div>
  );
};
