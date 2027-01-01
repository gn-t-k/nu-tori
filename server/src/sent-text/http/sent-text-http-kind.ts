import { z } from "@hono/zod-openapi";
import { match } from "ts-pattern";
import { recordIdSchema } from "../../domain/record-id";
import type { SyncWrite } from "../../domain/sync-write";
import type { HttpRecordKind } from "../../http/sync-routes/http-record-kind";
import { writeIdSchema } from "../../http/sync-routes/write-id-schema";
import type { SentTextRecord } from "../domain/sent-text-record";
import { timestampSchema } from "../../http/sync-routes/timestamp-schema";

const sentTextRecordSchema = z
  .object({
    id: z.string(),
    body: z.string(),
    sentAt: z.number().int().openapi({ description: "UNIX 時刻のミリ秒（UTC）" }),
    timeZone: z.string().openapi({ example: "Asia/Tokyo" }),
    photos: z.array(z.object({ id: z.string() })).openapi({
      description: "会話と読み分けた写真の並び順。写真だけを送った会話では、body が空になる",
    }),
  })
  .openapi({
    description: "kind が sent_text の変更の record。送った文章は消えない",
  });

const createSentTextWriteSchema = z
  .object({
    id: writeIdSchema,
    type: z.literal("create_sent_text"),
    sentText: z.object({
      id: recordIdSchema,
      body: z.string().openapi({
        description:
          "本文。前後の空白を除いて 1〜500 のコードポイント（範囲はサーバーのドメイン層で確かめる）",
      }),
      sentAt: timestampSchema.openapi({
        description: "送る操作をした時刻。UNIX 時刻のミリ秒（UTC）",
      }),
      timeZone: z
        .string()
        .openapi({ description: "送ったときのタイムゾーン（IANA 名）", example: "Asia/Tokyo" }),
    }),
    requestsPersonalNoteReading: z.boolean().optional().openapi({
      description:
        "true なら、返事ができたあとに、この文章から使う人の事情や好みを読み取って覚える。覚えたことを見せられる版のアプリが付ける",
    }),
    showsMealCorrections: z.boolean().optional().openapi({
      description:
        "true なら、文章が食事の直しを伝えていれば、返事（ai_utterance）を書くときに記録を直し、mealCorrections に載せる。直したことを見せ、元に戻せる版のアプリが付ける",
    }),
  })
  .openapi("CreateSentTextWrite");

const resendSentTextAsConversationWriteSchema = z
  .object({
    id: writeIdSchema,
    type: z.literal("resend_sent_text_as_conversation"),
    sentTextId: recordIdSchema.meta({
      description: "食事と読み分けた送った文章。その文章から作った食事を消し、会話にする",
    }),
  })
  .openapi("ResendSentTextAsConversationWrite");

const resendSentTextWriteSchema = z
  .object({
    id: writeIdSchema,
    type: z.literal("resend_sent_text"),
    sentTextId: recordIdSchema.meta({
      description: "返事を作れなかった・回数切れの送った文章。もう一度返事を作らせる",
    }),
  })
  .openapi("ResendSentTextWrite");

const recordPhotoConversationAsMealWriteSchema = z
  .object({
    id: writeIdSchema,
    type: z.literal("record_photo_conversation_as_meal"),
    sentTextId: recordIdSchema.meta({
      description:
        "会話と読み分けた写真の付いた送った文章。その写真を、撮った時刻の食事として記録する。文章と返事は残る。写真の食事がもうあれば、何も足さない",
    }),
  })
  .openapi("RecordPhotoConversationAsMealWrite");

const sentTextWriteSchemas = [
  createSentTextWriteSchema,
  resendSentTextAsConversationWriteSchema,
  resendSentTextWriteSchema,
  recordPhotoConversationAsMealWriteSchema,
] as const;

export const sentTextHttpKind: HttpRecordKind<
  SentTextRecord,
  (typeof sentTextWriteSchemas)[number],
  typeof sentTextRecordSchema
> = {
  writes: {
    schemas: sentTextWriteSchemas,
    toWrite: (write) =>
      match(write)
        .with(
          { type: "create_sent_text" },
          ({ id, sentText, requestsPersonalNoteReading, showsMealCorrections }): SyncWrite => ({
            id,
            type: "create_sent_text",
            sentText: {
              id: sentText.id,
              body: sentText.body,
              sentAt: new Date(sentText.sentAt),
              timeZone: sentText.timeZone,
            },
            requestsPersonalNoteReading: requestsPersonalNoteReading ?? false,
            showsMealCorrections: showsMealCorrections ?? false,
          }),
        )
        .with({ type: "resend_sent_text_as_conversation" }, ({ id, sentTextId }): SyncWrite => ({
          id,
          type: "resend_sent_text_as_conversation",
          sentTextId,
        }))
        .with({ type: "resend_sent_text" }, ({ id, sentTextId }): SyncWrite => ({
          id,
          type: "resend_sent_text",
          sentTextId,
        }))
        .with({ type: "record_photo_conversation_as_meal" }, ({ id, sentTextId }): SyncWrite => ({
          id,
          type: "record_photo_conversation_as_meal",
          sentTextId,
        }))
        .exhaustive(),
  },
  recordSchema: sentTextRecordSchema,
  toRecord: (value) => ({
    id: value.id,
    body: value.body,
    sentAt: value.sentAt.getTime(),
    timeZone: value.timeZone,
    photos: value.photoIds.map((id) => ({ id })),
  }),
};
