import { appText } from "./app-text";
import { curryIngredients } from "./curry-ingredients";
import { exampleDay } from "./example-day";

const choices = [
  { label: "軽め", riceGrams: 150 },
  { label: "ふつう", riceGrams: 200 },
  { label: "大盛り", riceGrams: 300 },
] as const;

const initialRiceGrams = 200;

export const RiceAmountPicker = () => {
  const { dish, photo } = exampleDay.curry;
  const breakdowns = choices.map(({ riceGrams }) => ({
    riceGrams,
    rows: curryIngredients.map(({ name, grams, per100g }) => {
      const shownGrams = name === "ご飯" ? riceGrams : grams;
      return { name, grams: shownGrams, kcal: (shownGrams * per100g) / 100 };
    }),
  }));
  const highestKcal = Math.max(...breakdowns.flatMap(({ rows }) => rows.map(({ kcal }) => kcal)));
  return (
    <div class="app app-screen lp-breakdown" data-meal-picker>
      <img src={photo.src} alt={photo.alt} width="800" height="600" />
      <div>
        {breakdowns.map(({ riceGrams, rows }) => (
          <div data-meal-panel={riceGrams} hidden={riceGrams !== initialRiceGrams}>
            <p class="lp-breakdown-total">
              <span>{dish}</span>
              <span>
                <b data-roll>{appText.number(rows.reduce((total, { kcal }) => total + kcal, 0))}</b>{" "}
                kcal
              </span>
            </p>
            <ul>
              {rows.map(({ name, grams, kcal }) => (
                <li>
                  <span>{name}</span>
                  <span class="app-secondary" data-roll>
                    {appText.grams(grams)}
                  </span>
                  <svg
                    viewBox={`0 0 ${highestKcal} 1`}
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <rect width={kcal} height="1" />
                  </svg>
                  <span data-roll>{appText.kcal(kcal)}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <b>ご飯の量は？</b>
        <div class="lp-breakdown-choices">
          {choices.map(({ label, riceGrams }) => (
            <button
              type="button"
              data-meal-key={riceGrams}
              aria-pressed={riceGrams === initialRiceGrams}
            >
              {label}
              <small>{appText.grams(riceGrams)}</small>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
