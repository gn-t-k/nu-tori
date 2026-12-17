import type { RecordId } from "../../domain/record-id";

export type EstimationTarget =
  | { type: "meal"; mealId: RecordId }
  | { type: "dish"; dishId: RecordId; mealId: RecordId };
