import { R } from "@praha/byethrow";
import { drizzle } from "drizzle-orm/durable-sqlite";
import { match } from "ts-pattern";
import { acceptAnsweredShops } from "../domain/accept-answered-shops";
import type { ShopIdentifier } from "../domain/shop-identifier";
import { catalogTables } from "./catalog-tables";
import { isLookupForgotten, type StartedLookup } from "./is-lookup-forgotten";
import { listShopsWithDomain } from "./list-shops";
import { saveIdentifiedShops } from "./save-identified-shops";

const { aiCalls, aiCallUsages } = catalogTables;

export const lookUpShops = async (
  storage: DurableObjectStorage,
  { model, identify }: ShopIdentifier,
  { lookupId, words }: StartedLookup,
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
  return match(identification)
    .with({ result: "failed" }, ({ errorType }) => R.fail({ errorType }))
    .with({ result: "answered" }, ({ shops }) => {
      const identified = acceptAnsweredShops(shops);
      if (identified === undefined) return R.fail({ errorType: "unacceptable_shops" });
      signal.throwIfAborted();
      storage.transactionSync(() => {
        if (isLookupForgotten(db, { lookupId, words })) return;
        saveIdentifiedShops(db, { lookupId, words, identified }, new Date());
      });
      return R.succeed();
    })
    .exhaustive();
};

const timeLimitMs = 120_000;
