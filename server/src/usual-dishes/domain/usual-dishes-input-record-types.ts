import type { RecordType } from "../../domain/record-type";

export const usualDishesInputRecordTypes: ReadonlySet<RecordType> = new Set([
  "dish",
  "dish_estimation_status",
  "ingredient",
  "meal",
  "meal_estimation_status",
]);
