import type { SourceToRead } from "../../source-worker/fetch-source";
import type { CatalogDatabase } from "./catalog-database";
import { findUnfinishedRecheck, type StartedRecheck } from "./find-unfinished-recheck";
import { listDomains } from "./list-domains";
import type { StopChecks } from "./read-stops";

export type RecheckSource = { source: SourceToRead; contentHash: string };

export const readRecheckSource = (
  db: CatalogDatabase,
  started: StartedRecheck,
  stopChecks: StopChecks,
): RecheckSource | undefined => {
  const recheck = findUnfinishedRecheck(db, started, stopChecks);
  if (recheck?.state !== "active") return undefined;
  const { shopId, current } = recheck;
  return {
    source: {
      url: current.sourceUrl,
      domains: listDomains(db, shopId),
      stoppedDomains: stopChecks.stoppedDomains,
    },
    contentHash: current.contentHash,
  };
};
