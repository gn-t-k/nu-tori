import { drizzle } from "drizzle-orm/durable-sqlite";
import { match } from "ts-pattern";
import type { CatalogDatabase } from "./catalog-database";
import {
  type ActiveSearch,
  findUnfinishedSearch,
  type SearchChecks,
  type StartedSearch,
} from "./find-unfinished-search";
import { deleteSearch } from "./settle-search";

// undefined は、もう終わったか、続けてはいけない調べもの
export const runActiveSearch = <T>(
  storage: DurableObjectStorage,
  started: StartedSearch,
  checks: SearchChecks,
  work: (db: CatalogDatabase, search: ActiveSearch, now: Date) => T,
): T | undefined =>
  storage.transactionSync(() => {
    const db = drizzle(storage);
    const now = new Date();
    const active = match(findUnfinishedSearch(db, started, checks, now))
      .returnType<ActiveSearch | undefined>()
      .with(undefined, () => undefined)
      .with({ state: "discarded" }, () => {
        deleteSearch(db, started.searchId);
        return undefined;
      })
      .with({ state: "active" }, (search) => search)
      .exhaustive();
    return active && work(db, active, now);
  });
