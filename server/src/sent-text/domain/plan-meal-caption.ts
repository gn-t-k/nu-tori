import type { RecordKindStores } from "../../domain/record-kind-stores";
import type { RecordChangeTarget } from "../../domain/sync-ledger/record-change-target";
import { isAcceptableSentTextBody } from "./is-acceptable-sent-text-body";
import type { SentText } from "./sent-text";

export type MealCaptionPlan =
  | {
      result: "accepted";
      addedChanges: readonly RecordChangeTarget<"sent_text" | "sent_text_status">[];
      commit: () => void;
    }
  | { result: "rejected"; reason: "out_of_range" | "sent_text_already_used" };

export const planMealCaption = (
  stores: MealCaptionStores,
  caption: SentText,
  classifiedAt: Date,
): MealCaptionPlan => {
  if (!isAcceptableSentTextBody(caption.body)) {
    return { result: "rejected", reason: "out_of_range" };
  }
  const textFromEarlierMeal = stores.sentText.find(caption.id);
  if (textFromEarlierMeal === undefined) {
    return {
      result: "accepted",
      addedChanges: [
        { recordType: "sent_text", recordId: caption.id },
        { recordType: "sent_text_status", recordId: caption.id },
      ],
      commit: () => {
        stores.sentText.insert(caption);
        stores.sentText.insertClassification({
          sentTextId: caption.id,
          classifiedAt,
          result: "meal",
        });
      },
    };
  }
  return isSameText(textFromEarlierMeal, caption) && isMealCaption(stores, textFromEarlierMeal.id)
    ? { result: "accepted", addedChanges: [], commit: () => undefined }
    : { result: "rejected", reason: "sent_text_already_used" };
};

type MealCaptionStores = Pick<
  RecordKindStores,
  "meal" | "photoConversation" | "sentText" | "sentTextStatus"
>;

const isSameText = (a: SentText, b: SentText): boolean =>
  a.body === b.body && a.sentAt.getTime() === b.sentAt.getTime() && a.timeZone === b.timeZone;

const isMealCaption = (stores: MealCaptionStores, sentTextId: SentText["id"]): boolean =>
  (stores.sentTextStatus.findClassification(sentTextId) === "meal" ||
    stores.photoConversation.findMealsInEatenOrder(sentTextId).length > 0) &&
  stores.sentText
    .findMealIdsInSentEatenOrder(sentTextId)
    .every((mealId) => stores.meal.find(mealId)?.entryMethod !== "written");
