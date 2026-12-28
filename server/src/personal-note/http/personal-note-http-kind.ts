import { z } from "@hono/zod-openapi";
import { match } from "ts-pattern";
import { recordIdSchema } from "../../domain/record-id";
import type { SyncWrite } from "../../domain/sync-write";
import type { HttpRecordKind } from "../../http/sync-routes/http-record-kind";
import { writeIdSchema } from "../../http/sync-routes/write-id-schema";
import type { PersonalNote } from "../domain/personal-note";

const personalNoteRecordSchema = z
  .object({
    id: z.string(),
    body: z.string(),
    addedAt: z.number().int().openapi({ description: "UNIX 時刻のミリ秒（UTC）" }),
  })
  .openapi({ description: "kind が personal_note の変更の record。使う人の事情や好みの1つ" });

const personalNoteValueSchema = z.object({
  id: recordIdSchema,
  body: z.string().openapi({
    description:
      "覚えていること。前後の空白を除いて 1〜500 のコードポイント。一覧の全部を合わせて 5,000 まで（範囲はサーバーのドメイン層で確かめる）",
  }),
});

const createPersonalNoteWriteSchema = z
  .object({
    id: writeIdSchema,
    type: z.literal("create_personal_note"),
    personalNote: personalNoteValueSchema,
  })
  .openapi("CreatePersonalNoteWrite");

const updatePersonalNoteWriteSchema = z
  .object({
    id: writeIdSchema,
    type: z.literal("update_personal_note"),
    personalNote: personalNoteValueSchema,
  })
  .openapi("UpdatePersonalNoteWrite");

const deletePersonalNoteWriteSchema = z
  .object({
    id: writeIdSchema,
    type: z.literal("delete_personal_note"),
    personalNoteId: recordIdSchema,
  })
  .openapi("DeletePersonalNoteWrite");

const personalNoteWriteSchemas = [
  createPersonalNoteWriteSchema,
  updatePersonalNoteWriteSchema,
  deletePersonalNoteWriteSchema,
] as const;

export const personalNoteHttpKind: HttpRecordKind<
  PersonalNote,
  (typeof personalNoteWriteSchemas)[number],
  typeof personalNoteRecordSchema
> = {
  writes: {
    schemas: personalNoteWriteSchemas,
    toWrite: (write) =>
      match(write)
        .with(
          { type: "create_personal_note" },
          { type: "update_personal_note" },
          ({ id, type, personalNote }): SyncWrite => ({
            id,
            type,
            personalNote: { id: personalNote.id, body: personalNote.body },
          }),
        )
        .with({ type: "delete_personal_note" }, ({ id, type, personalNoteId }): SyncWrite => ({
          id,
          type,
          personalNoteId,
        }))
        .exhaustive(),
  },
  recordSchema: personalNoteRecordSchema,
  toRecord: ({ id, body, addedAt }) => ({ id, body, addedAt: addedAt.getTime() }),
};
