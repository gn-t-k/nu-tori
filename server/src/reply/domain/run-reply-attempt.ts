import { R } from "@praha/byethrow";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import { toLlmAttemptFailure } from "../../domain/to-llm-attempt-failure";
import type { MealPhotoArchive } from "../../meal/domain/meal-photo-archive";
import type { SentText } from "../../sent-text/domain/sent-text";
import { buildReplyContext } from "./build-reply-context";
import type { ConversationProvider, GeneratedReply } from "./conversation-provider";
import { createReplyLookups } from "./create-reply-lookups";
import { findAttachedPhotoIds } from "./find-attached-photo-ids";
import type { ListShopMenu } from "./list-shop-menu";
import { listReferableMealIds } from "./list-referable-meal-ids";
import { planMealCorrections } from "./plan-meal-corrections";
import { planMealRepeats } from "./plan-meal-repeats";
import type { ReplyAttemptOutcome } from "./reply-attempt-outcome";
import { replyAttemptTimeLimitMs } from "./reply-attempt-time-limit-ms";
import type { ReplyContext } from "./reply-context";
import { readPhotos } from "./view-photos";

export const runReplyAttempt = async (
  {
    provider,
    listShopMenu,
    archive,
  }: {
    provider: ConversationProvider;
    listShopMenu: ListShopMenu | undefined;
    archive: MealPhotoArchive;
  },
  stores: Parameters<typeof buildReplyContext>[0] & Parameters<typeof createReplyLookups>[0],
  sentText: SentText,
  onText: (text: string) => void,
): Promise<ReplyAttemptOutcome> => {
  const context = buildReplyContext(stores, sentText, new Date());
  const generated = await provider.generateReply(
    {
      context,
      photos: await readPhotos(archive, findAttachedPhotoIds(context)),
      lookups: createReplyLookups(stores, sentText, context.structuredValues.daySituation, {
        listShopMenu,
        archive,
      }),
      onText,
    },
    AbortSignal.timeout(replyAttemptTimeLimitMs),
  );
  if (R.isFailure(generated)) {
    const { error } = generated;
    return {
      ...toLlmAttemptFailure(error, error.cause ?? error),
      usage: error.name === "LlmCallInvalidResponseError" ? error.usage : undefined,
    };
  }
  const { body, mealIds, corrections, repeatedMeals, usage } = generated.value;
  const { correctableMeals = [] } = context.structuredValues;
  const planned = planMealCorrections(correctableMeals, corrections);
  const mealRepeats = R.pipe(
    planned,
    R.andThen(({ corrections: mealCorrections }) =>
      planMealRepeats(stores, sentText, repeatedMeals, mealCorrections),
    ),
  );
  return R.isSuccess(planned) &&
    R.isSuccess(mealRepeats) &&
    isValidReply(generated.value, context, stores)
    ? {
        result: "succeeded",
        body,
        mealIds: mealIds.filter((mealId) => !planned.value.removedMealIds.includes(mealId)),
        mealCorrections: planned.value.corrections,
        removedMealIds: planned.value.removedMealIds,
        answeredMeals: planned.value.answeredMeals,
        mealRepeats: mealRepeats.value,
        usage,
      }
    : { result: "invalid_response", usage };
};

// 指し示せるのは、文脈で ID を付けた食事のうち、作り終えた時点で在る食事だけ（#419 の設計判断 30）
const isValidReply = (
  { body, mealIds }: GeneratedReply,
  context: ReplyContext,
  stores: Pick<RecordKindStores, "meal">,
): boolean => {
  const referable = listReferableMealIds(context);
  return (
    body.trim().length > 0 &&
    new Set(mealIds).size === mealIds.length &&
    mealIds.every((mealId) => referable.has(mealId) && stores.meal.find(mealId) !== undefined)
  );
};
