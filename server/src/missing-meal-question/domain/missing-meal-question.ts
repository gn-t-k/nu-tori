import type { RecordId } from "../../domain/record-id";
import type { MainMealSlot } from "../../meal/domain/meal-slot";

export type MissingMealQuestion = {
  id: RecordId;
  slot: MainMealSlot;
  askedOn: string;
  missingDayCount: number;
  answer: MissingMealAnswer | undefined;
};

export const missingMealAnswers = ["skipped", "forgotten"] as const;

export type MissingMealAnswer = (typeof missingMealAnswers)[number];

export type MissingMealAnswerOfSlots = Partial<Record<MainMealSlot, MissingMealAnswer>>;
