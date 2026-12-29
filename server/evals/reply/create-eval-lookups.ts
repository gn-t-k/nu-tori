import { averageIntakes } from "../../src/meal/domain/summarize-intake";
import { renderIntakeSummary } from "../../src/reply/domain/render-intake-summary";
import { renderMealSearchResult } from "../../src/reply/domain/render-meal-search-result";
import { renderWeightHistory } from "../../src/reply/domain/render-weight-history";
import type { ReplyLookups } from "../../src/reply/domain/reply-lookups";
import { summarizeWeightHistory } from "../../src/weight-trend/domain/summarize-weight-history";
import { evalPastRecords } from "./eval-past-records";
import { findEvalPastMeals, type PastMeals } from "./past-meals";

export const createEvalLookups = (
  pastMeals: PastMeals | undefined,
  onFound: (rendered: string) => void,
): ReplyLookups => ({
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
  readWeightHistory: (query) => {
    const history = summarizeWeightHistory(evalPastRecords.weights, query);
    onFound(renderWeightHistory(history));
    return history;
  },
});
