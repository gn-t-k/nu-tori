import { match } from "ts-pattern";
import type { MealCorrection } from "../../src/ai-utterance/domain/meal-correction";

export const describeMealCorrection = (correction: MealCorrection): string =>
  match(correction)
    .with(
      { type: "dish_quantity" },
      { type: "ingredient_quantity" },
      ({ name, unit, fromQuantity, toQuantity }) =>
        `${name} ${fromQuantity} → ${toQuantity} ${unit}`,
    )
    .with({ type: "dish_name" }, ({ name, toName }) => `${name} → ${toName}`)
    .with(
      { type: "dish_deletion" },
      { type: "ingredient_deletion" },
      ({ name }) => `${name} を削除`,
    )
    .exhaustive();
