import { match } from "ts-pattern";
import { formatDishNames } from "./format-dish-names";
import type { MealRepeatAnswer } from "./plan-meal-repeat";

export const renderMealRepeatAnswer = (answer: MealRepeatAnswer): string =>
  match(answer)
    .with(
      { result: "planned" },
      ({ dishNames }) => `返事が届くのと同時に記録される: ${formatDishNames(dishNames)}`,
    )
    .with(
      { result: "not_found" },
      () => "記録されない。その日時に、その名前の料理がそろった食事が無い",
    )
    .with(
      { result: "not_repeatable" },
      () => "記録されない。推定が済んでいないか、推定できなかった料理がある",
    )
    .exhaustive();
