import { R } from "@praha/byethrow";
import { drizzle } from "drizzle-orm/durable-sqlite";
import { acceptAnsweredShops } from "../domain/accept-answered-shops";
import type { ShopIdentifier } from "../domain/shop-identifier";
import { catalogTables } from "./catalog-tables";
import { listShopsWithDomain } from "./list-shops";
import { saveIdentifiedShops } from "./save-identified-shops";

const { aiCalls, aiCallUsages } = catalogTables;

export const lookUpShops = async (
  storage: DurableObjectStorage,
  { model, identify }: ShopIdentifier,
  { lookupId, words }: { lookupId: number; words: string },
): R.ResultAsync<void, { errorType: string }> => {
  const db = drizzle(storage);
  const signal = AbortSignal.timeout(timeLimitMs);
  const registeredNames = listShopsWithDomain(db, ["developer", "model"]).map(({ name }) => name);
  const { id: aiCallId } = db
    .insert(aiCalls)
    .values({ purpose: "identify_shop", model, calledAt: new Date() })
    .returning()
    .get();
  const identification = await identify({ registeredNames, words }, signal);
  if (identification.usage !== undefined) {
    db.insert(aiCallUsages)
      .values({ aiCallId, ...identification.usage })
      .run();
  }
  if (identification.result === "failed") return R.fail({ errorType: identification.errorType });
  const identified = acceptAnsweredShops(identification.shops);
  if (identified === undefined) return R.fail({ errorType: "unacceptable_shops" });
  signal.throwIfAborted();
  storage.transactionSync(() =>
    saveIdentifiedShops(db, { lookupId, words, identified }, new Date()),
  );
  return R.succeed();
};

const timeLimitMs = 120_000;
