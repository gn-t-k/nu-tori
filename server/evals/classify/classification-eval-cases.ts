import cases from "./cases.json";

export type ClassificationEvalCase = {
  vars: { boundary: string; expected: string; text: string; recentMeals?: string };
};

const textCases: readonly ClassificationEvalCase[] = cases;

export const classificationEvalCases: readonly ClassificationEvalCase[] = [
  ...textCases,
  ...textCases
    .filter(({ vars }) => !vars.boundary.startsWith("portion_"))
    .map(({ vars }): ClassificationEvalCase => ({
      vars: { ...vars, recentMeals: "ramen_and_breakfast" },
    })),
];
