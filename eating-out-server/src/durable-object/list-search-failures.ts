import { and, desc, eq, isNull } from "drizzle-orm";
import type { Failure } from "../domain/compose-answer-without-menu";
import { dropRetriableInterruptions } from "../domain/drop-retriable-interruptions";
import type { FailureReason } from "../domain/failure-reason";
import type { CatalogDatabase } from "./catalog-database";
import { catalogTables } from "./catalog-tables";

const { searches, searchFindings, searchMisses } = catalogTables;

type Attempt = { reason: FailureReason | "interrupted"; failedAt: Date };

export const listSearchFailures = (db: CatalogDatabase, shopId: number): Failure[] =>
  dropRetriableInterruptions(
    db
      .select({ startedAt: searches.startedAt, miss: searchMisses })
      .from(searches)
      .leftJoin(searchMisses, eq(searchMisses.searchId, searches.id))
      .leftJoin(searchFindings, eq(searchFindings.searchId, searches.id))
      .where(and(eq(searches.shopId, shopId), isNull(searchFindings.searchId)))
      .orderBy(desc(searches.id))
      .all()
      .map(({ startedAt, miss }): Attempt => ({
        reason: miss?.reason ?? "interrupted",
        failedAt: miss?.missedAt ?? startedAt,
      })),
    (attempt) => attempt?.reason === "interrupted",
  ).map(({ reason, failedAt }) => ({
    reason: reason === "interrupted" ? "source_error" : reason,
    failedAt,
  }));
