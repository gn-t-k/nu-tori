import { averageIntakes } from "../../src/meal/domain/summarize-intake";
import { findShopItems } from "../../src/reply/domain/find-shop-items";
import { renderShopItems } from "../../src/reply/domain/render-shop-items";
import { renderIntakeSummary } from "../../src/reply/domain/render-intake-summary";
import { renderMealRepeatAnswer } from "../../src/reply/domain/render-meal-repeat-answer";
import { renderMealSearchResult } from "../../src/reply/domain/render-meal-search-result";
import { renderNutrientSummary } from "../../src/reply/domain/render-nutrient-summary";
import { renderWeightHistory } from "../../src/reply/domain/render-weight-history";
import type { MealRepeatAnswer, MealRepeatQuery } from "../../src/reply/domain/plan-meal-repeat";
import type { ReplyLookups } from "../../src/reply/domain/reply-lookups";
import { summarizeWeightHistory } from "../../src/weight-trend/domain/summarize-weight-history";
import { evalPastRecords } from "./eval-past-records";
import { listEvalShopMenu } from "./list-eval-shop-menu";
import { findEvalPastMeals } from "./past-meals";
import { summarizeEvalNutrients } from "./summarize-eval-nutrients";
import type { ReplyEvalCase } from "./reply-eval-cases";

export const createEvalLookups = (
  { pastMeals, context }: Pick<ReplyEvalCase, "pastMeals" | "context">,
  {
    onFound,
    onRepeated,
  }: { onFound: (rendered: string) => void; onRepeated: (repeated: string) => void },
): ReplyLookups => ({
  repeatMeal: (query) => {
    const answer = answerEvalMealRepeat(
      [
        ...context.window.filter((entry) => entry.type === "meal_recorded"),
        ...(pastMeals?.found.newestMeals ?? []),
      ],
      query,
    );
    if (answer.result === "planned") {
      onRepeated(`${query.eatenAt} ${answer.dishNames.join("、")}`);
    }
    onFound(renderMealRepeatAnswer(answer));
    return answer;
  },
  searchMeals: (query) => {
    const found = findEvalPastMeals(pastMeals, query);
    onFound(renderMealSearchResult(found));
    return found;
  },
  summarizeIntake: (query) => {
    const isAsked = ({ calendarDay }: { calendarDay: string }) =>
      query.days.firstDay <= calendarDay && calendarDay <= query.days.lastDay;
    const intakes = evalPastRecords.intakes.filter(isAsked);
    const summary = averageIntakes(
      intakes.map(({ calendarDay }) => calendarDay),
      intakes,
      query,
    );
    onFound(renderIntakeSummary(summary));
    return summary;
  },
  summarizeNutrients: (query) => {
    const summary = summarizeEvalNutrients(query);
    onFound(renderNutrientSummary(summary));
    return summary;
  },
  readWeightHistory: (query) => {
    const history = summarizeWeightHistory(evalPastRecords.weights, query);
    onFound(renderWeightHistory(history));
    return history;
  },
  findShopItems: async (query) => {
    const found = await findShopItems(
      listEvalShopMenu,
      context.structuredValues.daySituation,
      query,
    );
    onFound(renderShopItems(found));
    return found;
  },
});

const answerEvalMealRepeat = (
  meals: readonly { eatenAt: string; dishNames: readonly string[] }[],
  { eatenAt, dishNames }: MealRepeatQuery,
): MealRepeatAnswer => {
  const source = meals.find(
    (meal) => meal.eatenAt === eatenAt && dishNames.every((name) => meal.dishNames.includes(name)),
  );
  return source === undefined
    ? { result: "not_found" }
    : { result: "planned", dishNames: source.dishNames.filter((name) => dishNames.includes(name)) };
};
