import type { RecordId } from "../../domain/record-id";
import type { MealEntryMethod } from "./meal-entry-method";

export type Meal = {
  id: RecordId;
  eatenAt: Date;
  eatenAtUtcOffsetSeconds: number;
  sentAt: Date;
  sentTimeZone: string;
  entryMethod: MealEntryMethod;
  photoIds: readonly RecordId[];
  sentTextId: RecordId | undefined;
  caption: string | undefined;
};
