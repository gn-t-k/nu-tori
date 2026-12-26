import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import type { RecordId } from "../../domain/record-id";

const personalNotes = sqliteTable("personal_notes", {
  id: text("id").$type<RecordId>().primaryKey(),
  body: text("body").notNull(),
  addedAt: integer("added_at", { mode: "timestamp_ms" }).notNull(),
});

const personalNoteDeletions = sqliteTable("personal_note_deletions", {
  personalNoteId: text("personal_note_id").$type<RecordId>().primaryKey(),
  deletedAt: integer("deleted_at", { mode: "timestamp_ms" }).notNull(),
});

export const personalNoteTables = { personalNotes, personalNoteDeletions };
