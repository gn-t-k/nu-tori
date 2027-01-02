import { findFoods } from "../../src/domain/food-composition/find-foods";
import { averageIntakes } from "../../src/meal/domain/summarize-intake";
import { compareWithRemaining } from "../../src/reply/domain/compare-with-remaining";
import { findShopItems } from "../../src/reply/domain/find-shop-items";
import { readReplyGuide } from "../../src/reply/domain/read-reply-guide";
import { renderFoundFoods } from "../../src/reply/domain/render-found-foods";
import { renderComparedFoods, renderShopItems } from "../../src/reply/domain/render-shop-items";
import { renderIntakeSummary } from "../../src/reply/domain/render-intake-summary";
import { renderMealSearchResult } from "../../src/reply/domain/render-meal-search-result";
import { renderNutrientSummary } from "../../src/reply/domain/render-nutrient-summary";
import { renderWeightHistory } from "../../src/reply/domain/render-weight-history";
import type { ReplyLookups } from "../../src/reply/domain/reply-lookups";
import { summarizeWeightHistory } from "../../src/weight-trend/domain/summarize-weight-history";
import { findEvalPhotos, readEvalPhoto } from "../photos/eval-photos";
import { evalPastRecords } from "./eval-past-records";
import { listEvalShopMenu } from "./list-eval-shop-menu";
import { findEvalPastMeals } from "./past-meals";
import { summarizeEvalNutrients } from "./summarize-eval-nutrients";
import type { ReplyEvalCase } from "./reply-eval-cases";

export const createEvalLookups = (
  { pastMeals, context }: Pick<ReplyEvalCase, "pastMeals" | "context">,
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
  findFoods: ({ foods, nutrients }) => {
    const found = findFoods(foods);
    onFound(renderFoundFoods(found, nutrients));
    return found;
  },
  compareWithRemaining: (foods) => {
    const compared = compareWithRemaining(foods, context.structuredValues.daySituation);
    onFound(renderComparedFoods(compared));
    return compared;
  },
  readGuide: (topic) => {
    const guide = readReplyGuide(topic);
    onFound(guide);
    return guide;
  },
  viewPhotos: async ({ photoIds }) => {
    const photos = findEvalPhotos(photoIds);
    onFound(photos.map(({ contents }) => contents).join("\n"));
    return photos.map(readEvalPhoto);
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
