import { drizzle } from "drizzle-orm/durable-sqlite";
import { match } from "ts-pattern";
import { isAccountError } from "../anthropic/is-account-error";
import { acceptAnsweredShops } from "../domain/accept-answered-shops";
import type { IdentificationOutcome } from "../domain/identification-outcome";
import type { Identification } from "../domain/shop-identifier";
import { reportProblem } from "../observability/report-problem";
import { catalogTables } from "./catalog-tables";
import { findUnfinishedLookupWords, type StartedLookup } from "./find-unfinished-lookup-words";
import { saveIdentifiedShops } from "./save-identified-shops";

const { aiCallUsages } = catalogTables;

export type FinishedIdentification = {
  aiCallId: number;
  words: string;
  identification: Identification;
};

export const saveIdentification = (
  storage: DurableObjectStorage,
  started: StartedLookup,
  { aiCallId, words, identification }: FinishedIdentification,
  now: Date,
): IdentificationOutcome => {
  const db = drizzle(storage);
  if (identification.usage !== undefined) {
    db.insert(aiCallUsages)
      .values({ aiCallId, ...identification.usage })
      .run();
  }
  return match(identification)
    .returnType<IdentificationOutcome>()
    .with({ result: "failed" }, ({ errorType }) => {
      console.error("店の見分けに失敗した", errorType);
      if (isAccountError(errorType)) reportProblem("EatingOutAiAccountRefused");
      return "failed";
    })
    .with({ result: "answered" }, ({ shops }) => {
      const identified = acceptAnsweredShops(shops);
      if (identified === undefined) {
        console.error("店の見分けに失敗した", "unacceptable_shops");
        return "failed";
      }
      storage.transactionSync(() => {
        if (findUnfinishedLookupWords(db, started) !== words) return;
        const { lookupId } = started;
        saveIdentifiedShops(db, { lookupId, words, identified }, now);
      });
      return "settled";
    })
    .exhaustive();
};
