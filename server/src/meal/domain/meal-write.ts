import type { RecordId } from "../../domain/record-id";
import type { Meal } from "./meal";

export type MealWrite = { id: RecordId } & (
  | {
      type: "create_meal";
      meal: Omit<Meal, "entryMethod" | "sentTextId"> & { entryMethod: string };
    }
  | { type: "delete_meal"; mealId: RecordId }
  | { type: "update_meal"; mealId: RecordId; eatenAt: Date }
);

export const mealWriteTypes: readonly string[] = Object.keys({
  create_meal: true,
  delete_meal: true,
  update_meal: true,
} satisfies Record<MealWrite["type"], true>);
