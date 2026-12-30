import { match } from "ts-pattern";
import type { SourceToRead } from "../../source-worker/fetch-source";
import type { Domain } from "../domain/parse-domain";
import type { CatalogDatabase } from "./catalog-database";
import { deleteCheck } from "./delete-check";
import { findUnfinishedRecheck, type StartedRecheck } from "./find-unfinished-recheck";
import { listDomains } from "./list-domains";
import { countMenuPages, listMenuPages } from "./list-menu-pages";
import { pagesPerBatch } from "./list-unread-pages";
import type { StopChecks } from "./read-stops";

export type RecheckTask =
  | { kind: "source"; source: SourceToRead }
  | { kind: "pages"; batchCount: number };

export type PagesToOpenAgain = {
  urls: string[];
  domains: readonly Domain[];
  stoppedDomains: readonly string[];
};

export const beginRecheck = (
  db: CatalogDatabase,
  started: StartedRecheck,
  stopChecks: StopChecks,
): RecheckTask | undefined => {
  const source = beginActive(db, started, stopChecks);
  if (source === undefined) return undefined;
  const pageCount = countMenuPages(db, started.menuId);
  return pageCount === 0
    ? { kind: "source", source }
    : { kind: "pages", batchCount: Math.ceil(pageCount / pagesPerBatch) };
};

export const beginPagesRecheck = (
  db: CatalogDatabase,
  { batch, ...started }: StartedRecheck & { batch: number },
  stopChecks: StopChecks,
): PagesToOpenAgain | undefined => {
  const source = beginActive(db, started, stopChecks);
  if (source === undefined) return undefined;
  const { domains, stoppedDomains } = source;
  return {
    urls: listMenuPages(db, started.menuId, batch).map(({ url }) => url),
    domains,
    stoppedDomains,
  };
};

const beginActive = (
  db: CatalogDatabase,
  started: StartedRecheck,
  stopChecks: StopChecks,
): SourceToRead | undefined =>
  match(findUnfinishedRecheck(db, started, { stopChecks, passedHosts: [] }))
    .returnType<SourceToRead | undefined>()
    .with(undefined, () => undefined)
    .with({ state: "discarded" }, () => {
      deleteCheck(db, started.checkId);
      return undefined;
    })
    .with({ state: "active" }, ({ shop, current }) => ({
      url: current.sourceUrl,
      domains: listDomains(db, shop.id),
      stoppedDomains: stopChecks.stoppedDomains,
    }))
    .exhaustive();
