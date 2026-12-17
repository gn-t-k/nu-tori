import { match } from "ts-pattern";
import { AppMealCard } from "./app-meal-card";
import { AppPfc } from "./app-pfc";
import { appText } from "./app-text";
import { examplePhotoMeals, type ExamplePhotoMeal } from "./example-photo-meals";

export const MealPhotoPicker = () => (
  <div class="lp-example" data-meal-picker>
    <div class="lp-segmented" role="group" aria-label="写真を選ぶ">
      {examplePhotoMeals.map((meal, index) => (
        <button
          type="button"
          data-meal-key={meal.key}
          aria-pressed={index === 0 ? "true" : "false"}
        >
          {meal.dish}
        </button>
      ))}
    </div>
    {examplePhotoMeals.map((meal, index) => (
      <div class="lp-example-panel" data-meal-panel={meal.key} hidden={index !== 0}>
        <AppMealCard entry={{ kind: "photo", meal }} />
        <MealTotals meal={meal} />
        <MealIngredients meal={meal} />
      </div>
    ))}
  </div>
);

const MealTotals = ({ meal }: { meal: ExamplePhotoMeal }) => (
  <div class="app-list app-meal-totals">
    <p class="app-meal-totals-kcal">
      <b>{appText.number(meal.totals.energyKcal)}</b> <span>kcal</span>
    </p>
    <AppPfc
      protein={appText.grams(meal.totals.proteinG)}
      fat={appText.grams(meal.totals.fatG)}
      carbohydrate={appText.grams(meal.totals.carbohydrateG)}
    />
    <p class="app-secondary">{sourceLine(meal)}</p>
  </div>
);

const MealIngredients = ({ meal }: { meal: ExamplePhotoMeal }) => (
  <div>
    <p class="app-list-head">材料</p>
    <ul class="app-list">
      {meal.ingredients.map((ingredient) => (
        <li class="app-list-row">
          <span>{ingredient.name}</span>
          <span>
            <span class="app-editable">{ingredient.quantity}</span>
            {/^[A-Za-z]/.test(ingredient.unit) ? " " : ""}
            <span class="app-secondary">{ingredient.unit}</span>
          </span>
        </li>
      ))}
    </ul>
  </div>
);

const sourceLine = (meal: ExamplePhotoMeal) => {
  const entries = sourceKinds.flatMap((kind) => {
    const count = meal.ingredients.filter((ingredient) => ingredient.source === kind).length;
    return count > 0 ? [{ kind, count }] : [];
  });
  const texts = entries.map(({ kind, count }) =>
    entries.length > 1 ? `${sourceName(kind)} ${count}` : sourceName(kind),
  );
  return `栄養の出どころ: ${texts.join("・")}`;
};

const sourceKinds = ["nutrition_label", "food_composition", "estimated"] as const;

const sourceName = (kind: (typeof sourceKinds)[number]) =>
  match(kind)
    .with("nutrition_label", () => "栄養成分表示")
    .with("food_composition", () => "成分表")
    .with("estimated", () => "推定")
    .exhaustive();
