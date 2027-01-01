import { appText } from "./app-text";
import { exampleDay, sumTotals } from "./example-day";
import type { MealSummary } from "./meal-summary";

export const AppTodayIntake = ({ eaten, adding }: TodayIntake) => {
  const afterAdding = totalsAfterAdding({ eaten, adding });
  return (
    <div class="app-intake">
      <p class="app-intake-head">
        <span class="app-intake-amounts">
          <span>
            あと{" "}
            <b data-left data-roll>
              {left("energyKcal", eaten)}
            </b>
            {afterAdding === undefined ? null : (
              <>
                {" "}
                → <b>{left("energyKcal", afterAdding)}</b>
              </>
            )}{" "}
            kcal
          </span>
          {adding === undefined ? null : (
            <span class="app-intake-adding">+{appText.kcal(adding.totals.energyKcal)}</span>
          )}
        </span>
        <svg class="app-intake-chevron" viewBox="0 0 12 8" aria-hidden="true">
          <path d="M1.5 6.5 6 2l4.5 4.5" />
        </svg>
      </p>
      <AppIntakeNutrients eaten={eaten} adding={adding} />
    </div>
  );
};

type Totals = MealSummary["totals"];

type TodayIntake = { eaten: Totals; adding?: MealSummary | undefined };

export const AppIntakeNutrients = ({ eaten, adding }: TodayIntake) => {
  const { guide } = exampleDay;
  const afterAdding = totalsAfterAdding({ eaten, adding });
  return (
    <div class="app-intake-nutrients">
      {nutrients.map(({ nutrient, letter, key }) => {
        const percent = (grams: number) => `${(grams / guide[key]) * 100}%`;
        const added = {
          x: percent(eaten[key]),
          width: percent(adding?.totals[key] ?? 0),
          height: "100%",
        };
        return (
          <p data-nutrient={nutrient} data-guide-g={guide[key]} data-eaten-g={eaten[key]}>
            <span>
              {letter} <span data-lead>あと</span>{" "}
              {afterAdding === undefined ? null : (
                <span class="app-intake-before">{left(key, eaten)}→</span>
              )}
              <b data-roll>{left(key, afterAdding ?? eaten)}</b> g
            </span>
            <svg class={`app-intake-bar app-bar-${nutrient}`} aria-hidden="true">
              <rect data-eaten width={percent(eaten[key])} height="100%" />
              {adding === undefined ? null : (
                <>
                  <pattern
                    id={`app-stripes-${nutrient}`}
                    width="4.24"
                    height="8"
                    patternUnits="userSpaceOnUse"
                    patternTransform="rotate(45)"
                  >
                    <rect width="3" height="8" />
                  </pattern>
                  <rect {...added} fill={`url(#app-stripes-${nutrient})`} />
                </>
              )}
              <rect data-guide-mark x="105%" width="2" height="100%" />
            </svg>
          </p>
        );
      })}
    </div>
  );
};

const totalsAfterAdding = ({ eaten, adding }: TodayIntake) =>
  adding === undefined ? undefined : sumTotals([{ dish: "", totals: eaten }, adding]);

export const left = (key: keyof Totals, totals: Totals) =>
  appText.number(exampleDay.guide[key] - Math.round(totals[key]));

const nutrients = [
  { nutrient: "protein", letter: "P", key: "proteinG" },
  { nutrient: "fat", letter: "F", key: "fatG" },
  { nutrient: "carbohydrate", letter: "C", key: "carbohydrateG" },
] as const;
