import { R } from "@praha/byethrow";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import { toLlmAttemptFailure } from "../../domain/to-llm-attempt-failure";
import type { SentText } from "../../sent-text/domain/sent-text";
import { buildReplyContext } from "./build-reply-context";
import type { ConversationProvider, GeneratedReply } from "./conversation-provider";
import { createReplyLookups } from "./create-reply-lookups";
import type { ListShopMenu } from "./list-shop-menu";
import { listReferableMealIds } from "./list-referable-meal-ids";
import { planMealCorrections } from "./plan-meal-corrections";
import { type MealRepeatWrite, planMealRepeat } from "./plan-meal-repeat";
import type { ReplyAttemptOutcome } from "./reply-attempt-outcome";
import { replyAttemptTimeLimitMs } from "./reply-attempt-time-limit-ms";
import type { ReplyContext } from "./reply-context";

export const runReplyAttempt = async (
  {
    provider,
    listShopMenu,
  }: { provider: ConversationProvider; listShopMenu: ListShopMenu | undefined },
  stores: Parameters<typeof buildReplyContext>[0] & Parameters<typeof createReplyLookups>[0],
  sentText: SentText,
  onText: (text: string) => void,
): Promise<ReplyAttemptOutcome> => {
  const context = buildReplyContext(stores, sentText, new Date());
  const mealRepeats = new Map<string, MealRepeatWrite>();
  const generated = await provider.generateReply(
    {
      context,
      lookups: {
        ...createReplyLookups(
          stores,
          sentText,
          context.structuredValues.daySituation,
          listShopMenu,
        ),
        repeatMeal: (query) => {
          const plan = planMealRepeat(stores, sentText, query);
          if (plan.result === "planned") {
            const sourceDishIds = plan.write.dishes.map(({ sourceDishId }) => sourceDishId);
            mealRepeats.set(sourceDishIds.join(), plan.write);
          }
          return plan;
        },
      },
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
  const { body, mealIds, corrections, usage } = generated.value;
  const { correctableMeals = [] } = context.structuredValues;
  const planned = planMealCorrections(correctableMeals, corrections);
  return R.isSuccess(planned) && isValidReply(generated.value, context, stores)
    ? {
        result: "succeeded",
        body,
        mealIds,
        mealCorrections: planned.value.corrections,
        answeredMeals: planned.value.answeredMeals,
        mealRepeats: [...mealRepeats.values()],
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
