import { match, P } from "ts-pattern";
import { generateRecordId, type RecordId } from "../../domain/record-id";
import { findEarliest } from "../../domain/find-earliest";
import { findLatestValidTimeZone } from "../../domain/find-latest-valid-time-zone";
import { formatLocalDateTime } from "../../domain/format-local-date-time";
import type { RecordChangeWriter } from "../../domain/record-change-writer";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import type { UsageEvent } from "../../domain/usage-event";
import type { Meal } from "../../meal/domain/meal";
import type { SentText } from "../../sent-text/domain/sent-text";
import { isSubscriptionExpired } from "../../subscription-status/domain/is-subscription-expired";
import { readSubscriptionStatus } from "../../subscription-status/domain/read-subscription-status";
import type { SubscriptionStatus } from "../../subscription-status/domain/subscription-status";
import { abandonEstimation } from "./abandon-estimation";
import { computeDishToReestimate } from "./compute-dish-to-reestimate";
import { computeNextDayStart } from "./compute-next-day-start";
import { computeNextEstimationAttemptAt } from "./compute-next-estimation-attempt-at";
import type { IdentificationTarget, MealCaption } from "./estimation-provider";
import type { EstimationTarget } from "./estimation-target";
import { maximumDailyEstimations } from "./maximum-daily-estimations";
import { hasExhaustedEstimationAttempts } from "./has-exhausted-estimation-attempts";
import { resumeHeldEstimations } from "./resume-held-estimations";

export type BegunEstimationAttempt = {
  attemptId: string;
  estimationId: string;
  photoIds: readonly RecordId[];
  target: IdentificationTarget | WrittenMealTarget;
  personalNotes: readonly string[];
};

export type WrittenMealTarget = {
  type: "written_meal";
  sentText: Pick<SentText, "body" | "sentAt" | "timeZone">;
};

export const beginEstimationAttempts = (
  writeRecordChanges: RecordChangeWriter,
  stores: Pick<
    RecordKindStores,
    | "dish"
    | "estimation"
    | "estimationSchedule"
    | "ingredient"
    | "latestTimeZone"
    | "meal"
    | "personalNote"
    | "sentText"
    | "subscriptionStatus"
  >,
  now: Date,
): { attempts: BegunEstimationAttempt[]; usageEvents: UsageEvent[] } =>
  writeRecordChanges(({ addChange, estimation: writes }) => {
    const attempts: BegunEstimationAttempt[] = [];
    const usageEvents: UsageEvent[] = [];
    const beginAttempt = (estimationId: string, target: EstimationTarget) => {
      const meal = findScheduledMeal(stores, target.mealId);
      const attemptId = generateRecordId();
      writes.beginAttempt({ id: attemptId, estimationId, target, attemptedAt: now });
      attempts.push({
        attemptId,
        estimationId,
        ...match(target)
          .returnType<Pick<BegunEstimationAttempt, "photoIds" | "personalNotes" | "target">>()
          .with({ type: "meal" }, () => ({
            photoIds: meal.photoIds,
            personalNotes: readPersonalNotes(stores),
            target: findMealTarget(stores, meal),
          }))
          .with({ type: "dish", addition: P.nonNullable }, ({ dishId, addition }) => ({
            photoIds: [],
            personalNotes: [],
            target: {
              type: "ingredient",
              ingredient: { dishName: findDishName(stores, dishId), ...addition },
            },
          }))
          .with({ type: "dish" }, ({ dishId }) => ({
            photoIds: meal.photoIds,
            personalNotes: readPersonalNotes(stores),
            target: { type: "dish", dish: computeDishToReestimate(stores, dishId) },
          }))
          .exhaustive(),
      });
    };

    resumeHeldEstimations(stores, writes, now);
    let subscriptionStatus: SubscriptionStatus | undefined;
    for (const { scheduleId, target, countedOn } of stores.estimationSchedule.findWaitingSchedules(
      now,
    )) {
      subscriptionStatus ??= readSubscriptionStatus(stores.subscriptionStatus);
      if (isSubscriptionExpired(subscriptionStatus, { countedOn, at: now })) {
        writes.hold({ scheduleId, target, heldAt: now });
        usageEvents.push({ name: "estimation_deferred", reason: "subscription_expired" });
        continue;
      }
      if (stores.estimation.countEstimationsCountedOn(countedOn) >= maximumDailyEstimations) {
        const nextDay = computeNextDayStart(
          countedOn,
          findLatestValidTimeZone(stores.latestTimeZone) ??
            findScheduledMeal(stores, target.mealId).sentTimeZone,
        );
        writes.deferToNextDay({
          scheduleId,
          target,
          deferredAt: now,
          nextSchedule: {
            id: generateRecordId(),
            dueAt: nextDay.startsAt,
            countedOn: nextDay.countedOn,
          },
        });
        usageEvents.push({ name: "estimation_deferred", reason: "daily_limit" });
        continue;
      }
      const estimationId = generateRecordId();
      writes.beginEstimation({ id: estimationId, scheduleId, target, startedAt: now });
      beginAttempt(estimationId, target);
    }

    for (const {
      estimationId,
      target,
      attempts: previous,
    } of stores.estimation.findContinuingEstimations()) {
      if (computeNextEstimationAttemptAt(previous).getTime() > now.getTime()) {
        continue;
      }
      if (!hasExhaustedEstimationAttempts(target, previous)) {
        beginAttempt(estimationId, target);
        continue;
      }
      usageEvents.push(
        abandonEstimation(stores, writes, addChange, { estimationId, target, abandonedAt: now }),
      );
    }
    return { attempts, usageEvents };
  });

export const computeNextEstimationJobAt = (
  stores: Pick<RecordKindStores, "estimationSchedule" | "estimation">,
): Date | undefined =>
  findEarliest([
    stores.estimationSchedule.findWaitingSchedules(undefined)[0]?.dueAt,
    ...stores.estimation
      .findContinuingEstimations()
      .map(({ attempts }) => computeNextEstimationAttemptAt(attempts)),
  ]);

const findScheduledMeal = (stores: Pick<RecordKindStores, "meal">, mealId: RecordId): Meal => {
  const meal = stores.meal.find(mealId);
  if (meal === undefined) {
    throw new Error(`推定の予定につながっている食事が無い: ${mealId}`);
  }
  return meal;
};

const readPersonalNotes = (stores: Pick<RecordKindStores, "personalNote">): string[] =>
  stores.personalNote.findAll().map(({ body }) => body);

const findDishName = (stores: Pick<RecordKindStores, "dish">, dishId: RecordId): string => {
  const name = stores.dish.findName(dishId);
  if (name === undefined) {
    throw new Error(`材料を足す予定につながっている料理が無い: ${dishId}`);
  }
  return name;
};

const findMealTarget = (
  stores: Pick<RecordKindStores, "meal" | "sentText">,
  meal: Meal,
): BegunEstimationAttempt["target"] => {
  if (meal.sentTextId === undefined) {
    return { type: "meal", caption: undefined };
  }
  const sentText = findSentText(stores, meal.sentTextId);
  return meal.entryMethod === "written"
    ? { type: "written_meal", sentText }
    : {
        type: "meal",
        caption: {
          body: sentText.body,
          isForOneMeal: stores.sentText.findMealIdsInSentEatenOrder(sentText.id).length === 1,
          split: findCaptionSplit(stores, meal, sentText.id),
        },
      };
};

const findCaptionSplit = (
  stores: Pick<RecordKindStores, "meal" | "sentText">,
  meal: Meal,
  sentTextId: RecordId,
): MealCaption["split"] => {
  const captionedMeals = stores.sentText
    .findMealIdsInSentEatenOrder(sentTextId)
    .flatMap((mealId) => stores.meal.find(mealId) ?? []);
  return captionedMeals.length === 1
    ? undefined
    : {
        mealEatenAts: captionedMeals.map(({ eatenAt, eatenAtUtcOffsetSeconds }) =>
          formatLocalDateTime(eatenAt, eatenAtUtcOffsetSeconds),
        ),
        thisMealIndex: captionedMeals.findIndex(({ id }) => id === meal.id),
      };
};

const findSentText = (
  stores: Pick<RecordKindStores, "sentText">,
  sentTextId: RecordId,
): SentText => {
  const sentText = stores.sentText.find(sentTextId);
  if (sentText === undefined) {
    throw new Error(`食事につながる送った文章が無い: ${sentTextId}`);
  }
  return sentText;
};
