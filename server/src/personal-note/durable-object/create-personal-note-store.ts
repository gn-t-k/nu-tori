import { asc, eq } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import type { PersonalNoteStore } from "../domain/personal-note-store";
import { personalNoteTables } from "./personal-note-tables";

const { personalNotes, personalNoteDeletions } = personalNoteTables;

export const createPersonalNoteStore = (db: DrizzleSqliteDODatabase): PersonalNoteStore => ({
  find: (id) => db.select().from(personalNotes).where(eq(personalNotes.id, id)).get(),
  findAll: () =>
    db
      .select()
      .from(personalNotes)
      .orderBy(asc(personalNotes.addedAt), asc(personalNotes.id))
      .all(),
  hasDeletion: (id) =>
    db
      .select({ id: personalNoteDeletions.personalNoteId })
      .from(personalNoteDeletions)
      .where(eq(personalNoteDeletions.personalNoteId, id))
      .get() !== undefined,
  insert: ({ id, body, addedAt }) => {
    db.insert(personalNotes).values({ id, body, addedAt }).run();
  },
  updateBody: (id, body) => {
    db.update(personalNotes).set({ body }).where(eq(personalNotes.id, id)).run();
  },
  remove: (id) => {
    db.delete(personalNotes).where(eq(personalNotes.id, id)).run();
  },
  insertDeletion: (id, deletedAt) => {
    db.insert(personalNoteDeletions).values({ personalNoteId: id, deletedAt }).run();
  },
});
