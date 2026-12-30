import type { MealSummary } from "./meal-summary";

type Totals = MealSummary["totals"];

export const AppKcalBar = ({
  eaten,
  added,
  guideKcal,
}: {
  eaten: Totals;
  added?: Totals;
  guideKcal: number;
}) => {
  const eatenKcal = nutrientKcal(eaten);
  const addedKcal = added === undefined ? undefined : nutrientKcal(added);
  const percent = (kcal: number) => `${(kcal / guideKcal) * 100}%`;
  const segments = eatenKcal.flatMap(({ nutrient, kcal }, index) => [
    { nutrient, kcal, isAdded: false },
    ...(addedKcal === undefined
      ? []
      : [{ nutrient, kcal: addedKcal[index]?.kcal ?? 0, isAdded: true }]),
  ]);
  return (
    <svg class="app-kcal-bar" aria-hidden="true">
      <pattern
        id="app-added-stripes"
        width="7"
        height="7"
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(45)"
      >
        <rect width="3" height="7" />
      </pattern>
      {segments.map(({ nutrient, kcal, isAdded }, index) => {
        const x = percent(
          segments.slice(0, index).reduce((total, segment) => total + segment.kcal, 0),
        );
        const size = { x, width: percent(kcal), height: "100%" };
        return (
          <>
            <rect
              class={`app-bar-${nutrient}`}
              data-nutrient={nutrient}
              data-kcal={kcal}
              {...size}
            />
            {isAdded ? <rect fill="url(#app-added-stripes)" {...size} /> : null}
          </>
        );
      })}
    </svg>
  );
};

const nutrientKcal = ({ proteinG, fatG, carbohydrateG }: Totals) => [
  { nutrient: "protein", kcal: proteinG * 4 },
  { nutrient: "fat", kcal: fatG * 9 },
  { nutrient: "carbohydrate", kcal: carbohydrateG * 4 },
];
