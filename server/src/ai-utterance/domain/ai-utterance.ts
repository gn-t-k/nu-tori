import type { RecordId } from "../../domain/record-id";
import type { MealCorrection } from "./meal-correction";

export type AiUtterance = {
  id: RecordId;
  body: string;
  sentTextId: RecordId;
  mealIds: RecordId[];
  mealCorrections: MealCorrection[];
  mealCorrectionsUndo: MealCorrectionsUndo;
};

export type MealCorrectionsUndo = "available" | "unavailable" | "undone";
