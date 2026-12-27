import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import type { RecordId } from "../../domain/record-id";
import { sentTextTables } from "../../sent-text/durable-object/sent-text-tables";
import {
  personalNoteChangeSettlements as settlements,
  personalNoteChangeTypes,
} from "../domain/personal-note-reading-store";

const personalNoteReadingRequests = sqliteTable("personal_note_reading_requests", {
  sentTextId: text("sent_text_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => sentTextTables.sentTexts.id),
});

const personalNoteReadings = sqliteTable("personal_note_readings", {
  sentTextId: text("sent_text_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => personalNoteReadingRequests.sentTextId),
  startedAt: integer("started_at", { mode: "timestamp_ms" }).notNull(),
});

const personalNoteChanges = sqliteTable(
  "personal_note_changes",
  {
    id: text("id").$type<RecordId>().primaryKey(),
    sentTextId: text("sent_text_id")
      .$type<RecordId>()
      .notNull()
      .references(() => personalNoteReadings.sentTextId),
    positionInReading: integer("position_in_reading").notNull(),
    personalNoteId: text("personal_note_id").$type<RecordId>().notNull(),
    changeType: text("change_type", { enum: personalNoteChangeTypes }).notNull(),
  },
  (table) => [
    index("personal_note_changes_sent_text_id").on(table.sentTextId),
    index("personal_note_changes_personal_note_id").on(table.personalNoteId),
  ],
);

const personalNoteChangeBodies = sqliteTable("personal_note_change_bodies", {
  personalNoteChangeId: text("personal_note_change_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => personalNoteChanges.id),
  body: text("body").notNull(),
});

const personalNoteChangeSettlements = sqliteTable("personal_note_change_settlements", {
  personalNoteChangeId: text("personal_note_change_id")
    .$type<RecordId>()
    .primaryKey()
    .references(() => personalNoteChanges.id),
  settlement: text("settlement", { enum: settlements }).notNull(),
});

export const personalNoteReadingTables = {
  personalNoteReadingRequests,
  personalNoteReadings,
  personalNoteChanges,
  personalNoteChangeBodies,
  personalNoteChangeSettlements,
};
