import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import { aiUtteranceTables } from "../../ai-utterance/durable-object/ai-utterance-tables";
import { replyTables } from "../../reply/durable-object/reply-tables";
import { sentTextTables } from "../../sent-text/durable-object/sent-text-tables";
import type { PersonalNoteReadingStore } from "../domain/personal-note-reading-store";
import { personalNoteReadingTables } from "./personal-note-reading-tables";

const { sentTexts } = sentTextTables;
const { replyRequests, replyGenerations } = replyTables;
const { aiUtterances } = aiUtteranceTables;
const {
  personalNoteReadingRequests,
  personalNoteReadings,
  personalNoteChanges,
  personalNoteChangeBodies,
  personalNoteChangeSettlements,
} = personalNoteReadingTables;

export const createPersonalNoteReadingStore = (
  db: DrizzleSqliteDODatabase,
): PersonalNoteReadingStore => ({
  insertRequest: (sentTextId) => {
    db.insert(personalNoteReadingRequests).values({ sentTextId }).run();
  },
  findRepliedUnread: () =>
    db
      .select({
        id: sentTexts.id,
        body: sentTexts.body,
        sentAt: sentTexts.sentAt,
        timeZone: sentTexts.sentTimeZone,
      })
      .from(personalNoteReadingRequests)
      .innerJoin(sentTexts, eq(sentTexts.id, personalNoteReadingRequests.sentTextId))
      .innerJoin(replyRequests, eq(replyRequests.sentTextId, sentTexts.id))
      .innerJoin(replyGenerations, eq(replyGenerations.replyRequestId, replyRequests.id))
      .innerJoin(aiUtterances, eq(aiUtterances.replyGenerationId, replyGenerations.id))
      .leftJoin(personalNoteReadings, eq(personalNoteReadings.sentTextId, sentTexts.id))
      .where(isNull(personalNoteReadings.sentTextId))
      .orderBy(asc(sentTexts.sentAt), asc(sentTexts.id))
      .all(),
  insertReading: (sentTextId, startedAt) => {
    db.insert(personalNoteReadings).values({ sentTextId, startedAt }).run();
  },
  insertChange: ({ id, sentTextId, positionInReading, noteId, type, body }) => {
    db.insert(personalNoteChanges)
      .values({ id, sentTextId, positionInReading, personalNoteId: noteId, changeType: type })
      .run();
    if (body !== undefined) {
      db.insert(personalNoteChangeBodies).values({ personalNoteChangeId: id, body }).run();
    }
  },
  findChanges: (sentTextId) =>
    db
      .select({
        id: personalNoteChanges.id,
        noteId: personalNoteChanges.personalNoteId,
        type: personalNoteChanges.changeType,
        body: personalNoteChangeBodies.body,
        settlement: personalNoteChangeSettlements.settlement,
      })
      .from(personalNoteChanges)
      .leftJoin(
        personalNoteChangeBodies,
        eq(personalNoteChangeBodies.personalNoteChangeId, personalNoteChanges.id),
      )
      .leftJoin(
        personalNoteChangeSettlements,
        eq(personalNoteChangeSettlements.personalNoteChangeId, personalNoteChanges.id),
      )
      .where(eq(personalNoteChanges.sentTextId, sentTextId))
      .orderBy(asc(personalNoteChanges.positionInReading))
      .all()
      .map(({ body, settlement, ...change }) => ({
        ...change,
        body: body ?? undefined,
        settlement: settlement ?? undefined,
      })),
  findUndoableChanges: (noteId) =>
    db
      .select({ id: personalNoteChanges.id, sentTextId: personalNoteChanges.sentTextId })
      .from(personalNoteChanges)
      .innerJoin(
        personalNoteChangeBodies,
        eq(personalNoteChangeBodies.personalNoteChangeId, personalNoteChanges.id),
      )
      .where(
        and(
          eq(personalNoteChanges.personalNoteId, noteId),
          inArray(personalNoteChanges.changeType, ["replaced", "removed"]),
        ),
      )
      .all(),
  findUndoableChangesByBody: (body) =>
    db
      .select({ id: personalNoteChanges.id, sentTextId: personalNoteChanges.sentTextId })
      .from(personalNoteChanges)
      .innerJoin(
        personalNoteChangeBodies,
        eq(personalNoteChangeBodies.personalNoteChangeId, personalNoteChanges.id),
      )
      .where(
        and(
          eq(personalNoteChangeBodies.body, body),
          inArray(personalNoteChanges.changeType, ["replaced", "removed"]),
        ),
      )
      .all(),
  findOpenQuestions: () =>
    db
      .select({
        id: personalNoteChanges.id,
        sentTextId: personalNoteChanges.sentTextId,
        body: personalNoteChangeBodies.body,
      })
      .from(personalNoteChangeBodies)
      .innerJoin(
        personalNoteChanges,
        eq(personalNoteChanges.id, personalNoteChangeBodies.personalNoteChangeId),
      )
      .where(eq(personalNoteChanges.changeType, "asked"))
      .all(),
  hasDeclinedQuestion: () =>
    db
      .select({ id: personalNoteChangeSettlements.personalNoteChangeId })
      .from(personalNoteChangeSettlements)
      .where(eq(personalNoteChangeSettlements.settlement, "declined"))
      .get() !== undefined,
  settle: (changeId, settlement) => {
    db.insert(personalNoteChangeSettlements)
      .values({ personalNoteChangeId: changeId, settlement })
      .onConflictDoUpdate({
        target: personalNoteChangeSettlements.personalNoteChangeId,
        set: { settlement },
      })
      .run();
  },
  removeChangeBody: (changeId) => {
    db.delete(personalNoteChangeBodies)
      .where(eq(personalNoteChangeBodies.personalNoteChangeId, changeId))
      .run();
  },
});
