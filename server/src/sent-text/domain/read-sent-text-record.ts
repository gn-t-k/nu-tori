import type { RecordKindStores } from "../../domain/record-kind-stores";
import type { SentText } from "./sent-text";
import type { SentTextRecord } from "./sent-text-record";

export const readSentTextRecord = (
  stores: Pick<RecordKindStores, "photoConversation">,
  sentText: SentText,
): SentTextRecord => ({
  ...sentText,
  photoIds: stores.photoConversation
    .findMealsInEatenOrder(sentText.id)
    .flatMap(({ photoIds }) => photoIds),
});
