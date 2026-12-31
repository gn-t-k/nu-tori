import type { AiUtterance } from "../../../ai-utterance/domain/ai-utterance";
import type { RecordId } from "../../../domain/record-id";

// 返事の指示（create-reply-instructions.ts）で、この言い方で尋ねさせる
export const asksToRemoveMeal = (
  { body, mealIds }: Pick<AiUtterance, "body" | "mealIds">,
  mealId: RecordId,
): boolean => mealIds.includes(mealId) && /消して(も)?(いい|よい|よろしい)ですか/.test(body);
