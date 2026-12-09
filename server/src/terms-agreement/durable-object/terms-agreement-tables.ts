import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import type { RecordId } from "../../domain/record-id";
import { termsAgreementScreens } from "../domain/terms-agreement-screens";

const termsAgreements = sqliteTable("terms_agreements", {
  id: text("id").$type<RecordId>().primaryKey(),
  termsVersion: text("terms_version").notNull(),
  agreementScreen: text("agreement_screen", { enum: termsAgreementScreens }).notNull(),
  agreedAt: integer("agreed_at", { mode: "timestamp_ms" }).notNull(),
});

export const termsAgreementTables = { termsAgreements };
