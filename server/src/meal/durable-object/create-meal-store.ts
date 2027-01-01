import { and, asc, between, eq, gte, inArray, max, min, or } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import type { RecordId } from "../../domain/record-id";
import { findLatestCorrections } from "../../durable-object/find-latest-corrections";
import { removeCorrectionsOfRecord } from "../../durable-object/remove-corrections-of-record";
import { syncLedgerTables } from "../../durable-object/sync-ledger-tables";
import { photoConversationTables } from "../../photo-conversation/durable-object/photo-conversation-tables";
import { sentTextTables } from "../../sent-text/durable-object/sent-text-tables";
import type { MealStore } from "../domain/meal-store";
import { findUserEdits } from "./find-user-edits";
import { mealPhotoTables } from "./meal-photo-tables";
import { mealTables } from "./meal-tables";

const { syncWriteReceipts } = syncLedgerTables;
const { meals, mealEatenAtCorrections, mealDeletions } = mealTables;
const { mealPhotos, mealPhotoDeletions } = mealPhotoTables;
const { sentTextMeals, mealEatenAtEstimations, conversationResendMealDeletions } = sentTextTables;
const { photoConversationMeals, conversationPhotos } = photoConversationTables;

export const createMealStore = (db: DrizzleSqliteDODatabase): MealStore => ({
  find: (id) => {
    const meal = db.select().from(meals).where(eq(meals.id, id)).get();
    if (meal === undefined) {
      return undefined;
    }
    const photos = db
      .select({ id: mealPhotos.id })
      .from(mealPhotos)
      .where(eq(mealPhotos.mealId, id))
      .orderBy(asc(mealPhotos.positionInMeal))
      .all();
    return {
      ...meal,
      eatenAt: findCurrentEatenAt(db, id, meal.eatenAt),
      photoIds: photos.map((photo) => photo.id),
      sentTextId: db
        .select({ sentTextId: sentTextMeals.sentTextId })
        .from(sentTextMeals)
        .where(eq(sentTextMeals.mealId, id))
        .get()?.sentTextId,
    };
  },
  hasDeletion: (id) =>
    db
      .select({ id: mealDeletions.syncWriteReceiptId })
      .from(mealDeletions)
      .innerJoin(syncWriteReceipts, eq(syncWriteReceipts.id, mealDeletions.syncWriteReceiptId))
      .where(and(eq(syncWriteReceipts.recordType, "meal"), eq(syncWriteReceipts.recordId, id)))
      .get() !== undefined ||
    db
      .select({ mealId: conversationResendMealDeletions.mealId })
      .from(conversationResendMealDeletions)
      .where(eq(conversationResendMealDeletions.mealId, id))
      .get() !== undefined ||
    db
      .select({ mealId: photoConversationMeals.mealId })
      .from(photoConversationMeals)
      .where(eq(photoConversationMeals.mealId, id))
      .get() !== undefined,
  findUsedPhotoIds: (photoIds) =>
    splitIntoQueryableChunks(photoIds).flatMap((chunk) => [
      ...db
        .select({ id: mealPhotos.id })
        .from(mealPhotos)
        .where(inArray(mealPhotos.id, chunk))
        .all()
        .map((photo) => photo.id),
      ...db
        .select({ id: mealPhotoDeletions.mealPhotoId })
        .from(mealPhotoDeletions)
        .where(inArray(mealPhotoDeletions.mealPhotoId, chunk))
        .all()
        .map((photo) => photo.id),
      ...db
        .select({ id: conversationPhotos.id })
        .from(conversationPhotos)
        .where(inArray(conversationPhotos.id, chunk))
        .all()
        .map((photo) => photo.id),
    ]),
  findIdsSentOrEatenSince: (from) => {
    const sentOrCreatedSince = db
      .select({ id: meals.id })
      .from(meals)
      .where(or(gte(meals.sentAt, from), gte(meals.eatenAt, from)))
      .all();
    const correctedSince = db
      .select({ id: meals.id })
      .from(mealEatenAtCorrections)
      .innerJoin(
        syncWriteReceipts,
        eq(syncWriteReceipts.id, mealEatenAtCorrections.syncWriteReceiptId),
      )
      .innerJoin(
        meals,
        and(eq(syncWriteReceipts.recordType, "meal"), eq(meals.id, syncWriteReceipts.recordId)),
      )
      .where(gte(mealEatenAtCorrections.eatenAt, from))
      .all();
    return [...new Set([...sentOrCreatedSince, ...correctedSince].map(({ id }) => id))];
  },
  // #332 の「時刻で食事を引く道」: 作った・直した・推定した時刻から候補を出し、今の時刻で絞る
  findEatenBetween: (from, to) => findEatenBetween(db, from, to),
  findLatestEatenAt: () => findLatestEatenAtSearchingBackFromNewestRecorded(db),
  findUserEdits: (mealIds) => findUserEdits(db, mealIds),
  insert: ({ photoIds, sentTextId, ...meal }) => {
    db.insert(meals).values(meal).run();
    if (photoIds.length > 0) {
      db.insert(mealPhotos)
        .values(photoIds.map((id, positionInMeal) => ({ id, mealId: meal.id, positionInMeal })))
        .run();
    }
    if (sentTextId !== undefined) {
      db.insert(sentTextMeals).values({ mealId: meal.id, sentTextId }).run();
    }
  },
  insertEatenAtCorrection: (receiptId, eatenAt) => {
    db.insert(mealEatenAtCorrections)
      .values({ syncWriteReceiptId: receiptId.value, eatenAt })
      .run();
  },
  removeCorrections: (id) => {
    removeCorrectionsOfRecord(db, mealEatenAtCorrections, { recordType: "meal", recordId: id });
  },
  remove: (id) => {
    db.delete(mealPhotos).where(eq(mealPhotos.mealId, id)).run();
    db.delete(meals).where(eq(meals.id, id)).run();
  },
  insertDeletion: (receiptId) => {
    db.insert(mealDeletions).values({ syncWriteReceiptId: receiptId.value }).run();
  },
  insertPhotoDeletions: (photoIds, receiptId) => {
    // 1行ずつ書き、受け付けなかった書き込みの写真の ID がいくつあっても、変数の上限を超えないようにする
    for (const mealPhotoId of photoIds) {
      db.insert(mealPhotoDeletions)
        .values({ mealPhotoId, syncWriteReceiptId: receiptId.value })
        .run();
    }
  },
});

const findEatenBetween = (
  db: DrizzleSqliteDODatabase,
  from: Date,
  to: Date,
): ReturnType<MealStore["findEatenBetween"]> => {
  const createdInRange = db
    .select({ id: meals.id })
    .from(meals)
    .where(between(meals.eatenAt, from, to))
    .all();
  const correctedInRange = db
    .select({ id: meals.id })
    .from(mealEatenAtCorrections)
    .innerJoin(
      syncWriteReceipts,
      eq(syncWriteReceipts.id, mealEatenAtCorrections.syncWriteReceiptId),
    )
    .innerJoin(
      meals,
      and(eq(syncWriteReceipts.recordType, "meal"), eq(meals.id, syncWriteReceipts.recordId)),
    )
    .where(between(mealEatenAtCorrections.eatenAt, from, to))
    .all();
  const estimatedInRange = db
    .select({ id: mealEatenAtEstimations.mealId })
    .from(mealEatenAtEstimations)
    .where(between(mealEatenAtEstimations.eatenAt, from, to))
    .all();
  const candidateIds = new Set(
    [...createdInRange, ...correctedInRange, ...estimatedInRange].map(({ id }) => id),
  );
  return [...candidateIds].flatMap((id) => {
    const meal = db
      .select({
        eatenAt: meals.eatenAt,
        eatenAtUtcOffsetSeconds: meals.eatenAtUtcOffsetSeconds,
        sentAt: meals.sentAt,
      })
      .from(meals)
      .where(eq(meals.id, id))
      .get();
    if (meal === undefined) {
      return [];
    }
    const eatenAt = findCurrentEatenAt(db, id, meal.eatenAt);
    return eatenAt >= from && eatenAt <= to ? [{ ...meal, id, eatenAt }] : [];
  });
};

const findLatestEatenAtSearchingBackFromNewestRecorded = (
  db: DrizzleSqliteDODatabase,
): Date | undefined => {
  const bounds = findRecordedEatenAtBounds(db);
  if (bounds === undefined) {
    return undefined;
  }
  const searchWindowMs = 7 * 24 * 60 * 60 * 1000;
  for (let to = bounds.newest.getTime(); to >= bounds.oldest.getTime(); to -= searchWindowMs) {
    const found = findEatenBetween(db, new Date(to - searchWindowMs), new Date(to));
    if (found.length > 0) {
      return new Date(Math.max(...found.map(({ eatenAt }) => eatenAt.getTime())));
    }
  }
  return undefined;
};

const findRecordedEatenAtBounds = (
  db: DrizzleSqliteDODatabase,
): { oldest: Date; newest: Date } | undefined => {
  const created = db
    .select({ oldest: min(meals.eatenAt), newest: max(meals.eatenAt) })
    .from(meals)
    .get();
  const corrected = db
    .select({
      oldest: min(mealEatenAtCorrections.eatenAt),
      newest: max(mealEatenAtCorrections.eatenAt),
    })
    .from(mealEatenAtCorrections)
    .innerJoin(
      syncWriteReceipts,
      eq(syncWriteReceipts.id, mealEatenAtCorrections.syncWriteReceiptId),
    )
    .innerJoin(
      meals,
      and(eq(syncWriteReceipts.recordType, "meal"), eq(meals.id, syncWriteReceipts.recordId)),
    )
    .get();
  const estimated = db
    .select({
      oldest: min(mealEatenAtEstimations.eatenAt),
      newest: max(mealEatenAtEstimations.eatenAt),
    })
    .from(mealEatenAtEstimations)
    .innerJoin(meals, eq(meals.id, mealEatenAtEstimations.mealId))
    .get();
  const oldest = [created?.oldest, corrected?.oldest, estimated?.oldest].filter(isPresent);
  const newest = [created?.newest, corrected?.newest, estimated?.newest].filter(isPresent);
  return oldest.length === 0
    ? undefined
    : {
        oldest: new Date(Math.min(...oldest.map((at) => at.getTime()))),
        newest: new Date(Math.max(...newest.map((at) => at.getTime()))),
      };
};

const isPresent = <T>(value: T | null | undefined): value is T =>
  value !== null && value !== undefined;

// 今の時刻は、直した時刻 → 推定した時刻 → 作ったときの時刻の順で決める（#419 の「1つ目の食事の時刻」）
const findCurrentEatenAt = (
  db: DrizzleSqliteDODatabase,
  id: RecordId,
  createdEatenAt: Date,
): Date =>
  findLatestCorrections(db, mealEatenAtCorrections, "eatenAt", {
    recordType: "meal",
    recordIds: [id],
  }).get(id)?.value ??
  db
    .select({ eatenAt: mealEatenAtEstimations.eatenAt })
    .from(mealEatenAtEstimations)
    .where(eq(mealEatenAtEstimations.mealId, id))
    .get()?.eatenAt ??
  createdEatenAt;

// Durable Object の SQLite は、1つのクエリに渡せる変数が 100 まで。受け付けなかった書き込みの写真の ID は、いくつでも届きうる
const splitIntoQueryableChunks = (ids: readonly RecordId[]): RecordId[][] => {
  const maximumVariablesPerQuery = 100;
  return Array.from({ length: Math.ceil(ids.length / maximumVariablesPerQuery) }, (_, index) =>
    ids.slice(index * maximumVariablesPerQuery, (index + 1) * maximumVariablesPerQuery),
  );
};
