import { match } from "ts-pattern";
import { AppChevron } from "./app-chevron";
import { appText } from "./app-text";
import type { ExamplePhotoMeal } from "./example-photo-meals";
import type { MealSummary } from "./meal-summary";

export const AppMealCard = ({
  entry,
}: {
  entry:
    | { kind: "photo"; meal: ExamplePhotoMeal }
    | { kind: "text"; meal: MealSummary; eatenTime: string };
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
    </div>
  );
};
