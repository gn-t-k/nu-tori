import { and, asc, count, eq, isNotNull, isNull, or, sql } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import { match } from "ts-pattern";
import { aiUtteranceTables } from "../../ai-utterance/durable-object/ai-utterance-tables";
import type { LlmAttemptConclusion } from "../../domain/llm-attempt-conclusion";
import type { RecordId } from "../../domain/record-id";
import { syncLedgerTables } from "../../durable-object/sync-ledger-tables";
import { sentTextTables } from "../../sent-text/durable-object/sent-text-tables";
import type { ReplyAttempt } from "../domain/reply-attempt";
import type { ReplyStore } from "../domain/reply-store";
import { replyTables } from "./reply-tables";

const { sentTexts, sentTextClassifications } = sentTextTables;
const {
  replyRequests,
  classificationReplyRequests,
  conversationResendReplyRequests,
  resendReplyRequests,
  replyRequestHalts,
  replyRequestSubscriptionHalts,
  replyGenerations,
  replyGenerationAttempts,
  replyGenerationAttemptResults,
  replyGenerationAttemptErrors,
  replyGenerationAbandonments,
} = replyTables;
const { aiUtterances } = aiUtteranceTables;
const { syncWriteReceipts, syncRequestLogs } = syncLedgerTables;

const sentTextColumns = {
  id: sentTexts.id,
  body: sentTexts.body,
  sentAt: sentTexts.sentAt,
  timeZone: sentTexts.sentTimeZone,
};

const requireRequestedAt = (requestedAt: Date | null): Date => {
  if (requestedAt === null) {
    throw new Error("返事の依頼に、きっかけの時刻が無い");
  }
  return requestedAt;
};

export const createReplyStore = (db: DrizzleSqliteDODatabase): ReplyStore => {
  const requestTimes = selectRequestTimes(db);
  const findAttempts = (generationId: RecordId): ReplyAttempt[] =>
    db
      .select({
        attemptedAt: replyGenerationAttempts.attemptedAt,
        endedAt: replyGenerationAttemptResults.endedAt,
        result: replyGenerationAttemptResults.result,
        errorType: replyGenerationAttemptErrors.errorType,
      })
      .from(replyGenerationAttempts)
      .leftJoin(
        replyGenerationAttemptResults,
        eq(replyGenerationAttemptResults.replyGenerationAttemptId, replyGenerationAttempts.id),
      )
      .leftJoin(
        replyGenerationAttemptErrors,
        eq(replyGenerationAttemptErrors.replyGenerationAttemptId, replyGenerationAttempts.id),
      )
      .where(eq(replyGenerationAttempts.replyGenerationId, generationId))
      .orderBy(asc(replyGenerationAttempts.attemptedAt), asc(replyGenerationAttempts.id))
      .all()
      .map(({ attemptedAt, endedAt, result, errorType }) => ({
        attemptedAt,
        ended:
          endedAt === null || result === null
            ? undefined
            : { endedAt, conclusion: toConclusion(result, errorType) },
      }));

  return {
    // 「止めも生成も無いこと」で絞るので索引が効かない（#419 の「索引」の置かないもの）
    findWaitingRequests: () =>
      db
        .select({
          requestId: replyRequests.id,
          countedOn: replyRequests.countedOn,
          sentText: sentTextColumns,
          requestedAt: requestTimes.requestedAt,
        })
        .from(replyRequests)
        .innerJoin(sentTexts, eq(sentTexts.id, replyRequests.sentTextId))
        .innerJoin(requestTimes, eq(requestTimes.replyRequestId, replyRequests.id))
        .leftJoin(replyRequestHalts, eq(replyRequestHalts.replyRequestId, replyRequests.id))
        .leftJoin(
          replyRequestSubscriptionHalts,
          eq(replyRequestSubscriptionHalts.replyRequestId, replyRequests.id),
        )
        .leftJoin(replyGenerations, eq(replyGenerations.replyRequestId, replyRequests.id))
        .where(
          and(
            isNull(replyRequestHalts.replyRequestId),
            isNull(replyRequestSubscriptionHalts.replyRequestId),
            isNull(replyGenerations.id),
          ),
        )
        .orderBy(asc(sentTexts.sentAt), asc(sentTexts.id))
        .all()
        .map(({ requestId, countedOn, sentText, requestedAt }) => ({
          requestId,
          countedOn,
          sentText,
          requestedAt: requireRequestedAt(requestedAt),
        })),
    countGenerationsCountedOn: (countedOn) =>
      db
        .select({ count: count() })
        .from(replyGenerations)
        .innerJoin(replyRequests, eq(replyRequests.id, replyGenerations.replyRequestId))
        .where(eq(replyRequests.countedOn, countedOn))
        .get()?.count ?? 0,
    findContinuingGenerations: () =>
      db
        .select({
          generationId: replyGenerations.id,
          sentText: sentTextColumns,
          requestedAt: requestTimes.requestedAt,
        })
        .from(replyGenerations)
        .innerJoin(replyRequests, eq(replyRequests.id, replyGenerations.replyRequestId))
        .innerJoin(sentTexts, eq(sentTexts.id, replyRequests.sentTextId))
        .innerJoin(requestTimes, eq(requestTimes.replyRequestId, replyRequests.id))
        .leftJoin(aiUtterances, eq(aiUtterances.replyGenerationId, replyGenerations.id))
        .leftJoin(
          replyGenerationAbandonments,
          eq(replyGenerationAbandonments.replyGenerationId, replyGenerations.id),
        )
        .where(
          and(
            isNull(aiUtterances.replyGenerationId),
            isNull(replyGenerationAbandonments.replyGenerationId),
          ),
        )
        .orderBy(asc(sentTexts.sentAt), asc(sentTexts.id))
        .all()
        .map(({ generationId, sentText, requestedAt }) => ({
          generationId,
          sentText,
          requestedAt: requireRequestedAt(requestedAt),
          attempts: findAttempts(generationId),
        })),
    findContinuingGenerationId: (sentTextId) =>
      db
        .select({ id: replyGenerations.id })
        .from(replyGenerations)
        .innerJoin(replyRequests, eq(replyRequests.id, replyGenerations.replyRequestId))
        .leftJoin(aiUtterances, eq(aiUtterances.replyGenerationId, replyGenerations.id))
        .leftJoin(
          replyGenerationAbandonments,
          eq(replyGenerationAbandonments.replyGenerationId, replyGenerations.id),
        )
        .where(
          and(
            eq(replyRequests.sentTextId, sentTextId),
            isNull(aiUtterances.replyGenerationId),
            isNull(replyGenerationAbandonments.replyGenerationId),
          ),
        )
        .get()?.id,
    findAttempts,
    hasEnded: (generationId) =>
      db
        .select({ id: aiUtterances.replyGenerationId })
        .from(aiUtterances)
        .where(eq(aiUtterances.replyGenerationId, generationId))
        .get() !== undefined ||
      db
        .select({ id: replyGenerationAbandonments.replyGenerationId })
        .from(replyGenerationAbandonments)
        .where(eq(replyGenerationAbandonments.replyGenerationId, generationId))
        .get() !== undefined,
    hasRequest: (sentTextId) =>
      db
        .select({ id: replyRequests.id })
        .from(replyRequests)
        .where(eq(replyRequests.sentTextId, sentTextId))
        .get() !== undefined,
  };
};

const selectRequestTimes = (db: DrizzleSqliteDODatabase) => {
  const isResendReceipt = or(
    eq(syncWriteReceipts.id, conversationResendReplyRequests.syncWriteReceiptId),
    eq(syncWriteReceipts.id, resendReplyRequests.syncWriteReceiptId),
  );
  return db
    .select({
      replyRequestId: replyRequests.id,
      requestedAt:
        sql<Date | null>`coalesce(${sentTextClassifications.classifiedAt}, ${syncRequestLogs.receivedAt})`
          .mapWith(syncRequestLogs.receivedAt)
          .as("requested_at"),
    })
    .from(replyRequests)
    .leftJoin(
      classificationReplyRequests,
      eq(classificationReplyRequests.replyRequestId, replyRequests.id),
    )
    .leftJoin(
      sentTextClassifications,
      and(
        isNotNull(classificationReplyRequests.replyRequestId),
        eq(sentTextClassifications.sentTextId, replyRequests.sentTextId),
      ),
    )
    .leftJoin(
      conversationResendReplyRequests,
      eq(conversationResendReplyRequests.replyRequestId, replyRequests.id),
    )
    .leftJoin(resendReplyRequests, eq(resendReplyRequests.replyRequestId, replyRequests.id))
    .leftJoin(syncWriteReceipts, isResendReceipt)
    .leftJoin(syncRequestLogs, eq(syncRequestLogs.id, syncWriteReceipts.syncRequestLogId))
    .as("reply_request_times");
};

const toConclusion = (
  result: (typeof replyGenerationAttemptResults.$inferSelect)["result"],
  errorType: string | null,
): LlmAttemptConclusion =>
  match(result)
    .returnType<LlmAttemptConclusion>()
    .with("succeeded", "timed_out", "invalid_response", (other) => ({ result: other }))
    .with("provider_error", "bad_request", (failed) => {
      if (errorType === null) {
        throw new Error("提供元のエラーと 400 の結果に、エラーの種類が無い");
      }
      return { result: failed, errorType };
    })
    .exhaustive();
