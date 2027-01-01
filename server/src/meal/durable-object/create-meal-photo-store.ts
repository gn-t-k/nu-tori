import { and, count, eq, gt, isNull } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import { syncLedgerTables } from "../../durable-object/sync-ledger-tables";
import { estimationTables } from "../../estimation/durable-object/estimation-tables";
import type { MealPhotoStore } from "../domain/meal-photo-store";
import { photoConversationTables } from "../../photo-conversation/durable-object/photo-conversation-tables";
import { mealPhotoTables } from "./meal-photo-tables";

const {
  mealPhotos,
  mealPhotoFileReceipts,
  mealPhotoFileDeletions,
  mealPhotoDeletions,
  mealPhotoWaitExpirations,
} = mealPhotoTables;
const { conversationPhotos } = photoConversationTables;
const { mealEstimationSchedules } = estimationTables;
const { syncWriteReceipts, syncRequestLogs } = syncLedgerTables;

export const createMealPhotoStore = (db: DrizzleSqliteDODatabase): MealPhotoStore => ({
  hasReceipt: (photoId) =>
    db
      .select({ id: mealPhotoFileReceipts.mealPhotoId })
      .from(mealPhotoFileReceipts)
      .where(eq(mealPhotoFileReceipts.mealPhotoId, photoId))
      .get() !== undefined,
  hasDeletion: (photoId) =>
    db
      .select({ id: mealPhotoDeletions.mealPhotoId })
      .from(mealPhotoDeletions)
      .where(eq(mealPhotoDeletions.mealPhotoId, photoId))
      .get() !== undefined,
  isKept: (photoId) =>
    db
      .select({ id: mealPhotoFileReceipts.mealPhotoId })
      .from(mealPhotoFileReceipts)
      .leftJoin(
        mealPhotoDeletions,
        eq(mealPhotoDeletions.mealPhotoId, mealPhotoFileReceipts.mealPhotoId),
      )
      .where(
        and(eq(mealPhotoFileReceipts.mealPhotoId, photoId), isNull(mealPhotoDeletions.mealPhotoId)),
      )
      .get() !== undefined,
  insertReceipt: (photoId, receivedAt) => {
    db.insert(mealPhotoFileReceipts).values({ mealPhotoId: photoId, receivedAt }).run();
  },
  findMealIdOfPhoto: (photoId) =>
    db
      .select({ mealId: mealPhotos.mealId })
      .from(mealPhotos)
      .where(eq(mealPhotos.id, photoId))
      .get()?.mealId,
  hasUnreceivedPhotos: (mealId) =>
    db
      .select({ id: mealPhotos.id })
      .from(mealPhotos)
      .leftJoin(mealPhotoFileReceipts, eq(mealPhotoFileReceipts.mealPhotoId, mealPhotos.id))
      .where(and(eq(mealPhotos.mealId, mealId), isNull(mealPhotoFileReceipts.mealPhotoId)))
      .get() !== undefined,
  findLeftoverPhotoIds: () =>
    db
      .select({ id: mealPhotoFileReceipts.mealPhotoId })
      .from(mealPhotoFileReceipts)
      .innerJoin(
        mealPhotoDeletions,
        eq(mealPhotoDeletions.mealPhotoId, mealPhotoFileReceipts.mealPhotoId),
      )
      .leftJoin(
        mealPhotoFileDeletions,
        eq(mealPhotoFileDeletions.mealPhotoId, mealPhotoFileReceipts.mealPhotoId),
      )
      .where(isNull(mealPhotoFileDeletions.mealPhotoId))
      .all()
      .map(({ id }) => id),
  // 消し直しは R2 を待つあいだにほかの呼び出しと重なりうるので、先に控えたほうを残す
  insertFileDeletion: (photoId, deletedAt) => {
    db.insert(mealPhotoFileDeletions)
      .values({ mealPhotoId: photoId, deletedAt })
      .onConflictDoNothing()
      .run();
  },
  countReceiptsAfter: (after) =>
    db
      .select({ count: count() })
      .from(mealPhotoFileReceipts)
      .where(gt(mealPhotoFileReceipts.receivedAt, after))
      .get()?.count ?? 0,
  findUndeclaredReceipts: () =>
    db
      .select({
        photoId: mealPhotoFileReceipts.mealPhotoId,
        receivedAt: mealPhotoFileReceipts.receivedAt,
      })
      .from(mealPhotoFileReceipts)
      .leftJoin(mealPhotos, eq(mealPhotos.id, mealPhotoFileReceipts.mealPhotoId))
      .leftJoin(
        mealPhotoDeletions,
        eq(mealPhotoDeletions.mealPhotoId, mealPhotoFileReceipts.mealPhotoId),
      )
      .leftJoin(conversationPhotos, eq(conversationPhotos.id, mealPhotoFileReceipts.mealPhotoId))
      .where(
        and(
          isNull(mealPhotos.id),
          isNull(mealPhotoDeletions.mealPhotoId),
          isNull(conversationPhotos.id),
        ),
      )
      .all(),
  deleteReceipt: (photoId) => {
    db.delete(mealPhotoFileReceipts).where(eq(mealPhotoFileReceipts.mealPhotoId, photoId)).run();
  },
  findMealsAwaitingPhotos: () =>
    db
      .selectDistinct({ mealId: mealPhotos.mealId, receivedAt: syncRequestLogs.receivedAt })
      .from(mealPhotos)
      .leftJoin(mealPhotoFileReceipts, eq(mealPhotoFileReceipts.mealPhotoId, mealPhotos.id))
      .leftJoin(mealEstimationSchedules, eq(mealEstimationSchedules.mealId, mealPhotos.mealId))
      .leftJoin(mealPhotoWaitExpirations, eq(mealPhotoWaitExpirations.mealId, mealPhotos.mealId))
      .innerJoin(
        syncWriteReceipts,
        and(
          eq(syncWriteReceipts.recordType, "meal"),
          eq(syncWriteReceipts.recordId, mealPhotos.mealId),
          eq(syncWriteReceipts.kind, "create"),
          eq(syncWriteReceipts.result, "applied"),
        ),
      )
      .innerJoin(syncRequestLogs, eq(syncRequestLogs.id, syncWriteReceipts.syncRequestLogId))
      .where(
        and(
          isNull(mealPhotoFileReceipts.mealPhotoId),
          isNull(mealEstimationSchedules.mealId),
          isNull(mealPhotoWaitExpirations.mealId),
        ),
      )
      .all(),
  insertPhotoWaitExpiration: (mealId) => {
    db.insert(mealPhotoWaitExpirations).values({ mealId }).run();
  },
});
