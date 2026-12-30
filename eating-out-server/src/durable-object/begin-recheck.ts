import { match } from "ts-pattern";
import type { SourceToRead } from "../../source-worker/fetch-source";
import type { CatalogDatabase } from "./catalog-database";
import { deleteCheck } from "./delete-check";
import { findUnfinishedRecheck, type StartedRecheck } from "./find-unfinished-recheck";
import { listDomains } from "./list-domains";
import type { StopChecks } from "./read-stops";

export const beginRecheck = (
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
    .with({ state: "active" }, ({ shopId, current }) => ({
      url: current.sourceUrl,
      domains: listDomains(db, shopId),
      stoppedDomains: stopChecks.stoppedDomains,
    }))
    .exhaustive();
