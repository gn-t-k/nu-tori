import type { exampleTextMeals } from "./example-text-meals";

export type MealSummary = Pick<(typeof exampleTextMeals)[number], "dish" | "totals"> & {
  photo?: { src: string; alt: string };
};
