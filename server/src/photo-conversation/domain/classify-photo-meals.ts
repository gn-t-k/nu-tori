import { R } from "@praha/byethrow";
import { remembersFromConversation } from "../../account-settings/domain/remembers-from-conversation";
import { computeCalendarDayInTimeZone } from "../../domain/compute-calendar-day-in-time-zone";
import { findLatestValidTimeZone } from "../../domain/find-latest-valid-time-zone";
import { LlmCallError } from "../../domain/llm-call-error";
import type { RecordChangeWriter } from "../../domain/record-change-writer";
import type { RecordChangeWrites } from "../../domain/record-change-writes";
import { generateRecordId } from "../../domain/record-id";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import type { TokenUsage } from "../../domain/token-usage";
import type { UsageEvent } from "../../domain/usage-event";
import { scheduleMealEstimation } from "../../estimation/domain/schedule-meal-estimation";
import type { Meal } from "../../meal/domain/meal";
import { isPhotoMealEntryMethod } from "../../meal/domain/meal-entry-method";
import type { MealPhotoArchive } from "../../meal/domain/meal-photo-archive";
import { readReceivedMealPhotos } from "../../meal/domain/read-received-meal-photos";
import type {
  ClassificationLabel,
  ConversationProvider,
} from "../../reply/domain/conversation-provider";
import { createReplyRequest } from "../../reply/domain/create-reply-request";
import type { SentText } from "../../sent-text/domain/sent-text";
import type { SentTextClassification } from "../../sent-text/domain/sent-text-classification";
import { isSubscriptionExpired } from "../../subscription-status/domain/is-subscription-expired";
import { readSubscriptionStatus } from "../../subscription-status/domain/read-subscription-status";

export const classifyPhotoMeals = async (
  writeRecordChanges: RecordChangeWriter,
  stores: PhotoClassificationStores,
  deps: { provider: ConversationProvider; archive: MealPhotoArchive },
): Promise<{ usageEvents: UsageEvent[]; providerErrors: unknown[] }> => {
  const asked = await Promise.all(
    findClassifiableGroups(stores).map(async (group) => ({
      group,
      answer:
        decideWithoutAsking(stores, group, new Date()) === undefined
          ? await askClassification(stores, deps, group)
          : notAsked,
    })),
  );
  return {
    usageEvents: asked.flatMap(({ group, answer }) => {
      const result = recordClassification(writeRecordChanges, stores, group, answer);
      return result === undefined
        ? []
        : [
            {
              name: "photos_classified" as const,
              result,
              providerResult: answer.providerResult,
              hasCaption: group.sentTextId !== undefined,
              photoCount: group.meals.flatMap(({ photoIds }) => photoIds).length,
              usage: answer.usage,
              providerErrorType: answer.providerError?.errorType,
            },
          ];
    }),
    providerErrors: asked.flatMap(({ answer: { providerError } }) =>
      providerError === undefined ? [] : [providerError.cause ?? providerError],
    ),
  };
};

export const findClassifiableGroups = (
  stores: Pick<
    RecordKindStores,
    "meal" | "mealEstimationStatus" | "mealPhoto" | "photoConversation"
  >,
): PhotoMealGroup[] => {
  const meals = stores.photoConversation
    .findUnclassifiedMealIds()
    .flatMap((mealId) => stores.meal.find(mealId) ?? []);
  return [...Map.groupBy(meals, ({ id, sentTextId }) => sentTextId ?? id).values()]
    .map((ofText) => ({ sentTextId: ofText[0]?.sentTextId, meals: ofText }))
    .filter(
      ({ meals: ofText }) =>
        hasExpiredPhotoWait(stores, ofText) ||
        ofText.every(({ id }) => !stores.mealPhoto.hasUnreceivedPhotos(id)),
    );
};

type PhotoMealGroup = { sentTextId: SentText["id"] | undefined; meals: readonly Meal[] };

type PhotoClassificationStores = Pick<
  RecordKindStores,
  | "accountSettings"
  | "dish"
  | "estimationSchedule"
  | "latestTimeZone"
  | "meal"
  | "mealEstimationStatus"
  | "mealPhoto"
  | "personalNoteReading"
  | "photoConversation"
  | "sentText"
  | "sentTextStatus"
  | "subscriptionStatus"
>;

const hasExpiredPhotoWait = (
  stores: Pick<RecordKindStores, "mealEstimationStatus">,
  meals: readonly Meal[],
): boolean => meals.some(({ id }) => stores.mealEstimationStatus.hasPhotoWaitExpired(id));

const decideWithoutAsking = (
  stores: PhotoClassificationStores,
  { sentTextId, meals }: PhotoMealGroup,
  now: Date,
): SentTextClassification | undefined => {
  const isHandledAsMeal =
    hasExpiredPhotoWait(stores, meals) ||
    // 表を知らない1つ前の版が先に推定すると、読み分け待ちのまま料理が付く
    meals.some(({ id }) => stores.dish.findIdsOfMeal(id).length > 0) ||
    meals.some(({ sentTimeZone }) =>
      isSubscriptionExpired(readSubscriptionStatus(stores.subscriptionStatus), {
        countedOn: computeCalendarDayInTimeZone(
          now,
          findLatestValidTimeZone(stores.latestTimeZone) ?? sentTimeZone,
        ),
        at: now,
      }),
    );
  if (isHandledAsMeal) {
    return "meal";
  }
  if (sentTextId === undefined) {
    return undefined;
  }
  if (stores.sentTextStatus.findClassification(sentTextId) === "conversation") {
    return "conversation";
  }
  const hasSiblingSettledAsMeal = stores.sentText
    .findMealIdsInSentEatenOrder(sentTextId)
    .some((mealId) => !stores.photoConversation.isUnclassified(mealId));
  return hasSiblingSettledAsMeal ? "meal" : undefined;
};

type PhotoClassificationAnswer = {
  providerResult: ClassificationLabel | "failed" | "not_called";
  usage: TokenUsage | undefined;
  providerError: LlmCallError | undefined;
};

const notAsked: PhotoClassificationAnswer = {
  providerResult: "not_called",
  usage: undefined,
  providerError: undefined,
};

const askClassification = async (
  stores: Pick<RecordKindStores, "sentText">,
  { provider, archive }: { provider: ConversationProvider; archive: MealPhotoArchive },
  { sentTextId, meals }: PhotoMealGroup,
): Promise<PhotoClassificationAnswer> => {
  const classified = await R.pipe(
    R.try({
      try: () =>
        readReceivedMealPhotos(
          archive,
          meals.flatMap(({ photoIds }) => photoIds),
        ),
      catch: (cause) => new LlmCallError({ errorType: "photo_read_failed", cause }),
    }),
    R.andThen((photos) =>
      provider.classifyPhotos({
        photos,
        caption: sentTextId === undefined ? undefined : stores.sentText.find(sentTextId)?.body,
      }),
    ),
  );
  return R.isSuccess(classified)
    ? {
        providerResult: classified.value.label,
        usage: classified.value.usage,
        providerError: undefined,
      }
    : { providerResult: "failed", usage: undefined, providerError: classified.error };
};

const recordClassification = (
  writeRecordChanges: RecordChangeWriter,
  stores: PhotoClassificationStores,
  { sentTextId, meals }: PhotoMealGroup,
  { providerResult }: PhotoClassificationAnswer,
): SentTextClassification | undefined =>
  writeRecordChanges((writes) => {
    const classifiedAt = new Date();
    const waiting = meals
      .filter(({ id }) => stores.photoConversation.isUnclassified(id))
      .flatMap(({ id }) => stores.meal.find(id) ?? []);
    const [firstMeal] = waiting;
    if (firstMeal === undefined) {
      return undefined;
    }
    const result =
      decideWithoutAsking(stores, { sentTextId, meals: waiting }, classifiedAt) ??
      (providerResult === "conversation" ? "conversation" : "meal");
    if (result === "meal") {
      recordAsMeals(writes, stores, waiting, classifiedAt);
      return result;
    }
    const sentText =
      (sentTextId === undefined ? undefined : stores.sentText.find(sentTextId)) ??
      createTextOfPhotos(stores, firstMeal, classifiedAt);
    recordAsConversation(writes, stores, { sentText, meals: waiting, classifiedAt });
    return result;
  });

const recordAsMeals = (
  { estimation }: RecordChangeWrites,
  stores: PhotoClassificationStores,
  meals: readonly Meal[],
  classifiedAt: Date,
): void => {
  for (const meal of meals) {
    stores.photoConversation.removeUnclassified(meal.id);
    scheduleMealEstimation(
      stores,
      estimation,
      meal,
      classifiedAt,
      findLatestValidTimeZone(stores.latestTimeZone),
    );
  }
};

const createTextOfPhotos = (
  stores: Pick<RecordKindStores, "sentText">,
  { sentAt, sentTimeZone }: Meal,
  classifiedAt: Date,
): SentText => {
  const sentText = { id: generateRecordId(), body: "", sentAt, timeZone: sentTimeZone };
  stores.sentText.insert(sentText);
  stores.sentText.insertClassification({
    sentTextId: sentText.id,
    classifiedAt,
    result: "conversation",
  });
  return sentText;
};

const recordAsConversation = (
  { addChange, reply }: RecordChangeWrites,
  stores: PhotoClassificationStores,
  {
    sentText,
    meals,
    classifiedAt,
  }: { sentText: SentText; meals: readonly Meal[]; classifiedAt: Date },
): void => {
  const isFirstOfText = stores.photoConversation.findMealsInEatenOrder(sentText.id).length === 0;
  for (const { entryMethod, ...meal } of meals) {
    if (!isPhotoMealEntryMethod(entryMethod)) {
      throw new Error(`写真の食事でないものを会話にしようとした: ${meal.id}`);
    }
    stores.photoConversation.insertMeal(
      {
        id: meal.id,
        sentTextId: sentText.id,
        eatenAt: meal.eatenAt,
        eatenAtUtcOffsetSeconds: meal.eatenAtUtcOffsetSeconds,
        entryMethod,
        photoIds: meal.photoIds,
      },
      classifiedAt,
    );
    stores.meal.removeCorrections(meal.id);
    stores.meal.remove(meal.id);
    addChange({ recordType: "meal", recordId: meal.id });
    addChange({ recordType: "meal_estimation_status", recordId: meal.id });
  }
  addChange({ recordType: "sent_text", recordId: sentText.id });
  addChange({ recordType: "sent_text_status", recordId: sentText.id });
  if (isFirstOfText) {
    stores.sentText.insertMealCorrectionRequest(sentText.id);
    if (sentText.body !== "" && remembersFromConversation(stores.accountSettings.find())) {
      stores.personalNoteReading.insertRequest(sentText.id);
    }
  }
  reply.request(
    createReplyRequest(sentText, classifiedAt, findLatestValidTimeZone(stores.latestTimeZone), {
      type: "classification",
    }),
  );
};
