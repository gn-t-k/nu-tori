import { isWithinAcceptedRange } from "../../domain/is-within-accepted-range";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import type { RecordKind, WriteDecision } from "../../domain/sync-ledger/record-kind";
import { rejectWrite } from "../../domain/sync-ledger/reject-write";
import type { AmountQuestion } from "./amount-question";
import type { AmountQuestionWrite } from "./amount-question-write";
import { listAmountChoices } from "./list-amount-choices";
import { rememberRepeatedAnswer } from "./remember-repeated-answer";
import { staplePortions } from "./staple-portions";

export const createAmountQuestionKind = (
  stores: AmountQuestionKindStores,
  receivedAt: Date,
): RecordKind<"amount_question", AmountQuestionWrite, AmountQuestion, AddedRecordType> => ({
  name: "amount_question",
  writes: {
    isWrite: (write): write is AmountQuestionWrite => write.type === "answer_amount_question",
    decide: (write) => decideAnswer(stores, write, receivedAt),
  },
  follows: undefined,
  whenGone: "deletion_mark",
  readCurrent: (mealId) => {
    if (stores.meal.hasDeletion(mealId)) {
      return { status: "deleted" };
    }
    const question = stores.amountQuestion.find(mealId);
    if (question === undefined) {
      return { status: "absent" };
    }
    const { ingredientId, serving, estimatedGrams, answeredGrams, rememberedNoteId } = question;
    return {
      status: "value",
      value: {
        ingredientId,
        subject: staplePortions[serving.portion].subject,
        estimatedGrams,
        choices: listAmountChoices(serving),
        answer:
          answeredGrams === undefined ? undefined : { grams: answeredGrams, rememberedNoteId },
      },
    };
  },
});

type AddedRecordType = "personal_note" | "personal_note_reading";

type AmountQuestionKindStores = Pick<
  RecordKindStores,
  "accountSettings" | "amountQuestion" | "meal" | "personalNote" | "personalNoteReading"
>;

// 材料の量は、端末が同じ操作で送る update_ingredient が直す
const decideAnswer = (
  stores: AmountQuestionKindStores,
  { mealId, grams }: AmountQuestionWrite,
  receivedAt: Date,
): WriteDecision<AddedRecordType> => {
  if (stores.meal.hasDeletion(mealId)) {
    return { result: "ignored_tombstone", writeKind: "answer", recordId: mealId };
  }
  const question = stores.amountQuestion.find(mealId);
  if (question === undefined) {
    return rejectWrite("answer", mealId, "record_not_found");
  }
  if (!isWithinAcceptedRange("ingredientQuantity", grams)) {
    return rejectWrite("answer", mealId, "out_of_range");
  }
  if (question.answeredGrams === grams) {
    return { result: "unchanged", writeKind: "answer", recordId: mealId };
  }
  return {
    result: "applied",
    writeKind: "answer",
    recordId: mealId,
    addedChanges: [],
    usageEvents: [{ name: "amount_question_answered", ratio: grams / question.estimatedGrams }],
    commit: (_receiptId, addChange) => {
      stores.amountQuestion.saveAnswer(mealId, { grams, answeredAt: receivedAt });
      rememberRepeatedAnswer(stores, addChange, { question, grams, receivedAt });
    },
  };
};
