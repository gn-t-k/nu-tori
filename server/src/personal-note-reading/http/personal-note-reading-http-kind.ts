import { z } from "@hono/zod-openapi";
import { match } from "ts-pattern";
import { recordIdSchema } from "../../domain/record-id";
import type { SyncWrite } from "../../domain/sync-write";
import type { HttpRecordKind } from "../../http/sync-routes/http-record-kind";
import { writeIdSchema } from "../../http/sync-routes/write-id-schema";
import type { PersonalNoteReading } from "../domain/personal-note-reading";

const personalNoteReadingRecordSchema = z
  .object({
    changes: z.array(
      z.object({
        id: z.string(),
        type: z.string().openapi({
          description:
            "added（覚えた）、replaced（書き換えた）、removed（消した）、asked（覚えてよいか聞いている）、declined（覚えないと答えた）、undone（元に戻した）。知らない値は読み飛ばす",
          example: "added",
        }),
        personalNoteId: z.string().optional().openapi({
          description:
            "覚えていることの ID。added・replaced・removed・asked に付く。asked では「覚える」と答えたときに作る記録の ID",
        }),
        body: z.string().optional().openapi({
          description:
            "asked では聞いている文、replaced と removed では前の文。replaced と removed では、元に戻せるときだけ付く",
        }),
      }),
    ),
  })
  .openapi({
    description:
      "kind が personal_note_reading の変更の record。recordId は送った文章の ID で、その文章から覚えていることをどう変えたか。変えなかった文章には無い",
  });

const targetSchema = {
  id: writeIdSchema,
  sentTextId: recordIdSchema,
  changeId: recordIdSchema.meta({ description: "personal_note_reading の changes の id" }),
};

const answerPersonalNoteQuestionWriteSchema = z
  .object({
    ...targetSchema,
    type: z.literal("answer_personal_note_question"),
    remembers: z.boolean().openapi({
      description:
        "true なら覚える。false なら覚えず、答えていないほかの問いも閉じて、この先も聞かない",
    }),
  })
  .openapi("AnswerPersonalNoteQuestionWrite");

const undoPersonalNoteChangeWriteSchema = z
  .object({ ...targetSchema, type: z.literal("undo_personal_note_change") })
  .openapi("UndoPersonalNoteChangeWrite");

const personalNoteReadingWriteSchemas = [
  answerPersonalNoteQuestionWriteSchema,
  undoPersonalNoteChangeWriteSchema,
] as const;

export const personalNoteReadingHttpKind: HttpRecordKind<
  PersonalNoteReading,
  (typeof personalNoteReadingWriteSchemas)[number],
  typeof personalNoteReadingRecordSchema
> = {
  writes: {
    schemas: personalNoteReadingWriteSchemas,
    toWrite: (write) =>
      match(write)
        .with(
          { type: "answer_personal_note_question" },
          ({ id, type, sentTextId, changeId, remembers }): SyncWrite => ({
            id,
            type,
            sentTextId,
            changeId,
            remembers,
          }),
        )
        .with(
          { type: "undo_personal_note_change" },
          ({ id, type, sentTextId, changeId }): SyncWrite => ({ id, type, sentTextId, changeId }),
        )
        .exhaustive(),
  },
  recordSchema: personalNoteReadingRecordSchema,
  toRecord: ({ changes }) => ({
    changes: changes.map((change) =>
      match(change)
        .with({ type: "added" }, ({ id, type, noteId }) => ({ id, type, personalNoteId: noteId }))
        .with({ type: "replaced" }, { type: "removed" }, ({ id, type, noteId, previousBody }) => ({
          id,
          type,
          personalNoteId: noteId,
          body: previousBody,
        }))
        .with({ type: "asked" }, ({ id, type, noteId, body }) => ({
          id,
          type,
          personalNoteId: noteId,
          body,
        }))
        .with({ type: "declined" }, { type: "undone" }, ({ id, type }) => ({ id, type }))
        .exhaustive(),
    ),
  }),
};
