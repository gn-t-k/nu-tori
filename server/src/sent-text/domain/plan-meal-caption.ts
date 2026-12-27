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

// 一度に送った写真が分かれた食事は、食事ごとの書き込みに同じ文を持って届く。先に届いた食事が文章を作り、あとの食事はつなぐだけ
export const planMealCaption = (
  stores: Pick<RecordKindStores, "meal" | "sentText" | "sentTextStatus">,
  caption: SentText,
  classifiedAt: Date,
): MealCaptionPlan => {
  if (!isAcceptableSentTextBody(caption.body)) {
    return { result: "rejected", reason: "out_of_range" };
  }
  const existing = stores.sentText.find(caption.id);
  if (existing === undefined) {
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
  return isSameText(existing, caption) && isMealCaption(stores, existing.id)
    ? { result: "accepted", addedChanges: [], commit: () => undefined }
    : { result: "rejected", reason: "sent_text_already_used" };
};

const isSameText = (a: SentText, b: SentText): boolean =>
  a.body === b.body && a.sentAt.getTime() === b.sentAt.getTime() && a.timeZone === b.timeZone;

const isMealCaption = (
  stores: Pick<RecordKindStores, "meal" | "sentText" | "sentTextStatus">,
  sentTextId: SentText["id"],
): boolean =>
  stores.sentTextStatus.findClassification(sentTextId) === "meal" &&
  stores.sentText
    .findMealIds(sentTextId)
    .every((mealId) => stores.meal.find(mealId)?.entryMethod !== "written");
