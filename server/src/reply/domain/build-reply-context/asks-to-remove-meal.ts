import type { AiUtterance } from "../../../ai-utterance/domain/ai-utterance";
import { formatEatenAt } from "../../../meal/domain/format-eaten-at";
import type { Meal } from "../../../meal/domain/meal";
import { formatTime } from "../format-date-time";

// 返事の指示（create-reply-instructions.ts）で、この言い方と時刻で尋ねさせる
export const asksToRemoveMeal = (
  { body, mealIds, mealCorrections }: Pick<AiUtterance, "body" | "mealIds" | "mealCorrections">,
  meal: Pick<Meal, "id" | "eatenAt" | "eatenAtUtcOffsetSeconds">,
): boolean => {
  const question = body
    .split(/[。！？?!\n]/)
    .find((sentence) => /記録を、?消して(も)?(いい|よい|よろしい)ですか/.test(sentence));
  const uncorrectedMealIds = mealIds.filter(
    (mealId) => !mealCorrections.some((correction) => correction.mealId === mealId),
  );
  return (
    question !== undefined &&
    uncorrectedMealIds.includes(meal.id) &&
    (uncorrectedMealIds.length === 1 ||
      listTimes(question).includes(formatTime(formatEatenAt(meal))))
  );
};

const listTimes = (text: string): string[] =>
  [...text.matchAll(/\d{1,2}:\d{2}/g)].map(([time]) => time.padStart("HH:mm".length, "0"));
