import { appText } from "./app-text";
import type { MealSummary } from "./meal-summary";
import { exampleGuideChange } from "./example-guide-change";

const { guideKcal } = exampleGuideChange;

export const AppTodayIntake = ({ meals }: { meals: readonly Pick<MealSummary, "totals">[] }) => {
  const sum = (nutrient: keyof MealSummary["totals"]) =>
    meals.reduce((total, { totals }) => total + totals[nutrient], 0);
  const segments = [
    { nutrient: "protein", kcal: sum("proteinG") * 4 },
    { nutrient: "fat", kcal: sum("fatG") * 9 },
    { nutrient: "carbohydrate", kcal: sum("carbohydrateG") * 4 },
  ];
  return (
    <div class="app-today">
      <p class="app-today-head">
        <span class="app-secondary">今日 あと</span>
        <b>{appText.number(guideKcal - Math.round(sum("energyKcal")))}</b>
        <span class="app-secondary">kcal</span>
        <span class="app-today-keys app-secondary" aria-hidden="true">
          <span>
            <span class="app-key app-key-protein" />P
          </span>
          <span>
            <span class="app-key app-key-fat" />F
          </span>
          <span>
            <span class="app-key app-key-carbohydrate" />C
          </span>
        </span>
      </p>
      <svg
        class="app-today-bar"
        viewBox={`0 0 ${guideKcal} 1`}
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {segments.map(({ nutrient, kcal }, index) => (
          <rect
            class={`app-bar-${nutrient}`}
            x={segments.slice(0, index).reduce((total, segment) => total + segment.kcal, 0)}
            width={kcal}
            height="1"
          />
        ))}
      </svg>
    </div>
  );
};
