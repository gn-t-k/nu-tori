import cases from "./cases.json";
import photoCases from "./photo-cases.json";

export type ClassificationEvalCase = {
  vars: { boundary: string; expected: string; text: string; photo?: string; recentMeals?: string };
};

const textCases: readonly ClassificationEvalCase[] = cases;

export const classificationEvalCases: readonly ClassificationEvalCase[] = [
  ...textCases,
  ...photoCases,
  ...textCases
    .filter(({ vars }) => !vars.boundary.startsWith("portion_"))
    .map(({ vars }): ClassificationEvalCase => ({
      vars: { ...vars, recentMeals: "ramen_and_breakfast" },
    })),
];
