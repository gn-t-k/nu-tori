import { and, desc, eq } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import { aiUtteranceTables } from "../../ai-utterance/durable-object/ai-utterance-tables";
import type { RecordId } from "../../domain/record-id";
import { syncLedgerTables } from "../../durable-object/sync-ledger-tables";
import { photoConversationTables } from "../../photo-conversation/durable-object/photo-conversation-tables";
import { replyTables } from "../../reply/durable-object/reply-tables";
import { sentTextTables } from "../../sent-text/durable-object/sent-text-tables";
import type { ReplyRequestProgress, SentTextStatusStore } from "../domain/sent-text-status-store";

const { sentTextClassifications, sentTextConversationResends } = sentTextTables;
const { syncWriteReceipts } = syncLedgerTables;
const { photoConversationMeals } = photoConversationTables;
const {
  replyRequests,
  replyRequestHalts,
  replyRequestSubscriptionHalts,
  replyGenerations,
  replyGenerationAttempts,
  replyGenerationAttemptResults,
  replyGenerationAbandonments,
} = replyTables;
const { aiUtterances } = aiUtteranceTables;

export const createSentTextStatusStore = (db: DrizzleSqliteDODatabase): SentTextStatusStore => ({
  findClassification: (sentTextId) => {
    const resentAsConversation =
      db
        .select({ id: sentTextConversationResends.syncWriteReceiptId })
        .from(sentTextConversationResends)
        .innerJoin(
          syncWriteReceipts,
          eq(syncWriteReceipts.id, sentTextConversationResends.syncWriteReceiptId),
        )
        .where(
          and(
            eq(syncWriteReceipts.recordType, "sent_text"),
            eq(syncWriteReceipts.recordId, sentTextId),
          ),
        )
        .get() !== undefined;
    const sentPhotosAsConversation =
      db
        .select({ mealId: photoConversationMeals.mealId })
        .from(photoConversationMeals)
        .where(eq(photoConversationMeals.sentTextId, sentTextId))
        .get() !== undefined;
    if (resentAsConversation || sentPhotosAsConversation) {
      return "conversation";
    }
    return db
      .select({ result: sentTextClassifications.result })
      .from(sentTextClassifications)
      .where(eq(sentTextClassifications.sentTextId, sentTextId))
      .get()?.result;
  },
  findReplyRequestProgresses: (sentTextId) =>
    db
      .select({
        haltedAt: replyRequestHalts.haltedAt,
        subscriptionHaltedAt: replyRequestSubscriptionHalts.haltedAt,
        generationId: replyGenerations.id,
        utteranceId: aiUtterances.replyGenerationId,
        abandonedAt: replyGenerationAbandonments.abandonedAt,
      })
      .from(replyRequests)
      .leftJoin(replyRequestHalts, eq(replyRequestHalts.replyRequestId, replyRequests.id))
      .leftJoin(
        replyRequestSubscriptionHalts,
        eq(replyRequestSubscriptionHalts.replyRequestId, replyRequests.id),
      )
      .leftJoin(replyGenerations, eq(replyGenerations.replyRequestId, replyRequests.id))
      .leftJoin(aiUtterances, eq(aiUtterances.replyGenerationId, replyGenerations.id))
      .leftJoin(
        replyGenerationAbandonments,
        eq(replyGenerationAbandonments.replyGenerationId, replyGenerations.id),
      )
      .where(eq(replyRequests.sentTextId, sentTextId))
      .all()
      .map(
        ({
          haltedAt,
          subscriptionHaltedAt,
          generationId,
          utteranceId,
          abandonedAt,
        }): ReplyRequestProgress => {
          if (haltedAt !== null) {
            return { progress: "halted", endedAt: haltedAt, reason: "daily_limit" };
          }
          if (subscriptionHaltedAt !== null) {
            return {
              progress: "halted",
              endedAt: subscriptionHaltedAt,
              reason: "subscription_expired",
            };
          }
          if (generationId === null) {
            return { progress: "waiting" };
          }
          if (utteranceId !== null) {
            return { progress: "replied" };
          }
          if (abandonedAt !== null) {
            return {
              progress: "abandoned",
              endedAt: abandonedAt,
              lastAttemptResult: findLastAttemptResult(db, generationId),
            };
          }
          return { progress: "generating" };
        },
      ),
});

const findLastAttemptResult = (db: DrizzleSqliteDODatabase, generationId: RecordId) =>
  db
    .select({ result: replyGenerationAttemptResults.result })
    .from(replyGenerationAttempts)
    .leftJoin(
      replyGenerationAttemptResults,
      eq(replyGenerationAttemptResults.replyGenerationAttemptId, replyGenerationAttempts.id),
    )
    .where(eq(replyGenerationAttempts.replyGenerationId, generationId))
    .orderBy(desc(replyGenerationAttempts.attemptedAt), desc(replyGenerationAttempts.id))
    .limit(1)
    .get()?.result ?? undefined;
