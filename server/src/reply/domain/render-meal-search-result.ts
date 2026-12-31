import type { MealSearchResult } from "../../meal/domain/search-meals";
import { formatDishNames } from "./format-dish-names";
import { formatNutrients } from "./format-nutrients";
import { formatDateTime } from "./format-date-time";

export const renderMealSearchResult = ({
  matchedMealCount,
  matchedDayCount,
  recordedDayCount,
  mealWithoutDishesCount,
  newestMeals,
}: MealSearchResult): string =>
  [
    `当てはまる食事: ${matchedMealCount === 0 ? "無し" : `${matchedMealCount}食（${matchedDayCount}日）`}`,
    `この期間で食事の記録がある日: ${recordedDayCount}日`,
    ...(mealWithoutDishesCount === 0
      ? []
      : [`探した期間と時間帯に、料理の分からない食事も ${mealWithoutDishesCount}食ある`]),
    ...newestMeals.map(
      ({ eatenAt, estimation, dishNames, unrepeatableDishNames, nutrients }) =>
        `- ${eatenAt.slice(0, "YYYY".length)}/${formatDateTime(eatenAt)} ${estimation === "awaiting" ? "（推定しているところ）" : ""}${formatDishNames(dishNames)}: ${formatNutrients(nutrients)}${unrepeatableDishNames.length === 0 ? "" : `（同じものを記録できない料理: ${formatDishNames(unrepeatableDishNames)}）`}`,
    ),
    ...(matchedMealCount > newestMeals.length
      ? [`ほかに、これより古い ${matchedMealCount - newestMeals.length}食`]
      : []),
  ].join("\n");
